// Flow runs test: the gun shoots where you aim and only then, XP gems and mid-wave level-ups, the short breather between
// waves and the shop after wave 2 and every 5th. Usage: npm run test:flow (starts its own Vite dev server).
// SHOTS=dir also saves phone-sized screenshots.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { tap } from './tap.mjs';
import { thumb } from './aim.mjs';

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
await page.addInitScript(thumb);
await page.goto(url);
await page.waitForFunction(() => window.ui);

const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fails.push(what);
};
const shot = async (name) => {
  if (!SHOTS) return;
  await page.evaluate(() => window.game.render(0.5));
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const takeLevelUps = async (most) => {
  for (let i = 0; i < most && (await page.isVisible('#perks')); i++) await tap(page, '#perk-cards .card');
};

// A returning player (quick drop, no tutorial) starts an Endless run on the Parking Lot.
await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  meta.data.totals.runs = 5;
  meta.data.tutorial = 99;
  const g = window.game;
  g.configure('endless');
  g.setMap('lot');
  g.newRun();
  g.startWave();
  g.drop.t = g.drop.dur;
  g.state = 'playing';
});

/**
 * Plays fixed steps as a phone player with both thumbs on the glass, or with `rest` only the one that moves.
 * Takes the first card of any level-up. Stops at the end of the wave.
 */
const play = (s, opts = {}) =>
  page.evaluate(
    ({ s, opts }) => {
      const g = window.game;
      g.input.touchMode = true;
      const out = { shots: 0, turned: 0, levelUps: [], kills0: g.kills };
      for (let i = 0; i < s * 60; i++) {
        if (opts.god) g.p.hp = g.stats.maxHp;
        // Late in a long wave, thin out the stragglers so the test checks flow, not the bot.
        if (opts.finish && i > opts.finish * 60 && i % 60 === 0) for (const z of g.zombies) if (!z.dead) g.damageZombie(z, 1e6, 0, false, 0, true);
        if (g.drop.survivor && g.drop.survivor.state === 'run') g.drop.survivor.hp = 9999;
        // Walk toward the nearest XP gem, like a player sweeping up after a fight.
        let gem = null;
        for (const pk of g.pickups) if (pk.kind === 'xp' && (!gem || Math.hypot(pk.x - g.p.x, pk.y - g.p.y) < Math.hypot(gem.x - g.p.x, gem.y - g.p.y))) gem = pk;
        if (gem && opts.collect) {
          const dx = gem.x - g.p.x;
          const dy = gem.y - g.p.y;
          const d = Math.hypot(dx, dy) || 1;
          g.input.move = { id: 1, ox: 0, oy: 0, x: (dx / d) * 60, y: (dy / d) * 60 };
        } else g.input.move = null;
        window.aimAt(opts.rest ? null : window.nearest());
        const ammo = g.weapons[g.wi].ammo;
        const { angle } = g.p;
        const landing = g.drop.phase === 'heli'; // you land facing the fight
        g.update(1 / 60);
        if (g.weapons[g.wi].ammo < ammo) out.shots++;
        if (g.p.angle !== angle && !landing) out.turned++;
        if (g.state === 'paused') {
          const title = document.querySelector('#perks-title')?.textContent ?? '';
          if (/^Level/.test(title)) out.levelUps.push({ title, wave: g.wave, alive: g.zombies.filter((z) => !z.dead).length + g.toSpawn });
          if (opts.stopAtLevel && /^Level/.test(title)) break;
          document.querySelector('#perk-cards .card')?.click();
        }
        if (g.state === 'between') break;
      }
      return { ...out, kills: g.kills - out.kills0, state: g.state, wave: g.wave, xp: g.xp, lv: g.xpLevel, t: g.runTime };
    },
    { s, opts },
  );

// 1. Nobody aims for you: standing in the middle of them without the aim thumb, the gun neither turns nor fires.
let r = await play(4, { god: true, rest: true });
check(r.shots === 0 && r.turned === 0, `without the aim thumb no shot, and the gun stays where it points (${r.shots} shots, turned in ${r.turned} frames)`);
const thumbShown = () => page.evaluate(() => window.game.coach?.guide.aim.shown ?? 0);
const hint = await thumbShown();
r = await play(6, { god: true, stopAtLevel: true, collect: true });
const early = r.levelUps;
check(r.shots > 5 && r.kills > 0, `with it the gun shoots (${r.shots} shots, ${r.kills} kills in 6s)`);
check(hint > 0 && !(await thumbShown()), 'whoever stands there without aiming is shown how, also in a later run, and not any more once they do');
await shot('01-aim');

// 2. XP gems: kills fill the bar, and a full bar is a perk pick in the middle of the wave.
if (!early.length) r = await play(40, { god: true, stopAtLevel: true, collect: true });
else r.levelUps = early;
check(r.levelUps.length > 0 && r.levelUps[0].alive > 0, `level-up perk pick mid-wave (${JSON.stringify(r.levelUps[0] ?? null)})`);
await shot('02-level-up');
if (r.state === 'paused') await tap(page, '#perk-cards .card');
r = await page.evaluate(() => ({ state: window.game.state, perks: [...window.game.perkCounts.values()].reduce((a, b) => a + b, 0) }));
check(r.state === 'playing' && r.perks >= 1, 'picking it goes straight back into the wave');

// 3. Wave clear: breather with a countdown, no perk or shop screen.
r = await play(120, { god: true, finish: 40 });
check(r.state === 'between' && r.wave === 1, `wave 1 cleared (${r.state}, wave ${r.wave})`);
await takeLevelUps(4);
check(await page.isVisible('#breather'), 'breather shows after a normal wave');
await shot('03-breather');
// Its Shop button opens the shop, and Next Wave from there carries on.
await tap(page, '#breather-shop');
check(await page.isVisible('#shop'), 'the breather Shop button opens the shop');
await tap(page, '#next-wave');
r = await page.evaluate(() => ({ state: window.game.state, wave: window.game.wave }));
check(r.state === 'playing' && r.wave === 2, 'next wave starts from the shop');

// 4. The first shop comes early, after wave 2: nobody should lose a run without having held a second gun.
r = await play(120, { god: true, finish: 5 });
await takeLevelUps(6);
check(r.wave === 2 && (await page.isVisible('#shop')) && !(await page.isVisible('#breather')), `wave 2 clear opens the first shop (${r.state}, wave ${r.wave})`);
await tap(page, '#next-wave');

// 5. Wave 5 (the mini-boss) ends in the full shop, not the breather.
await page.evaluate(() => {
  const g = window.game;
  g.wave = 4;
  g.zombies = [];
  g.toSpawn = 0;
  g.state = 'between';
  g.startWave();
});
r = await play(120, { god: true, finish: 5 });
await takeLevelUps(6);
check(r.wave === 5 && (await page.isVisible('#extract')) && !(await page.isVisible('#breather')), `wave 5 clear brings the chopper (extract or stay, then shop) (${r.state}, wave ${r.wave})`);

// 6. Saves keep the XP bar.
r = await page.evaluate(() => {
  const g = window.game;
  const s = g.runSave();
  const want = { xp: g.xp, lv: g.xpLevel };
  g.loadRun(JSON.parse(JSON.stringify(s)));
  return { want, got: { xp: g.xp, lv: g.xpLevel } };
});
check(r.want.lv === r.got.lv && Math.abs(r.want.xp - r.got.xp) < 1e-6 && r.got.lv > 0, `save keeps XP and level (${JSON.stringify(r.got)})`);

// 7. The gun points exactly where the thumb does, also right next to somebody. It stays there while the thumb goes
// over to NADE, so the grenade flies at them and not where you walk, and then it follows your feet.
r = await page.evaluate(async () => {
  const g = window.game;
  g.state = 'between';
  g.startWave();
  g.drop.t = g.drop.dur;
  g.entrance = null;
  g.input.touchMode = true;
  g.levelsQueued = 0;
  g.pickups = [];
  window.ui.show(null);
  g.state = 'playing';
  const run = (s) => {
    for (let i = 0; i < s * 60; i++) {
      g.zombies = [];
      g.spawnT = 9;
      g.toSpawn = 9;
      g.levelsQueued = 0;
      g.p.hp = g.stats.maxHp;
      g.update(1 / 60);
    }
  };
  run(0.1);
  const z = g.spawnZombie('walker', g.p.x + 150, g.p.y);
  z.speed = 0;
  window.aimAt({ x: g.p.x + 150, y: g.p.y + 30 });
  g.updatePlayer(1 / 60);
  const bent = g.p.angle - Math.atan2(30, 150);
  window.aimAt(null);
  g.input.move = { id: 1, ox: 0, oy: 0, x: -60, y: 0 };
  run(0.3);
  g.grenades = [];
  g.grenadeCount = 1;
  g.input.press('nade');
  run(1 / 60);
  const nade = g.grenades[0]?.vx > 0;
  run(0.7);
  const feet = Math.abs(g.p.angle);
  g.input.move = null;
  return { bent, nade, feet };
});
check(Math.abs(r.bent) < 1e-9 && r.nade && Math.abs(r.feet - Math.PI) < 1e-6, `the gun points where the thumb does, the grenade flies there too, then it follows your feet (${JSON.stringify(r)})`);

// 8. Every perk maxed: a level-up pays out cash instead of opening an empty perk screen.
r = await page.evaluate(async () => {
  const { PERKS } = await import('/src/data.ts');
  const g = window.game;
  g.state = 'between';
  g.startWave();
  g.drop.t = g.drop.dur;
  for (const p of PERKS) g.perkCounts.set(p.id, p.max);
  const cash = g.cash;
  g.xp = g.xpNeed() - 0.5;
  g['gainXp'](1);
  // Slow motion after a big kill holds it back for a moment.
  for (let i = 0; i < 120 && g.levelsQueued; i++) g.update(1 / 60);
  return { state: g.state, paid: g.cash > cash, lq: g.levelsQueued };
});
check(r.state === 'playing' && r.paid && r.lq === 0, `all perks maxed: level-up pays cash, no stall (${JSON.stringify(r)})`);

// 9. The first three runs go easier on you, and from the fourth on every hit counts in full.
r = await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  const g = window.game;
  const real = meta.data.totals.runs;
  const hits = [0, 1, 2, 3, 40].map((runs) => {
    meta.data.totals.runs = runs;
    g.p.hp = g.stats.maxHp;
    g.dashT = g.invT = 0;
    g['hurtPlayer'](10, null);
    return Math.round((g.stats.maxHp - g.p.hp) * 10) / 10;
  });
  meta.data.totals.runs = real;
  return hits;
});
check(r[0] < r[1] && r[1] < r[2] && r[2] < r[3] && r[3] === r[4], `first three runs are gentler (a hit of 10 costs ${r.join(', ')} in run 1, 2, 3, 4 and 41)`);

// 10. The mission with the generator: the horde goes for it, but what they drop beside it is yours.
r = await page.evaluate(async () => {
  const { OPS } = await import('/src/campaign.ts');
  const g = window.game;
  g.configureOp(OPS.find((o) => o.goal.type === 'defend'));
  g.newRun(); // without the perks of the last one, or a magnet reaches this far
  g.startOp();
  const G = g.opS.gen;
  const run = (s) => {
    for (let i = 0; i < s * 60; i++) {
      g.zombies = [];
      g.spawnT = 9;
      g.update(1 / 60);
    }
  };
  run(0.2);
  g.p.x = G.x + 330;
  g.p.y = G.y + 40;
  g.p.hp = 30;
  g.pickups = ['xp', 'health'].map((kind) => ({ x: G.x + 60, y: G.y + 10, vx: 0, vy: 0, kind, value: 2, pulled: false }));
  const { xp } = g;
  run(1);
  const waits = g.pickups.length === 2;
  g.p.x = G.x + 80;
  g.p.y = G.y + 10;
  run(1);
  return { waits, xp: g.xp - xp, hp: g.p.hp - 30, left: g.pickups.length };
});
check(r.waits && r.xp > 0 && r.hp > 0 && r.left === 0, `what drops beside the generator waits for you (${JSON.stringify(r)})`);

check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
await server.close();
if (fails.length) {
  console.log(`FLOW FAILED (${fails.length})`);
  process.exit(1);
}
console.log('FLOW PASSED');
