// Does every gun hit what it is pointed at? From right on top of you to the far end of its range, in the open and
// with the enemy squeezed between you and a wall, aimed at with a thumb. And does every gun fire as often as
// its card says, on a slow phone as on a new one, so that every upgrade counts?
// Usage: npm run test:guns   (ONLY=smg,rifle for some guns)
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { thumb } from './aim.mjs';

const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
await page.addInitScript(thumb);
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.ui);

const rows = await page.evaluate(async (only) => {
  const { WEAPONS } = await import('/src/data.ts');
  const { WORLD_W, WORLD_H } = await import('/src/maps.ts');
  const g = window.game;
  window.requestAnimationFrame = () => 0;
  g.sfx.play = g.sfx.loop = () => {};
  const rows = [];
  for (const def of WEAPONS.filter((w) => !only || only.includes(w.id))) {
    const row = { gun: def.id, got: {} };
    // How far from your middle to its middle, and whether a wall is right behind it.
    for (const [name, far, wall] of [['on top', 5, false], ['touching', 20, false], ['close', 45, false], ['mid', 150, false], ['wall', 4, true], ['corner', 6, true]]) {
      if (name === 'mid' && def.speed && def.speed * def.life * 0.8 < far) continue;
      // A black hole is meant to go over the heads of those, and pull them off you.
      if (def.vortex && far < 40 && !wall) continue;
      g.configure('endless');
      g.setMap('lot');
      g.newRun();
      g.wave = 5;
      g.startWave();
      g.toSpawn = 0;
      const at = { x: WORLD_W / 2, y: WORLD_H / 2 };
      const box = { x: at.x + 16, y: at.y - 60, w: 40, h: 120 };
      const low = { x: at.x - 60, y: at.y + 16, w: 120, h: 40 };
      g.map = { ...g.map, walls: !wall ? [] : name === 'corner' ? [box, low] : [box] };
      g.barrels = [];
      Object.assign(g.p, at, { angle: 0, vx: 0, vy: 0 });
      g.weapons = [{ def, level: 1, ammo: def.mag, reloadT: 0 }];
      g.wi = 0;
      g.zombies.length = 0;
      const z = g.spawnZombie('walker', at.x, at.y);
      const a = name === 'corner' ? Math.PI / 4 : 0;
      z.maxHp = z.hp = 1e6;
      let fired = 0;
      for (let t = 0; t < 4; t += 1 / 60) {
        Object.assign(g.p, at, { vx: 0, vy: 0, hp: 9999 });
        Object.assign(g.cam, at);
        Object.assign(z, { x: at.x + Math.cos(a) * far, y: at.y + Math.sin(a) * far, kx: 0, ky: 0, speed: 0, attackCd: 9, charm: 0, slow: 0, frozenT: 0, stun: 0.1 });
        g.toSpawn = 1; // the wave goes on
        g.spawnT = 9;
        g.input.touchMode = true;
        window.aimAt(z);
        g.state = 'playing';
        const before = g.weapons[0].ammo;
        g.update(1 / 60);
        if (g.weapons[0].ammo < before) fired += before - g.weapons[0].ammo;
      }
      row.got[name] = Math.round(((1e6 - z.hp) / Math.max(1, fired * def.damage * def.pellets)) * 100);
      row.fired = fired;
    }
    rows.push(row);
  }
  return rows;
}, process.env.ONLY?.split(',') ?? null);

const fails = [];
const names = ['on top', 'touching', 'close', 'mid', 'wall', 'corner'];
console.log(`${'% of a shot that lands'.padEnd(24)}${names.map((n) => n.padStart(10)).join('')}`);
for (const r of rows) {
  const bad = names.filter((n) => r.got[n] !== undefined && r.got[n] < 60);
  console.log(`${bad.length ? 'FAIL' : 'ok  '} ${r.gun.padEnd(19)}${names.map((n) => String(r.got[n] ?? '-').padStart(10)).join('')}`);
  if (bad.length) fails.push(r.gun);
}
// As many rounds a second as the card says, whatever the phone draws, and no step of an upgrade is for nothing.
const rates = await page.evaluate(async (only) => {
  const { WEAPONS } = await import('/src/data.ts');
  const { tuneWeapon } = await import('/src/upgrades.ts');
  const g = window.game;
  const rounds = (def, { level = 1, trigger = 0, fps = 60 } = {}) => {
    g.configure('endless');
    g.setMap('lot');
    g.newRun();
    g.stats.fireRate = 1 + 0.2 * trigger;
    g.weapons = [{ def, level, ammo: def.mag, reloadT: 0 }];
    g.wi = 0;
    g.spin = 1;
    g.fireCd = 0;
    const at = { x: g.p.x, y: g.p.y, vx: 0, vy: 0 };
    const secs = Math.max(6, 60 / def.fireRate);
    let used = 0;
    for (let i = 0; i < secs * fps; i++) {
      Object.assign(g.p, at);
      g.input.touchMode = false;
      g.input.aim = null;
      g.input.mouse.down = true;
      const w = g.weapons[0];
      w.ammo = 999;
      g.updatePlayer(1 / fps);
      used += 999 - w.ammo;
      g.bullets.length = g.particles.length = g.beams.length = 0;
    }
    return used / secs;
  };
  return WEAPONS.filter((w) => !w.charge && (!only || only.includes(w.id))).map((def) => {
    const steps = [
      [0, 1, 2, 3, 4, 5].map((n) => rounds(tuneWeapon(def, [0, n, 0, 0, 0]))),
      [1, 2, 3, 4, 5, 6, 7, 8].map((level) => rounds(def, { level })),
      [0, 1, 2, 3, 4, 5].map((trigger) => rounds(def, { trigger })),
    ];
    return { gun: def.id, says: def.fireRate, fired: [20, 30, 60, 120].map((fps) => rounds(def, { fps })), idle: steps.map((l) => l.filter((n, i) => i && n <= l[i - 1] * 1.005).length) };
  });
}, process.env.ONLY?.split(',') ?? null);
for (const r of rates) {
  const off = Math.max(...r.fired.map((n) => Math.abs(n / r.says - 1)));
  const ok = off < 0.05 && !r.idle.some((n) => n);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.gun.padEnd(13)} says ${r.says} a second, fires ${r.fired.map((n) => n.toFixed(1)).join(', ')} at 20, 30, 60 and 120 pictures; steps for nothing: ${r.idle.join(', ')}`);
  if (!ok) fails.push(`${r.gun} rate`);
}
// With your back in a corner and a dozen of them on you: nobody gets inside you, where the aim spins, and you shoot your way out.
const last = await page.evaluate(async () => {
  const { WEAPONS } = await import('/src/data.ts');
  const g = window.game;
  g.configure('endless');
  g.setMap('lab');
  g.newRun();
  g.wave = 3;
  g.startWave();
  g.zombies.length = 0;
  const def = WEAPONS.find((w) => w.id === 'autoshotgun');
  g.weapons = [{ def, level: 1, ammo: def.mag, reloadT: 0 }];
  g.wi = 0;
  Object.assign(g.p, { x: 1324, y: 954, vx: 0, vy: 0 });
  for (let i = 0; i < 12; i++) g.spawnZombie('walker', 1290 - (i % 4) * 30, 940 - Math.floor(i / 4) * 30);
  let inside = 0;
  for (let i = 0; i < 60 * 6; i++) {
    Object.assign(g.cam, { x: g.p.x, y: g.p.y });
    g.toSpawn = 1;
    g.spawnT = 9;
    g.xp = 0;
    g.input.touchMode = true;
    g.input.move = null;
    window.aimAt(window.nearest());
    if (g.state === 'playing') g.update(1 / 60);
    if (g.zombies.some((z) => !z.dead && Math.hypot(z.x - g.p.x, z.y - g.p.y) < 10)) inside++;
  }
  return { hp: Math.round(g.p.hp), left: g.zombies.filter((z) => !z.dead).length, inside };
});
const out = last.hp > 0 && !last.left && last.inside < 6;
console.log(`${out ? 'ok  ' : 'FAIL'} cornered by twelve: ${last.left} left, ${last.hp} health, someone inside you for ${last.inside} frames`);
if (!out) fails.push('corner');
console.log(errors.length ? `FAIL page errors ${errors.slice(0, 2).join(' | ')}` : 'ok   no page errors');
await browser.close();
await server.close();
process.exitCode = fails.length || errors.length ? 1 : 0;
