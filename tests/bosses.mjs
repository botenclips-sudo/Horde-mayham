// Boss rig test: spawns every Swarm boss, walks it, makes it wind up and strike, shoots its
// parts, and fails on JS errors, NaN poses or a rig that never draws.
// Usage: npm run test:bosses   (starts its own Vite dev server)
// SHOTS=dir also saves phone-sized frames of each boss (idle, windup, strike, hit).
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const SHOTS = process.env.SHOTS;
const ONLY = process.env.BOSSES?.split(',');
const FRAMES = Number(process.env.FRAMES ?? 0); // >0: also save an animation strip
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => m.type() === 'error' && !/supabase|Failed to load resource|net::/i.test(m.text()) && errors.push(m.text()));
await page.goto(url);
await page.waitForFunction(() => window.game);
// Screenshots show the game canvas only (the title menu overlay stays up when driving the game directly).
if (SHOTS) await page.addStyleTag({ content: '.overlay, .toast, #toasts { display: none !important; }' });

const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fails.push(what);
};

const kinds = ONLY ?? ['boss', 'brood', 'juggernaut', 'reaper', 'sludge', 'titan', 'zero'];
for (const kind of kinds) {
  await page.evaluate((kind) => {
    const g = window.game;
    g.configure('classic');
    g.setMap('lot');
    g.newRun();
    g.wave = 9;
    g.startWave();
    g.zombies.length = 0;
    const b = g.spawnZombie(kind, g.p.x + 330, g.p.y + 40);
    b.attackCd = 0;
    window.__boss = b;
    g.killCam = { x: g.p.x + 200, y: g.p.y + 20, t: 99 };
    if (g.banner) g.banner.t = 0;
    g.render(1 / 60);
  }, kind);
  // The parts load asynchronously.
  const ready = await page
    .waitForFunction(() => {
      window.game.render(1 / 60);
      return window.__boss.rigOn;
    }, null, { timeout: 8000, polling: 100 })
    .then(() => true)
    .catch(() => false);
  check(ready, `${kind}: rig loads and draws`);
  if (!ready) continue;

  /** Steps the game n frames (bot stands still, boss alive, extras cleared). */
  const run = (n, opts = {}) =>
    page.evaluate(
      ({ n, opts }) => {
        const g = window.game;
        const b = window.__boss;
        let nan = false;
        for (let i = 0; i < n; i++) {
          g.p.hp = 9999;
          for (const z of g.zombies) if (z !== b) z.dead = true;
          g.zombies = g.zombies.filter((z) => !z.dead || z === b);
          if (opts.windup && b.boss) {
            b.boss.state = 'windup';
            b.boss.t = 0.8;
          }
          if (opts.shoot && i % 3 === 0) {
            const a = Math.atan2(b.y - g.p.y, b.x - g.p.x) + (Math.random() - 0.5) * 0.4;
            g.damageZombie(b, 1, a, false, 0);
            b.hp = b.maxHp;
          }
          g.update(1 / 60);
          if (opts.hold) {
            b.x = opts.hold.x;
            b.y = opts.hold.y;
          }
          g.render(1 / 60);
          if (b.rig) for (const m of b.rig.world) if (m.some((v) => !Number.isFinite(v))) nan = true;
        }
        return { nan, alive: !b.dead, on: !!b.rigOn };
      },
      { n, opts },
    );
  const shot = async (name) => {
    if (!SHOTS) return;
    await page.evaluate(() => {
      const g = window.game;
      const b = window.__boss;
      g.killCam = { x: b.x, y: b.y, t: 99 };
      g.render(1 / 60);
    });
    await page.screenshot({ path: `${SHOTS}/${kind}-${name}.png` });
  };
  let r = await run(90);
  check(!r.nan && r.on, `${kind}: walks (no NaN pose)`);
  await shot('1-walk');
  r = await run(20, { windup: true });
  await shot('2-windup');
  r = await run(4);
  await shot('3-strike');
  r = await run(40);
  check(!r.nan, `${kind}: windup + strike`);
  r = await run(12, { shoot: true });
  check(!r.nan && r.alive, `${kind}: takes per-part hits`);
  await shot('4-hit');
  if (FRAMES) {
    // An animation strip: walk, wind up, strike, while being shot.
    const pos = await page.evaluate(() => ({ x: window.__boss.x, y: window.__boss.y }));
    for (let f = 0; f < FRAMES; f++) {
      const phase = f < FRAMES * 0.35 ? {} : f < FRAMES * 0.6 ? { windup: true } : { shoot: true };
      await run(3, phase);
      await page.evaluate(() => {
        const g = window.game;
        g.killCam = { x: window.__boss.x, y: window.__boss.y, t: 99 };
        g.render(1 / 60);
      });
      await page.screenshot({ path: `${SHOTS}/${kind}-anim-${String(f).padStart(3, '0')}.png` });
    }
    void pos;
  }
}
check(errors.length === 0, `no JS errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
await server.close();
if (fails.length) {
  console.log(`\n${fails.length} check(s) failed`);
  process.exit(1);
}
console.log('\nall boss rig checks passed');
