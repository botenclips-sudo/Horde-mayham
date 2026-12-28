// What the horde drops: coins and crystals come straight to you however you run, crumbs become heaps without
// losing a cent, a medkit waits until somebody needs it, and big moments stay rare. Usage: npm run test:loot.
import { createServer } from 'vite';
import { chromium } from 'playwright';

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
// The test turns the clock itself.
await page.addInitScript(() => (window.requestAnimationFrame = () => 0));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.ui, null, { polling: 50 });

const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fails.push(what);
};

await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  meta.data.totals.runs = 5;
  meta.data.tutorial = 99;
  // The same dice every time.
  let s = 7;
  Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const g = window.game;
  window.fresh = (wave = 3) => {
    g.configure('endless');
    g.setMap('lot');
    g.newRun();
    g.wave = wave;
    g.state = 'playing';
    g.drop.phase = 'off';
    g.zombies = [];
    g.pickups = [];
    g.powers = [];
    g.p.x = 1100;
    g.p.y = 700;
  };
  window.lay = (kind, x, y, value = 1, more = {}) => {
    const k = { x, y, vx: 0, vy: 0, kind, value, pulled: false, ...more };
    g.pickups.push(k);
    return k;
  };
  /** Only the loot moves on, and the player if `walk` says so. */
  window.pass = (s, walk, each) => {
    for (let t = 0; t < s; t += 1 / 60) {
      const [vx, vy] = walk?.(t) ?? [0, 0];
      g.p.x += vx / 60;
      g.p.y += vy / 60;
      g.clock += 1 / 60;
      g.updatePickups(1 / 60);
      g.levelsQueued = 0;
      if (each?.(t) === false) return;
    }
  };
});

// 1. However you run, nothing circles you.
const WALKS = ['stand', 'run', 'zigzag', 'circle'];
let r = await page.evaluate((WALKS) => {
  const g = window.game;
  const v = 250;
  const walks = {
    stand: () => [0, 0],
    run: () => [v, 0],
    zigzag: (t) => [Math.floor(t * 2) % 2 ? v : -v, 0],
    circle: (t) => [Math.cos(t * 3) * v, Math.sin(t * 3) * v],
  };
  const out = {};
  for (const w of WALKS)
    for (const far of [false, true]) {
      let worst = 0;
      for (let round = 0; round < 6; round++) {
        window.fresh();
        for (let i = 0; i < 24; i++) {
          const a = Math.random() * 6.283;
          const d = far ? 80 + Math.random() * 700 : 60 + Math.random() * 45;
          const b = Math.random() * 6.283;
          const s = 30 + Math.random() * 200;
          window.lay(i % 2 ? 'xp' : 'cash', g.p.x + Math.cos(a) * d, g.p.y + Math.sin(a) * d, 1, { vx: Math.cos(b) * s, vy: Math.sin(b) * s, pulled: far });
        }
        window.pass(6, walks[w], () => {
          for (const k of g.pickups) worst = Math.max(worst, k.pulled ? (k.air ?? 0) : 0);
        });
      }
      out[`${w} ${far ? 'far' : 'near'}`] = +worst.toFixed(2);
    }
  return out;
}, WALKS);
const slowest = (far) => Math.max(...WALKS.map((w) => r[`${w} ${far}`]));
check(slowest('near') < 0.6, `what lies near you is in your pocket at once, even on the run (at most ${slowest('near')} s)`);
check(slowest('far') < 1.2, `the end of a wave brings in the whole screen (at most ${slowest('far')} s)`);

// 2. Crumbs become heaps, worth exactly the same.
r = await page.evaluate(() => {
  const g = window.game;
  window.fresh();
  const at = [g.p.x, g.p.y];
  let cash = 0;
  let xp = 0;
  for (let i = 0; i < 120; i++) {
    const kind = i % 2 ? 'xp' : 'cash';
    const value = 1 + (i % 5);
    if (kind === 'xp') xp += value;
    else cash += value;
    window.lay(kind, at[0] + 400 + Math.random() * 160, at[1] + Math.random() * 160, value);
  }
  window.pass(4);
  const heaps = g.pickups.length;
  const sum = (kind) => g.pickups.reduce((n, k) => n + (k.kind === kind ? k.value : 0), 0);
  const lying = { cash: sum('cash'), xp: sum('xp') };
  const biggest = Math.max(...g.pickups.map((k) => k.n ?? 1));
  // And that is also what arrives.
  const got = { cash: 0, xp: 0 };
  g.shareCash = (v) => (got.cash += v);
  g.gainXp = (v) => (got.xp += v);
  for (const k of g.pickups) k.pulled = true;
  window.pass(3);
  delete g.shareCash;
  delete g.gainXp;
  return { heaps, biggest, want: { cash, xp }, lying, got, left: g.pickups.length };
});
const same = (a, b) => a.cash === b.cash && a.xp === b.xp;
check(r.heaps <= 40 && r.biggest <= 10, `120 crumbs on the floor become ${r.heaps} heaps of at most ${r.biggest}`);
check(same(r.lying, r.want) && same(r.got, r.want) && r.left === 0, `and are worth what they were (${JSON.stringify(r.want)}, picked up ${JSON.stringify(r.got)})`);

// 3. A medkit is for whoever is hurt.
r = await page.evaluate(() => {
  const g = window.game;
  const kit = (missing, dist) => {
    window.fresh();
    g.p.hp = g.stats.maxHp - missing;
    window.lay('health', g.p.x + dist, g.p.y, 25);
    window.pass(2);
    return { taken: !g.pickups.length, hp: g.stats.maxHp - g.p.hp };
  };
  return { full: kit(0, 0), scratch: kit(5, 80), onIt: kit(5, 10), hurt: kit(40, 80) };
});
check(!r.full.taken && !r.scratch.taken, 'a medkit stays where it is while you are healthy');
check(r.onIt.taken && r.hurt.taken && r.hurt.hp === 15, `and comes when you need it (from 40 missing to ${r.hurt.hp})`);

// 4. A shout for a dozen dead is an event only if it does not come all the time.
r = await page.evaluate(() => {
  const g = window.game;
  const blow = (n) => {
    g.shout.t = g.slowT = g.burstT = 0;
    for (let i = 0; i < n; i++) g.countBurst(g.p.x, g.p.y, '#a00');
    const said = g.shout.t > 0 ? g.shout.text : '';
    return { said, slow: g.slowT };
  };
  const wait = (s) => (g.clock += s);
  window.fresh(3);
  const first = blow(9);
  wait(3);
  const again = blow(9);
  const bigger = blow(16);
  wait(20);
  const later = blow(9);
  window.fresh(20);
  wait(60);
  const late = [blow(9).said, blow(22).said];
  return { first, again, bigger, later, late };
});
check(r.first.said === 'MULTI KILL!' && r.later.said === 'MULTI KILL!' && r.bigger.said === 'MEGA KILL!', `many kills at once get a shout (${r.first.said} ${r.bigger.said})`);
check(!r.again.said && !r.again.slow, 'the same again three seconds later does not');
check(!r.late[0] && r.late[1] === 'MULTI KILL!', 'in wave 20 it takes more than in wave 3');

check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
await server.close();
if (fails.length) {
  console.log(`LOOT FAILED (${fails.length})`);
  process.exit(1);
}
console.log('LOOT PASSED');
