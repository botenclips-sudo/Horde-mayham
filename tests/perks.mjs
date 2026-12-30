// Does every perk do something for every gun? You stand on a shooting range in front of fourteen who can't die, shoot
// at the nearest, and what lands is counted with and without the perk. A card nobody can use is a level-up thrown away: before
// this test, six perks did nothing at all for launchers and flames, and one evolution did nothing for any gun.
// Usage: npm run test:perks   (ONLY=smg,rifle and PERKS=pierce,crit for some; TABLE=1 for first levels and a single target too)
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { thumb } from './aim.mjs';

/** What a full set of the perk has to add to the damage, at least. */
const LEAST = 0.06;
const SECS = Number(process.env.SECS || 40);
/** Perks about your gun: these have to add damage with all of them. */
const GUN = ['hollow', 'trigger', 'hands', 'mags', 'pierce', 'ricochet', 'crit', 'explode', 'multi', 'payload', 'chainbombs', 'headhunter', 'railstorm'];
/** Perks that work whatever you hold. A new perk has to be put into one of the two lists. */
const REST = ['sprint', 'tough', 'greed', 'magnet', 'vampire', 'frost', 'nova', 'blades', 'drone', 'scavenger', 'blastdash', 'pyre', 'icehalo', 'droneswarm', 'bloodlust', 'thunderdash', 'midas'];

const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const errors = [];
const fails = [];
const pages = await Promise.all(
  Array.from({ length: 4 }, async () => {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
    page.on('pageerror', (e) => errors.push(String(e.stack || e)));
    await page.addInitScript(thumb);
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForFunction(() => window.ui);
    await page.evaluate(range);
    return page;
  }),
);

/** Puts `window.range(gun, perks, one, secs)` into the page: damage a second, and how much of the time somebody was slowed. */
async function range() {
  const { WEAPONS, PERKS } = await import('/src/data.ts');
  const { WORLD_W, WORLD_H } = await import('/src/maps.ts');
  window.requestAnimationFrame = () => 0;
  const g = window.game;
  g.sfx.play = g.sfx.loop = () => {};
  const crowd = [[70, -30], [80, 35], [120, 0], [135, -70], [150, 60], [175, -20], [190, 110], [205, -115], [215, 30], [240, -60], [260, 75], [280, 0], [300, -120], [310, 125]];
  const dice = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  window.range = (gun, perks, one, secs) => {
    Math.random = dice(12345);
    const def = WEAPONS.find((w) => w.id === gun);
    g.configure('endless');
    g.setMap('lot');
    g.newRun();
    g.wave = 5;
    g.startWave();
    g.map = { ...g.map, walls: [] };
    g.barrels = [];
    g.bullets.length = 0;
    g.goos.length = 0;
    const at = { x: WORLD_W / 2, y: WORLD_H / 2 };
    g.weapons = [{ def, level: 1, ammo: def.mag, reloadT: 0 }];
    g.wi = 0;
    for (const [id, n] of perks) {
      const p = PERKS.find((x) => x.id === id);
      for (let i = 0; i < n; i++) p.apply(g.stats);
      g.perkCounts.set(id, n);
    }
    g.weapons[0].ammo = g.weaponMag(g.weapons[0]);
    g.zombies.length = 0;
    const spots = one ? [[150, 0]] : crowd;
    const zs = spots.map(([x, y]) => g.spawnZombie('walker', at.x + x, at.y + y));
    for (const z of zs) z.maxHp = z.hp = 1e7;
    // They stand somewhere else every two seconds, in the same places for every perk.
    const place = dice(777);
    let stand = spots;
    let sum = 0;
    let slowed = 0;
    for (let i = 0; i < secs * 60; i++) {
      if (!one && i % 120 === 0) stand = spots.map(([x, y]) => [x + (place() - 0.5) * 50, y + (place() - 0.5) * 50]);
      Object.assign(g.p, at, { vx: 0, vy: 0, hp: 100 });
      Object.assign(g.cam, at);
      zs.forEach((z, k) => Object.assign(z, { x: at.x + stand[k][0], y: at.y + stand[k][1], kx: 0, ky: 0, speed: 0, attackCd: 9, charm: 0, frozenT: 0, stun: 0, slow: 0, chill: 0, psi: 0 }));
      Object.assign(g, { toSpawn: 1, spawnT: 9, levelsQueued: 0, quietT: 0, waveT: 10, event: null, powers: [], state: 'playing' });
      g.pickups.length = 0;
      g.input.touchMode = true;
      window.aimAt(window.nearest());
      g.update(1 / 60);
      if (zs.some((z) => z.slow > 0)) slowed++;
      for (const z of zs) {
        sum += 1e7 - z.hp;
        z.hp = 1e7;
      }
    }
    return { dps: sum / secs, slowed: slowed / secs / 60 };
  };
}

const { guns, perks, words } = await pages[0].evaluate(async () => {
  const { WEAPONS, PERKS, perkText, firesAs } = await import('/src/data.ts');
  return {
    guns: WEAPONS.map((w) => w.id),
    perks: PERKS.map((p) => ({ id: p.id, name: p.name, max: p.max, recipe: p.recipe })),
    words: WEAPONS.flatMap((w) => PERKS.map((p) => ({ gun: w.id, fire: firesAs(w), perk: p.id, one: perkText(p, w), all: perkText(p, w, p.max) }))),
  };
});
const of = Object.fromEntries(perks.map((p) => [p.id, p]));
for (const { id } of perks) if (!GUN.includes(id) && !REST.includes(id)) fails.push(`${id}: a new perk, put it into one of the two lists at the top of this test`);
// The card talks about the gun in your hand: no bullets for a flamethrower.
for (const w of words) for (const text of [w.one, w.all]) if (!text || (/bullet/i.test(text) && w.fire !== 'bullet' && w.fire !== 'lance')) fails.push(`${w.gun}, ${w.perk}: the card says "${text}"`);

/** Damage a second in the crowd (or against one), measured once per kit. */
const known = new Map();
const kit = (id, n) => (of[id].recipe ? [[of[id].recipe[0], of[of[id].recipe[0]].max], [of[id].recipe[1], 1], [id, 1]] : [[id, n]]);
const without = (id) => (of[id].recipe ? kit(id).slice(0, 2) : []);
const name = (gun, list, one, secs) => JSON.stringify([gun, list, one, secs]);
async function measure(asks) {
  const todo = [...new Map(asks.map((a) => [name(...a), a])).values()].filter((a) => !known.has(name(...a)));
  await Promise.all(pages.map(async (page) => {
    for (let a; (a = todo.shift()); ) known.set(name(...a), await page.evaluate((a) => window.range(...a), a));
  }));
}
const gain = (gun, id, n, one, secs) => known.get(name(gun, kit(id, n), one, secs)).dps / known.get(name(gun, without(id), one, secs)).dps - 1;
const both = (gun, id, n, one, secs) => [[gun, kit(id, n), one, secs], [gun, without(id), one, secs]];

const wanted = process.env.PERKS?.split(',') ?? GUN;
const who = process.env.ONLY?.split(',') ?? guns;
const cells = who.flatMap((gun) => wanted.map((id) => ({ gun, id })));
await measure(cells.flatMap((c) => both(c.gun, c.id, of[c.id].max, false, SECS)));
// Luck can hide a small gain. Those have to show it again, for longer, and against one who stands alone.
const small = cells.filter((c) => gain(c.gun, c.id, of[c.id].max, false, SECS) < LEAST * 2);
await measure(small.flatMap((c) => [...both(c.gun, c.id, of[c.id].max, false, SECS * 5), ...both(c.gun, c.id, of[c.id].max, true, SECS * 5)]));
for (const c of small) {
  const got = [false, true].map((one) => gain(c.gun, c.id, of[c.id].max, one, SECS * 5));
  if (Math.max(...got) < LEAST) fails.push(`${c.gun}: a full ${of[c.id].name} adds ${got.map((v) => `${Math.round(v * 100)}%`).join(' in the crowd and ')} against one`);
}
// Frost Rounds slow with every gun (a frame counts when somebody was hit in it).
await measure(who.map((gun) => [gun, [['frost', 1]], false, 10]));
for (const gun of who) if (!known.get(name(gun, [['frost', 1]], false, 10)).slowed) fails.push(`${gun}: Frost Rounds slow nobody`);

const pct = (v) => `${Math.round(v * 100)}`;
if (process.env.TABLE) {
  const levels = wanted.flatMap((id) => (of[id].max > 1 ? [[id, 1], [id, of[id].max]] : [[id, 1]]));
  await measure(who.flatMap((gun) => levels.flatMap(([id, n]) => [...both(gun, id, n, false, SECS), ...both(gun, id, n, true, SECS)])));
  console.log(`added damage in %, crowd/one\n${''.padEnd(12)}${levels.map(([id, n]) => `${id.slice(0, 8)}${n}`.padStart(10)).join('')}`);
  for (const gun of who) console.log(gun.padEnd(12) + levels.map(([id, n]) => [false, true].map((one) => pct(gain(gun, id, n, one, SECS))).join('/').padStart(10)).join(''));
} else {
  console.log(`added damage in %, full perk, crowd\n${''.padEnd(12)}${wanted.map((id) => id.slice(0, 10).padStart(11)).join('')}`);
  for (const gun of who) console.log(gun.padEnd(12) + wanted.map((id) => pct(gain(gun, id, of[id].max, false, SECS)).padStart(11)).join(''));
}
if (errors.length) fails.push(...new Set(errors.map((e) => e.slice(0, 300))));
for (const f of fails) console.log('FAIL', f);
await browser.close();
await server.close();
console.log(fails.length ? `PERKS TEST FAILED (${fails.length})` : 'PERKS TEST PASSED: every perk does something for every gun');
process.exit(fails.length ? 1 : 0);
