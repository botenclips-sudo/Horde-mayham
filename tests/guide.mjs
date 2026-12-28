// The field guide (src/guide.ts): it knows every enemy there is, counts them over all runs, pays each rank once, and
// whoever knows a kind hits it harder. SHOTS=dir saves pictures.
// Usage: npm run test:guide
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { tap } from './tap.mjs';

const { SHOTS } = process.env;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
await page.addInitScript(() => (Element.prototype.requestFullscreen = undefined));
const fails = [];
const check = (ok, what, more) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === undefined ? '' : `: ${JSON.stringify(more)}`}`);
  if (!ok) fails.push(what);
};
const shot = async (name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
const ready = async () => {
  await page.waitForFunction(() => window.ui && !document.getElementById('boot'), null, { polling: 100 });
  await page.evaluate(async () => {
    window.meta = (await import('/src/meta.ts')).meta;
    window.lore = await import('/src/guide.ts');
    window.report = (kinds, more) => ({ ...window.game.constructor.emptyReport(), wave: 5, killsByKind: kinds, ...more });
    window.fight = (wave = 6) => {
      const g = window.game;
      g.configure('endless');
      g.setMap('lot');
      g.newRun();
      g.wave = wave - 1;
      g.state = 'between';
      g.startWave();
      g.entrance = null;
      g.drop.phase = 'done';
      g.event = null;
      g.toSpawn = 0;
      g.zombies = [];
      window.ui.show(null);
    };
    /** What one hit of 100 takes from a fresh one of this kind. */
    window.hit = (kind, who = '') => {
      const g = window.game;
      const z = g.spawnZombie(kind, g.p.x + 300, g.p.y);
      z.hp = z.maxHp = 1e6;
      g.as(who, () => g.damageZombie(z, 100, 0, false, 0, true));
      z.dead = true;
      return Math.round((1e6 - z.hp) * 100) / 100;
    };
  });
};
await page.goto(server.resolvedUrls.local[0]);
await ready();

// ------------------------------------------------------------------ who is in it
const book = await page.evaluate(async () => {
  const { ZOMBIES, BOSS_KINDS } = await import('/src/data.ts');
  const { deathCause } = await import('/src/deaths.ts');
  const { KINDS, FOES, goalsOf } = window.lore;
  const odd = [];
  for (const k of KINDS) {
    const goals = goalsOf(k);
    if (!FOES[k]?.[0] || !FOES[k][1]) odd.push([k, 'no text']);
    if (!deathCause(k)?.tip) odd.push([k, 'no tip']);
    if (goals.length !== 3 || !(goals[0] > 0 && goals[0] < goals[1] && goals[1] < goals[2])) odd.push([k, 'goals', goals]);
  }
  return { missing: Object.keys(ZOMBIES).filter((k) => !KINDS.includes(k)), n: KINDS.length, twice: KINDS.length - new Set(KINDS).size, bosses: KINDS.filter((k) => BOSS_KINDS.has(k)).length, odd };
});
check(book.n === 33 && !book.twice && book.bosses === 7 && book.missing.sort().join() === 'egg,goldback', 'the guide has every enemy but the eggs and the one with the gold', book);
check(!book.odd.length, 'each with a name, what it does, how to beat it, and three goals that rise', book.odd);

// ------------------------------------------------------------------ counting
const pays = await page.evaluate(() => {
  const { meta, report } = window;
  const { guide, goalsOf, payOf } = window.lore;
  const run = (kinds, more) => {
    const had = meta.data.brains;
    const r = meta.finishRun(report(kinds, more));
    return { got: meta.data.brains - had - r.badges.reduce((a, b) => a + b.reward, 0) - r.missionsDone.reduce((a, m) => a + m.reward, 0), hunts: r.hunts, met: r.met };
  };
  // Badges, missions and levels pay as well: without them only the ranks are left.
  meta.data.xp = -1e9;
  const [one, two, three] = goalsOf('spitter');
  const out = { goals: [one, two, three], pays: [1, 2, 3].map((r) => payOf('spitter', r)) };
  out.short = run({ spitter: one - 1 });
  out.first = run({ spitter: 1 });
  out.none = run({ spitter: 1 });
  out.rest = run({ spitter: three });
  out.full = run({ spitter: three });
  out.boss = run({ reaper: 1 });
  out.eggs = run({ egg: 500, goldback: 9 });
  out.killed = guide.killed('spitter');
  out.rank = guide.rank('spitter');
  return out;
});
check(pays.short.got === 0 && !pays.short.hunts.length && pays.short.met.join() === 'spitter', 'one short of the goal: no rank yet, but you have met them', pays.short);
check(pays.first.got === pays.pays[0] && pays.first.hunts.length === 1 && !pays.first.met.length, 'the last one, in the next run, brings the rank and its brains', pays.first);
check(pays.none.got === 0, 'once', pays.none);
check(pays.rest.got === pays.pays[1] + pays.pays[2] && pays.rest.hunts.length === 2, 'two ranks in one run pay both', pays.rest);
check(pays.full.got === 0 && pays.rank === 3 && pays.killed === 2 * pays.goals[2] + pays.goals[0] + 1, 'after the last rank only the number goes up', pays);
check(pays.boss.got > pays.pays[0] && pays.boss.met.join() === 'reaper', 'a boss pays more', pays.boss);
check(pays.eggs.got === 0 && !pays.eggs.hunts.length && !pays.eggs.met.length, 'eggs and gold thieves do not count', pays.eggs);

await page.reload();
await ready();
const kept = await page.evaluate(() => [window.lore.guide.killed('spitter'), window.lore.guide.rank('spitter'), window.lore.guide.killed('reaper')]);
check(kept[0] === pays.killed && kept[1] === 3 && kept[2] === 1, 'all of it is still there the next time', kept);

// ------------------------------------------------------------------ what it does in a fight
const edge = await page.evaluate(() => {
  const { guide, goalsOf } = window.lore;
  window.fight();
  const g = window.game;
  const [one] = goalsOf('webber');
  const out = { none: window.hit('webber'), three: window.hit('spitter'), friend: window.hit('spitter', 'somebody') };
  const said = [];
  const { onHunt } = g.hooks;
  g.hooks.onHunt = (kind, rank) => said.push(`${kind} ${rank}`);
  for (let i = 0; i < one - 1; i++) g.creditKill('webber', false, g.p.x, g.p.y, 10);
  out.before = window.hit('webber');
  g.creditKill('webber', false, g.p.x, g.p.y, 10);
  out.after = window.hit('webber');
  for (let i = 0; i < 20; i++) g.creditKill('webber', false, g.p.x, g.p.y, 10);
  for (let i = 0; i < 40; i++) g.creditKill('egg', false, g.p.x, g.p.y, 10);
  g.hooks.onHunt = onHunt;
  out.said = said;
  out.counted = guide.killed('webber');
  // The next run starts with what this one has brought only when it has been counted.
  g.news.clear();
  g.hooks.onHunt('leaper', 1);
  out.quiet = g.news.awards.length;
  g.hooks.onHunt('titan', 2);
  out.boss = g.news.awards.length;
  g.hooks.onHunt('leaper', 2);
  out.award = g.news.awards[0];
  g.banner.t = 0;
  return out;
});
check(edge.none === 100 && edge.three === 110, 'three ranks: 10% more damage to that kind, and to no other', edge);
check(edge.friend === 100, 'what a friend hits goes by what the friend knows', edge.friend);
check(edge.before === 100 && edge.after === 103 && edge.said.join() === 'webber 1' && edge.counted === 0, 'a rank reached in a fight counts at once, and is told once', edge);
check(!edge.quiet && !edge.boss && edge.award?.foe === 'leaper' && /II$/.test(edge.award.what) && edge.award.gain === '+6% damage', 'the first ranks and those for bosses come without a word, the others with a face', edge);
await page.waitForFunction(() => window.game.news.awards[0]?.t > 0.6, null, { polling: 50, timeout: 9000 }).catch(() => check(false, 'the announcement comes'));
await shot('1-announced');

// ------------------------------------------------------------------ the end of a run
await page.evaluate(() => {
  const { guide, goalsOf } = window.lore;
  const { meta } = window;
  meta.data.missions = [];
  meta.data.badges = [];
  guide.add({ tank: goalsOf('tank')[1] - 30, dog: 10 }, meta.data);
  window.fight();
  const g = window.game;
  g.report = window.report({ tank: 28, dog: goalsOf('dog')[0], bomber: goalsOf('bomber')[0], soldier: goalsOf('soldier')[0], burrower: 3, psyker: 1 }, { wave: 6 });
  g.kills = 90;
  g.lastHitBy = 'bomber';
  g.endRun();
});
await page.waitForSelector('#over:not(.hidden) .rs-card', { timeout: 15000 });
await page.waitForTimeout(3200);
const over = await page.evaluate(() => ({
  cards: [...document.querySelectorAll('.rs-card[data-foe]')].map((c) => [c.dataset.foe, c.querySelector('b').textContent, c.querySelector('i').textContent.trim(), !!c.querySelector('.foe-tile .foe')]),
  goal: [...document.querySelectorAll('#over-goals .next-goal')].map((b) => [b.querySelector('.ng-name').textContent, b.querySelector('.ng-sub').textContent.trim(), !!b.querySelector('.foe-tile')]).find((b) => b[2]),
}));
check(over.cards.length === 3 && over.cards.every((c) => c[3]) && /^Rank I \+10$/.test(over.cards[0][2]) && over.cards[1][1] === '2 more hunter ranks' && /new kinds?$|^New: /.test(over.cards[2][1]), 'the end screen shows the ranks and who was new, with their faces', over);
check(over.goal?.[0] === 'Tank: rank II' && /^2 to go/.test(over.goal[1]), 'and the rank that is two kills away', over.goal);
await page.evaluate(() => document.querySelector('.rs-cards').scrollTo(9999, 0));
await shot('2-end-of-run');
await page.click('.rs-card[data-foe]:last-child');
const at = () => page.evaluate(() => ({ open: !document.getElementById('base').classList.contains('hidden'), tab: document.querySelector('.tabs .on')?.dataset.tab, kind: document.querySelector('.gd-tile.on')?.dataset.kind, name: document.querySelector('.gd-text h3')?.textContent, dot: !document.getElementById('b-guide').classList.contains('hidden') }));
const lead = await at();
check(lead.open && lead.tab === 'guide' && lead.kind === over.cards[2][0], 'a tap on a face opens the guide there', { lead, over });
await shot('3-guide');

// ------------------------------------------------------------------ the page
const look = await page.evaluate(() => ({
  tiles: document.querySelectorAll('.gd-tile').length,
  dark: [...document.querySelectorAll('.gd-tile.dark')].map((b) => b.dataset.kind),
  known: +document.querySelector('.gd-sum b').textContent,
  fresh: [...document.querySelectorAll('.gd-tile em')].length,
}));
check(look.tiles === 33 && look.known === 33 - look.dark.length && look.dark.includes('titan') && !look.dark.includes('spitter') && look.fresh > 0, 'whoever you know has a face, the others are shadows', look);
await tap(page, '.gd-tile[data-kind=titan]');
const hidden = await page.evaluate(() => [document.querySelector('.gd-one').textContent, document.querySelector('.gd-one').classList.contains('dark')]);
check(hidden[1] && /\?\?\?/.test(hidden[0]) && !/titan/i.test(hidden[0]), 'a shadow does not give its name away', hidden);
await shot('4-shadow');
await page.evaluate(() => window.ui.openBase('armory'));
const later = await at();
await page.evaluate(() => window.ui.openBase('guide'));
check(!later.dot && (await page.evaluate(() => !document.querySelector('.gd-tile em'))), 'what you have seen is not new any more');
await page.evaluate(() => {
  window.lore.guide.add({ wraith: 1 }, window.meta.data);
  window.ui.openBase('armory');
});
check((await at()).dot, 'somebody new puts a dot on the tab');
const veteran = await page.evaluate(() => {
  const { guide, KINDS } = window.lore;
  const past = { best: 30, badges: ['zero', 'boss'] };
  return KINDS.filter((k) => !guide.met(k, past));
});
check(!veteran.includes('zero') && !veteran.includes('walker') && !veteran.includes('psyker') && veteran.includes('boss') && veteran.includes('titan'), 'whoever has been far already knows the kinds from there, and the bosses there is a badge for', veteran);

// Everything there is to say about each of them has room, on the page and next to the bars.
for (const [width, height] of [[740, 360], [615, 277], [1024, 768]]) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => {
    const { guide, KINDS } = window.lore;
    guide.add(Object.fromEntries(KINDS.map((k) => [k, 1])), window.meta.data);
    window.ui.openBase('guide');
  });
  await page.waitForTimeout(250);
  const tight = await page.evaluate(() => {
    const out = [];
    for (const b of document.querySelectorAll('.gd-tile')) {
      b.click();
      const one = document.querySelector('.gd-one').getBoundingClientRect();
      const text = document.querySelector('.gd-text').getBoundingClientRect();
      const foot = document.querySelector('.gd-foot').getBoundingClientRect();
      if (text.bottom > foot.top + 1 || foot.bottom > one.bottom - 1) out.push([b.dataset.kind, Math.round(text.bottom - foot.top), Math.round(foot.bottom - one.bottom)]);
    }
    return out;
  });
  check(!tight.length, `the text about each of them fits at ${width}x${height}`, tight);
}
check(!errors.length, 'no errors', errors);

await browser.close();
await server.close();
console.log(fails.length ? `GUIDE TEST FAILED: ${fails.join('; ')}` : 'GUIDE TEST PASSED');
process.exit(fails.length ? 1 : 0);
