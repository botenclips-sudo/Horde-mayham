// Pictures of the seven maps for the mission screen: a real fight in the real game, without the HUD.
// Usage: node art/maps/shots.mjs <out dir> [map...]      then: python art/maps/pack.py <out dir> src/assets
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = process.env.ROOT || process.cwd();
const [out, ...only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

// Where the soldier stands, which way they shoot, how far the camera looks ahead, and what they carry.
// `wide`: the big picture on the mission screen. Landmark on the right, room for text on the left.
const SHOTS = {
  lot: { x: 1610, y: 860, a: -0.42, ahead: 120, gun: 'rifle', wide: { x: 1690, y: 800, a: -0.12 } },
  gas: { x: 760, y: 1010, a: -0.55, ahead: 120, gun: 'shotgun', wide: { x: 690, y: 960, a: 0.1 } },
  subway: { x: 930, y: 420, a: -0.32, ahead: 120, gun: 'minigun', wide: { x: 960, y: 340, a: 0.12 } },
  graveyard: { x: 960, y: 900, a: -0.5, ahead: 125, gun: 'crossbow', wide: { x: 930, y: 830, a: 0.08 } },
  refinery: { x: 640, y: 560, a: -2.55, ahead: 110, gun: 'flamer', wide: { x: 1560, y: 430, a: 0.12 } },
  outpost: { x: 610, y: 430, a: -2.5, ahead: 110, gun: 'autoshotgun', wide: { x: 1610, y: 390, a: 0.2 } },
  lab: { x: 960, y: 890, a: -0.55, ahead: 125, gun: 'plasma', wide: { x: 930, y: 830, a: -0.1 } },
};

// One browser page per map, three at a time.
const server = await createServer({ root, configFile: `${root}/vite.config.ts`, server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const todo = Object.keys(SHOTS).filter((m) => !only.length || only.includes(m));
async function shoot(map) {
  const page = await browser.newPage({ viewport: { width: 720, height: 405 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  page.on('pageerror', (e) => console.log('ERR', String(e)));
  await page.addInitScript(() => localStorage.setItem('horde-settings', JSON.stringify({ quality: 'high' })));
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.game);
  for (const base of [SHOTS[map], { ...SHOTS[map], ...SHOTS[map].wide, ahead: 45, file: '-wide' }]) {
    const s = { spread: base.file ? 0.95 : 2.1, file: '', ...base };
    await page.evaluate(async ({ map }) => {
      const { meta } = await import('/src/meta.ts');
      meta.data.totals.runs = 9;
      meta.data.tutorial = 99;
      const g = window.game;
      g.configure('endless');
      g.setMap(map);
      g.newRun();
      g.gameOver = () => (g.p.hp = g.stats.maxHp);
      for (const f of ['drawHud', 'drawTouchControls', 'drawMessages', 'drawObjectiveArrows', 'drawCoach', 'drawScreenFx', 'drawHitMarks']) g[f] = () => 0;
      g.wave = 6;
      g.state = 'between';
      g.startWave();
      for (const o of document.querySelectorAll('.overlay, #breather, #key-art')) o.classList.add('hidden');
      g.ctx.fillText = g.ctx.strokeText = () => 0;
    }, { map });
    await page.waitForFunction(() => window.game.world?.hd, null, { timeout: 20000 });
    await page.waitForTimeout(900);
    await page.evaluate(async ({ x, y, a, ahead, gun, spread }) => {
      const { WEAPONS } = await import('/src/data.ts');
      const g = window.game;
      let seed = 11;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const w = g.makeWeapon(WEAPONS.find((q) => q.id === gun));
      w.level = 3;
      w.ammo = g.weaponMag(w);
      g.weapons = [w];
      g.wi = 0;
      g.zombies.length = 0;
      const kinds = ['walker', 'runner', 'soldier', 'walker', 'spitter', 'tank', 'dog', 'walker', 'leaper', 'screamer', 'runner', 'necro'];
      let n = 0;
      for (let i = 0; i < 400 && n < 22; i++) {
        const b = a + (rnd() - 0.5) * spread, d = 130 + rnd() * 290;
        const zx = x + Math.cos(b) * d, zy = y + Math.sin(b) * d;
        if (zx < 70 || zy < 70 || zx > 2130 || zy > 1530 || g.pointInWall(zx, zy)) continue;
        if (g.zombies.some((q) => Math.hypot(q.x - zx, q.y - zy) < 46)) continue;
        const z = g.spawnZombie(kinds[n % kinds.length], zx, zy);
        if (!z) continue;
        z.face = Math.atan2(y - zy, x - zx);
        z.spawnT = 0;
        n++;
      }
      // A second of real shooting for the light, the gore and the smoke.
      g.input.touchMode = false;
      // It ends on a shot, with nobody biting: the soldier flashes white when hurt.
      for (let i = 0; i < 46 || (g.kick < 0.5 && i < 110); i++) {
        g.state = 'playing';
        g.p.hp = g.stats.maxHp;
        g.invT = 9;
        g.levelsQueued = 0;
        g.p.x = x;
        g.p.y = y;
        g.p.angle = a;
        g.cam.x = x + Math.cos(a) * ahead;
        g.cam.y = y + Math.sin(a) * ahead;
        const k = g.w / g.camW?.() || 1;
        g.input.mouse.x = innerWidth / 2 + (x + Math.cos(a) * 300 - g.cam.x) * k;
        g.input.mouse.y = innerHeight / 2 + (y + Math.sin(a) * 300 - g.cam.y) * k;
        g.input.mouse.down = true;
        g.hitstop = 0;
        g.slowT = 0;
        g.update(1 / 60);
      }
      g.p.x = x;
      g.p.y = y;
      g.p.angle = a;
      g.cam.x = x + Math.cos(a) * ahead;
      g.cam.y = y + Math.sin(a) * ahead;
      g.hurtFlash = 0;
      g.state = 'paused';
      if (g.banner) g.banner.t = 0;
      g.texts && (g.texts.length = 0);
      g.render(0);
      g.render(0);
    }, s);
    await page.screenshot({ path: `${out}/${map}${s.file}.png` });
    console.log(map + s.file);
  }
  await page.close();
}
await Promise.all([0, 1, 2].map(async () => {
  while (todo.length) await shoot(todo.shift());
}));
await browser.close();
await server.close();
