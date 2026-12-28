// How good is a gun, how dangerous is a cast or a boss? The test player (tests/bot.mjs) fights single waves with its
// health filled up all the time, and this compares what came of it. Run it after changing one of them.
//
// Usage: npm run measure -- guns      what each gun does to a crowd and to a boss, next to the rifle: the `power` in src/data.ts
//        npm run measure -- casts     what a wave led by each cast costs you, next to a mixed one (src/casts.ts)
//        npm run measure -- bosses    what the wave of each boss costs you, next to the Abomination's (src/bossPlan.ts)
//        npm run measure -- perks     what one pick of each perk brings, and all of its levels, next to a run without it
//   ONLY=rifle,smg   just these
//   WAVE=12          which wave
//   MAP=lot
//   SEEDS=8          how many tries each: under 8 it is mostly luck
//   GUNS=rifle:4     what you hold (id:level), PERKS=hollow:3,trigger:2 what you have picked. Otherwise what a run that far tends to have
//   SKILL=average    novice | average | good
//   FPS=60           pictures a second: 30 is a slow phone, 120 a new one
//   MORTAL=1         casts and bosses: health runs out like it does in a run, and this counts who doesn't make it
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { openBot } from './bot.mjs';

const env = process.env;
const what = process.argv[2] ?? 'guns';
const only = env.ONLY?.split(',');
const map = env.MAP || 'lot';
const SEEDS = Array.from({ length: Number(env.SEEDS || 8) }, (_, i) => i + 1);
const list = (t) => t.split(',').filter(Boolean).map((x) => [x.split(':')[0], Number(x.split(':')[1] || 1)]);

/** What a run that gets this far tends to hold. */
const KIT = [
  [22, 'tesla:8', 'hollow:6,trigger:4,crit:4,pierce:3,headhunter:1,tough:4,scavenger:2,vampire:3'],
  [17, 'minigun:7', 'hollow:5,trigger:5,crit:4,pierce:3,railstorm:1,vampire:3,tough:3'],
  [12, 'minigun:3', 'hollow:3,trigger:2,crit:3,tough:2,pierce:2,vampire:2'],
  [9, 'rifle:3,shotgun:2', 'hollow:3,trigger:2,tough:2,pierce:1'],
  [7, 'rifle:2,shotgun:1', 'hollow:2,trigger:2,tough:1'],
  [0, 'rifle:1', 'hollow:1,trigger:1'],
];
const wave = Number(env.WAVE || (what === 'guns' ? 11 : what === 'perks' ? 9 : 12));
const kit = KIT.find(([from]) => wave >= from);
const [guns, perks] = [list(env.GUNS || kit[1]), list(env.PERKS || kit[2])];

const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const errors = [];
const pages = await Promise.all(Array.from({ length: 4 }, () => openBot(browser, server.resolvedUrls.local[0], { seed: 1, skill: env.SKILL || 'average', errors })));
const ids = await pages[0].evaluate(async () => ({ guns: window.dataMod.WEAPONS.map((w) => w.id), casts: (await import('/src/casts.ts')).CASTS.map((c) => [c.id, c.from]), bosses: window.dataMod.BOSS_ORDER, perks: window.dataMod.PERKS.map((p) => [p.id, p.max, p.recipe]) }));

/** Runs every trial, four at a time. Results by name, in order. */
async function fight(trials) {
  const out = new Map(trials.map(([name]) => [name, []]));
  const jobs = trials.flatMap(([name, o]) => SEEDS.map((seed) => [name, { guns, perks, wave, map, seed, ...o }]));
  await Promise.all(
    pages.map(async (page) => {
      while (jobs.length) {
        const [name, o] = jobs.shift();
        out.get(name).push(await page.evaluate((o) => window.bot.trial(o), o));
      }
    }),
  );
  return out;
}
const mean = (rs, k) => rs.reduce((n, r) => n + r[k], 0) / rs.length;
const pick = (all, always) => all.filter((id) => id === always || !only || only.includes(id));
const pct = (a, b) => `${Math.round((a / b) * 100)}%`.padStart(6);

if (what === 'guns') {
  // The same level and perks for everyone. A crowd that never ends, then a boss who never dies.
  const all = pick(ids.guns, 'rifle');
  const hold = (id) => ({ guns: [[id, 2]], perks: list(env.PERKS || 'hollow:2,trigger:1,tough:2'), secs: 30 });
  const crowd = await fight(all.map((id) => [id, hold(id)]));
  const boss = await fight(all.map((id) => [id, { ...hold(id), secs: 18, target: 'boss' }]));
  const [c0, b0] = [mean(crowd.get('rifle'), 'dealt'), mean(boss.get('rifle'), 'dealt')];
  console.log(`damage per second next to the rifle, wave ${wave}, ${SEEDS.length} tries\n${''.padEnd(13)} crowd  boss`);
  for (const id of all.sort((a, b) => mean(crowd.get(b), 'dealt') - mean(crowd.get(a), 'dealt'))) console.log(id.padEnd(13), pct(mean(crowd.get(id), 'dealt'), c0), pct(mean(boss.get(id), 'dealt'), b0));
} else if (what === 'perks') {
  // Everybody holds the same gun and a few perks. An evolution comes on top of what it is made of, next to just that.
  const base = list(env.PERKS || 'hollow:2,trigger:1,tough:2');
  const gun = list(env.GUNS || 'rifle:3');
  const plus = (...more) => [...base.filter(([id]) => !more.some(([m]) => m === id)), ...more.map(([id, n]) => [id, n + (base.find(([b]) => b === id)?.[1] ?? 0)])];
  const rows = [['-', base]];
  for (const [id, max, recipe] of ids.perks) {
    if (only && !only.includes(id)) continue;
    if (recipe) {
      const made = recipe.map((r, i) => [r, i ? Math.max(1, base.find(([b]) => b === r)?.[1] ?? 0) : ids.perks.find(([p]) => p === r)[1]]);
      const kit = [...base.filter(([b]) => !recipe.includes(b)), ...made];
      rows.push([`(${recipe.join('+')})`, kit], [id, [...kit, [id, 1]], `(${recipe.join('+')})`]);
    } else {
      rows.push([`${id} +1`, plus([id, 1])]);
      const left = max - (base.find(([b]) => b === id)?.[1] ?? 0);
      if (left > 1) rows.push([`${id} +${left}`, plus([id, left])]);
    }
  }
  const all = (extra) => fight(rows.map(([name, perks]) => [name, { guns: gun, perks, ...extra }]));
  const [crowd, boss, whole] = [await all({ secs: 30 }), await all({ secs: 18, target: 'boss' }), await all({})];
  console.log(`next to a run without it: ${gun.map((g) => g.join(' ')).join(', ')}, wave ${wave}, ${SEEDS.length} tries\n${''.padEnd(20)} damage to       health lost        time  cash   XP\n${''.padEnd(20)}  crowd   boss   crowd    wave`);
  for (const [name, , next = '-'] of rows) {
    const of = (res, k) => pct(mean(res.get(name), k), mean(res.get(next), k));
    console.log(name.padEnd(20), of(crowd, 'dealt'), of(boss, 'dealt'), ' ', of(crowd, 'net'), ' ', of(whole, 'net'), ' ', of(whole, 't'), of(whole, 'cash'), of(whole, 'xp'));
  }
} else {
  const bosses = what === 'bosses';
  const base = bosses ? 'boss' : 'mixed';
  const all = pick(bosses ? ids.bosses : ['mixed', ...ids.casts.filter(([, from]) => wave >= from).map(([id]) => id)], base);
  const mortal = !!env.MORTAL;
  const res = await fight(all.map((id) => [id, { mortal, ...(bosses ? { boss: id } : { cast: id === 'mixed' ? '' : id }) }]));
  if (mortal) {
    console.log(`killed in wave ${wave} on ${map}, ${SEEDS.length} tries, full health at the start`);
    for (const [id, rs] of res) {
      const dead = rs.map((r) => r.died).filter(Boolean);
      console.log(id.padEnd(12), String(dead.length).padStart(3), pct(dead.length, rs.length), `health lost ${Math.round(mean(rs, 'hurt'))}`.padStart(17), ' ', dead.join(', '));
    }
  }
  const at = (k) => mean(res.get(base), k);
  if (!mortal) console.log(`health lost in wave ${wave} on ${map}, ${SEEDS.length} tries\n${''.padEnd(12)}  all of it      worst 5 s    ${bosses ? 'boss down  ' : ''}cleared  who did it`);
  for (const [id, rs] of mortal ? [] : res) {
    const by = {};
    for (const r of rs) for (const [k, n] of Object.entries(r.by)) by[k] = (by[k] ?? 0) + n / rs.length;
    const who = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, n]) => `${k} ${Math.round(n)}`).join(', ');
    console.log(id.padEnd(12), String(Math.round(mean(rs, 'hurt'))).padStart(5), pct(mean(rs, 'hurt'), at('hurt')), String(Math.round(mean(rs, 'worst'))).padStart(6), pct(mean(rs, 'worst'), at('worst')), bosses ? `${Math.round(mean(rs, 'down'))} s`.padStart(9) : '', `${Math.round(mean(rs, 't'))} s`.padStart(8), ' ', who);
  }
}
if (errors.length) console.log('page errors', [...new Set(errors)].slice(0, 5));
await browser.close();
await server.close();
process.exit(errors.length ? 1 : 0);
