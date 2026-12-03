// Hot Drop opening test: taps PLAY like a new player and checks the chopper drop, the survivor
// rescue perk pick, the borrowed minigun, and that wave 1 has action within seconds.
// Usage: npm run test:hotdrop   (starts its own Vite dev server)
// SHOTS=dir also saves phone-sized screenshots of each beat.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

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
await page.goto(url);
await page.waitForFunction(() => window.game);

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
/** Runs the game for `s` seconds of fixed steps with a simple bot (stand still in the cinematic). */
const play = (s, opts = {}) =>
  page.evaluate(
    ({ s, opts }) => {
      const g = window.game;
      const out = { firstKillAt: -1 };
      // The bot plays with a mouse; the phone HUD comes back for screenshots.
      const touch = g.input.touchMode;
      if (opts.bot) g.input.touchMode = false;
      for (let i = 0; i < s * 60; i++) {
        const p = g.p;
        if (opts.god) p.hp = 9999;
        const sv = g.drop.survivor;
        let best = null;
        let bd = Infinity;
        for (const z of g.zombies) {
          if (z.dead) continue;
          const d = (z.x - p.x) ** 2 + (z.y - p.y) ** 2;
          if (d < bd) (bd = d), (best = z);
        }
        const keys = g.input.keys;
        for (const k of ['w', 'a', 's', 'd']) keys.delete(k);
        if (opts.bot && g.drop.phase !== 'heli') {
          g.input.mouse.down = !!best;
          if (best) {
            const sc = g.toScreen(best.x, best.y);
            g.input.mouse.x = sc.x;
            g.input.mouse.y = sc.y;
          }
          // Go get the survivor.
          if (sv && sv.state === 'run') {
            const dx = sv.x - p.x;
            const dy = sv.y - p.y;
            if (dx > 20) keys.add('d');
            if (dx < -20) keys.add('a');
            if (dy > 20) keys.add('s');
            if (dy < -20) keys.add('w');
          }
        }
        const k0 = g.kills;
        g.update(1 / 60);
        if (out.firstKillAt < 0 && g.kills > k0) out.firstKillAt = g.runTime;
        if (opts.until === 'paused' && g.state === 'paused') break;
        if (opts.until === 'between' && g.state === 'between') break;
        if (opts.until === 'live' && g.drop.phase === 'live') break;
      }
      g.input.mouse.down = false;
      g.input.touchMode = touch;
      const sv = g.drop.survivor;
      return {
        ...out,
        state: g.state,
        phase: g.drop.phase,
        wave: g.wave,
        t: g.runTime,
        gun: g.weapons[g.wi].def.name,
        guns: g.weapons.map((w) => w.def.name),
        survivor: sv && { state: sv.state, hp: Math.round(sv.hp), d: Math.round(Math.hypot(sv.x - g.p.x, sv.y - g.p.y)) },
        perks: [...g.perkCounts.values()].reduce((a, b) => a + b, 0),
        alive: g.zombies.filter((z) => !z.dead).length,
        hp: g.p.hp,
      };
    },
    { s, opts },
  );

// 1. A brand-new player taps PLAY: the run starts straight into the drop.
await page.click('#play');
await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
let r = await page.evaluate(() => {
  const g = window.game;
  return { phase: g.drop.phase, gun: g.weapons[0].def.name, survivor: !!g.drop.survivor, alive: g.zombies.length, dur: g.drop.dur };
});
check(r.phase === 'heli' && r.dur > 3, `cinematic drop plays on the first run (${r.dur}s)`);
check(r.gun === 'Borrowed Minigun', 'wave 1 hands you a borrowed minigun');
check(r.survivor && r.alive >= 8, `a survivor is fleeing a pack of ${r.alive}`);
await play(0.9);
await shot('01-chopper-inbound');
await play(1.9);
await shot('02-fast-rope');
r = await play(5, { until: 'live' });
check(r.phase === 'live' && r.t < 4, `touchdown at ${r.t.toFixed(1)}s`);
await play(0.4);
await shot('03-touchdown');

// 2. Fight to the survivor: their rescue pauses for a perk pick. (The bot is slow, so the survivor
// is made tough here; losing them is a normal outcome and is checked further down.)
await page.evaluate(() => (window.game.drop.survivor.hp = 9999));
r = await play(20, { bot: true, until: 'paused' });
if (r.state === 'paused' && r.survivor?.state !== 'safe') console.log(JSON.stringify(r));
check(r.firstKillAt > 0 && r.firstKillAt < 6, `first kill ${r.firstKillAt.toFixed(1)}s after tapping PLAY`);
if (r.state === 'paused') {
  await play(0); // no-op, keeps timing honest
  const title = await page.textContent('#perks-title');
  check(/Survivor rescued/.test(title), `rescue opens the perk pick ("${title}")`);
  await shot('05-rescue-perk');
  await page.click('#perk-cards .card');
  r = await page.evaluate(() => ({ state: window.game.state, perks: [...window.game.perkCounts.values()].reduce((a, b) => a + b, 0) }));
  check(r.state === 'playing' && r.perks === 1, 'picking the perk resumes the wave');
  await play(1.2, { bot: true });
  await shot('06-extraction');
} else check(false, `survivor was not rescued (${JSON.stringify(r.survivor)}, state ${r.state})`);

// 3. Clear wave 1: the loaner goes back, the normal perk + shop flow follows.
r = await play(90, { bot: true, god: true, until: 'between' });
check(r.state === "between" && r.wave === 1, `wave 1 cleared at ${r.t.toFixed(0)}s${r.state === "between" ? "" : " " + JSON.stringify(r)}`);
check(!r.guns.includes('Borrowed Minigun') && r.guns[0] === 'Pistol', `own guns back after wave 1 (${r.guns.join(', ')})`);
const title = await page.textContent('#perks-title');
check(/Wave 1 cleared/.test(title), 'wave-clear perk pick still shows');

// 4. Skip: any touch during the fly-in jumps straight to touchdown. After 3 runs the drop is short.
r = await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  const g = window.game;
  meta.data.totals.runs = 3;
  g.configure('endless');
  g.newRun();
  g.startWave();
  const quick = g.drop.dur;
  meta.data.totals.runs = 0;
  g.newRun();
  g.startWave();
  g.update(1 / 60);
  for (let i = 0; i < 20; i++) g.update(1 / 60);
  g.input.mouse.down = true;
  g.update(1 / 60);
  g.input.mouse.down = false;
  return { quick, phase: g.drop.phase, t: g.runTime };
});
check(r.quick < 1.5, `returning players get the quick drop (${r.quick}s)`);
check(r.phase === 'live', 'a tap skips the cinematic');

// 4b. Losing the survivor: no perk, and the wave carries on to its normal end.
r = await page.evaluate(() => {
  const g = window.game;
  g.configure('endless');
  g.newRun();
  g.startWave();
  g.drop.t = g.drop.dur;
  g.update(1 / 60);
  g.drop.survivor.hp = 1;
  g.hurtSurvivor(5, null);
  for (let i = 0; i < 60 * 120 && g.state !== 'between'; i++) {
    g.p.hp = 9999;
    for (const z of g.zombies) if (!z.dead && i % 30 === 0) g.damageZombie(z, 1e6, 0, false, 0, true);
    g.update(1 / 60);
  }
  return { state: g.state, sv: g.drop.survivor.state, perks: g.perkCounts.size };
});
check(r.sv === 'dead' && r.state === 'between' && r.perks === 0, 'a lost survivor gives no perk and the wave still ends');

// 4c. A survivor stuck somewhere never holds the wave open.
r = await page.evaluate(() => {
  const g = window.game;
  g.configure('endless');
  g.newRun();
  g.startWave();
  g.drop.t = g.drop.dur;
  g.update(1 / 60);
  let paused = false;
  for (let i = 0; i < 60 * 120 && g.state !== 'between'; i++) {
    g.p.hp = 9999;
    g.drop.survivor.trip = 1; // frozen in place, far away
    for (const z of g.zombies) if (!z.dead && i % 30 === 0) g.damageZombie(z, 1e6, 0, false, 0, true);
    g.update(1 / 60);
    if (g.state === 'paused') (paused = true), (g.state = 'playing');
  }
  return { state: g.state, sv: g.drop.survivor.state, paused };
});
check(r.state === 'between' && r.sv === 'safe' && r.paused, 'a stuck survivor is picked up once the horde is gone');

// 5. Not in co-op or story ops: wave 1 starts normally there.
r = await page.evaluate(() => {
  const g = window.game;
  g.configure('bossrush');
  g.newRun();
  g.startWave();
  return { phase: g.drop.phase, gun: g.weapons[0].def.name };
});
check(r.phase === 'off' && r.gun !== 'Borrowed Minigun', 'Boss Rush skips the drop');

if (errors.length) {
  fails.push('page errors');
  console.log('Page errors:\n' + [...new Set(errors)].slice(0, 10).join('\n'));
}
await browser.close();
await server.close();
console.log(fails.length ? 'HOT DROP FAILED' : 'HOT DROP PASSED');
process.exit(fails.length ? 1 : 0);
