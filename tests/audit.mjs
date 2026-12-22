// Visual audit: plays at phone size and screenshots every map, every boss, a 10-wave run and a
// 100-zombie horde, and times frames with that horde. Used for before/after comparisons.
// Usage: SHOTS=dir node tests/audit.mjs   (PARTS=play,maps,bosses,perf to pick)
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const SHOTS = process.env.SHOTS || '/tmp/audit';
const PARTS = (process.env.PARTS || 'play,maps,bosses,perf').split(',');
mkdirSync(SHOTS, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: Number(process.env.DPR || 2) });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => m.type() === 'error' && !/supabase|Failed to load resource|net::/i.test(m.text()) && errors.push(m.text()));
// LOOK=classic draws the painted zombies, QUALITY=low the low graphics setting.
await page.addInitScript(({ look, quality }) => {
  if (look) localStorage.setItem('horde-enemystyle', look);
  if (quality) localStorage.setItem('horde-settings', JSON.stringify({ quality }));
}, { look: process.env.LOOK, quality: process.env.QUALITY });
await page.goto(url);
await page.waitForFunction(() => window.game);
await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  meta.data.totals.runs = 5;
  meta.data.tutorial = 99;
  window.__setup = (map, wave) => {
    const g = window.game;
    g.configure('endless');
    g.setMap(map);
    g.newRun();
    g.gameOver = () => (g.p.hp = g.stats.maxHp); // the bot can't die
    g.wave = wave - 1;
    g.state = 'between';
    g.startWave();
    document.getElementById('breather').classList.add('hidden');
    for (const o of document.querySelectorAll('.overlay')) o.classList.add('hidden');
  };
  // A god-mode bot: aims at the nearest zombie, strafes a little, finishes stragglers after `finish` s.
  window.__play = (s, opts = {}) => {
    const g = window.game;
    g.input.touchMode = false;
    let waveT = 0;
    for (let i = 0; i < s * 60; i++) {
      g.p.hp = g.stats.maxHp;
      if (g.state === 'between') {
        if (opts.stopAt && g.wave >= opts.stopAt) break;
        g.startWave();
        document.getElementById('breather').classList.add('hidden');
        for (const o of document.querySelectorAll('.overlay')) o.classList.add('hidden');
        waveT = 0;
      }
      if (g.state === 'paused') {
        document.querySelector('#perk-cards .card')?.click();
        if (g.state === 'paused') g.state = 'playing';
        for (const o of document.querySelectorAll('.overlay')) o.classList.add('hidden');
      }
      waveT += 1 / 60;
      let best = null;
      let bd = Infinity;
      for (const z of g.zombies) {
        if (z.dead) continue;
        const d = (z.x - g.p.x) ** 2 + (z.y - g.p.y) ** 2;
        if (d < bd) (bd = d), (best = z);
      }
      g.input.mouse.down = !!best;
      if (best) {
        const sc = g.toScreen(best.x, best.y);
        g.input.mouse.x = sc.x;
        g.input.mouse.y = sc.y;
      }
      if (opts.finish && waveT > opts.finish && i % 30 === 0) for (const z of g.zombies) if (!z.dead && Math.random() < 0.5) g.damageZombie(z, 1e6, 0, false, 0, true);
      g.update(1 / 60);
    }
    g.input.touchMode = true;
    g.render(1 / 60);
    return { wave: g.wave, state: g.state, alive: g.zombies.filter((z) => !z.dead).length };
  };
});
const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
const log = (...a) => console.log(...a);

if (PARTS.includes('play')) {
  await page.evaluate(() => window.__setup('lot', 1));
  for (let w = 1; w <= 10; w++) {
    let r = await page.evaluate(() => window.__play(7, { finish: 99 }));
    await shot(`play-w${String(r.wave).padStart(2, '0')}`);
    r = await page.evaluate((w) => window.__play(60, { finish: 14, stopAt: w + 1 }), w);
    log('wave', w, JSON.stringify(r));
  }
}
const MAPS = ['lot', 'gas', 'subway', 'graveyard', 'refinery', 'outpost', 'lab'];
if (PARTS.includes('maps')) {
  for (const m of MAPS) {
    await page.evaluate((m) => window.__setup(m, 7), m);
    await page.evaluate(() => window.__play(9));
    await shot(`map-${m}`);
  }
}
if (PARTS.includes('bosses')) {
  const bosses = ['boss', 'brood', 'juggernaut', 'reaper', 'sludge', 'titan', 'zero'];
  const home = { reaper: 'graveyard', sludge: 'refinery', titan: 'outpost', zero: 'lab' };
  for (const b of bosses) {
    await page.evaluate(({ b, m }) => {
      window.__setup(m, 6);
      const g = window.game;
      g.toSpawn = 12;
      const z = g.spawnZombie(b, g.p.x + 260, g.p.y - 40);
      z.hp = z.maxHp = 1e7;
      window.__play(4);
    }, { b, m: home[b] ?? 'lot' });
    await shot(`boss-${b}`);
  }
}
if (PARTS.includes('perf')) {
  await page.evaluate(() => window.__setup('lot', 8));
  // WEAPON=minigun times the horde while that gun is firing.
  if (process.env.WEAPON)
    await page.evaluate(async (id) => {
      const { WEAPONS } = await import('/src/data.ts');
      const g = window.game;
      g.weapons = [g.makeWeapon(WEAPONS.find((w) => w.id === id))];
      g.weapons[0].ammo = 9999;
      g.wi = 0;
    }, process.env.WEAPON);
  const r = await page.evaluate(() => {
    const g = window.game;
    g.toSpawn = 0;
    for (let i = 0; i < 100; i++) {
      const a = (i / 100) * Math.PI * 2;
      const d = 220 + (i % 5) * 70;
      const z = g.spawnZombie(['walker', 'runner', 'walker', 'crawler', 'tank', 'spitter'][i % 6], g.p.x + Math.cos(a) * d, g.p.y + Math.sin(a) * d * 0.7);
      z.hp = z.maxHp = 1e6;
    }
    window.__play(1.5);
    const ctx = g.canvas.getContext('2d');
    const times = [];
    g.input.touchMode = false;
    for (let i = 0; i < 150; i++) {
      g.p.hp = g.stats.maxHp;
      const t0 = performance.now();
      g.update(1 / 60);
      g.render(1 / 60);
      ctx.getImageData(0, 0, 1, 1); // flush the canvas so draw cost is counted
      times.push(performance.now() - t0);
    }
    g.input.touchMode = true;
    g.render(1 / 60);
    times.sort((a, b) => a - b);
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    return { zombies: g.zombies.filter((z) => !z.dead).length, particles: g.particles.length, avg: +avg.toFixed(1), p95: +times[Math.floor(times.length * 0.95)].toFixed(1), canvas: `${g.canvas.width}x${g.canvas.height}` };
  });
  await shot('horde-100');
  log('perf', JSON.stringify(r));
}
log(errors.length ? 'ERRORS ' + errors.slice(0, 3).join(' | ') : 'no page errors');
await browser.close();
await server.close();
