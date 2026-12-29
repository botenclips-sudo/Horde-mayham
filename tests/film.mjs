// Films the game at phone size in exact time: every frame is 1/60 s of game time, menus and their CSS moves
// included, no matter how slow this machine is. A human-like bot (tests/bot.mjs) holds the stick.
//
// Usage: OUT=dir node tests/film.mjs
//   SECS=60      seconds of play to film, from the title screen on
//   FPS=6        pictures per second (60 / FPS must be whole)
//   SKIP=0       play this many seconds first without taking pictures
//   SKILL / SEED / MAP / MODE / W / H / DPR   as in the playtest; MAP and MODE film a player of level 12
//   RULE=giants  the weekly run with this rule (src/weekly.ts), on its map of the week or on MAP
//   OP=3         a story mission, as somebody who has won the ones before it; BRIEF=6 stays that long on its briefing,
//                WIN=5 wins it after so many seconds, whatever its goal says (what comes after it is filmed too)
//   ENDING=1     the end of the story, and nothing else
//   WAVE=8       start there instead of wave 1, with GUNS=smg:3,shotgun (gun:level) and PERKS=hollow:3,trigger:2
//   CAST=pack    who leads that wave (see src/casts.ts), or CAST=mixed for nobody; BOSS=reaper for a boss wave
//   PURE=1       with WAVE: no level-ups and no badges in between, only the fight; with OP: no badges
//   EVENT=gold   what happens in that wave (gold, supply, nest, dark, stampede, bounty)
//   AFTER=2      with EVENT: pictures only from its start to this many seconds after its end, and how it went
//   TITLE=8      stay this long on the title screen first (1 second otherwise)
//   SOUND=1      also writes sound.wav, everything you would hear from the first picture to the last
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { botScript } from './bot.mjs';

const env = process.env;
const OUT = env.OUT || '/tmp/film';
const FPS = Number(env.FPS || 6);
const SECS = Number(env.SECS || 60);
const SKIP = Number(env.SKIP || 0);
mkdirSync(OUT, { recursive: true });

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

/** Writes down what the game asks of its sound, instead of playing it. */
function listen() {
  const s = window.game.sfx;
  const heard = [[performance.now(), 'setMusic', [s.cue]]];
  for (const k of ['play', 'loop', 'say', 'setMusic', 'setPlace', 'slowMotion', 'hush']) s[k] = (...a) => void heard.push([performance.now(), k, structuredClone(a)]);
  window.__heard = heard;
}

/** Plays all of that again, exact to the frame, and returns it as a WAV file in base64. */
async function perform({ from, to }) {
  const { Sfx } = await import('/src/audio.ts');
  const RATE = 44100;
  const LEAD = 0.5;
  const ctx = new OfflineAudioContext(2, Math.ceil(RATE * ((to - from) / 1000 + LEAD)), RATE);
  const s = new Sfx();
  s.muted = false;
  s.unlock(ctx);
  s.bugs = window.game.sfx.bugs;
  await (await import('/src/sfx/kit.ts')).loadKit();
  await s.loadMusic();
  const heard = window.__heard.map(([t, k, a]) => [Math.max(0.01, (t - from) / 1000 + LEAD), k, a, t]);
  // The song and its cues from before the first picture count, one-off sounds from then don't.
  const first = heard.filter(([, k, , t]) => t < from && !['play', 'loop', 'say'].includes(k));
  const rest = heard.filter(([, , , t]) => t >= from);
  for (const [, k, a] of first) s[k](...a);
  let i = 0;
  const end = ctx.length / RATE - 0.01;
  for (let t = 1 / 60; t < end; t += 1 / 60)
    void ctx.suspend(t).then(() => {
      while (i < rest.length && rest[i][0] <= t + 0.004) {
        const [, k, a] = rest[i++];
        s[k](...a);
      }
      s.schedule();
      ctx.resume();
    });
  const buf = await ctx.startRendering();
  const skip = Math.round(LEAD * RATE);
  const n = buf.length - skip;
  const wav = new DataView(new ArrayBuffer(44 + n * 4));
  const word = (at, w) => [...w].forEach((c, k) => wav.setUint8(at + k, c.charCodeAt(0)));
  word(0, 'RIFF');
  wav.setUint32(4, 36 + n * 4, true);
  word(8, 'WAVEfmt ');
  wav.setUint32(16, 16, true);
  wav.setUint16(20, 1, true);
  wav.setUint16(22, 2, true);
  wav.setUint32(24, RATE, true);
  wav.setUint32(28, RATE * 4, true);
  wav.setUint16(32, 4, true);
  wav.setUint16(34, 16, true);
  word(36, 'data');
  wav.setUint32(40, n * 4, true);
  for (const c of [0, 1]) {
    const d = buf.getChannelData(c);
    for (let k = 0; k < n; k++) wav.setInt16(44 + k * 4 + c * 2, Math.max(-1, Math.min(1, d[skip + k])) * 32767, true);
  }
  const bytes = new Uint8Array(wav.buffer);
  let text = '';
  for (let k = 0; k < bytes.length; k += 0x8000) text += String.fromCharCode(...bytes.subarray(k, k + 0x8000));
  return btoa(text);
}

const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(env.W || 740), height: Number(env.H || 360) }, isMobile: true, hasTouch: true, deviceScaleFactor: Number(env.DPR || 1.5) });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => m.type() === 'error' && !/supabase|Failed to load resource|net::/i.test(m.text()) && errors.push(m.text()));
await page.addInitScript(clock);
await page.addInitScript(botScript, { seed: Number(env.SEED || 1), skill: env.SKILL || 'average', running: true });
await page.goto(`${server.resolvedUrls.local[0]}${env.RULE ? `?rule=${env.RULE}` : ''}`);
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
      B.fresh();
    }
    if (menu && menu !== 'breather') {
      menuT += dt;
      g.input.move = g.input.aim = null;
      if (menu !== 'over' && menuT > wait) {
        menuT = 0;
        B.answer();
      }
      return;
    }
    menuT = 0;
    // Touching the stick on the way down would skip it.
    if (!g.live || g.drop.phase === 'heli') return;
    g.input.touchMode = true;
    think -= dt;
    if (think <= 0) {
      think = B.S.react * (0.7 + B.rnd() * 0.6);
      B.decide();
    }
    const d = B.dir;
    g.input.move = d.x || d.y ? { id: 1, ox: 110, oy: g.h * 0.72, x: 110 + d.x * 46, y: g.h * 0.72 + d.y * 46 } : null;
    const a = B.aim(dt);
    const [x, y] = [g.w * 0.66, g.h * 0.72];
    g.input.aim = a === null ? null : { id: 2, ox: x, oy: y, x: x + Math.cos(a) * 46, y: y + Math.sin(a) * 46 };
  };
});
if (env.WAVE)
  await page.evaluate(
    async ({ wave, map, mode, guns, perks, event, cast, boss, pure }) => {
      const { PERKS } = await import('/src/data.ts');
      const { castById } = await import('/src/casts.ts');
      const g = window.game;
      window.metaMod.data.totals.runs = 9;
      window.metaMod.data.tutorial = 99;
      g.configure(mode || 'endless');
      if (map || !g.rule) g.setMap(map || 'lot');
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
      if (pure) {
        g.xpNeed = () => Infinity;
        window.metaMod.data.badges = (await import('/src/achievements.ts')).BADGES.map((b) => b.id);
      }
      window.ui.show(null);
      g.wave = wave - 1;
      g.state = 'between';
      if (cast) g.casts.set(wave, castById(cast, wave));
      if (boss) g.bosses.set(wave, boss);
      g.startWave();
      if (event) g.nextUp = event;
    },
    { wave: Number(env.WAVE), map: env.MAP, mode: env.RULE ? 'weekly' : env.MODE, guns: env.GUNS, perks: env.PERKS, event: env.EVENT, cast: env.CAST, boss: env.BOSS, pure: !!env.PURE },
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
if (env.SOUND) await page.evaluate(listen);
const every = Math.round(60 / FPS);
let n = 0;
let from = null;
let to = 0;
const picture = async () => {
  await page.screenshot({ path: `${OUT}/f${String(n++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 82 });
  if (!env.SOUND) return;
  to = await page.evaluate(() => performance.now());
  from ??= to;
};
const wait = Number(env.MENU || 1.4);
let overFor = 0;
let begun = -1;
let ended = 0;
if (env.AFTER) await page.evaluate(() => (window.game.hooks.onWaveEvent = (kind, how) => (window.__how = `${kind} ${how}`)));
const watch = async (secs) => {
  for (let i = 0; i < secs * 60; i++) {
    await page.evaluate(() => window.__tick(1000 / 60));
    if (i % every === 0) await picture();
  }
};
if (env.ENDING) {
  await page.evaluate(async () => {
    const { OPS } = await import('/src/campaign.ts');
    const d = window.metaMod.data;
    Object.assign(d, { level: 12, tutorial: 99, mode: 'campaign' });
    d.totals = { runs: 41, kills: 18234, bosses: 57 };
    OPS.forEach((op, i) => (d.campaign[op.id] = i % 3 ? 3 : 2));
    window.ui.openModes();
  });
  // That page has asked for its pictures.
  await page.waitForTimeout(3000);
  await page.evaluate(() => document.querySelector('.ms-end').click());
} else if (!env.WAVE) {
  // The title screen first, then the buttons a player would press.
  await watch(Number(env.TITLE || 1));
  if (env.OP)
    await page.evaluate(
      async ([n, pure]) => {
        const { OPS } = await import('/src/campaign.ts');
        const d = window.metaMod.data;
        Object.assign(d.totals, { runs: 41, kills: 18234, bosses: 57 });
        Object.assign(d, { level: 12, tutorial: 99, mode: 'campaign' });
        for (const op of OPS.slice(0, n - 1)) d.campaign[op.id] = 2;
        if (pure) d.badges = (await import('/src/achievements.ts')).BADGES.map((b) => b.id);
      },
      [Number(env.OP), !!env.PURE],
    );
  else if (env.MODE || env.MAP)
    await page.evaluate(({ mode, map }) => {
      const d = window.metaMod.data;
      Object.assign(d, { level: 12, tutorial: 99, mode: mode || 'endless', map: map || 'lot' });
      d.totals.runs = 9;
    }, { mode: env.MODE, map: env.MAP });
  await page.evaluate(() => document.getElementById('play').click());
  if (env.OP) await page.evaluate((n) => document.querySelectorAll('.ms-map.op')[n - 1].click(), Number(env.OP));
  if (env.BRIEF) await watch(Number(env.BRIEF));
}
for (let i = 0; i < (SECS + SKIP) * 60; i += every) {
  const over = await page.evaluate(
    ({ every, wait, win }) => {
      if (win && window.game.live && !window.game.opS.done) window.game.winOp();
      for (let k = 0; k < every; k++) {
        // Behind a menu the game draws only now and then, and not always in the step that gets its picture taken.
        window.__blind = k < every - 1 && window.game.live;
        window.__drive(1 / 60, wait);
        window.__tick(1000 / 60);
      }
      const modes = document.getElementById('modes');
      if (!modes.classList.contains('hidden')) document.getElementById('start').click();
      return window.bot.open() === 'over';
    },
    { every, wait, win: env.WIN && i >= env.WIN * 60 },
  );
  if (env.AFTER) {
    const on = await page.evaluate(() => !!window.game.event);
    if (on && begun < 0) begun = i;
    if (on) ended = i;
    else if (begun >= 0 && i - ended > Number(env.AFTER) * 60) break;
    if (begun < 0) continue;
  }
  if (i >= SKIP * 60) await picture();
  // A few seconds of the end screen are enough.
  if (over && (overFor += every / 60) > 6) break;
}
if (env.AFTER) console.log(await page.evaluate(() => window.__how));
if (env.SOUND && n) writeFileSync(`${OUT}/sound.wav`, Buffer.from(await page.evaluate(perform, { from, to: to + 1000 / FPS }), 'base64'));
console.log(`${n} pictures in ${OUT}, wave ${await page.evaluate(() => window.game.wave)}`);
console.log(JSON.stringify(await page.evaluate(() => window.__log)));
console.log(errors.length ? 'ERRORS ' + errors.slice(0, 3).join(' | ') : 'no page errors');
await browser.close();
await server.close();
