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
await page.waitForFunction(() => window.ui);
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
  // Run away from it: it comes after you, and slows down once you have it in front of you again.
  const back = await page.evaluate(() => {
    const g = window.game;
    const b = window.__boss;
    const at = (x) => Object.assign(b, { x, y: 700, kx: 0, ky: 0 });
    g.killCam = { x: 0, y: 0, t: 0 };
    Object.assign(g.p, { x: 420, y: 700, vx: 0, vy: 0 });
    Object.assign(g.cam, { x: 420, y: 700 });
    at(1400);
    const speeds = [];
    for (let i = 0; i < 60 * 9; i++) {
      g.p.hp = 9999;
      for (const z of g.zombies) if (z !== b) z.dead = true;
      // On foot only: its charge is another matter.
      if (b.boss) Object.assign(b.boss, { state: 'walk', t: 9 });
      const x = b.x;
      const y = b.y;
      g.p.x = 420;
      g.p.y = 700;
      g.update(1 / 60);
      const near = Math.abs(b.x - g.cam.x) < g.w / 2 / g.zoom && Math.abs(b.y - g.cam.y) < g.h / 2 / g.zoom;
      speeds.push([near, Math.hypot(b.x - x, b.y - y) * 60]);
    }
    const top = Math.max(...speeds.filter((s) => !s[0]).map((s) => s[1]));
    const seen = speeds.filter((s) => s[0]).map((s) => s[1]);
    return { top: Math.round(top), first: speeds.findIndex((s) => s[0]) / 60, walk: Math.round(seen.at(-1) ?? 999), was: Math.round(b.speed) };
  });
  check(back.top > 150 && back.first > 0 && back.first < 6 && back.walk <= back.was * 1.5, `${kind}: comes after you (${back.top}/s, there after ${back.first.toFixed(1)} s, then ${back.walk}/s)`);
  if (kind === 'juggernaut') {
    // Armor in front, a furnace in its back. Step aside when it charges: it stands there gasping, with its back to you.
    const open = await page.evaluate(() => {
      const g = window.game;
      const b = window.__boss;
      const hit = (from) => {
        b.hp = b.maxHp;
        g.damageZombie(b, 10, Math.atan2(b.y - from.y, b.x - from.x), false, 0, true);
        return b.maxHp - b.hp;
      };
      const step = () => {
        g.p.hp = 9999;
        for (const z of g.zombies) if (z !== b) z.dead = true;
        g.update(1 / 60);
        g.render(1 / 60);
      };
      const charge = () => {
        Object.assign(b, { kx: 0, ky: 0, stun: 0 });
        Object.assign(b.boss, { state: 'windup', t: 0.8 });
        Object.assign(b.jug, { slam: 9, windup: 0, spent: 0 });
        while (b.boss.state === 'windup') step();
      };
      Object.assign(b, { x: 1000, y: 700 });
      Object.assign(g.p, { x: 800, y: 700, vx: 0, vy: 0 });
      charge();
      const front = hit(g.p);
      g.p.y -= 110;
      while (b.boss.state === 'charge') step();
      const past = Math.hypot(b.x - g.p.x, b.y - g.p.y);
      let still = 0;
      const back = [];
      while (b.jug.spent > 0 && still < 600) {
        const [x, y] = [b.x, b.y];
        step();
        if (Math.hypot(b.x - x, b.y - y) < 0.5) still++;
        if (still % 30 === 15) back.push(hit(g.p));
      }
      // Into the outer wall, head first.
      Object.assign(b, { x: 230, y: 700 });
      Object.assign(g.p, { x: 70, y: 700 });
      charge();
      g.p.y -= 110;
      while (b.boss.state === 'charge') step();
      return { front, back, still: still / 60, past, stun: b.stun ?? 0 };
    });
    check(open.still > 1.5 && open.past < 260, `${kind}: stands there gasping after a charge (${open.still.toFixed(1)} s, ${Math.round(open.past)} away)`);
    check(open.front < 5 && open.back.every((v) => v > 14), `${kind}: armor in front (${open.front.toFixed(1)} of 10), and you are looking at its weak spot (${open.back.map((v) => v.toFixed(0)).join(' ')})`);
    check(open.stun > 1, `${kind}: sees stars when it charges into a wall (${open.stun.toFixed(1)} s)`);
  }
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
// The show around the fight: the entrance holds the game, health marks change the boss, and it comes apart.
const show = await page.evaluate(async (kinds) => {
  const g = window.game;
  const out = {};
  const step = (n) => {
    for (let i = 0; i < n; i++) {
      g.p.hp = 9999;
      g.update(1 / 60);
      g.render(1 / 60);
    }
  };
  g.killCam.t = 0;
  for (const kind of kinds) {
    const bossOf = g.bossOf;
    g.bossOf = () => kind;
    g.configure('classic');
    g.setMap('lot');
    g.newRun();
    g.wave = 9;
    g.startWave();
    const b = g.zombies.find((z) => z.def.kind === kind);
    const at = [b.x, b.y, g.p.x, g.p.y, g.toSpawn, g.runTime].join();
    const began = !!g.entrance;
    step(60);
    const held = !!g.entrance && at === [b.x, b.y, g.p.x, g.p.y, g.toSpawn, g.runTime].join();
    let n = 0;
    while (g.entrance && n++ < 400) step(1);
    const over = !g.entrance;
    g.toSpawn = 0;
    g.zombies = [b];
    if (b.boss) b.boss.t = 99;
    step(10); // the last boss's hit-stop
    const marks = [];
    for (const f of [0.6, 0.45, 0.2]) {
      b.hp = b.maxHp * f;
      step(2);
      marks.push(b.stage);
    }
    step(100);
    // Only the boss: someone it called may have fallen somewhere else.
    g.zombies = [b];
    g.pickups = [];
    g.damageZombie(b, 1e9, 0, false, 0);
    if (!b.dead) g.killZombie(b, 0);
    const parts = g.finales.length;
    step(1);
    const slow = g.slowT > 0;
    // What it carried stays under it until it blows, then flies out.
    const far = () => Math.max(0, ...g.pickups.map((k) => Math.hypot(k.x - b.x, k.y - b.y)));
    step(20);
    const loot = [g.pickups.length, far()];
    step(50);
    loot.push(far());
    for (let i = 0; i < 130; i++) g.render(1 / 60);
    out[kind] = { began, held, over, marks, parts, slow, loot, left: g.finales.length };
    g.bossOf = bossOf;
  }
  // A button press cuts the entrance short, whoever it is and whenever it comes, and co-op never stops for one.
  let left = 0;
  let cut = '';
  for (const kind of kinds)
    for (const at of [31, 45, 58, 62, 90])
      try {
        g.bossOf = () => kind;
        g.met.clear();
        g.newRun();
        g.wave = 9;
        g.startWave();
        for (let i = 0; i < at; i++) g.update(1 / 60);
        g.input.pressed.add('dash');
        let n = 0;
        while (g.entrance && n++ < 400) g.update(1 / 60);
        left = Math.max(left, n);
      } catch (e) {
        cut ||= `${kind} after ${at} frames: ${e.message}`;
        g.entrance = null;
      }
  g.net = 'host';
  g.wave = 9;
  g.startWave();
  const coop = !g.entrance && g.banner.t > 0;
  g.net = null;
  delete g.bossOf;
  return { out, left, cut, coop };
}, kinds);
for (const kind of kinds) {
  const s = show.out[kind];
  check(s.began && s.held && s.over, `${kind}: the entrance holds the game, then lets go`);
  check(s.marks[2] === (['sludge', 'zero'].includes(kind) ? 2 : 1), `${kind}: changes at its health marks (${s.marks})`);
  check(s.parts === 1 && s.slow && s.left === 0, `${kind}: comes apart in slow motion and is cleaned up`);
  check(s.loot[0] > 20 && s.loot[1] < 1 && s.loot[2] > 60, `${kind}: its loot bursts out when it blows (${s.loot.map(Math.round)})`);
}
check(show.left < 40 && !show.cut, `a button skips every entrance at any moment (${show.cut || `${show.left} frames left`})`);
check(show.coop, 'co-op keeps running and shows the banner');
check(errors.length === 0, `no JS errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
await server.close();
if (fails.length) {
  console.log(`\n${fails.length} check(s) failed`);
  process.exit(1);
}
console.log('\nall boss rig checks passed');
