// World ranks against a stand-in for the score table that keeps the rules of supabase/leaderboard.sql: reading, posting,
// and what players see while it is empty, not set up or out of reach.
// Usage: npm run test:ranks
import { createServer } from 'vite';
import { chromium } from 'playwright';

const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
let bad = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) bad++;
};

/** How the table is doing: 'open', 'missing' (the SQL was never run), 'locked' (no grants), 'away' (no connection). */
let table = 'open';
let rows = [];
const refused = [];
/** The checks of the table, as they stand in the SQL. */
const RULES = {
  board: (r) => r.board === 'endless' || /^daily-[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}$/.test(r.board),
  name: (r) => r.name.length >= 1 && r.name.length <= 16,
  wave: (r) => Number.isInteger(r.wave) && r.wave >= 1 && r.wave <= 999,
  kills: (r) => Number.isInteger(r.kills) && r.kills >= 0 && r.kills <= 200000 && r.kills <= r.wave * 400,
  map: (r) => r.map.length <= 16,
};
const COLUMNS = Object.keys(RULES);
await page.route(/supabase\.co\/rest\//, async (route) => {
  const req = route.request();
  const reply = (status, json) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: json === undefined ? '' : JSON.stringify(json) });
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  if (table === 'away') return route.abort();
  if (table === 'missing') return reply(404, { code: 'PGRST205', message: "Could not find the table 'public.scores'" });
  if (table === 'locked') return reply(401, { code: '42501', message: 'permission denied for table scores' });
  if (!(await req.headerValue('apikey'))) return reply(401, { message: 'No API key found' });
  if (req.method() === 'POST') {
    const row = req.postDataJSON();
    const broken = [...COLUMNS.filter((c) => !RULES[c](row)), ...Object.keys(row).filter((k) => !COLUMNS.includes(k))];
    if (broken.length) {
      refused.push([row, broken]);
      return reply(400, { code: '23514', message: `breaks ${broken}` });
    }
    rows.push(row);
    return reply(201);
  }
  const q = new URL(req.url()).searchParams;
  const board = q.get('board').replace(/^eq\./, '');
  return reply(200, rows.filter((r) => r.board === board).sort((a, b) => b.wave - a.wave || b.kills - a.kills).slice(0, Number(q.get('limit'))));
});

await page.goto(`${server.resolvedUrls.local[0]}?local`);
await page.waitForFunction(() => window.ui && !document.getElementById('boot'), null, { polling: 100 });
await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  Object.assign(meta.data, { tutorial: 99, level: 14, best: 6 });
  meta.data.totals.runs = 12;
});
/** HQ > Ranks once the answers are in: your own runs, then the world and today, or one word about both. */
const ranks = async () => {
  await page.evaluate(() => {
    window.ui.show('menu');
    window.ui.openBase('ranks');
  });
  await page.waitForFunction(() => document.querySelector('.rk-board') && !document.querySelector('.rk-list .wait'), null, { polling: 50 });
  return page.evaluate(() => [...document.querySelectorAll('.rk-board')].map((b) => ({ text: (b.querySelector('ol') ?? b).innerText.replace(/\s+/g, ' '), rows: b.querySelectorAll('li:not(.rk-free, .rk-none)').length, me: b.querySelector('.me b')?.textContent, press: !!b.querySelector('button') })));
};
/** Ends a run in this mode. Returns what the results page says before anything is posted, null = it offers nothing to post. */
const over = async (mode, wave, kills) => {
  const answers = [];
  const heard = (r) => /\/rest\//.test(r.url()) && r.method() === 'GET' && answers.push(r);
  page.on('requestfinished', heard).on('requestfailed', heard);
  await page.evaluate(([mode, wave, kills]) => {
    const g = window.game;
    window.ui.show(null);
    g.configure(mode);
    g.newRun();
    g.wave = wave;
    g.kills = kills;
    g.reviveOffered = true;
    g.state = 'playing';
    g.endRun();
  }, [mode, wave, kills]);
  await page.waitForFunction(() => !document.getElementById('over').classList.contains('hidden'), null, { polling: 50 });
  // Time for the board to answer, whether or not the page asks it.
  for (let i = 0; i < 12 && !answers.length; i++) await page.waitForTimeout(100);
  await page.waitForTimeout(150);
  page.off('requestfinished', heard).off('requestfailed', heard);
  return page.evaluate(() => (document.getElementById('lb-box').classList.contains('hidden') ? null : document.getElementById('lb-msg').textContent));
};
/** Posts the run on the results page as `name`. */
const post = async (name) => {
  await page.evaluate((name) => {
    document.getElementById('lb-name').value = name;
    document.getElementById('lb-post').click();
  }, name);
  await page.waitForFunction(() => !document.getElementById('lb-post').disabled || !document.querySelector('#lb-box .lb-row').checkVisibility(), null, { polling: 50 });
  return page.evaluate(() => ({ says: document.getElementById('lb-msg').textContent, row: document.querySelector('#lb-box .lb-row').checkVisibility(), top: document.getElementById('lb-list').innerText.replace(/\s+/g, ' ') }));
};

// 1. An empty table, then your score in it.
let [mine, world, day] = await ranks();
check(/Nobody yet/.test(world.text) && /Nobody yet/.test(day.text), 'an empty board says so');
let before = await over('endless', 12, 640);
check(/first/.test(before), `the results page asks the board before it offers anything: "${before}"`);
let told = await post(' Ann<b>a ');
check(/#1 in the world/.test(told.says) && /Annba/.test(told.top) && !told.row, `a run can be posted, once: "${told.says}"`);
rows.push({ board: 'endless', name: 'Bo', wave: 21, kills: 3000, map: 'gas' }, { board: 'endless', name: 'bo', wave: 14, kills: 200, map: 'gas' });
before = await over('endless', 13, 700);
check(/#2 in the world/.test(before), `it knows the place this run would take: "${before}"`);
before = await over('daily', 7, 210);
told = await post('Annba');
check(/first/.test(before) && /#1 today/.test(told.says), `a daily run goes to the board of its day: "${told.says}"`);
[mine, world, day] = await ranks();
check(world.rows === 2 && world.me === 'Annba' && /Bo.*Annba/.test(world.text), `everybody once, the best first, and you are marked (${world.text.slice(0, 40)})`);
check(day.rows === 1 && day.me === 'Annba', "today's board has only today's");
check(!refused.length, `the table takes what the game sends (${JSON.stringify(refused[0] ?? '')})`);
rows.push(...Array.from({ length: 30 }, (_, i) => ({ board: 'endless', name: `Player ${i}`, wave: 40 + i, kills: 5000, map: 'lot' })));
[mine, world, day] = await ranks();
check(world.rows === 10 && world.me === 'Annba' && /^1 Player 29 .* 9 Player 21 .* 32 Annba 640/.test(world.text), `far down you still see yourself, with your place (...${world.text.slice(-40)})`);
rows = rows.filter((r) => !r.name.startsWith('Player'));
check((await over('hardcore', 9, 100)) === null, 'a mode without a board offers nothing to post');

// 2. Out of reach: it can be tried again, and works once there is a connection.
table = 'away';
[mine, world, day] = await ranks();
check(/Can't reach/.test(world.text) && world.press && mine.rows > 0, 'no connection: it says so, with a button to try again, and your own bests stay');
before = await over('endless', 13, 700);
told = await post('Annba');
check(before === '' && told.row && /no connection/.test(told.says), 'a run can still be posted, and again when that fails');
table = 'open';
told = await post('Annba');
check(/#2 in the world/.test(told.says) && rows.filter((r) => r.wave === 13).length === 1, 'and arrives once');
before = await over('endless', 13, 650);
check(/^Your wave 13 is #2 in the world/.test(before), `after a weaker run it says what you already have: "${before}"`);

// 3. Not set up yet: not an error for players to try again and again.
for (const how of ['missing', 'locked']) {
  table = how;
  const boards = await ranks();
  check(boards.length === 2 && /not open yet/i.test(boards[1].text) && !boards[1].press && boards[0].rows > 0, `table ${how}: one plain word instead of two broken boards (${boards.length}: ${boards[1]?.text.slice(-34)})`);
  check((await over('endless', 14, 800)) === null, `table ${how}: nobody is asked for a name`);
}

check(!errors.length, `no errors (${errors.length})`);
errors.slice(0, 5).forEach((e) => console.log(e));
await browser.close();
await server.close();
console.log(bad ? `${bad} FAILED` : 'RANKS PASSED');
process.exit(bad ? 1 : 0);
