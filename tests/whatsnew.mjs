// "What's new": who gets to hear about it on the title, where each card goes, and the ways back.
// Usage: npm run test:whatsnew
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
const open = async () => {
  await page.goto(`${server.resolvedUrls.local[0]}?local`);
  await page.waitForFunction(() => window.ui && !document.getElementById('boot'), null, { polling: 100 });
};
const seen = (sel) => page.evaluate((s) => document.querySelector(s).checkVisibility(), sel);
const on = () => page.evaluate(() => [...document.querySelectorAll('.overlay')].filter((o) => !o.classList.contains('hidden')).map((o) => o.id).join());
/** Two taps in a row on the same spot count as one (taps.ts), so nobody here is faster than a thumb. */
const tap = async (sel) => {
  await page.waitForTimeout(450);
  await page.tap(sel);
  await page.waitForTimeout(60);
};
/** The phone's own back button. */
const back = async () => {
  await page.waitForTimeout(450);
  await page.goBack({ waitUntil: 'commit' }).catch(() => {});
  await page.waitForTimeout(150);
};
/** Somebody with a few runs behind them; `old`: from before there was this page. */
const played = async (old) => {
  await page.evaluate(async (old) => {
    const { meta } = await import('/src/meta.ts');
    meta.data.totals.runs = 6;
    meta.data.level = 6;
    meta.save();
    if (old) localStorage.removeItem('horde-new');
  }, old);
  await open();
};

// 1. Somebody new: everything is new to them, so nothing is. Not after their first runs either.
await open();
check(!(await seen('#whatsnew-btn')), 'a new player is not told what is new');
await played(false);
check(!(await seen('#whatsnew-btn')), 'nor after their first runs');

// 2. Somebody who comes back after the update.
await played(true);
check(await seen('#whatsnew-btn'), 'who played before the update sees it on the title');
await tap('#whatsnew-btn');
const cards = await page.evaluate(() => [...document.querySelectorAll('.wn-card')].map((c) => c.dataset.id));
check((await on()) === 'whatsnew' && cards.length === 6, `a tap opens ${cards.length} cards`);
const pics = await page.waitForFunction(() => [...document.querySelectorAll('.wn-pic')].every((p) => [...p.children].every((c) => c.getBoundingClientRect().width > 20 && (!(c instanceof HTMLImageElement) || c.naturalWidth))), null, { polling: 100, timeout: 8000 }).catch(() => null);
check(!!pics, 'each with its pictures');

// 3. Every card goes where it says, and Back leads to the cards again, also the phone's own.
const GOES = {
  weekly: () => !document.getElementById('modes').classList.contains('hidden') && document.querySelector('.ms-map.event.on').dataset.event === 'weekly',
  guide: () => !document.getElementById('base').classList.contains('hidden') && !!document.querySelector('.gd-tile'),
  story: () => !document.getElementById('modes').classList.contains('hidden') && document.querySelectorAll('.ms-map.op').length === 8,
  perks: () => !document.getElementById('base').classList.contains('hidden') && !!document.querySelector('.gun-card'),
  coop: () => !document.getElementById('coop').classList.contains('hidden'),
  eyes: () => !document.getElementById('settings').classList.contains('hidden') && /Color-blind/.test(document.getElementById('set-body').textContent),
};
for (const [i, id] of cards.entries()) {
  await tap(`.wn-card.${id}`);
  const there = await page.evaluate(GOES[id]);
  if (i % 2) await back();
  else await tap('.overlay:not(.hidden) .back-btn');
  check(there && (await on()) === 'whatsnew', `${id}: goes there, and ${i % 2 ? "the phone's back button" : 'Back'} leads to the cards`);
}
await tap('#whatsnew-back');
check((await on()) === 'menu' && !(await seen('#whatsnew-btn')), 'Back from the cards: the title, and it is not brought up again');
await open();
check(!(await seen('#whatsnew-btn')), 'not on the next visit either');

// 4. It can still be found in Settings, and the way back goes the same way.
await tap('#settings-btn');
await page.waitForTimeout(450);
await page.locator('.sg-row', { hasText: "What's new" }).locator('button').tap();
const again = await on();
await tap('#whatsnew-back');
const between = await on();
await tap('#settings-back');
check(again === 'whatsnew' && between === 'settings' && (await on()) === 'menu', 'Settings brings it up, and Back goes through Settings to the title');

// 5. A run started from one of the pages ends on the title, not on the cards.
await page.evaluate(() => window.ui.openNew());
await tap('.wn-card.weekly');
await tap('#start');
await page.waitForFunction(() => window.game.state === 'playing' && ![...document.querySelectorAll('.overlay')].some((o) => !o.classList.contains('hidden')), null, { polling: 100, timeout: 20000 });
await page.evaluate(() => window.game.pause());
await tap('#quit');
await tap('#quit');
check((await on()) === 'menu', 'a run started from a card ends on the title');

check(!errors.length, `no errors (${errors.length})`);
errors.slice(0, 5).forEach((e) => console.log(e));
await browser.close();
await server.close();
console.log(bad ? `${bad} FAILED` : 'WHATSNEW PASSED');
process.exit(bad ? 1 : 0);
