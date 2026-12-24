// Films the game at phone size in exact time: every frame is 1/60 s of game time, menus and their CSS moves
// included, no matter how slow this machine is. A human-like bot (tests/playtest.mjs) holds the stick.
//
// Usage: OUT=dir node tests/film.mjs
//   SECS=60      seconds of play to film, from the title screen on
//   FPS=6        pictures per second (60 / FPS must be whole)
//   SKIP=0       play this many seconds first without taking pictures
//   SKILL / SEED / MAP / MODE / W / H / DPR   as in the playtest; MAP and MODE film a player of level 12
//   OP=3         a story mission, as somebody who has won the ones before it
//   WAVE=8       start there instead of wave 1, with GUNS=smg:3,shotgun (gun:level) and PERKS=hollow:3,trigger:2
//   CAST=pack    who leads that wave (see src/casts.ts), or CAST=mixed for nobody
//   EVENT=gold   what happens in that wave (gold, supply, nest, dark, stampede, bounty)
//   AFTER=2      with EVENT: pictures only from its start to this many seconds after its end, and how it went
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const env = process.env;
const OUT = env.OUT || '/tmp/film';
const FPS = Number(env.FPS || 6);
const SECS = Number(env.SECS || 60);
const SKIP = Number(env.SKIP || 0);
mkdirSync(OUT, { recursive: true });

// The playtest's bot, minus its own frame loop.
const src = readFileSync(new URL('./playtest.mjs', import.meta.url), 'utf8');
const bot = src
  .slice(src.indexOf('function botScript'), src.indexOf('const all = [];'))
  .replace('window.requestAnimationFrame = () => 0;', '')
  .replace(/const every = window[^\n]+\n[^\n]+\n/, '')
  .replace('const B = (window.bot = {', 'const B = (window.bot = { open, S, rnd,');

/** Our own clock: runs with real time until `__film()` is called, then only when told to. */
function clock() {
  const raf = window.requestAnimationFrame.bind(window);
  const t0 = performance.now();
  const d0 = Date.now();
  let now = t0;
  let held = false;
  let n = 1;
  let frames = new Map();
  const timers = new Map();
  performance.now = () => now;
  const RealDate = Date;
  window.Date = class extends RealDate {
    constructor(...a) {
      super(...(a.length ? a : [d0 + now - t0]));
    }
    static now() {
      return d0 + now - t0;
    }
  };
  window.requestAnimationFrame = (f) => (frames.set(++n, f), n);
  window.cancelAnimationFrame = (id) => frames.delete(id);
  window.setTimeout = (f, ms = 0, ...a) => (timers.set(++n, { f, a, at: now + Math.max(0, ms) }), n);
  window.setInterval = (f, ms = 0, ...a) => (timers.set(++n, { f, a, at: now + Math.max(1, ms), every: Math.max(1, ms) }), n);
  window.clearTimeout = window.clearInterval = (id) => timers.delete(id);
  const step = (ms) => {
    now += ms;
    for (const [id, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) {
      if (t.at > now || !timers.has(id)) continue;
      if (t.every) t.at = now + t.every;
      else timers.delete(id);
      typeof t.f === 'function' && t.f(...t.a);
    }
    const fs = frames;
    frames = new Map();
    for (const f of fs.values()) f(now);
  };
  let last = null;
  const real = (t) => {
    if (held) return;
    step(last === null ? 16 : Math.min(100, t - last));
    last = t;
    raf(real);
  };
  raf(real);
  window.__film = () => (held = true);
  window.__tick = (ms) => {
    step(ms);
    for (const a of document.getAnimations()) {
      if (a.playState === 'finished') continue;
      if (a.playState !== 'paused') a.pause();
      const end = a.effect?.getComputedTiming().endTime ?? Infinity;
      const t = Number(a.currentTime ?? 0) + ms;
      if (t >= end && a.playbackRate > 0) a.finish();
      else a.currentTime = t;
    }
  };
}

const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(env.W || 740), height: Number(env.H || 360) }, isMobile: true, hasTouch: true, deviceScaleFactor: Number(env.DPR || 1.5) });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => m.type() === 'error' && !/supabase|Failed to load resource|net::/i.test(m.text()) && errors.push(m.text()));
await page.addInitScript(clock);
await page.addInitScript(`(${bot})(${JSON.stringify({ seed: Number(env.SEED || 1), skill: env.SKILL || 'average' })})`);
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.ui, null, { polling: 50 });
await page.waitForTimeout(Number(env.SETTLE || 1500));
await page.evaluate(async () => {
  window.metaMod = (await import('/src/meta.ts')).meta;
  window.weaponsMod = (await import('/src/data.ts')).WEAPONS;
  // Drives the bot while the game runs its own frames.
  let menuT = 0;
  let think = 0;
  let begun = false;
  window.__log = [];
  window.__drive = (dt, wait) => {
    const g = window.game;
    const B = window.bot;
    const menu = B.open();
    if (menu !== window.__menu) {
      window.__menu = menu;
      window.__log.push([Math.round(performance.now()), menu ?? g.state, g.wave]);
    }
    if (g.state === 'menu') return;
    if (!begun) {
      begun = true;
      Object.assign(B, { t: 0, dir: { x: 0, y: 0 }, think: 0, seen: new WeakMap(), hitNow: 0, R: { waves: [], hits: {}, events: [], menus: 0, menuList: [], quiet: 0, played: 0, levelT: [], hpT: 0, minHp: 1, dashes: 0, nades: 0, spent: 0 } });
    }
    if (menu && menu !== 'breather') {
      menuT += dt;
      g.input.move = null;
      if (menu !== 'over' && menuT > wait) {
        menuT = 0;
        B.answer();
      }
      return;
    }
    menuT = 0;
    if (!g.live) return;
    g.input.touchMode = true;
    think -= dt;
    if (think <= 0) {
      think = B.S.react * (0.7 + B.rnd() * 0.6);
      B.decide();
    }
    const d = B.dir;
    g.input.move = d.x || d.y ? { id: 1, ox: 110, oy: g.h * 0.72, x: 110 + d.x * 46, y: g.h * 0.72 + d.y * 46 } : null;
  };
});
if (env.WAVE)
  await page.evaluate(
    async ({ wave, map, mode, guns, perks, event, cast }) => {
      const { PERKS } = await import('/src/data.ts');
      const { castById } = await import('/src/casts.ts');
      const g = window.game;
      window.metaMod.data.totals.runs = 9;
      window.metaMod.data.tutorial = 99;
      g.configure(mode || 'endless');
      g.setMap(map || 'lot');
      g.newRun();
      if (guns)
        g.weapons = guns.split(',').map((x) => {
          const [id, level] = x.split(':');
          return Object.assign(g.makeWeapon(window.weaponsMod.find((w) => w.id === id)), { level: Number(level || 1) });
        });
      for (const p of (perks || '').split(',').filter(Boolean)) {
        const [id, n] = p.split(':');
        for (let i = 0; i < Number(n || 1); i++) g.pickPerk(PERKS.find((x) => x.id === id));
      }
      window.ui.show(null);
      g.wave = wave - 1;
      g.state = 'between';
      if (cast) g.casts.set(wave, castById(cast, wave));
      g.startWave();
      if (event) g.nextUp = event;
    },
    { wave: Number(env.WAVE), map: env.MAP, mode: env.MODE, guns: env.GUNS, perks: env.PERKS, event: env.EVENT, cast: env.CAST },
  );
await page.evaluate(() => {
  window.__film();
  // Frames nobody will see are played but not painted: that is most of the work.
  const g = window.game;
  const screens = new Set([g.canvas, g.light, g.beam]);
  for (const k of ['drawImage', 'fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText']) {
    const real = CanvasRenderingContext2D.prototype[k];
    CanvasRenderingContext2D.prototype[k] = function (...a) {
      if (!window.__blind || !screens.has(this.canvas)) return real.apply(this, a);
    };
  }
});
const every = Math.round(60 / FPS);
let n = 0;
const wait = Number(env.MENU || 1.4);
let overFor = 0;
let begun = -1;
let ended = 0;
if (env.AFTER) await page.evaluate(() => (window.game.hooks.onWaveEvent = (kind, how) => (window.__how = `${kind} ${how}`)));
if (!env.WAVE) {
  // The title screen for a second, then the buttons a player would press.
  for (let i = 0; i < 60; i++) {
    await page.evaluate(() => window.__tick(1000 / 60));
    if (i % every === 0) await page.screenshot({ path: `${OUT}/f${String(n++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 82 });
  }
  if (env.OP)
    await page.evaluate(async (n) => {
      const { OPS } = await import('/src/campaign.ts');
      const d = window.metaMod.data;
      d.totals.runs = 9;
      d.mode = 'campaign';
      for (const op of OPS.slice(0, n - 1)) d.campaign[op.id] = 2;
    }, Number(env.OP));
  else if (env.MODE || env.MAP)
    await page.evaluate(({ mode, map }) => {
      const d = window.metaMod.data;
      Object.assign(d, { level: 12, tutorial: 99, mode: mode || 'endless', map: map || 'lot' });
      d.totals.runs = 9;
    }, { mode: env.MODE, map: env.MAP });
  await page.evaluate(() => document.getElementById('play').click());
  if (env.OP) await page.evaluate((n) => document.querySelectorAll('.ms-map.op')[n - 1].click(), Number(env.OP));
}
for (let i = 0; i < (SECS + SKIP) * 60; i += every) {
  const over = await page.evaluate(
    ({ every, wait }) => {
      for (let k = 0; k < every; k++) {
        window.__blind = k < every - 1;
        window.__drive(1 / 60, wait);
        window.__tick(1000 / 60);
      }
      const modes = document.getElementById('modes');
      if (!modes.classList.contains('hidden')) document.getElementById('start').click();
      return window.bot.open() === 'over';
    },
    { every, wait },
  );
  if (env.AFTER) {
    const on = await page.evaluate(() => !!window.game.event);
    if (on && begun < 0) begun = i;
    if (on) ended = i;
    else if (begun >= 0 && i - ended > Number(env.AFTER) * 60) break;
    if (begun < 0) continue;
  }
  if (i >= SKIP * 60) await page.screenshot({ path: `${OUT}/f${String(n++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 82 });
  // A few seconds of the end screen are enough.
  if (over && (overFor += every / 60) > 6) break;
}
if (env.AFTER) console.log(await page.evaluate(() => window.__how));
console.log(`${n} pictures in ${OUT}, wave ${await page.evaluate(() => window.game.wave)}`);
console.log(JSON.stringify(await page.evaluate(() => window.__log)));
console.log(errors.length ? 'ERRORS ' + errors.slice(0, 3).join(' | ') : 'no page errors');
await browser.close();
await server.close();
