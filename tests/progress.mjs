// Progression test: the title screen's "next goal" line and the basics-only menu for new players.
// Usage: npm run test:progress. SHOTS=dir saves phone-sized screenshots.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { tap } from './tap.mjs';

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
await page.waitForFunction(() => window.ui);

const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fails.push(what);
};
/** Sets meta fields, re-renders the title screen and returns what it shows. */
const title = (patch) =>
  page.evaluate(async (patch) => {
    const { meta } = await import('/src/meta.ts');
    Object.assign(meta.data, patch);
    document.querySelector('#menu').classList.remove('arrive'); // the first second, its buttons still slide in
    window.ui.show('menu');
    // refreshMenu runs on the back button of any HQ screen; call it through a base round trip.
    window.ui.openBase('armory');
    document.querySelector('#base-back').click();
    const vis = (sel) => {
      const el = document.querySelector(sel);
      return !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
    };
    const r = document.querySelector('#next-goal').getBoundingClientRect();
    return {
      text: document.querySelector('#ng-text').textContent,
      sub: document.querySelector('#ng-sub').textContent,
      tab: document.querySelector('#next-goal').dataset.tab,
      gear: vis('#menu [data-tab="gear"]'),
      store: vis('#menu [data-tab="store"]'),
      armory: vis('#menu [data-tab="armory"]'),
      goalOnScreen: r.bottom <= innerHeight && r.top >= 0,
      playOnScreen: document.querySelector('#play').getBoundingClientRect().bottom <= innerHeight,
    };
  }, patch);

// 1. A brand-new player: basics only, and the goal is the next level's unlock.
let r = await title({ level: 1, xp: 30, brains: 0, best: 0, unlocked: ['pistol'], totals: { runs: 0, kills: 0, bosses: 0 } });
check(/LV 2: Ricochet perk/.test(r.text) && /XP to go/.test(r.sub), `new player goal: "${r.text}" (${r.sub})`);
check(!r.gear && !r.store && r.armory, `new player sees only the basics (gear ${r.gear}, shop ${r.store}, armory ${r.armory})`);
check(r.goalOnScreen && r.playOnScreen, 'goal line and PLAY fit on a landscape phone');
if (SHOTS) await page.screenshot({ path: `${SHOTS}/01-new-player.png` });

// 2. Enough brains for a gun: the goal says so and opens the Armory.
r = await title({ brains: 150 });
check(/Unlock the SMG/.test(r.text) && r.tab === 'armory', `affordable gun becomes the goal ("${r.text}")`);
await tap(page, '#next-goal');
check(await page.isVisible('#base'), 'tapping the goal opens the Armory');
await tap(page, '#base-back');

// 3. Level 3: the extra tiles show up.
r = await title({ level: 3, brains: 0 });
check(r.gear && r.store, 'level 3 shows Gear and Shop');
if (SHOTS) await page.screenshot({ path: `${SHOTS}/02-level-3.png` });

// 4. Past every unlock with nothing affordable: save up / beat your best.
r = await title({ level: 30, brains: 10, best: 12 });
check(/Save up for|Beat wave/.test(r.text), `late-game goal ("${r.text}")`);

// 5. Today's run: hidden for a brand-new player, one tap away for everyone else, and it says when the next one comes.
const day = (patch) =>
  page.evaluate(async (patch) => {
    const { meta, today } = await import('/src/meta.ts');
    Object.assign(meta.data, { mode: 'endless', totals: { runs: patch.runs, kills: 0, bosses: 0 }, daily: { day: patch.played ? today() : '', best: 9, runs: patch.played ? 1 : 0 } });
    window.ui.openBase('armory');
    document.querySelector('#base-back').click();
    const el = document.querySelector('#today-run');
    const r = el.getBoundingClientRect();
    return { shown: r.height > 0, fits: r.bottom <= innerHeight && r.height >= 44, sub: document.querySelector('#today-sub').textContent };
  }, patch);
check(!(await day({ runs: 0 })).shown, 'a brand-new player only sees PLAY');
r = await day({ runs: 3 });
check(r.shown && r.fits && /\+50/.test(r.sub), `today's run is offered with its prize ("${r.sub}")`);
r = await day({ runs: 3, played: true });
check(r.shown && r.fits && /^Wave 5 · \+40/.test(r.sub), `once played, this week's run takes its place ("${r.sub}")`);
await page.evaluate(async () => {
  const { weekly, weekNo } = await import('/src/weekly.ts');
  weekly.played(weekNo(), 15);
});
r = await day({ runs: 3, played: true });
check(/wave 9 · new in \d+h/.test(r.sub), `and when all of that is done it says when the next one comes ("${r.sub}")`);
await tap(page, '#today-run');
check(await page.evaluate(() => /DAILY/i.test(document.querySelector('#mode-cards .on')?.textContent ?? '') && !document.querySelector('#modes').classList.contains('hidden')), 'tapping it opens the mode picker on the daily run');

// 6. The end screen leads with what is almost yours, on the first screenful, and a tile puts the run away before opening HQ.
for (const [w, h] of [[740, 360], [640, 320]]) {
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  await page.setViewportSize({ width: w, height: h });
  r = await page.evaluate(async () => {
    const { meta, today } = await import('/src/meta.ts');
    const g = window.game;
    Object.assign(meta.data, { mode: 'endless', level: 5, xp: 100, brains: 0, best: 14, unlocked: ['pistol'], totals: { runs: 6, kills: 0, bosses: 0 }, missionDay: today() });
    meta.data.bests.endless = 14;
    meta.data.missions = [{ id: 'kill500', progress: 400, done: false }, { id: 'tanks', progress: 0, done: false }, { id: 'dogs', progress: 60, done: true }];
    window.ui.openModes();
    document.querySelector('#start').click();
    while (g.state !== 'playing') await new Promise((ok) => setTimeout(ok, 50)); // the deploy card may come first
    g.drop.phase = 'off';
    g.wave = 13;
    g.report.kills = g.kills = 540;
    g.reviveUsed = true;
    g.endRun();
    for (let i = 0; i < 40 && document.querySelector('#over').classList.contains('hidden'); i++) await new Promise((ok) => setTimeout(ok, 100));
    const tiles = [...document.querySelectorAll('#over-goals .next-goal')];
    return { over: !document.querySelector('#over').classList.contains('hidden'), n: tiles.length, text: tiles.map((t) => t.textContent), fits: tiles.every((t) => t.getBoundingClientRect().bottom <= innerHeight), wide: document.documentElement.scrollWidth <= innerWidth };
  });
  check(r.over && r.n >= 2 && r.n <= 3 && r.fits && r.wide, `${w}x${h}: ${r.n} close goals fit without scrolling`);
  check(r.text.some((t) => /60 to go/.test(t)) && !r.text.some((t) => /tanks|dogs/.test(t)), `they are real progress, closest first (${r.text.join(' | ')})`);
}
r = await page.evaluate(() => {
  document.querySelector('#over-goals button').click();
  return { hq: !document.querySelector('#base').classList.contains('hidden'), state: window.game.state };
});
check(r.hq && r.state === 'menu', `a tile opens HQ with the run put away (${JSON.stringify(r)})`);

// 7. A badge you just missed is offered on the end screen, and the badge list puts what is in reach first.
r = await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  const { BADGES } = await import('/src/achievements.ts');
  const g = window.game;
  Object.assign(meta.data, { mode: 'endless', level: 5, xp: 0, brains: 0, best: 14, badges: BADGES.map((b) => b.id).filter((id) => !['roller', 'w20', 'mimic', 'necro'].includes(id)) });
  window.ui.openModes();
  document.querySelector('#start').click();
  while (g.state !== 'playing') await new Promise((ok) => setTimeout(ok, 50));
  g.drop.phase = 'off';
  g.wave = 8;
  g.report.killsByKind = { roller: 11, mimic: 1 };
  g.reviveUsed = true;
  g.endRun();
  for (let i = 0; i < 40 && document.querySelector('#over').classList.contains('hidden'); i++) await new Promise((ok) => setTimeout(ok, 100));
  const end = [...document.querySelectorAll('#over-goals .next-goal')].map((t) => t.textContent);
  // The longest text any mission or badge can put there still has to be readable.
  const { MISSIONS } = await import('/src/meta.ts');
  const name = document.querySelector('#over-goals .ng-name');
  const cut = [...MISSIONS.map((m) => m.text), ...BADGES.filter((b) => b.goal).map((b) => b.desc)].filter((t) => {
    name.textContent = t;
    const tile = name.closest('.next-goal');
    return name.scrollWidth > name.clientWidth + 1 || tile.scrollWidth > tile.clientWidth + 1 || tile.getBoundingClientRect().bottom > innerHeight;
  });
  window.ui.openBase('badges');
  const list = [...document.querySelectorAll('.badge')];
  return { end, cut, first: list.slice(0, 4).map((b) => b.textContent.replace(/\s+/g, ' ')), earnedLast: list.slice(4).every((b) => b.classList.contains('got')), n: list.length, all: BADGES.length, wide: document.documentElement.scrollWidth <= innerWidth };
});
check(r.end.some((t) => /12 rollers.*11 of 12/.test(t)), `one roller short of a badge: the end screen says so (${r.end.join(' | ')})`);
check(/11 of 12/.test(r.first[0]) && /Best: 14 of 20/.test(r.first[1]) && /1 of 4/.test(r.first[2]) && !/ of \d/.test(r.first[3]), `badges in reach come first (${r.first.join(' | ')})`);
check(r.cut.length === 0, `every mission and badge text fits its tile on a small phone (${r.cut.join(' | ') || 'none cut off'})`);
check(r.earnedLast && r.n === r.all && r.wide, `earned ones last, all ${r.n} listed, no sideways scroll`);

// 8. Clearing all three missions deals a new set at once: brains only, no repeats, and it survives a reload.
r = await page.evaluate(async () => {
  const { meta, today, MISSIONS } = await import('/src/meta.ts');
  localStorage.removeItem('horde-mission-set');
  Object.assign(meta.data, { best: 14, level: 5, missionDay: today() });
  const report = (over) => ({ wave: 3, kills: 0, killsByKind: {}, killsByWeapon: {}, bosses: 0, elites: 0, bestCombo: 0, grenadeKills: 0, brains: 0, trainKills: 0, ventKills: 0, pinKills: 0, barrelKills: 0, laserKills: 0, turned: 0, shaken: 0, hitsTaken: 1, revives: 0, bestBurst: 0, flawlessWaves: 0, time: 60, teamRevives: 0, coop: false, ...over });
  const clear = () => {
    const ids = meta.data.missions.map((m) => m.id);
    meta.data.missions.forEach((m) => (m.progress = MISSIONS.find((x) => x.id === m.id).goal));
    const res = meta.finishRun(report({}));
    return { ids, dia: res.missionsDone.map((m) => m.diamonds), brains: res.missionsDone.map((m) => m.reward), told: res.rewards.some((t) => /3 new ones/.test(t)) };
  };
  meta.data.missions = ['kill500', 'tanks', 'dogs'].map((id) => ({ id, progress: 0, done: false }));
  const one = clear();
  const next = meta.data.missions.map((m) => ({ ...m }));
  const two = clear();
  window.ui.openBase('missions');
  return { one, two, next, set: meta.missionSet, n: meta.data.missions.length, keys: Object.keys(meta.data.missions[0]).join(), text: document.querySelector('#base').textContent };
});
check(r.one.told && r.one.dia.every((d) => d > 0) && r.next.length === 3 && r.next.every((m) => !m.done && m.progress === 0 && !r.one.ids.includes(m.id)), `cleared missions make way for 3 different ones (${r.one.ids} then ${r.next.map((m) => m.id)})`);
check(r.two.dia.length === 3 && r.two.dia.every((d) => d === 0) && r.two.brains.every((b) => b > 0) && r.set === 3, `later sets pay brains, not diamonds (${JSON.stringify(r.two)})`);
check(/Set 3 today/.test(r.text) && r.keys === 'id,progress,done', 'the Missions tab says so, and the saved missions look the same as before');
{
  const before = await page.evaluate(async () => (await import('/src/meta.ts')).meta.data.missions.map((m) => m.id).join());
  await page.reload();
  await page.waitForFunction(() => window.ui);
  const after = await page.evaluate(async () => {
    const { meta } = await import('/src/meta.ts');
    return { ids: meta.data.missions.map((m) => m.id).join(), set: meta.missionSet };
  });
  check(after.ids === before && after.set === 3, `the set survives a reload (${after.ids}, set ${after.set})`);
}
// An older save that already cleared the day gets a new set on load instead of three ticks.
{
  await page.evaluate(async () => {
    const { meta } = await import('/src/meta.ts');
    localStorage.removeItem('horde-mission-set');
    meta.data.missions.forEach((m) => (m.done = true));
    meta.save();
  });
  await page.reload();
  await page.waitForFunction(() => window.ui);
  const open = await page.evaluate(async () => (await import('/src/meta.ts')).meta.data.missions.filter((m) => !m.done).length);
  check(open === 3, `a save with everything ticked off gets ${open} new missions`);
}

// 9. "Only with the pistol" can be done: the minigun that the chopper lends everybody does not count against it.
r = await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  const { WEAPONS } = await import('/src/data.ts');
  const g = window.game;
  const run = (other) => {
    meta.data.badges = [];
    g.configure('endless');
    g.newRun();
    g.startWave();
    for (let i = 0; i < 900 && !g.weapons.some((w) => w.loaner); i++) g.update(1 / 60);
    const kill = (n) => {
      for (let i = 0; i < n; i++) g.creditKill('walker', false, g.p.x, g.p.y, 15);
    };
    const lent = g.weapons[g.wi].def.id;
    kill(30);
    g.returnBorrowed();
    if (other) {
      g.weapons.push(g.makeWeapon(WEAPONS.find((w) => w.id === 'shotgun')));
      g.wi = 1;
      kill(1);
      g.wi = 0;
    }
    kill(600);
    const { report } = g.summary();
    return { lent, own: g.weapons[0].def.id, got: meta.unlockBadges({ ...report, wave: 15 }, 'endless').some((b) => b.id === 'pistol') };
  };
  meta.data.loadout = ['pistol'];
  return { fair: run(false), other: run(true) };
});
check(r.fair.lent === 'minigun' && r.fair.own === 'pistol' && r.fair.got && !r.other.got, `the pistol badge forgives the gun on loan, and no other (${JSON.stringify(r)})`);

check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
await server.close();
if (fails.length) {
  console.log(`PROGRESS FAILED (${fails.length})`);
  process.exit(1);
}
console.log('PROGRESS PASSED');
