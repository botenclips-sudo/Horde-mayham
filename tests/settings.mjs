// The Settings screen (src/settingsPage.ts): what you need in a fight fits on the first screen, every switch does what
// it says and is still set tomorrow, and "Bright flashes" off really is easier on the eyes.
// Usage: npm run test:settings. SHOTS=dir saves a picture.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { tap } from './tap.mjs';

const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const errors = [];
let bad = 0;
const check = (ok, what, more) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === undefined ? '' : `: ${JSON.stringify(more)}`}`);
  if (!ok) bad++;
};
const open = async (over = {}) => {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, ...over });
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  await page.goto(url);
  await page.waitForFunction(() => window.ui);
  await page.evaluate(async () => {
    window.settings = (await import('/src/settings.ts')).settings;
    window.settingsBtn = () => document.querySelector('#settings-btn').click();
  });
  return page;
};
const page = await open();

// 1. What you need in a fight is on the first screen, on any phone.
for (const [width, height] of [[844, 390], [740, 360], [667, 375]]) {
  await page.setViewportSize({ width, height });
  const fit = await page.evaluate(() => {
    window.settingsBtn();
    const cards = [...document.querySelectorAll('.sg-card')].slice(0, 3).map((c) => c.getBoundingClientRect());
    const wide = [...document.querySelectorAll('.set-body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length;
    // A name must never run under its buttons.
    const under = [...document.querySelectorAll('.sg-row')].filter((r) => {
      const b = r.querySelector('.sg-name b');
      if (!b || !r.lastElementChild) return false;
      const text = document.createRange();
      text.selectNodeContents(b);
      return text.getBoundingClientRect().right > (r.querySelector('.sg-pick, u, .sg-link, .set-range')?.getBoundingClientRect().left ?? 1e9) + 0.5;
    }).map((r) => r.textContent);
    const small = [...document.querySelectorAll('.sg-row button, .sg-row a, button.sg-row')].filter((b) => b.getBoundingClientRect().height < 43.5 || b.getBoundingClientRect().width < 43.5).map((b) => b.textContent);
    return { bottom: Math.round(Math.max(...cards.map((r) => r.bottom))), high: innerHeight, side: new Set(cards.map((r) => Math.round(r.top))).size, wide, under, small };
  });
  check(fit.bottom <= fit.high && fit.side === 1 && !fit.wide, `sound, picture and controls fit on one screen at ${width}x${height}`, fit);
  check(!fit.under.length && !fit.small.length, 'nothing overlaps, and everything is big enough for a thumb', fit);
}
await page.setViewportSize({ width: 844, height: 390 });
if (SHOTS) await page.waitForTimeout(400), await page.screenshot({ path: `${SHOTS}/settings.png` });

// 2. Every switch and choice does what it says, and is remembered.
const row = (name) => `.sg-row:has(.sg-name b:text-is("${name}"))`;
const SWITCHES = { Vibration: 'haptics', 'Radio voices': 'voices', 'Bright flashes': 'flashes', 'Screen shake': 'shake', 'Auto-fire': 'autoFire', 'Share play data': 'analytics' };
for (const name of Object.keys(SWITCHES)) await tap(page, row(name));
await tap(page, row('Speed meter'));
await tap(page, row('Color-blind mode'));
await tap(page, `${row('Quality')} button:text-is("Low")`);
await tap(page, `${row('Buttons')} button:text-is("L")`);
await tap(page, `${row('Aim with')} button:text-is("Left")`);
await tap(page, `${row('Enemies')} button:text-is("Classic")`);
await tap(page, row('Aim assist'));
await page.fill(`${row('Music')} input`, '30');
const now = () =>
  page.evaluate(async () => {
    const { settings } = await import('/src/settings.ts');
    const { swarmOn } = await import('/src/swarmArt.ts');
    return { ...settings, swarm: swarmOn(), assist: window.game.aimAssist };
  });
const WANT = { music: 30, sfx: 100, quality: 'low', shake: false, flashes: false, colorBlind: true, buttonSize: 'large', leftHanded: true, autoFire: false, haptics: false, voices: false, meter: true, analytics: false, swarm: false, assist: false };
const same = (a) => Object.entries(WANT).filter(([k, v]) => a[k] !== v).map(([k]) => `${k}: ${a[k]}`);
let got = await now();
check(!same(got).length, 'every switch and choice does what it says', same(got));
const shown = await page.evaluate(() => [...document.querySelectorAll('.sg-switch')].filter((b) => b.getAttribute('aria-checked') === 'true').map((b) => b.querySelector('b').textContent));
check(!shown.some((n) => n in SWITCHES || n === 'Aim assist') && shown.includes('Speed meter') && shown.includes('Color-blind mode'), 'and shows it', shown);
await page.reload();
await page.waitForFunction(() => window.ui);
got = await now();
check(!same(got).length, 'it is all still set the next time', same(got));

// 3. Back to how it was.
await page.evaluate(() => document.querySelector('#settings-btn').click());
await tap(page, '#set-reset');
got = await now();
const fresh = { music: 100, sfx: 100, quality: 'auto', shake: true, flashes: true, colorBlind: false, buttonSize: 'normal', leftHanded: false, autoFire: true, haptics: true, voices: true, meter: false, swarm: true, assist: true };
check(Object.entries(fresh).every(([k, v]) => got[k] === v) && got.analytics === false, 'reset puts everything back, except your choice not to share data', got);

// 4. Whoever asked their phone for less motion starts without flashes and shaking.
const calm = await open({ reducedMotion: 'reduce' });
const quiet = await calm.evaluate(() => [window.settings.flashes, window.settings.shake]);
check(quiet.join() === 'false,false', 'a phone set to less motion starts calm', quiet);
await calm.close();

// 5. The same blast, with and without bright flashes: how much brighter does its surroundings get?
await page.waitForTimeout(1500);
const blast = await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  const { settings } = await import('/src/settings.ts');
  meta.data.totals.runs = 9;
  meta.data.tutorial = 99;
  const g = window.game;
  g.configure('endless');
  g.setMap('lot');
  g.newRun();
  window.ui.show(null);
  g.state = 'playing';
  g.wave = 5;
  g.toSpawn = 40;
  g.spawnT = 99;
  g.zombies = [];
  g.drop.phase = 'done';
  g.stats.maxHp = g.p.hp = 9999;
  g.zoom = g.zoom || 1;
  const c = document.createElement('canvas');
  c.width = c.height = 40;
  const x = c.getContext('2d', { willReadFrequently: true });
  const main = document.querySelector('canvas#game');
  /** How bright it is around a spot of the world. */
  const light = (at) => {
    g.spawnT = 99;
    g.render(0);
    const k = (main.width / g.w) * g.zoom;
    const [cx, cy, r] = [main.width / 2 + (at.x - g.cam.x) * k, main.height / 2 + (at.y - g.cam.y) * k, 130 * k];
    x.drawImage(main, cx - r, cy - r, 2 * r, 2 * r, 0, 0, 40, 40);
    const d = x.getImageData(0, 0, 40, 40).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) n += (d[i] + d[i + 1] + d[i + 2]) / 3;
    return n / 1600;
  };
  const jump = (flashes) => {
    settings.flashes = flashes;
    for (let i = 0; i < 90; i++) g.update(1 / 60);
    const at = { x: g.p.x + 190, y: g.p.y };
    const before = light(at);
    g.explode(at.x, at.y, 0, 110, 0);
    g.update(1 / 60);
    return light(at) - before;
  };
  const out = { on: [], off: [] };
  for (let i = 0; i < 3; i++) out.on.push(jump(true)), out.off.push(jump(false));
  return { on: Math.round(Math.min(...out.on)), off: Math.round(Math.max(...out.off)) };
});
check(blast.on > 20 && blast.off < blast.on * 0.75, 'without bright flashes a blast lights up its surroundings much less', blast);

// 6. The speed meter counts pictures in a fight, never pauses, and is on the screen only when switched on.
const meter = await page.evaluate(async () => {
  const { speed } = await import('/src/speed.ts');
  const { settings } = await import('/src/settings.ts');
  const g = window.game;
  const run = (fps, s, fighting = true) => {
    for (let i = 0; i < fps * s; i++) speed.tick(1 / fps, fighting);
    return [speed.now, speed.low];
  };
  const text = () => {
    const seen = [];
    const { fillText } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.fillText = function (t, ...a) {
      seen.push(String(t));
      return fillText.call(this, t, ...a);
    };
    g.render(0);
    CanvasRenderingContext2D.prototype.fillText = fillText;
    return seen.some((t) => /FPS/.test(t));
  };
  speed.reset();
  const out = { steady: run(60, 3), slow: run(30, 1.1), again: run(60, 3), pause: run(1, 5, false), back: run(20, 0.5) };
  settings.meter = false;
  out.off = text();
  settings.meter = true;
  out.on = text();
  settings.meter = false;
  speed.reset();
  return out;
});
const near = (a, b) => Math.abs(a - b) <= 2;
check(near(meter.steady[1], 60) && near(meter.slow[1], 30) && near(meter.again[0], 60) && near(meter.again[1], 30) && near(meter.back[1], 30), 'the speed meter remembers the slowest moment of a fight, not the pauses', meter);
check(meter.on && !meter.off, 'and shows only when you want it', meter);

// 7. The home screen: only for a browser that can, only for somebody who has played, and never again after a no.
const phone = await open();
const install = await phone.evaluate(async () => {
  const { ui } = window;
  const { meta } = await import('/src/meta.ts');
  const button = document.querySelector('#install-btn');
  const shown = () => (ui.show('menu'), button.checkVisibility());
  const row = () => (window.settingsBtn(), [...document.querySelectorAll('.sg-link')].some((b) => b.textContent === 'Install'));
  let asked = 0;
  const offer = (outcome) => {
    const e = new Event('beforeinstallprompt', { cancelable: true });
    e.prompt = async () => void asked++;
    e.userChoice = Promise.resolve({ outcome });
    dispatchEvent(e);
    return e.defaultPrevented;
  };
  const out = { before: shown() || row() };
  out.quiet = offer('dismissed');
  out.rookie = shown();
  meta.data.totals.runs = 1;
  out.played = (offer('dismissed'), shown());
  const [a, b] = [button.getBoundingClientRect(), document.querySelector('.tt-logo').getBoundingClientRect()];
  out.clear = a.left > b.right && a.height >= 43.5;
  out.settings = row();
  ui.show('menu');
  button.click();
  await new Promise((ok) => setTimeout(ok, 50));
  out.no = [shown(), row(), asked];
  out.later = [(offer('accepted'), shown()), row()];
  document.querySelectorAll('.sg-link').forEach((l) => l.textContent === 'Install' && l.click());
  await new Promise((ok) => setTimeout(ok, 50));
  out.yes = [shown(), row(), asked];
  return out;
});
check(!install.before && install.quiet && !install.rookie, 'no word about installing before somebody has played', install);
check(install.played && install.clear && install.settings, 'then the title and the settings offer it', install);
check(String(install.no) === 'false,false,1' && String(install.later) === 'false,true', 'after a no only the settings still do', install);
check(String(install.yes) === 'false,false,2', 'and nobody does once it is installed', install);

if (errors.length) console.log('page errors', errors.slice(0, 5));
await browser.close();
await server.close();
console.log(bad || errors.length ? 'SETTINGS FAILED' : 'SETTINGS PASSED');
process.exit(bad || errors.length ? 1 : 0);
