// Who leads which wave (src/casts.ts): that newcomers are introduced, that the waves of a run differ, that a led
// wave really is about its leaders, and that you are told who is coming. Which boss comes when (src/bossPlan.ts).
// Also the blasts that set each other off, and what makes a small boss small.
// Usage: npm run test:casts. SHOTS=dir saves a picture of the break and the shop.
import { createServer } from 'vite';
import { chromium } from 'playwright';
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
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.ui);
await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  window.casts = await import('/src/casts.ts');
  window.bosses = await import('/src/bossPlan.ts');
  window.places = (await import('/src/maps.ts')).MAPS;
  window.bossKinds = (await import('/src/data.ts')).BOSS_KINDS;
  // The same dice every time.
  let s = 7;
  Math.random = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  meta.data.totals.runs = 9;
  meta.data.tutorial = 99;
  /** Starts this wave with that cast in the lead. Nobody gets hurt, and nothing else happens in it. */
  window.lead = (id, wave, map = 'lot') => {
    const g = window.game;
    g.configure('endless');
    g.setMap(map);
    g.newRun();
    window.ui.show(null);
    g.planner.next = () => '';
    g.wave = wave - 1;
    g.state = 'between';
    if (id !== undefined) g.casts.set(wave, id && window.casts.castById(id, wave));
    g.startWave();
    g.input.touchMode = true;
  };
});

// 1. The plan: who leads when.
const plan = await page.evaluate(() => {
  const { Casting, FIRST_WAVE, specials } = window.casts;
  const first = new Casting();
  const intro = {};
  for (let w = 1; w <= 24; w++) for (const [k] of first.next(w, 0)?.who ?? []) intro[k] = w;
  const late = Object.entries(FIRST_WAVE).filter(([k, w]) => w % 5 && intro[k] !== w);
  const alike = (a, b) => {
    const v = (l) => Object.fromEntries(l.map((o) => [o.kind, o.p]));
    const [x, y] = [v(a), v(b)];
    const dot = (p, q) => Object.keys(p).reduce((n, k) => n + p[k] * (q[k] ?? 0), 0);
    return dot(x, y) / Math.sqrt(dot(x, x) * dot(y, y));
  };
  let [led, all, onBoss, dull, back, sum, pairs] = [0, 0, 0, 0, 0, 0, 0];
  const seen = new Set();
  for (let run = 0; run < 300; run++) {
    const c = new Casting();
    let [last, before] = [undefined, null];
    for (let w = 4; w <= 31; w++) {
      const cast = c.next(w, 99);
      if (w % 5 === 0) {
        if (cast) onBoss++;
        continue;
      }
      all++;
      if (cast) led++, seen.add(cast.id);
      if (!cast && last === null) dull++;
      if (cast && cast === last) back++;
      last = cast;
      const mix = specials(w, 0.48, cast);
      if (before) (sum += alike(before, mix)), pairs++;
      before = mix;
    }
  }
  // Somebody's first time in the lab meets its locals there, however far they have been elsewhere.
  const lab = new Casting().next(2, 12, { parasite: 2, mutant: 5, blob: 7, psyker: 9 });
  const known = new Casting().next(2, 30, { parasite: 2, mutant: 5, blob: 7, psyker: 9 });
  return { late, led: led / all, onBoss, dull, back, alike: sum / pairs, seen: seen.size, lab: lab?.id, known: known?.id ?? null };
});
check(!plan.late.length, 'a newcomer is introduced to every kind in its first wave', plan.late);
check(plan.lab === 'new:parasite' && plan.known === null, 'the locals of a map are introduced to whoever has not met them', plan);
check(!plan.onBoss, 'boss waves belong to the boss', plan.onBoss);
check(plan.led > 0.65 && plan.led < 0.9 && !plan.dull && !plan.back, 'most waves are led, never two in a row are not, nobody leads twice in a row', plan);
check(plan.seen === 12, 'every cast gets its turn', plan.seen);
check(plan.alike < 0.5, 'two waves in a row are nothing alike', plan.alike);

// 2. In the game: the leaders are most of the specials, and a led wave is worth what a mixed one is.
const LED = [['heavies', 7], ['fuse', 9], ['swarm', 9], ['jump', 12], ['spit', 12], ['choir', 13], ['wall', 13], ['under', 17], ['pack', 13], ['lab', 23], ['champions', 18], ['ice', 23]];
const waves = await page.evaluate((LED) => {
  const { castById } = window.casts;
  const g = window.game;
  const count = (id, wave) => {
    window.lead(id, wave);
    const by = {};
    let elites = 0;
    const real = g.spawnZombie;
    g.spawnZombie = function (kind, ...a) {
      by[kind] = (by[kind] ?? 0) + 1;
      const z = real.call(this, kind, ...a);
      if (z.elite) elites++;
      return z;
    };
    // They never get to you: whoever comes in goes right out again, so the caps don't matter much.
    for (let i = 0; i < 9000 && g.toSpawn > 0; i++) {
      g.spawnT = 0;
      g.updateSpawning(1 / 60);
      if (i % 12 === 0) g.zombies = g.zombies.slice(-6);
    }
    g.spawnZombie = real;
    const n = Object.values(by).reduce((a, b) => a + b, 0);
    return { by, n, elites: elites / n };
  };
  return LED.map(([id, wave]) => {
    const { by, n, elites } = count(id, wave);
    const who = castById(id, wave).who.map(([k]) => k);
    const special = Object.entries(by).filter(([k]) => !['walker', 'runner', 'mimic'].includes(k));
    const of = (l) => l.reduce((a, [, v]) => a + v, 0);
    return { id, n, plain: 1 - of(special) / n, lead: of(special.filter(([k]) => who.includes(k))) / of(special), elites, left: g.toSpawn };
  });
}, LED);
for (const w of waves) {
  if (w.id === 'swarm') check(w.plain > 0.9, 'THE SWARM is nothing but walkers and runners', w);
  else if (w.id === 'champions') check(w.elites > 0.35, 'half of CHAMPIONS are elites', w);
  else check(w.lead > (w.id === 'choir' ? 0.35 : 0.6), `${w.id}: most of the specials are its own`, w);
}
check(waves.every((w) => w.left === 0), 'every one of them comes to an end', waves.filter((w) => w.left));

// 3. Nobody walks in side by side through a wall, and a row stays a row.
const rows = await page.evaluate(() => {
  const g = window.game;
  let [inWall, n, wide, sets] = [0, 0, 0, 0];
  for (const map of ['lot', 'subway', 'lab']) {
    window.lead('wall', 13, map);
    for (let i = 0; i < 900; i++) {
      const had = g.zombies.length;
      g.spawnT = 0;
      g.toSpawn = 50;
      g.updateSpawning(1 / 60);
      const row = g.zombies.slice(had).filter((z) => z.def.kind === 'shield');
      for (const z of row) n++, (inWall += g.pointInWall(z.x, z.y) ? 1 : 0);
      for (let k = 0; k + 2 < row.length; k += 3) {
        sets++;
        if (row[k].speed === row[k + 2].speed) wide++;
      }
      if (i % 5 === 0) g.zombies = [];
    }
  }
  return { inWall, n, wide, sets };
});
check(rows.n > 30 && !rows.inWall && rows.wide === rows.sets, 'shields come in threes, in step, and never inside a wall', rows);

// 4. One bomb sets off the next, and a whole string of them doesn't kill you by itself.
const string = await page.evaluate(() => {
  const g = window.game;
  window.lead('fuse', 13);
  g.toSpawn = 0;
  g.zombies = [];
  g.p.x = 1100;
  g.p.y = 700;
  g.p.hp = g.stats.maxHp;
  g.weapons[0].ammo = 0;
  g.weapons[0].reloadT = 99;
  for (let i = 0; i < 14; i++) g.spawnZombie(i % 2 ? 'bomber' : 'bloater', 1160 + i * 70, 700 + (i % 3) * 20).speed = 0;
  const hp = g.p.hp;
  g.killZombie(g.zombies[13], 0);
  const at = [];
  let alive = 13;
  for (let i = 0; i < 300 && alive; i++) {
    g.autoTarget = null;
    g.weapons[0].reloadT = 99;
    g.update(1 / 60);
    const now = g.zombies.filter((z) => !z.dead).length;
    if (now < alive) at.push(i);
    alive = now;
  }
  return { alive, frames: at.length, secs: at.at(-1) / 60, hp: g.p.hp / hp, max: g.stats.maxHp };
});
check(!string.alive && string.frames >= 6 && string.secs > 0.8, 'one bomb sets off the next, one after the other', string);
const close = await page.evaluate(() => {
  const g = window.game;
  window.lead('fuse', 13);
  g.toSpawn = 0;
  g.zombies = [];
  g.p.hp = g.stats.maxHp;
  for (let i = 0; i < 10; i++) g.spawnZombie('bomber', g.p.x + Math.cos(i) * 60, g.p.y + Math.sin(i) * 60).speed = 0;
  g.killZombie(g.zombies[0], 0);
  for (let i = 0; i < 60; i++) g.update(1 / 60);
  return { left: g.zombies.filter((z) => !z.dead).length, hp: g.p.hp / g.stats.maxHp };
});
check(!close.left && close.hp > 0.2, 'ten of them around you hurt, but the first blast is the worst of it', close);

// 5. You see who is coming: in the break, in the shop, and by name when the wave starts.
const told = await page.evaluate(async () => {
  const g = window.game;
  window.lead('', 11);
  g.casts.set(12, window.casts.castById('pack', 12));
  g.zombies = [];
  g.toSpawn = 0;
  g.levelsQueued = 0;
  g.waveCleared();
  g.levelsQueued = 0;
  window.ui.showBreather();
  const el = document.getElementById('breather');
  const box = document.querySelector('.breather-next').getBoundingClientRect();
  return { title: document.getElementById('breather-title').textContent, wave: document.getElementById('breather-wave').textContent, faces: el.querySelectorAll('.foe-tile .foe').length, high: el.getBoundingClientRect().height, wide: box.width };
});
check(told.title === 'THE PACK' && /12/.test(told.wave) && told.faces === 2, 'the break shows who leads the next wave', told);
check(told.high < 160 && told.wide < 360, 'and stays out of the way of both thumbs', told);
if (SHOTS) await page.waitForTimeout(500), await page.screenshot({ path: `${SHOTS}/break.png` });
const shop = await page.evaluate(() => {
  window.ui.showShop();
  const t = document.getElementById('shop-title');
  const next = document.getElementById('next-wave').getBoundingClientRect();
  return { text: t.textContent, faces: t.querySelectorAll('.foe').length, fits: t.getBoundingClientRect().right < next.left && document.documentElement.scrollWidth <= innerWidth };
});
check(/THE PACK/.test(shop.text) && shop.faces === 2 && shop.fits, 'so does the shop', shop);
if (SHOTS) await page.waitForTimeout(500), await page.screenshot({ path: `${SHOTS}/shop.png` });
const banner = await page.evaluate(() => {
  window.ui.show(null);
  window.game.startWave();
  return window.game.banner.text;
});
check(banner === 'THE PACK', 'the wave starts with their name', banner);
const plain = await page.evaluate(() => {
  const g = window.game;
  window.lead('', 12);
  g.casts.set(13, null);
  g.waveCleared();
  g.levelsQueued = 0;
  window.ui.showBreather();
  return { title: document.getElementById('breather-title').textContent, led: document.getElementById('breather').classList.contains('led') };
});
check(plain.title === 'NEXT: WAVE 13' && !plain.led, 'a wave nobody leads just has its number', plain);

// 6. The bosses: every map has its own at wave 10, and the small ones before and after it differ from run to run.
const bosses = await page.evaluate(() => {
  const { BossPlan } = window.bosses;
  const homes = window.places.map((m) => m.boss);
  const fifth = {};
  let [away, home, early, twice, back] = [0, 0, 0, 0, 0];
  for (let run = 0; run < 400; run++) {
    const at = homes[run % 7];
    const plan = new BossPlan(at);
    const got = [];
    for (let w = 5; w <= 35; w += 5) got.push(plan.next(w));
    if (got[1] === at) home++;
    if (got[0] === at || got[0] === 'zero') early++;
    if (new Set(got).size < 7) twice++;
    for (let w = 40; w <= 90; w += 5) {
      const k = plan.next(w);
      if (k === got.at(-1)) back++;
      got.push(k);
    }
    if (at === 'boss') fifth[got[0]] = (fifth[got[0]] ?? 0) + 1, away++;
  }
  // A run that goes on after a break has met two of them already.
  let again = 0;
  for (let i = 0; i < 100; i++) if (['titan', 'boss'].includes(new BossPlan('boss', Math.random, ['walker', 'titan', 'boss']).next(15))) again++;
  return { maps: new Set(homes).size, home, early, twice, back, again, kinds: Object.keys(fifth).length, most: Math.max(...Object.values(fifth)) / away };
});
check(bosses.maps === 7 && bosses.home === 400, 'every map has a boss of its own, waiting at wave 10', bosses);
check(bosses.kinds === 5 && bosses.most < 0.45 && !bosses.early, 'the first small boss is one of five, never Patient Zero, never the one who lives here', bosses);
check(!bosses.twice && !bosses.back && !bosses.again, 'all seven get their turn before anyone comes back', bosses);
const met = await page.evaluate(() => {
  const g = window.game;
  return ['graveyard', 'outpost'].map((map) => {
    window.lead(undefined, 9, map);
    const { kind } = g.ahead();
    g.wave = 9;
    g.zombies = [];
    g.startWave();
    return [kind, g.zombies.find((z) => window.bossKinds.has(z.def.kind))?.def.kind];
  });
});
check(met.join() === 'reaper,reaper,titan,titan', 'and that is who you were told about, and who comes', met);

// 7. The Daily Run really is the same for everyone.
const daily = await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  const g = window.game;
  const run = (best, runs) => {
    [meta.data.best, meta.data.totals.runs] = [best, runs];
    g.configure('daily');
    g.newRun();
    const out = [];
    for (let w = 1; w <= 24; w++) {
      g.wave = w - 1;
      const { kind, cast } = g.ahead();
      g.wave = w;
      g.planEvent();
      out.push(`${kind || cast?.id || '-'}+${g.nextUp}`);
    }
    return out.join(' ');
  };
  const [a, b] = [run(0, 0), run(30, 50)];
  const real = Date.now;
  const D = Date;
  // The same player, tomorrow.
  window.Date = class extends D {
    constructor(...x) {
      super(...(x.length ? x : [real() + 864e5]));
    }
    static now() {
      return real() + 864e5;
    }
  };
  const c = run(30, 50);
  window.Date = D;
  return { a, b, c };
});
check(daily.a === daily.b, 'a beginner and a veteran get the same daily run', daily);
check(daily.a !== daily.c, 'and tomorrow another one', daily);

// 8. A small boss is a small boss in everything it does: how hard it hits, by hand and with what it throws, how far
// it reaches and how long it rests. And the shots of one volley don't add up on whoever stands right in front.
const small = await page.evaluate(() => {
  const g = window.game;
  /** You against one boss that stays where it is. */
  const face = (kind, mini, far) => {
    window.lead('', 24, 'lot');
    g.entrance = null;
    g.toSpawn = 0;
    [g.zombies, g.spits, g.puddles, g.novas] = [[], [], [], []];
    // Later than the first big one, which is eased too.
    g.firstBoss = false;
    const [x, y] = [1000, 700];
    const z = g.spawnZombie(kind, x, y, mini ? { mini: true } : undefined);
    z.speed = 0;
    Object.assign(g.p, { x: x + z.r + far, y });
    if (z.boss) z.boss.t = z.boss.summon = 1e9;
    return z;
  };
  const wall = g.pointInWall;
  g.pointInWall = () => false;
  const hold = (z, secs, each) => {
    const at = { zx: z.x, zy: z.y, x: g.p.x, y: g.p.y };
    for (let t = 0; t < secs; t += 1 / 60) {
      z.hp = z.maxHp;
      z.attackCd = 9;
      g.toSpawn = 1;
      g.spawnT = 9;
      g.zombies = [z];
      g.puddles = [];
      Object.assign(g.p, { x: at.x, y: at.y, vx: 0, vy: 0 });
      Object.assign(z, { x: at.zx, y: at.zy, kx: 0, ky: 0 });
      each?.();
      g.update(1 / 60);
    }
  };
  const lost = (z, secs, go) => {
    g.p.hp = g.stats.maxHp = 1000;
    g.armor = 0;
    go(z);
    hold(z, secs);
    return 1000 - g.p.hp;
  };
  const shots = (kind, mini, secs) => {
    const z = face(kind, mini, 330);
    let [n, before] = [0, 0];
    hold(z, secs, () => {
      g.p.hp = g.stats.maxHp;
      const now = g.spits.length;
      if (now > before + 3) n++;
      before = now;
    });
    return n;
  };
  const spit = (mini, far) => lost(face('brood', mini, far), 1.4, (z) => ((z.brood.spit = 0), (z.brood.lay = 99)));
  const slam = (mini, far) => lost(face('juggernaut', mini, far), 1.6, (z) => (z.jug.slam = 0));
  const one = 10 * (1 + 0.04 * g.grade) * g.mercy();
  const out = {
    one,
    near: spit(false, 24), away: spit(false, 300), nearMini: spit(true, 24),
    slam: slam(false, 130), slamMini: slam(true, 90), slamMiniFar: slam(true, 150),
    volleys: [shots('brood', false, 60), shots('brood', true, 60)], souls: [shots('reaper', false, 120), shots('reaper', true, 120)],
  };
  g.pointInWall = wall;
  return out;
});
check(small.near > small.one * 1.2 && small.near < small.one * 2.05, 'five shots at once hurt like one and a bit, not like five', small);
check(Math.abs(small.nearMini / small.near - 0.6) < 0.02, 'what a small boss throws is softer, like its fists', small);
check(small.slam > 0 && small.slamMini > 0 && small.slamMiniFar === 0, 'a small Juggernaut shakes less ground', small);
check([small.volleys, small.souls].every(([a, b]) => b > 0 && b < a * 0.9), 'small ones rest longer between two attacks', small);

// 9. Whoever the Abomination calls comes out where the floor heaved, one per hole, never in a wall or off the map.
const called = await page.evaluate(async () => {
  const g = window.game;
  const { WORLD_W, WORLD_H } = await import('/src/maps.ts');
  const out = { calls: 0, came: 0, astray: 0, buried: 0, early: 0 };
  for (const { id: map } of window.places) {
    window.lead('', 24, map);
    g.entrance = null;
    // Next to the walls and in the corners, where it goes wrong if it does.
    const spots = [...g.map.walls.map((w) => [w.x + w.w + 60, w.y + w.h / 2]), [100, 100], [WORLD_W - 100, WORLD_H - 100]].filter(([x, y]) => x < WORLD_W - 90 && y < WORLD_H - 90 && !g.pointInWall(x, y));
    for (const [x, y] of spots.slice(-14)) {
      // You are far off: a bomber that climbs out at your feet goes off at once.
      const far = spots.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - y) > Math.hypot(a[0] - x, a[1] - y) ? b : a));
      Object.assign(g.p, { x: far[0], y: far[1] });
      [g.zombies, g.spits, g.puddles] = [[], [], []];
      const z = g.spawnZombie('boss', x, y);
      z.speed = 0;
      z.boss.t = 1e9;
      z.boss.summon = 1;
      let holes;
      for (let t = 0; t < 70 && z.boss.summon <= 1; t++) {
        g.toSpawn = 1;
        g.spawnT = 9;
        z.attackCd = 9;
        g.p.hp = g.stats.maxHp = 1e6;
        holes = z.boss.holes ?? holes;
        if (!holes && g.zombies.length > 1) out.early++;
        g.update(1 / 60);
      }
      const came = g.zombies.filter((o) => o !== z);
      out.calls++;
      out.came += came.length;
      out.astray += came.filter((o) => !holes.some((h) => Math.hypot(h.x - o.x, h.y - o.y) < 12)).length + Math.abs(came.length - holes.length);
      out.buried += holes.filter((h) => g.pointInWall(h.x, h.y) || h.x < 0 || h.y < 0 || h.x > WORLD_W || h.y > WORLD_H).length;
    }
  }
  return out;
});
check(called.calls > 40 && called.came >= called.calls * 3 && !called.astray && !called.early, 'whoever the Abomination calls climbs out where the floor heaved', called);
check(!called.buried, 'and never inside a wall or off the map', called);

if (errors.length) console.log('page errors', errors.slice(0, 5));
await browser.close();
await server.close();
console.log(bad || errors.length ? 'CASTS FAILED' : 'CASTS PASSED');
process.exit(bad || errors.length ? 1 : 0);
