// Human-like playtest: plays whole runs from a real save at phone size through the real menus, and
// reports how the run felt in numbers (time per wave, damage per wave, dead air, level-ups, what killed it).
// The bot (tests/bot.mjs) only sees what is on screen, reacts late and misjudges, so its results move the way a person's would.
//
// Usage: node tests/playtest.mjs
//   RUNS=5        runs in a row on the same save (a "career"); brains are spent between runs like a player would
//   CAREERS=1     independent fresh saves (each its own seed)
//   SKILL=average novice | average | good
//   SEED=1        same seed, same randomness
//   SHOTS=dir     phone screenshots every few seconds of play and of every menu it meets
//   JSON=file     full results, for before/after comparisons
//   MAXWAVE=40    stop a run that gets this far
//   FPS=60        pictures a second: 30 is a slow phone, 120 a new one
//   MODE / MAP    play something other than what a fresh save starts with
//   RULE=giants   the weekly run with this rule (src/weekly.ts), on its map of the week or on MAP
//   BRAINS=300    spent before the first run, to play as somebody who has been here a while
//   BEST=15       and who has been this far: they get led waves (src/casts.ts) instead of introductions
//   STORY=1       the story missions in order, RUNS tries in all: the next one opens when you win. STORY=4 starts at mission 4
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { openBot } from './bot.mjs';

const env = process.env;
const RUNS = Number(env.RUNS || 5);
const CAREERS = Number(env.CAREERS || 1);
const SKILL = env.SKILL || 'average';
const SEED = Number(env.SEED || 1);
const MAXWAVE = Number(env.MAXWAVE || 40);
const STORY = Number(env.STORY || 0);
const SHOTS = env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = `${server.resolvedUrls.local[0]}${env.RULE ? `?rule=${env.RULE}${env.MAP ? `&on=${env.MAP}` : ''}` : ''}`;
const browser = await chromium.launch();
const errors = [];

async function career(seed) {
  const page = await openBot(browser, url, { seed, skill: SKILL, width: Number(env.W || 740), height: Number(env.H || 360), sharp: SHOTS ? 2 : 1, errors });
  let n = 0;
  const shot = async (name) => {
    if (!SHOTS) return;
    await page.evaluate(() => window.game.render(1 / 60));
    await page.screenshot({ path: `${SHOTS}/c${seed}-${String(n++).padStart(3, '0')}-${name}.png` });
  };
  await shot('title');
  const out = [];
  for (let r = 1; r <= RUNS; r++) {
    await page.evaluate((o) => window.bot.begin(o), { mode: STORY ? 'campaign' : env.RULE ? 'weekly' : env.MODE, map: env.MAP, story: STORY, brains: Number(env.BRAINS || 0), best: Number(env.BEST || 0) });
    let last = null;
    for (;;) {
      // A slice of play; screenshots land between slices.
      last = await page.evaluate((a) => window.bot.play(a), { secs: SHOTS ? 6 : 120, maxWave: MAXWAVE, stopOnMenus: !!SHOTS });
      if (last.menu) await shot(`r${r}-w${last.wave}-${last.menu}`);
      else await shot(`r${r}-w${last.wave}`);
      if (last.over) break;
      if (last.menu) await page.evaluate(() => window.bot.answer());
    }
    const res = await page.evaluate(() => window.bot.end());
    out.push(res);
    await shot(`r${r}-over`);
    const bought = await page.evaluate(() => window.bot.spend());
    res.bought = bought;
    if (!env.QUIET) console.log(`career ${seed} run ${r}: ${line(res)}`);
  }
  await page.close();
  return out;
}

const f1 = (v) => (Math.round(v * 10) / 10).toString();
function line(r) {
  if (r.op) return `mission ${r.op} ${r.won ? `won, ${r.stars} star${r.stars > 1 ? 's' : ''}` : `lost${r.killer ? ` to ${r.killer}` : ''} with ${Math.round(r.share * 100)}% done`}${r.gen === undefined ? '' : ` · generator ${Math.round(r.gen * 100)}%`} · ${Math.round(r.time)} s · ${r.kills} kills · ${r.took} hits taken · bought ${r.bought.join(', ') || '-'}`;
  return `wave ${r.wave} ${r.end}${r.killer ? ` by ${r.killer}` : ''} · ${Math.floor(r.time / 60)}:${String(Math.round(r.time % 60)).padStart(2, '0')} · ${r.kills} kills · lvl ${r.level}, ${r.perks} perks, evo ${r.evos} · guns ${r.guns.join('/')} · dead air ${Math.round(r.deadAir * 100)}% · menus ${r.menus} · brains +${r.brains} · bought ${r.bought.join(', ') || '-'}`;
}

const all = [];
const PAR = Math.min(CAREERS, SHOTS ? 1 : 4);
let next = 0;
await Promise.all(
  Array.from({ length: PAR }, async () => {
    while (next < CAREERS) {
      const c = next++;
      all[c] = await career(SEED + c);
    }
  }),
);

// ------------------------------------------------------------ summary
const med = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
console.log(`\n${SKILL}, ${CAREERS} careers x ${RUNS} runs`);
console.log('run  wave(med, range)  minutes  first level  dead air  menus/min  evo  brains');
for (let r = 0; r < RUNS; r++) {
  const rs = all.map((c) => c[r]);
  const w = rs.map((x) => x.wave);
  console.log(`${String(r + 1).padStart(3)}  ${String(med(w)).padStart(4)} (${Math.min(...w)}-${Math.max(...w)})`.padEnd(24), f1(mean(rs.map((x) => x.time)) / 60).padStart(6), `${med(rs.map((x) => x.levelT[0] ?? 0))}s`.padStart(10), `${Math.round(mean(rs.map((x) => x.deadAir)) * 100)}%`.padStart(9), f1(mean(rs.map((x) => (x.menus / x.time) * 60))).padStart(9), f1(mean(rs.map((x) => x.evos))).padStart(6), String(Math.round(mean(rs.map((x) => x.brains)))).padStart(6));
}
const flat = all.flat();
if (STORY) {
  console.log('\nmission  tries  won  tries to win (med, worst)  secs  hits taken  stars  health left  lost to');
  for (let n = STORY; n <= 8; n++) {
    const rs = flat.filter((r) => r.op === n);
    if (!rs.length) continue;
    const won = rs.filter((r) => r.won);
    const need = all.map((c) => c.filter((r) => r.op === n)).filter((c) => c.some((r) => r.won)).map((c) => c.findIndex((r) => r.won) + 1);
    const by = {};
    for (const r of rs) if (!r.won) by[r.killer] = (by[r.killer] ?? 0) + 1;
    console.log(String(n).padStart(7), String(rs.length).padStart(6), `${Math.round((won.length / rs.length) * 100)}%`.padStart(5), `${med(need)}, ${Math.max(0, ...need)}`.padStart(18), f1(mean(rs.map((r) => r.time))).padStart(12), f1(mean(rs.map((r) => r.took))).padStart(9), f1(mean(won.map((r) => r.stars))).padStart(8), `${Math.round(mean(won.map((r) => r.hpLeft)) * 100)}%`.padStart(9), `  ${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  }
}
{
  const sum = {};
  let played = 0;
  for (const r of flat) {
    played += r.time;
    for (const [k, v] of Object.entries(r.why)) sum[k] = (sum[k] ?? 0) + v;
  }
  console.log('\nnobody on screen:', Object.entries(sum).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((v / played) * 100)}%`).join(', '));
}
{
  // Screens that come up by themselves. Several in a row, with nothing played in between, are one stop.
  const gaps = [];
  let [stops, fights] = [0, 0];
  for (const r of flat) {
    let last = -1;
    for (const [t, , , how] of r.stops.filter((s) => s[3] !== 'asked')) {
      if (last < 0 || t - last > 0.2) {
        stops++;
        if (how === 'fight') fights++;
        if (last >= 0) gaps.push(t - last);
      }
      last = t;
    }
  }
  const mins = flat.reduce((a, r) => a + r.time, 0) / 60;
  const within = (s) => `${Math.round((gaps.filter((g) => g < s).length / Math.max(1, gaps.length)) * 100)}%`;
  console.log(`stopped by a screen ${f1(stops / mins)} times a minute, ${f1(fights / mins)} of them in a fight; ${Math.round(med(gaps))} s between two, ${within(10)} within 10 s, ${within(30)} within 30 s`);
}
{
  const near = flat.filter((r) => r.close?.length);
  if (near.length) console.log('end screen: something affordable', `${Math.round((near.filter((r) => r.close[0] >= 1).length / near.length) * 100)}%,`, 'a goal at least 70% done', `${Math.round((near.filter((r) => r.close.some((f) => f >= 0.7 && f < 1)).length / near.length) * 100)}%`);
}
{
  // How the surprises go: how many came up, how many were won, how long they took and what they cost.
  const seen = {};
  for (const r of flat) for (const e of r.events ?? []) (seen[e.kind] ??= []).push(e);
  const over = (es) => es.filter((e) => e.how !== 'died');
  for (const [kind, es] of Object.entries(seen).sort())
    console.log(`event ${kind.padEnd(9)} ${String(es.length).padStart(3)} times, won ${Math.round((es.filter((e) => e.how === 'won').length / es.length) * 100)}%, died in it ${es.filter((e) => e.how === 'died').length}, ${f1(mean(over(es).map((e) => e.secs)))} s, health lost ${f1(mean(over(es).map((e) => e.lost)))}`);
}
{
  // A boss nobody sees is no boss fight.
  const sum = {};
  for (const r of flat)
    for (const [k, b] of Object.entries(r.bosses)) {
      const o = (sum[k] ??= { n: 0, t: 0, seen: 0 });
      o.n++;
      o.t += b.t;
      o.seen += b.seen;
    }
  for (const [k, o] of Object.entries(sum)) console.log(`boss ${k.padEnd(10)} ${String(o.n).padStart(3)} runs, ${f1(o.t / o.n)} s each, on screen ${Math.round((o.seen / o.t) * 100)}% of the time`);
}
console.log('\nwave  runs  secs  quiet  dmg taken  lowest hp  on screen (avg, peak, alive)  level-ups  kills off screen  deaths  slow-mo  shouts/min  loot on floor  slowest loot');
const maxW = Math.max(...flat.map((r) => r.wave));
for (let w = 1; w <= Math.min(maxW, 30); w++) {
  const ws = flat.flatMap((r) => r.waves.filter((x) => x.wave === w));
  if (!ws.length) continue;
  const deaths = flat.filter((r) => r.end === 'died' && r.wave === w).length;
  console.log(String(w).padStart(4), String(ws.length).padStart(5), f1(mean(ws.map((x) => x.t))).padStart(6), f1(mean(ws.map((x) => x.quiet))).padStart(5), f1(mean(ws.map((x) => x.dmg))).padStart(8), `${Math.round(mean(ws.map((x) => x.minHp)) * 100)}%`.padStart(9), f1(mean(ws.map((x) => x.sum / x.t))).padStart(12), f1(mean(ws.map((x) => x.peak))).padStart(6), f1(mean(ws.map((x) => x.alive / x.t))).padStart(6), f1(mean(ws.map((x) => x.lv))).padStart(12), `${Math.round((mean(ws.map((x) => x.off)) / Math.max(1, mean(ws.map((x) => x.kills)))) * 100)}%`.padStart(14), String(deaths).padStart(12), `${Math.round((mean(ws.map((x) => x.slow)) / mean(ws.map((x) => x.t))) * 100)}%`.padStart(8), f1((mean(ws.map((x) => x.shouts)) / mean(ws.map((x) => x.t))) * 60).padStart(11), f1(mean(ws.map((x) => x.loot / x.t))).padStart(14), `${f1(Math.max(...ws.map((x) => x.chase)))} s`.padStart(13));
}
for (const r of flat) for (const w of r.waves) if (w.stuck) console.log('LONG WAVE', w.wave, JSON.stringify(w.stuck));
const hits = {};
for (const r of flat) for (const [k, v] of Object.entries(r.hits)) hits[k] = (hits[k] ?? 0) + v;
const tot = Object.values(hits).reduce((a, b) => a + b, 0) || 1;
console.log('\ndamage from:', Object.entries(hits).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k} ${Math.round((v / tot) * 100)}%`).join(', '));
const killers = {};
for (const r of flat) if (r.killer) killers[r.killer] = (killers[r.killer] ?? 0) + 1;
console.log('killed by:', Object.entries(killers).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
if (env.JSON) writeFileSync(env.JSON, JSON.stringify(all));
console.log(errors.length ? `ERRORS ${errors.length}: ${errors.slice(0, 3).join(' | ')}` : 'no page errors');
await browser.close();
await server.close();
process.exitCode = errors.length ? 1 : 0;
