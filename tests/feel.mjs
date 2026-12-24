// Feel pass test: the cleaner touch controls (two thumb buttons, weapon plate = swap, auto-reload)
// and the vibration setting. Usage: npm run test:feel. SHOTS=dir saves phone-sized screenshots.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => m.type() === 'error' && !/supabase|Failed to load resource|net::/i.test(m.text()) && errors.push(m.text()));
await page.addInitScript(() => {
  window.__buzz = 0;
  navigator.vibrate = () => (window.__buzz++, true);
});
await page.goto(url);
await page.waitForFunction(() => window.ui);

const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fails.push(what);
};

// A touch player mid-wave with two guns.
await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  const { WEAPONS } = await import('/src/data.ts');
  meta.data.totals.runs = 5;
  meta.data.tutorial = 99;
  const g = window.game;
  g.configure('endless');
  g.setMap('lot');
  g.newRun();
  // Wave 2: no Hot Drop loaner, just your own guns.
  g.wave = 1;
  g.state = 'between';
  g.startWave();
  g.input.touchMode = true;
  // In-game: no menu overlay over the canvas.
  for (const o of document.querySelectorAll('.overlay')) o.classList.add('hidden');
  g.weapons.push(g.makeWeapon(WEAPONS.find((w) => w.id === 'smg')));
  for (let i = 0; i < 30; i++) g.update(1 / 60);
  g.render(0.5);
});

// 1. Only DASH and NADE are drawn as thumb buttons; the weapon plate is a hidden swap zone.
let r = await page.evaluate(() => window.game.input.buttons.map((b) => ({ id: b.id, hidden: !!b.hidden, x: b.x, y: b.y })));
const drawn = r.filter((b) => !b.hidden && b.id !== 'pause').map((b) => b.id);
check(JSON.stringify(drawn) === '["dash","nade"]', `two thumb buttons (${drawn.join(', ')})`);
const plate = r.find((b) => b.hidden);
check(plate?.id === 'swap', `weapon plate is the swap zone (${plate?.id})`);
if (SHOTS) await page.screenshot({ path: `${SHOTS}/01-clean-controls.png` });

// 2. Tapping the plate swaps guns.
const wi0 = await page.evaluate(() => window.game.wi);
await page.touchscreen.tap(plate.x, plate.y);
r = await page.evaluate(() => {
  const g = window.game;
  for (let i = 0; i < 3; i++) g.update(1 / 60);
  return g.wi;
});
check(r !== wi0, `tap on the weapon plate swaps (${wi0} -> ${r})`);

// 3. Auto-reload: a part-empty mag tops up after a moment without shooting.
r = await page.evaluate(() => {
  const g = window.game;
  const w = g.weapons[g.wi];
  w.ammo = 1;
  g['idleFire'] = 0; // just stopped shooting
  g.input.aim = null;
  for (const z of g.zombies) z.dead = true;
  g.zombies = [];
  g.toSpawn = 99;
  g['spawnT'] = 99; // nobody walks in: auto-fire would spend the last bullet and reload for its own reasons
  let started = -1;
  for (let i = 0; i < 60 * 3 && started < 0; i++) {
    g.p.hp = 9999;
    g.update(1 / 60);
    if (w.reloadT > 0) started = i / 60;
  }
  return started;
});
check(r > 0.5 && r < 1.2, `auto-reload starts ${r.toFixed(2)}s after you stop shooting`);

// 4. Vibration: kills buzz on touch; the setting turns all of it off.
r = await page.evaluate(async () => {
  const { settings } = await import('/src/settings.ts');
  const g = window.game;
  const kill = () => {
    const z = g.spawnZombie('walker', g.p.x + 200, g.p.y);
    g.damageZombie(z, 1e6, 0, false, 0, true);
    for (let i = 0; i < 12; i++) g.update(1 / 60);
  };
  window.__buzz = 0;
  kill();
  const on = window.__buzz;
  settings.haptics = false;
  window.__buzz = 0;
  kill();
  const off = window.__buzz;
  settings.haptics = true;
  return { on, off };
});
check(r.on > 0 && r.off === 0, `vibration on kills, off with the setting (${JSON.stringify(r)})`);

// 5. A busy fight for the screenshot.
if (SHOTS) {
  await page.evaluate(() => {
    const g = window.game;
    g.toSpawn = 0;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      g.spawnZombie(i % 4 ? 'walker' : 'runner', g.p.x + Math.cos(a) * 260, g.p.y + Math.sin(a) * 200);
    }
    for (let i = 0; i < 50; i++) {
      g.p.hp = g.stats.maxHp;
      g.update(1 / 60);
    }
    g.render(0.5);
  });
  await page.screenshot({ path: `${SHOTS}/02-fight.png` });
}

// Poison pools: walking through one is free, standing in it is not.
r = await page.evaluate(() => {
  const g = window.game;
  const soak = (secs) => {
    g.p.hp = g.stats.maxHp;
    g.zombies = [];
    g.spits = [];
    g.toSpawn = 5; // the wave stays open, but nobody walks in
    g.spawnT = 99;
    g.invT = 0;
    g.dashT = 0;
    g.poolGrace = 0;
    g.puddles = [{ x: g.p.x, y: g.p.y, r: 60, life: 9, max: 9, kind: 'toxic' }];
    for (let t = 0; t < secs; t += 1 / 60) g.update(1 / 60);
    const lost = g.stats.maxHp - g.p.hp;
    g.puddles = [];
    return Math.round(lost * 10) / 10;
  };
  return { brush: soak(0.3), stand: soak(1.4) };
});
check(r.brush === 0 && r.stand > 5, `a pool burns only when you stay in it (0.3s: -${r.brush}, 1.4s: -${r.stand})`);

// Auto graphics: a phone that can't keep up gets fewer pixels, step by step; High never does.
r = await page.evaluate(async () => {
  const { settings } = await import('/src/settings.ts');
  const g = window.game;
  const was = settings.quality;
  const ratio = window.devicePixelRatio;
  const density = (v) => Object.defineProperty(window, 'devicePixelRatio', { value: v, configurable: true });
  density(3); // a phone screen
  const lag = (quality) => {
    settings.quality = quality;
    g.resize();
    g.state = 'playing';
    g.zombies = [];
    for (let i = 0; i < 30; i++) g.spawnZombie('walker', g.p.x + 300 + i, g.p.y);
    const seen = [g.dpr];
    for (let i = 0; i < 400; i++) {
      g.render(1 / 20);
      if (g.dpr !== seen.at(-1)) seen.push(g.dpr);
    }
    return seen;
  };
  const out = { auto: lag('auto'), high: lag('high') };
  settings.quality = was;
  density(ratio);
  g.liteZombies = false;
  g.zombies = [];
  g.resize();
  return out;
});
check(r.auto.at(-1) === 1 && r.auto.length >= 3 && r.auto.every((v, i) => !i || v < r.auto[i - 1]) && r.high.length === 1, `slow phones step down in resolution, High stays sharp (${JSON.stringify(r)})`);

check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
await server.close();
if (fails.length) {
  console.log(`FEEL FAILED (${fails.length})`);
  process.exit(1);
}
console.log('FEEL PASSED');
