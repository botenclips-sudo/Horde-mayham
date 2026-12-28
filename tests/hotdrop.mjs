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
// Without full screen, like an iPhone: leaving it for the pictures would pause the fight.
await page.addInitScript(() => (Element.prototype.requestFullscreen = undefined));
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
/** Taps like somebody who has seen what is there: in the moment a screen comes up, a tap was meant for the fight (tests/taps.mjs). */
const tap = async (button) => {
  await page.waitForTimeout(450);
  await page.click(button);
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
        // The bot is a poor shot with a pistol: after a while, finish off stragglers so the test
        // checks the wave flow rather than the bot's aim.
        if (opts.finish && i > opts.finish * 60 && i % 60 === 0) for (const z of g.zombies) if (!z.dead) g.damageZombie(z, 1e6, 0, false, 0, true);
        const k0 = g.kills;
        g.update(1 / 60);
        // Flow runs: XP level-ups pause for a perk pick mid-wave. Take one and keep going.
        if (g.state === 'paused' && /^Level/.test(document.querySelector('#perks-title')?.textContent ?? '')) {
          document.querySelector('#perk-cards .card')?.click();
          out.levelUps = (out.levelUps ?? 0) + 1;
        }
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
await page.waitForFunction(() => window.game.state === 'playing'); // the deploy card may come first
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
// is made tough here, and so are you; losing them is a normal outcome and is checked further down.)
await page.evaluate(() => (window.game.drop.survivor.hp = 9999));
r = await play(20, { bot: true, god: true, until: 'paused' });
if (r.state === 'paused' && r.survivor?.state !== 'safe') console.log(JSON.stringify(r));
check(r.firstKillAt > 0 && r.firstKillAt < 6, `first kill ${r.firstKillAt.toFixed(1)}s after tapping PLAY`);
if (r.state === 'paused') {
  await play(0); // no-op, keeps timing honest
  const title = await page.textContent('#perks-title');
  check(/Survivor rescued/.test(title), `rescue opens the perk pick ("${title}")`);
  await shot('05-rescue-perk');
  const before = r.perks;
  await tap('#perk-cards .card');
  r = await page.evaluate(() => ({ state: window.game.state, perks: [...window.game.perkCounts.values()].reduce((a, b) => a + b, 0) }));
  check(r.state === 'playing' && r.perks === before + 1, 'picking the perk resumes the wave');
  await play(1.2, { bot: true });
  await shot('06-extraction');
  if (SHOTS) {
    // The overheat beats, for the screenshots: warning, the throw, and the gun steaming on the floor.
    await page.evaluate(() => (window.game.drop.heat = Math.max(window.game.drop.heat, 0.86)));
    await play(0.15, { bot: true, god: true });
    await shot('07-overheating');
    await page.evaluate(() => (window.game.drop.heat = 1));
    await play(0.3, { bot: true, god: true });
    await shot('08-throw-minigun');
    await play(1.5, { bot: true, god: true });
    await shot('09-pistol-out');
  }
} else check(false, `survivor was not rescued (${JSON.stringify(r.survivor)}, state ${r.state})`);

// 3. Clear wave 1: the loaner goes back, the normal perk + shop flow follows.
r = await play(90, { bot: true, god: true, until: 'between', finish: 30 });
check(r.state === "between" && r.wave === 1, `wave 1 cleared at ${r.t.toFixed(0)}s${r.state === "between" ? "" : " " + JSON.stringify(r)}`);
check(!r.guns.includes('Borrowed Minigun') && r.guns[0] === 'Pistol', `own guns back after wave 1 (${r.guns.join(', ')})`);
// Flow run: no perk + shop screens after wave 1, just any level-ups owed and then the short breather.
for (let i = 0; i < 4 && (await page.isVisible('#perks')); i++) await tap('#perk-cards .card');
check(await page.isVisible('#breather'), 'wave 1 clear shows the breather, not the perk and shop screens');
check(!(await page.isVisible('#shop')), 'no shop after wave 1 (it opens after wave 2, every 5th wave or from the breather)');
await page.waitForFunction(() => window.game.state === 'playing' && window.game.wave === 2, null, { timeout: 8000 });
check(true, 'the next wave starts by itself after the breather');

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
    if (g.state === 'paused') document.querySelector('#perk-cards .card')?.click(); // XP level-ups
  }
  const perks = [...g.perkCounts.values()].reduce((a, b) => a + b, 0);
  return { state: g.state, sv: g.drop.survivor.state, perks, levels: g.xpLevel - g.levelsQueued };
});
check(r.sv === 'dead' && r.state === 'between' && r.perks === r.levels, `a lost survivor gives no perk and the wave still ends (${r.perks} perks, ${r.levels} level-ups)`);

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

// 4d. The loaner overheats under sustained fire: you throw it on the floor and pull your own gun.
r = await page.evaluate(() => {
  const g = window.game;
  g.configure('endless');
  g.newRun();
  g.startWave();
  g.drop.t = g.drop.dur;
  g.update(1 / 60);
  g.drop.survivor.hp = 9999;
  g.input.touchMode = false;
  const out = { heat60: -1, overheatAt: -1, cooled: false, blocked: true, firedAgainAt: -1 };
  // Short bursts with pauses barely cool it: heat only drains slowly.
  for (let i = 0; i < 60; i++) {
    g.input.mouse.down = true;
    g.update(1 / 60);
  }
  const h1 = g.drop.heat;
  for (let i = 0; i < 60; i++) {
    g.input.mouse.down = false;
    g.update(1 / 60);
  }
  out.cooled = h1 > 0.05 && h1 - g.drop.heat > 0.01 && h1 - g.drop.heat < 0.06;
  const t0 = g.runTime;
  for (let i = 0; i < 60 * 30 && out.firedAgainAt < 0; i++) {
    g.p.hp = 9999;
    // Keep the wave going (and skip the rescue perk pick) so only the heat decides.
    for (const z of g.zombies) z.hp = Math.max(z.hp, 1e6);
    if (g.state === 'paused') g.state = 'playing';
    g.input.mouse.down = true;
    const ammo = g.weapons[g.wi].ammo;
    const wasBorrowed = !!g.drop.borrowed;
    g.update(1 / 60);
    if (out.overheatAt < 0 && g.drop.heat >= 0.6 && out.heat60 < 0) out.heat60 = g.runTime - t0;
    if (out.overheatAt < 0 && !g.drop.borrowed) out.overheatAt = g.runTime - t0;
    else if (out.overheatAt >= 0) {
      const fired = !wasBorrowed && g.weapons[g.wi].ammo < ammo;
      if (fired && g.swapT > 0) out.blocked = false;
      if (fired) out.firedAgainAt = g.runTime - t0;
    }
  }
  g.input.mouse.down = false;
  g.input.touchMode = true;
  return { ...out, gun: g.weapons[g.wi].def.name, guns: g.weapons.map((w) => w.def.name), tossed: g.tossed.length };
});
check(r.cooled, 'the minigun heat drains slowly when you stop firing');
check(r.overheatAt > 4 && r.overheatAt < 12, `sustained fire overheats the minigun after ${r.overheatAt.toFixed(1)}s`);
check(r.tossed === 1 && r.gun === 'Pistol' && !r.guns.includes('Borrowed Minigun'), `it is thrown on the floor and you pull your ${r.gun}`);
check(r.blocked && r.firedAgainAt - r.overheatAt > 0.5 && r.firedAgainAt - r.overheatAt < 1.2, `the sidearm is up and firing ${(r.firedAgainAt - r.overheatAt).toFixed(2)}s later`);
r = await page.evaluate(() => {
  const g = window.game;
  for (let i = 0; i < 60 * 3; i++) {
    g.p.hp = 9999;
    g.update(1 / 60);
  }
  const t = g.tossed[0];
  return { h: t.h, moving: Math.hypot(t.vx, t.vy), d: Math.hypot(t.x - g.p.x, t.y - g.p.y) };
});
check(r.h === 0 && r.moving < 5, `the dropped minigun lands and lies on the floor (${r.d.toFixed(0)} units away)`);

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
