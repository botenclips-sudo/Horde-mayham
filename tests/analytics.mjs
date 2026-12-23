// Analytics test: the game logs the right events (run start, waves, perks, death with killer, menu taps),
// sends nothing without keys, and with keys loads the GameAnalytics SDK and posts to its API
// (mocked here: the API is never really contacted). Usage: npm run test:analytics.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { gunzipSync } from 'node:zlib';

// Fake keys, only so the "keys set" path can be exercised. Format matches real ones (32 + 40 hex chars).
process.env.VITE_GA_GAME_KEY = '0123456789abcdef0123456789abcdef';
process.env.VITE_GA_SECRET_KEY = '0123456789abcdef0123456789abcdef01234567';
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();

const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fails.push(what);
};

async function open(query) {
  const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true });
  const errors = [];
  const sent = [];
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  page.on('console', (m) => m.type() === 'error' && !/supabase|Failed to load resource|net::/i.test(m.text()) && errors.push(m.text()));
  await page.route(/gameanalytics\.com/, async (route) => {
    const req = route.request();
    const buf = req.postDataBuffer() ?? Buffer.alloc(0);
    let body = '';
    try {
      body = buf[0] === 0x1f && buf[1] === 0x8b ? gunzipSync(buf).toString() : buf.toString();
    } catch {
      body = buf.toString();
    }
    sent.push({ url: req.url(), body });
    const init = /\/init/.test(req.url());
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(init ? { enabled: true, server_ts: Math.floor(Date.now() / 1000), flags: [] } : {}),
    });
  });
  await page.goto(url + query);
  await page.waitForFunction(() => window.game && window.analyticsLog);
  return { page, errors, sent };
}

/** Plays a short solo run: start from the menu, clear wave 1 (god mode), pick a perk, then die on wave 2. */
async function playRun(page) {
  await page.evaluate(async () => {
    const { meta } = await import('/src/meta.ts');
    meta.data.totals.runs = 5; // skip the Hot Drop intro length / tutorial
    meta.data.tutorial = 99;
    meta.data.mode = 'endless';
    meta.data.map = 'lot';
    const { setSetting } = await import('/src/settings.ts');
    setSetting('autoFire', false); // a still player that shoots by itself can hold wave 2 off for ages
  });
  await page.evaluate(() => document.getElementById('start').click());
  await page.waitForFunction(() => window.game.state === 'playing'); // the deploy card may come first
  return page.evaluate(() => {
    const g = window.game;
    g.drop.t = g.drop.dur;
    for (let i = 0; i < 60 * 120 && g.wave === 1 && g.state !== 'between'; i++) {
      g.p.hp = g.stats.maxHp;
      if (i % 20 === 0) for (const z of g.zombies) if (!z.dead) g.damageZombie(z, 1e7, 0, false, 0, true);
      g.update(1 / 60);
      if (g.state === 'paused') document.querySelector('#perk-cards .card')?.click();
    }
    for (let i = 0; i < 10 && !document.getElementById('perks').classList.contains('hidden'); i++) document.querySelector('#perk-cards .card')?.click();
    document.getElementById('next-wave')?.click();
    // Wave 2: no god mode, stand still at 1 HP and let the horde win.
    g.reviveOffered = true;
    // One hit kills (the auto-fire could otherwise hold the wave off for a long time).
    for (let i = 0; i < 60 * 240 && g.state !== 'over'; i++) {
      g.p.hp = Math.min(g.p.hp, 1);
      g.update(1 / 60);
      if (g.state === 'between') document.getElementById('next-wave')?.click();
      if (g.state === 'paused') document.querySelector('#perk-cards .card')?.click();
    }
    return { state: g.state, wave: g.wave, killer: g.lastHitBy };
  });
}

// 1. Dev build without ?analytics: events are logged locally but nothing goes over the network.
{
  const { page, errors, sent } = await open('');
  const r = await playRun(page);
  check(r.state === 'over', `run ended in death on wave ${r.wave} (killer: ${r.killer})`);
  const log = await page.evaluate(() => window.analyticsLog.map((e) => (e.t === 'design' ? e.id : e.t === 'prog' ? `${e.s}:${e.p.join('/')}` : `error:${e.msg}`)));
  const has = (re) => log.some((x) => re.test(x));
  check(has(/^app:open:touch$/), 'app open (touch device)');
  check(has(/^run:start:endless:lot$/), 'run start with mode and map');
  check(has(/^tap:start$/), 'menu tap on START');
  check(has(/^start:endless\/lot\/wave001$/), 'wave 1 progression start');
  check(has(/^complete:endless\/lot\/wave001$/), 'wave 1 progression complete');
  check(has(/^perk:(pick|evolution):/), 'perk pick');
  check(has(new RegExp(`^fail:endless/lot/wave00${r.wave}$`)), 'progression fail on the death wave');
  check(has(/^run:death:endless:[a-z]+/), `death names the killer (${log.find((x) => x.startsWith('run:death'))})`);
  check(has(/^run:minutes:endless$/), 'run length');
  check(log.every((x) => !/[^A-Za-z0-9 \-_.()!?:/]/.test(x)), 'all ids use only allowed characters');
  await page.waitForTimeout(500);
  check(sent.length === 0, `no requests to GameAnalytics in dev without ?analytics (${sent.length})`);
  check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(' | ')})`);
  console.log(`  ${log.length} events, e.g. ${log.slice(0, 8).join(', ')}`);
  await page.close();
}

// 2. ?analytics (keys set): the SDK loads, inits and posts the events to the API.
{
  const { page, errors, sent } = await open('?analytics');
  await playRun(page);
  for (let i = 0; i < 40 && !sent.some((s) => /events/.test(s.url) && /run:death/.test(s.body)); i++) await page.waitForTimeout(500);
  const all = sent.map((s) => s.body).join('\n');
  check(sent.some((s) => /\/init/.test(s.url)), `SDK init request sent (${sent.length} requests)`);
  check(/"category":"progression"/.test(all) && /endless:lot:wave001/.test(all), 'progression events reach the API');
  check(/run:death:endless/.test(all), 'death event reaches the API');
  if (!/run:death:endless/.test(all)) console.log(sent.map((x) => x.url + ' ' + x.body.slice(0, 300)).join('\n'));
  check(/"category":"user"/.test(all), 'session start sent (for retention)');
  check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(' | ')})`);
  await page.close();
}

// 3. Player opted out in Settings: nothing is sent even with keys.
{
  const { page, sent } = await open('?analytics');
  await page.evaluate(async () => {
    const { setSetting } = await import('/src/settings.ts');
    setSetting('analytics', false);
  });
  await page.reload();
  await page.waitForFunction(() => window.game);
  await page.waitForTimeout(500);
  sent.length = 0; // whatever the page sent before the opt-out doesn't count
  await playRun(page);
  await page.waitForTimeout(1500);
  check(sent.length === 0, `opted out: no requests (${sent.length})`);
  await page.evaluate(() => localStorage.clear());
  await page.close();
}

await browser.close();
await server.close();
if (fails.length) {
  console.log(`\n${fails.length} check(s) failed`);
  process.exit(1);
}
console.log('\nanalytics: all checks passed');
