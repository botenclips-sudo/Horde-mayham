// Flow runs test: the gun shoots where you aim and only then, XP gems and level-ups that are saved up and never stop a
// fight, the stops after some of the waves with a short breather after the others, and the shop after wave 2 and every 5th.
// Usage: npm run test:flow (starts its own Vite dev server).
// SHOTS=dir also saves phone-sized screenshots.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { hold, tap } from './tap.mjs';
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

/** Takes every perk that is on offer, and says how many there were. */
const takeLevelUps = async (most) => {
  let n = 0;
  for (; n < most && (await page.isVisible('#perks')); n++) await tap(page, '#perk-cards .card');
  return n;
};
const waiting = () => page.evaluate(() => window.game.picks);

await hold(page);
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
  window.ui.show(null);
});

/**
 * Plays fixed steps as a phone player with both thumbs on the glass, or with `rest` only the one that moves.
 * Counts the level-ups, and every time the game stops by itself. Ends with the wave.
 */
const play = (s, opts = {}) =>
  page.evaluate(
    ({ s, opts }) => {
      const g = window.game;
      g.input.touchMode = true;
      const out = { shots: 0, turned: 0, levelUps: 0, stopped: 0, kills0: g.kills };
      const lv0 = g.xpLevel;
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
        out.levelUps = g.xpLevel - lv0;
        if (g.state === 'paused') {
          out.stopped++;
          document.querySelector('#perk-cards .card')?.click();
        }
        if ((opts.untilLevel && out.levelUps) || g.state === 'between') break;
      }
      return { ...out, kills: g.kills - out.kills0, alive: g.zombies.filter((z) => !z.dead).length + g.toSpawn, state: g.state, wave: g.wave, xp: g.xp, lv: g.xpLevel, t: g.runTime };
    },
    { s, opts },
  );

// 1. Nobody aims for you: standing in the middle of them without the aim thumb, the gun neither turns nor fires.
let r = await play(6, { god: true, rest: true });
check(r.shots === 0 && r.turned === 0, `without the aim thumb no shot, and the gun stays where it points (${r.shots} shots, turned in ${r.turned} frames)`);
const thumbShown = () => page.evaluate(() => window.game.coach?.guide.aim.shown ?? 0);
const hint = await thumbShown();
r = await play(3, { god: true, collect: true });
check(r.shots > 5 && r.kills > 0, `with it the gun shoots (${r.shots} shots, ${r.kills} kills in 3s)`);
check(hint > 0 && !(await thumbShown()), 'whoever stands there without aiming is shown how, also in a later run, and not any more once they do');
await shot('01-aim');

// 2. XP gems: kills fill the bar, and a full bar is a perk. It is saved, and the fight goes on.
await page.evaluate(() => (window.game.toSpawn += 20));
r = await play(40, { god: true, untilLevel: true, collect: true });
check(r.levelUps > 0 && r.alive > 0 && r.state === 'playing' && !r.stopped && (await waiting()) > 0, `a level-up in the middle of a wave doesn't stop it (${r.levelUps} level, ${await waiting()} saved, ${r.alive} to go, ${r.state})`);
await shot('02-level-up');

// 3. Wave clear: all the perks you saved, one after the other, then the breather with its countdown.
r = await play(120, { god: true, finish: 40 });
check(r.state === 'between' && r.wave === 1 && !r.stopped, `wave 1 cleared in one go (${r.state}, wave ${r.wave}, stopped ${r.stopped} times)`);
let saved = await waiting();
await shot('03-saved-perks');
let took = await takeLevelUps(9);
check(saved > 0 && took === saved && (await waiting()) === 0, `then you pick all you saved (${took} of ${saved})`);
check((await page.isVisible('#breather')) && !(await page.isVisible('#shop')), 'breather shows after a normal wave');
await shot('04-breather');
await tap(page, '#breather-go');

// 4. The first shop comes early, after wave 2: nobody should lose a run without having held a second gun.
r = await play(120, { god: true, finish: 5 });
await takeLevelUps(9);
check(r.wave === 2 && (await page.isVisible('#shop')) && !(await page.isVisible('#breather')), `wave 2 clear opens the first shop (${r.state}, wave ${r.wave})`);
await tap(page, '#next-wave');

// 4b. A wave this soon after a stop ends without one. What you earned in it waits, and the button in the break has it.
await page.evaluate(() => window.game.gainXp(window.game.xpNeed() - window.game.xp));
r = await play(120, { god: true, finish: 5 });
saved = await waiting();
check(r.wave === 3 && saved > 0 && !(await page.isVisible('#perks')) && (await page.isVisible('#breather')), `wave 3 follows too soon for another stop: only the breather (${saved} saved)`);
check((await page.textContent('#breather-perks')) === `+${saved} PERK${saved > 1 ? 'S' : ''}`, 'its button says how many perks are waiting');
await shot('05-breather-with-perks');
await tap(page, '#breather-shop');
took = await takeLevelUps(9);
check(took === saved && (await page.isVisible('#shop')), `the button deals the perks, then opens the shop (${took} of ${saved})`);
await tap(page, '#next-wave');
r = await page.evaluate(() => ({ state: window.game.state, wave: window.game.wave }));
check(r.state === 'playing' && r.wave === 4, 'next wave starts from the shop');

// 4c. After 45 seconds of fighting it is time for a stop again.
await page.evaluate(() => {
  const g = window.game;
  g.gainXp(g.xpNeed() - g.xp);
  g.sinceStop = 45;
});
r = await play(120, { god: true, finish: 5 });
took = await takeLevelUps(9);
check(r.wave === 4 && !r.stopped && took > 0 && (await page.isVisible('#breather')), `a wave later you pick by yourself again (${took} perks after wave ${r.wave})`);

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
await takeLevelUps(9);
check(r.wave === 5 && (await page.isVisible('#extract')) && !(await page.isVisible('#breather')), `wave 5 clear brings the chopper (extract or stay, then shop) (${r.state}, wave ${r.wave})`);

// 6. Saves keep the XP bar.
r = await page.evaluate(() => {
  const g = window.game;
  g.gainXp(g.xpNeed() - g.xp + 3);
  const s = g.runSave();
  const want = { xp: g.xp, lv: g.xpLevel, picks: g.picks };
  g.loadRun(JSON.parse(JSON.stringify(s)));
  return { want, got: { xp: g.xp, lv: g.xpLevel, picks: g.picks } };
});
check(r.want.lv === r.got.lv && Math.abs(r.want.xp - r.got.xp) < 1e-6 && r.got.lv > 0 && r.got.picks > 0 && r.want.picks === r.got.picks, `save keeps XP, level and the perks you haven't picked (${JSON.stringify(r.got)})`);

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
  g.gainXp(1);
  for (let i = 0; i < 120 && g.levelsQueued; i++) g.update(1 / 60);
  return { state: g.state, paid: g.cash > cash, lq: g.levelsQueued };
});
check(r.state === 'playing' && r.paid && r.lq === 0, `all perks maxed: level-up pays cash, no stall (${JSON.stringify(r)})`);

// 8b. A level heals you on the spot, but not where nothing heals you.
r = await page.evaluate(() => {
  const g = window.game;
  const out = {};
  for (const mode of ['endless', 'hardcore']) {
    g.configure(mode);
    g.newRun();
    g.startWave();
    g.drop.t = g.drop.dur;
    g.update(1 / 60);
    g.zombies = [];
    g.toSpawn = 9;
    g.p.hp = 40;
    g.gainXp(g.xpNeed());
    g.update(1 / 60);
    out[mode] = Math.round((g.p.hp - 40) / g.stats.maxHp * 100);
  }
  g.configure('endless');
  return out;
});
check(r.endless === 15 && r.hardcore === 0, `a level gives back health, except in Hardcore (${JSON.stringify(r)})`);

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

// 11. A mission has no waves to wait for: the perks come in the fight, but seldom and all together.
r = await page.evaluate(async () => {
  const { OPS } = await import('/src/campaign.ts');
  const { STOP_GAP, MISSION_STOP } = await import('/src/pacing.ts');
  const g = window.game;
  g.configureOp(OPS[0]);
  g.newRun();
  g.startOp();
  const stops = [];
  let t = 0;
  let owed = 0;
  for (let i = 0; i < 60 * 130; i++) {
    g.p.hp = g.stats.maxHp;
    g.zombies = g.zombies.slice(0, 3);
    // A level every ten seconds.
    if (i % 600 === 599) g.gainXp(g.xpNeed() - g.xp);
    owed = g.picks;
    g.update(1 / 60);
    t += 1 / 60;
    if (g.state !== 'paused') {
      if (g.state !== 'playing' || g.opS.done) break;
      continue;
    }
    let n = 0;
    for (; g.state === 'paused' && n < 20; n++) document.querySelector('#perk-cards .card').click();
    stops.push({ t: Math.round(t), n, owed, left: g.picks });
  }
  return { stops, gap: STOP_GAP, first: MISSION_STOP, t: Math.round(t) };
});
check(r.stops.length > 1 && r.stops.every((s, i) => (i ? s.t - r.stops[i - 1].t >= r.gap - 1 : s.t >= r.first - 1) && s.n === s.owed && s.left === 0), `on a mission the perks come together, after ${r.first} s and then ${r.gap} s apart or more (${JSON.stringify(r.stops)} in ${r.t} s)`);

check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
await server.close();
if (fails.length) {
  console.log(`FLOW FAILED (${fails.length})`);
  process.exit(1);
}
console.log('FLOW PASSED');
