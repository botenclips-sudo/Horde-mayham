// Hits and kills test: kills zombies with every gun and in every death style, on both enemy looks and on Low,
// and checks the bodies, numbers and caps. SHOTS=dir saves a sheet of all death styles at three moments.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fails.push(what);
};

for (const look of ['swarm', 'classic']) {
  const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  await page.addInitScript((l) => localStorage.setItem('horde-enemystyle', l), look);
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.game);
  await page.evaluate(async () => {
    const { meta } = await import('/src/meta.ts');
    meta.data.totals.runs = 5;
    meta.data.tutorial = 99;
    const g = window.game;
    g.configure('endless');
    g.setMap('lot');
    g.newRun();
    g.gameOver = () => {};
    g.wave = 1;
    g.state = 'between';
    g.startWave();
    for (const o of document.querySelectorAll('.overlay')) o.classList.add('hidden');
    window.__reset = () => {
      delete g.update;
      delete g.render;
      g.state = 'playing';
      g.toSpawn = 5;
      g.zombies = [];
      g.wrecks = [];
      g.particles = [];
      g.texts = [];
      g.rings = [];
      g.booms = [];
      g.flashes = [];
      g.pickups = [];
      g.powers = [];
      g.bullets = [];
      g.goos = [];
      g.grenades = [];
      g.news.clear();
      g.lights = [];
      g.banner.t = g.shout.t = 0;
      g.combo = 0;
      g.dctx.clearRect(0, 0, 1e4, 1e4);
      g.p.x = 900;
      g.p.y = 900;
      g.p.hp = 1e6;
      g.cam.x = 900;
      g.cam.y = 900;
      g.input.touchMode = false;
      g.input.mouse.down = false;
    };
    // Sprites load on first use.
    window.__reset();
    g.spawnZombie('walker', 960, 900);
    g.spawnZombie('tank', 960, 960);
    for (let i = 0; i < 20; i++) g.render(1 / 60);
  });
  // Wait for them, however busy this machine is: without a picture there is no body.
  await page.evaluate(async () => {
    const { swarmFrame, swarmOn } = await import('/src/swarmArt.ts');
    for (let i = 0; i < 100 && swarmOn() && !(swarmFrame('walker', 0, 0, 0) && swarmFrame('tank', 0, 0, 0)); i++) await new Promise((r) => setTimeout(r, 100));
  });
  await page.waitForTimeout(700);

  const styles = ['drop', 'throw', 'shred', 'blast', 'burn', 'freeze', 'slice', 'shock', 'acid', 'melt', 'void'];
  const ages = SHOTS ? [0.06, 0.22, 0.5] : [0.22];
  for (const age of ages) {
    const r = await page.evaluate(
      ({ styles, age }) => {
        window.__reset();
        const g = window.game;
        g.p.y = 1040;
        styles.forEach((how, i) => {
          for (const [k, kind] of ['walker', 'tank'].entries()) {
            const z = g.spawnZombie(kind, 640 + (i % 6) * 105 + (i > 5 ? 50 : 0), 790 + Math.floor(i / 6) * 190 + k * 80);
            z.face = Math.PI * 0.9;
            z.hp = 1;
            z.elite = undefined;
            g.how = how;
            g.damageZombie(z, 60, -0.4, i % 3 === 0, 100);
            g.how = undefined;
          }
        });
        const bodies = g.wrecks.map((w) => w.how);
        g.texts = [];
        g.hitstop = g.slowT = 0;
        g.pickups = [];
        g.zombies = [];
        for (let t = 0; t < age; t += 1 / 60) g.update(1 / 60);
        g.pickups = [];
        g.banner.t = g.shout.t = 0;
        g.cam.x = 900;
        g.cam.y = 900;
        g.render(0);
        g.update = g.render = () => {};
        return bodies;
      },
      { styles, age },
    );
    if (age === ages[0]) check(styles.every((s) => r.includes(s)), `${look}: every death style leaves its own body (${new Set(r).size} of ${styles.length})`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${look}-${age}.png` });
  }

  const n = await page.evaluate(async () => {
    window.__reset();
    const g = window.game;
    // Ten quick hits on one zombie make one number with the total, not ten.
    const z = g.spawnZombie('tank', 960, 900);
    z.hp = z.maxHp = 1e6;
    for (let i = 0; i < 10; i++) {
      g.damageZombie(z, 25, 0, false, 0);
      g.update(1 / 60);
    }
    const mine = g.texts.filter((t) => t.zid === z.id && t.life > 0);
    const plain = { count: mine.length, text: mine[0]?.text };
    g.damageZombie(z, 100, 0, true, 0);
    const crit = g.texts.find((t) => t.zid === z.id && t.life > 0);
    // A nuke-sized kill on a full horde stays inside the caps.
    const flood = (lite) => {
      window.__reset();
      g.liteZombies = lite;
      for (let i = 0; i < 100; i++) g.spawnZombie('walker', 700 + (i % 10) * 40, 720 + Math.floor(i / 10) * 40).hp = 1;
      for (const o of [...g.zombies]) g.damageZombie(o, 60, 0, false, 100);
      const r = { wrecks: g.wrecks.length, texts: g.texts.length };
      g.update(1 / 60);
      g.render(1 / 60);
      return { ...r, particles: g.particles.length };
    };
    return { plain, crit: crit && { text: crit.text, crit: crit.crit }, high: flood(false), low: flood(true) };
  });
  check(n.plain.count === 1 && n.plain.text === '250', `${look}: ten hits of 25 show one number (${n.plain.count}: ${n.plain.text})`);
  check(n.crit?.crit && n.crit.text === '350!', `${look}: a crit takes over the total (${n.crit?.text})`);
  check(n.high.wrecks <= 24 && n.high.texts <= 51 && n.high.particles <= 1100, `${look}: 100 kills at once stay capped (${JSON.stringify(n.high)})`);
  check(n.low.wrecks <= 8 && n.low.particles < n.high.particles, `${look}: Low draws less (${JSON.stringify(n.low)})`);
  check(errors.length === 0, `${look}: no page errors ${errors.slice(0, 2).join(' | ')}`);
  await page.close();
}
await browser.close();
await server.close();
process.exit(fails.length ? 1 : 0);
