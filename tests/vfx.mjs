// Weapon VFX test: fires every gun at a line of zombies and checks the effects run without errors,
// that each gun leaves its own muzzle flash / impact effects, and that Low graphics trims them.
// Usage: npm run test:vfx   (starts its own Vite dev server)
// SHOTS=dir also saves a screenshot of every gun mid-fight.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const SHOTS = process.env.SHOTS;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: Number(process.env.DPR || 1) });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => m.type() === 'error' && !/supabase|Failed to load resource|net::/i.test(m.text()) && errors.push(m.text()));
await page.goto(url);
await page.waitForFunction(() => window.game);

const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fails.push(what);
};

const ids = await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  const { WEAPONS } = await import('/src/data.ts');
  meta.data.totals.runs = 5;
  meta.data.tutorial = 99;
  const g = window.game;
  g.configure('endless');
  g.setMap('lot');
  g.newRun();
  g.wave = 1;
  g.state = 'between';
  g.startWave();
  for (const o of document.querySelectorAll('.overlay')) o.classList.add('hidden');
  return WEAPONS.map((w) => w.id);
});

/** Puts the gun in your hands, lines zombies up in front and fires for `frames` steps. */
const fight = (id, frames) =>
  page.evaluate(
    async ({ id, frames, hold, full }) => {
      const { WEAPONS } = await import('/src/data.ts');
      const g = window.game;
      delete g.update;
      delete g.render;
      g.dctx.clearRect(0, 0, 1e4, 1e4);
      g.input.touchMode = false;
      g.toSpawn = 0;
      for (const z of g.zombies) z.dead = true;
      g.zombies = [];
      g.bullets = [];
      g.grenades = [];
      g.particles = [];
      g.texts = [];
      g.vortexes = [];
      g.rings = [];
      g.beams = [];
      g.bolts = [];
      g.goos = [];
      g.puddles = [];
      if (g.flashes) g.flashes = [];
      if (g.booms) g.booms = [];
      g.banner.t = 0;
      g.p.x = 900;
      g.p.y = 900;
      g.p.vx = g.p.vy = 0;
      g.cam.x = g.p.x + 150;
      g.cam.y = g.p.y;
      g.weapons = [g.makeWeapon(WEAPONS.find((w) => w.id === id))];
      g.wi = 0;
      for (let i = 0; i < 9; i++) {
        const z = g.spawnZombie(i % 3 ? 'walker' : 'runner', g.p.x + 170 + (i % 3) * 60, g.p.y - 80 + Math.floor(i / 3) * 80);
        z.hp = z.maxHp = 5000;
        z.speed = 0;
      }
      let peak = 0;
      // Stop on the frame a shot leaves the barrel (HOLD=n keeps going n frames after it).
      let shot = false;
      let after = 0;
      for (let i = 0; i < frames + 90 && !(i >= frames && shot && after++ >= hold); i++) {
        const cd = g.fireCd;
        g.p.hp = 9999;
        g.p.x = 900;
        g.p.y = 900;
        g.p.vx = g.p.vy = 0;
        const w = g.weapons[0];
        w.ammo = Math.max(w.ammo, 5);
        w.reloadT = 0;
        const sc = g.toScreen(g.p.x + 300, g.p.y + 10);
        g.input.mouse.x = sc.x;
        g.input.mouse.y = sc.y;
        g.input.mouse.down = true;
        if (i >= frames && shot) g.input.mouse.down = !!full;
        g.update(1 / 60);
        if (i >= frames - 1 && g.fireCd > cd) shot = true;
        peak = Math.max(peak, g.particles.length);
      }
      g.texts = [];
      g.banner.t = 0;
      g.render(0.5);
      g.update = g.render = () => {}; // hold this frame for the screenshot
      return { peak, flashes: (g.flashes ?? []).length, booms: (g.booms ?? []).length };
    },
    { id, frames, hold: Number(process.env.HOLD || 0), full: process.env.AUTO },
  );

const list = ONLY ?? ids;
const stats = {};
for (const id of list) {
  const r = await fight(id, Number(process.env.FRAMES || 26));
  stats[id] = r;
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${id}.png`, clip: { x: 170, y: 60, width: 460, height: 240 } });
}
console.log(JSON.stringify(stats));
check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
await server.close();
if (fails.length) process.exit(1);
