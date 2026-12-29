// The surprises in the middle of a wave (src/events): when they come, that each can be won and pays, that none
// ever holds up a wave when you ignore it, and that they leave nothing behind.
// Usage: npm run test:events. SHOTS=dir saves a picture of each.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { thumb } from './aim.mjs';
import { mkdirSync } from 'node:fs';

const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const errors = [];
let bad = 0;
const check = (ok, what, more) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === undefined ? '' : `: ${JSON.stringify(more)}`}`);
  if (!ok) bad++;
};
const open = async () => {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  await page.addInitScript(thumb);
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.ui);
  await page.evaluate(async () => {
    const { meta } = await import('/src/meta.ts');
    meta.data.totals.runs = 9;
    meta.data.tutorial = 99;
    /** Puts you in this wave with the event running, and nobody else on the floor. */
    window.fight = (kind, wave, map = 'lot') => {
      const g = window.game;
      g.configure('endless');
      g.setMap(map);
      g.newRun();
      for (const o of document.querySelectorAll('.overlay')) o.classList.add('hidden');
      document.getElementById('breather').classList.add('hidden');
      g.wave = wave - 1;
      g.state = 'between';
      g.startWave();
      g.zombies = [];
      g.toSpawn = 30;
      g.nextUp = '';
      g.heard = [];
      g.hooks.onWaveEvent = (k, how) => g.heard.push(`${k} ${how}`);
      g.input.touchMode = true;
      return g.startEvent(kind);
    };
    /** One sixtieth of a second, unhurt, with every level-up taken. Drawn now and then: that is what takes long. */
    let n = 0;
    window.step = (drawn = true) => {
      const g = window.game;
      // More than a chain of barrels takes at once.
      g.p.hp = 9999;
      if (drawn && n++ % 40 === 0) g.render(1 / 60);
      (g.cam.x = g.p.x), (g.cam.y = g.p.y);
      g.update(1 / 60);
      if (g.state === 'paused') document.querySelector('#perk-cards .card')?.click();
    };
  });
  return page;
};

// 1. The plan.
const plan = async () => {
  const page = await open();
  const r = await page.evaluate(async () => {
    const { Planner, EVENTS } = await import('/src/events/index.ts');
    const first = new Planner();
    const start = Array.from({ length: 10 }, (_, i) => first.next(i + 1, 0));
    const count = {};
    let [waves, with_, twice, early, onBoss, dry] = [0, 0, 0, 0, 0, 0];
    for (let run = 0; run < 400; run++) {
      const p = new Planner();
      let last = '';
      let gap = 0;
      for (let w = 1; w <= 24; w++) {
        const k = p.next(w, 9);
        if (w < 3 && k) early++;
        if (w % 5 === 0) {
          if (k) onBoss++;
          continue;
        }
        if (w < 3) continue;
        waves++;
        if (!k) {
          if (++gap > 1) dry++;
          continue;
        }
        gap = 0;
        with_++;
        if (k === last) twice++;
        last = k;
        count[k] = (count[k] ?? 0) + 1;
      }
    }
    return { start, all: EVENTS.length, kinds: Object.keys(count).length, least: Math.min(...Object.values(count)) / Math.max(...Object.values(count)), share: with_ / waves, twice, early, onBoss, dry };
  });
  check(r.start.join() === ',,gold,supply,,nest,stampede,dark,bounty,', 'new players meet them one at a time', r.start);
  check(!r.early && !r.onBoss, 'never in waves 1 and 2 or in a boss wave', r);
  check(!r.twice && !r.dry, 'never the same twice in a row, never two waves without', r);
  check(r.kinds === r.all && r.least > 0.5, 'every one gets its turn', r);
  check(r.share > 0.8 && r.share < 0.95, `${Math.round(r.share * 100)}% of the waves have one`);
  // Story and boss rush have none. In co-op the host plans them for everybody.
  const none = await page.evaluate(async () => {
    const { OPS } = await import('/src/campaign.ts');
    const g = window.game;
    const out = [];
    for (const how of ['story', 'bossrush', 'guest']) {
      window.fight('dark', 7);
      if (how === 'story') g.configureOp(OPS[0]);
      else g.configure(how === 'guest' ? 'endless' : how);
      g.newRun();
      if (how === 'guest') g.net = 'client';
      g.wave = 6;
      g.state = 'between';
      if (how === 'story') g.startOp();
      else g.startWave();
      out.push([how, !!g.event, g.nextUp]);
      g.net = '';
    }
    return out;
  });
  check(none.every(([, on, next]) => !on && !next), 'story, boss rush and the guest of a co-op game plan none, and the last one is gone', none);
  await page.close();
};

/** Plays one the way it wants to be played. */
const win = async (kind, wave, map) => {
  const page = await open();
  const r = await page.evaluate(async ([kind, wave, map]) => {
    const g = window.game;
    const e = window.fight(kind, wave, map);
    const before = g.cash;
    let guns = '';
    let secs = 0;
    for (; g.event && secs < 90; secs += 1 / 60) {
      if (kind === 'gold' && !e.bug.dead) g.damageZombie(e.bug, e.bug.maxHp / 200, 0, false, 0, true);
      if (kind === 'bounty' && !e.who.dead) g.damageZombie(e.who, e.who.maxHp / 200, 0, false, 0, true);
      if (kind === 'supply' && e.phase === 'hold') (g.p.x = e.at.x + 60), (g.p.y = e.at.y);
      if (kind === 'nest' && Math.random() < 0.05) for (const z of e.eggs.filter((z) => !z.dead).slice(0, 1)) g.damageZombie(z, 1e6, 0, false, 0, true);
      if (kind === 'stampede' && !e.sent) {
        // Out of the way: beside the lane, wherever there is room.
        const { from, a, long } = e.lane;
        spot: for (const side of [170, -170, 230, -230])
          for (let d = long * 0.3; d < long; d += 60) {
            const x = from.x + Math.cos(a) * d - Math.sin(a) * side;
            const y = from.y + Math.sin(a) * d + Math.cos(a) * side;
            if ([-40, 0, 40].some((i) => g.pointInWall(x + i, y) || g.pointInWall(x, y + i))) continue;
            (g.p.x = x), (g.p.y = y);
            break spot;
          }
      }
      window.step();
      if (g.drop.borrowed) guns = g.weapons[0].def.id;
    }
    const loot = g.pickups.filter((q) => q.kind === 'cash').reduce((n, q) => n + q.value, 0);
    return { heard: g.heard, secs, got: g.cash - before + loot, guns };
  }, [kind, wave, map]);
  check(r.heard.join() === `${kind} start,${kind} won`, `${kind}: can be won, in ${r.secs.toFixed(1)} s`, r);
  if (kind === 'supply') check(!!r.guns, `supply: a heavy gun comes out (${r.guns})`, r);
  else check(r.got > 60, `${kind}: pays (${Math.round(r.got)} coins)`, r);
  await page.close();
};

/** Ignores one completely: it has to end by itself, and the wave after it. */
const ignore = async (kind, wave, map) => {
  const page = await open();
  const r = await page.evaluate(async ([kind, wave, map]) => {
    const g = window.game;
    const e = window.fight(kind, wave, map);
    let secs = 0;
    let near = 1e9;
    for (; g.event && secs < 60; secs += 1 / 60) {
      if (kind === 'supply') (g.p.x = e.at.x > 1200 ? 300 : 2100), (g.p.y = e.at.y);
      if (kind === 'bounty') near = Math.min(near, Math.hypot(e.who.x - g.p.x, e.who.y - g.p.y));
      if (kind === 'bounty' && secs > 25) g.damageZombie(e.who, 1e7, 0, false, 0, true);
      window.step();
    }
    const over = secs;
    for (let i = 0; i < 60 * 60 && g.state !== 'between'; i++) {
      if (i % 20 === 0) for (const z of g.zombies) if (!z.dead) g.damageZombie(z, 1e7, 0, false, 0, true);
      window.step();
    }
    return { over, near, who: e.who?.def.kind, state: g.state, wave: g.wave, errant: g.zombies.filter((z) => z.role || z.will).length };
  }, [kind, wave, map]);
  check(r.over < 55 && r.state === 'between', `${kind}: ignored, it is over after ${r.over.toFixed(1)} s and the wave can end`, r);
  // The Widow stops where her webs reach you: 330 away.
  if (kind === 'bounty') check(r.near < (r.who === 'webber' ? 335 : 160), `bounty: it comes for you by itself (${r.who}, ${Math.round(r.near)} away)`, r);
  await page.close();
};

/**
 * Every one of them on every map, with a player who stands somewhere and doesn't care: none may get lost behind a wall
 * and hold up the wave. TRIES=10 looks harder.
 */
const everywhere = async (kinds) => {
  const page = await open();
  const r = await page.evaluate(async ([kinds, tries]) => {
    const { MAPS } = await import('/src/maps.ts');
    const g = window.game;
    window.requestAnimationFrame = () => 0;
    const slow = [];
    let most = 0;
    for (const { id } of MAPS)
      for (const kind of kinds)
        for (let k = 0; k < tries; k++) {
          const e = window.fight(kind, 8, id);
          const at = g.openCircle(300 + Math.random() * 1800, 250 + Math.random() * 1100, 30);
          let secs = 0;
          for (; g.event && secs < 50; secs += 1 / 60) {
            Object.assign(g.p, { x: at.x, y: at.y });
            if (kind === 'bounty' && secs > 25) g.damageZombie(e.who, 1e7, 0, false, 0, true);
            window.step(false);
          }
          most = Math.max(most, secs);
          if (g.event) slow.push([kind, id, Math.round(at.x), Math.round(at.y)]);
        }
    return { slow, most };
  }, [kinds, Number(process.env.TRIES || 2)]);
  check(!r.slow.length, `${kinds.join(', ')}: over within ${Math.ceil(r.most)} s on every map when nobody cares`, r);
  await page.close();
};

/** The gun from the sky: fires out, falls, and yours is back. */
const loan = async () => {
  const page = await open();
  const r = await page.evaluate(async () => {
    const { HEAVY, heavyGun } = await import('/src/events/supply.ts');
    const { power } = heavyGun(() => false);
    const g = window.game;
    window.fight('dark', 7);
    g.event = null;
    const mine = g.weapons.map((w) => w.def.id).join();
    const out = [];
    for (const [gun, shots] of HEAVY) {
      g.goHeavy({ gun, shots, power });
      g.tossed = [];
      const lent = g.weapons[0].def.id;
      let secs = 0;
      const z = g.spawnZombie('tank', g.p.x + 160, g.p.y);
      for (; g.drop.borrowed && secs < 40; secs += 1 / 60) {
        z.hp = z.maxHp;
        (z.x = g.p.x + 160), (z.y = g.p.y), (z.dead = false);
        if (!g.zombies.includes(z)) g.zombies.push(z);
        g.toSpawn = 5;
        // Upgrades and ammo powers make it last longer: not here.
        g.xp = g.levelsQueued = g.active.ammo = 0;
        g.powers = [];
        window.aimAt(z);
        window.step();
      }
      window.aimAt(null);
      out.push([gun, lent === gun, +secs.toFixed(1), g.tossed.length, g.weapons.map((w) => w.def.id).join() === mine]);
      g.zombies = [];
      g.explosions = [];
    }
    return out;
  });
  check(r.length > 5 && r.every(([, lent, secs, tossed, back]) => lent && tossed && back && secs > 6 && secs < 24), `${r.length} heavy guns fire until they are empty (${r.map(([g, , s]) => `${g} ${s} s`).join(', ')}), then yours is back`, r);
  await page.close();
};

const shots = async () => {
  if (!SHOTS) return;
  const page = await open();
  for (const [kind, wave, map, wait] of [['gold', 6, 'graveyard', 3.5], ['supply', 6, 'lot', 3.4], ['nest', 7, 'gas', 3], ['dark', 8, 'subway', 4], ['stampede', 9, 'lot', 1.9], ['bounty', 8, 'refinery', 6]]) {
    await page.evaluate(async ([kind, wave, map, wait]) => {
      const g = window.game;
      window.fight(kind, wave, map);
      for (let t = 0; t < wait; t += 1 / 60) window.step();
      window.real = g.update;
      g.update = () => {};
    }, [kind, wave, map, wait]);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/event-${kind}.png` });
    await page.evaluate(() => delete window.game.update);
  }
  await page.close();
};

const jobs = [plan, () => everywhere(['gold', 'dark']), () => everywhere(['supply', 'stampede']), () => everywhere(['nest', 'bounty']), loan, shots];
if (process.env.ONLY) jobs.splice(0, jobs.length, ...{ plan: [plan], loan: [loan], shots: [shots], everywhere: jobs.slice(1, 4) }[process.env.ONLY]);
else for (const [kind, wave, map] of [['gold', 6, 'lot'], ['supply', 6, 'gas'], ['nest', 8, 'graveyard'], ['dark', 7, 'subway'], ['stampede', 9, 'refinery'], ['bounty', 8, 'lab']]) jobs.push(() => win(kind, wave, map), () => ignore(kind, wave, map));
// Three at a time.
const line = jobs.values();
await Promise.all(Array.from({ length: 3 }, async () => {
  for (const job of line) await job();
}));

console.log(`${bad} problems, ${errors.length} errors`);
errors.slice(0, 5).forEach((e) => console.log(e));
await browser.close();
await server.close();
process.exit(bad || errors.length ? 1 : 0);
