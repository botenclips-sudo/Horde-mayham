// Three rewards are always there for the taking: getting back up once a run, twice the brains of a run, a few diamonds
// a day (claim() in src/main.ts). As long as no ad network is connected (src/monetize/config.ts) they are free: one tap,
// no word about ads, and nothing sold that is free anyway. With a network each costs an ad watched to the end;
// ?mockads stands in for one.
// Usage: npm run test:rewards. SHOTS=dir saves a picture of every screen.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { tap } from './tap.mjs';

const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const errors = [];
let bad = 0;
const check = (ok, what, more) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === undefined ? '' : `: ${JSON.stringify(more)}`}`);
  if (!ok) bad++;
};

/** The game on a phone of its own (a small one for what players see today), for somebody with diamonds and a revive token to lose. */
async function open(network) {
  const ctx = await browser.newContext({ viewport: network ? { width: 844, height: 390 } : { width: 667, height: 375 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  await page.addInitScript(() => (Element.prototype.requestFullscreen = undefined));
  await page.goto(server.resolvedUrls.local[0] + (network ? '?mockads' : ''));
  await page.waitForFunction(() => window.ui);
  await page.evaluate(async () => {
    window.meta = (await import('/src/meta.ts')).meta;
    Object.assign(meta.data, { level: 12, brains: 1000, diamonds: 100, reviveTokens: 2, tutorial: 99, best: 14, adDay: '', adDiamonds: 0 });
    meta.data.totals.runs = 12;
    window.down = () => {
      const g = window.game;
      g.p.hp = 0.001;
      g.invuln = 0;
      g.hurtPlayer(500);
    };
  });
  return page;
}
/** What is on the screen and in the pocket. */
const look = (page) =>
  page.evaluate(() => {
    const seen = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const on = [...document.querySelectorAll('.overlay')].filter(seen);
    const g = window.game;
    const d = meta.data;
    return {
      screen: on.map((e) => e.id || e.className).join(),
      ad: on.some((e) => /ad here/i.test(e.textContent)),
      talk: on.flatMap((e) => e.innerText.split('\n')).filter((t) => /\bads?\b|\bwatch/i.test(t)),
      up: g.state === 'playing' && !g.awaitingRevive && g.p.hp > 0,
      pay: [...document.querySelectorAll('#revive button')].filter((b) => seen(b) && /token|diamonds/i.test(b.textContent)).length,
      double: seen(document.getElementById('over-ad')) ? document.getElementById('over-ad').innerText : '',
      gift: document.querySelector('.st-way')?.innerText.replace(/\s+/g, ' ') ?? '',
      tokenSold: /revive token/i.test(document.querySelector('.st-stock')?.innerText ?? ''),
      brains: d.brains,
      diamonds: d.diamonds,
      tokens: d.reviveTokens,
    };
  });
/** The results: the brains you won, what can't be seen of the rest, and where it all starts. */
const tiles = (page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll('#over .gain > span, #over .xpline, #over .rs-card, #over .next-goal')];
    return {
      won: Number(document.querySelector('#over .gain .pink b').textContent.replace(/\D/g, '')),
      gone: all.filter((e) => +getComputedStyle(e).opacity < 1).map((e) => e.textContent.trim()),
      top: Math.round(all[0].getBoundingClientRect().top),
    };
  });
const shot = async (page, name) => SHOTS && (await page.waitForTimeout(1200), await page.screenshot({ path: `${SHOTS}/${name}.png` }));
const skip = (page) => tap(page, '.ad-mock .ghost');

for (const network of [false, true]) {
  const page = await open(network);
  const way = network ? 'with an ad network' : 'no ad network';
  const pic = network ? 'ads' : 'free';

  // 1. Going down.
  await page.evaluate(() => {
    const g = window.game;
    window.ui.show(null);
    g.configure('endless');
    g.setMap('lot');
    g.newRun();
    g.wave = 6;
    g.state = 'between';
    g.startWave();
    g.entrance = null;
    g.drop.phase = 'done';
    g.reviveLeft = 0;
    g.report.brains = 60;
    g.kills = 200;
    window.down();
  });
  await page.waitForSelector('#revive:not(.hidden)');
  let s = await look(page);
  await shot(page, `${pic}-1-revive`);
  if (network) check(s.talk.length > 0 && s.pay === 2, `${way}: getting back up says that it costs an ad, a token or diamonds`, s);
  else check(!s.talk.length && !s.pay, `${way}: getting back up speaks of no ad and asks for nothing`, s);
  await tap(page, '#rv-ad');
  await page.waitForTimeout(150);
  s = await look(page);
  if (network) {
    check(s.ad && !s.up, `${way}: the ad comes first`, s);
    await skip(page);
    s = await look(page);
    check(!s.ad && !s.up && /revive/.test(s.screen), `${way}: whoever skips it stays down`, s);
    await tap(page, '#rv-ad');
    await tap(page, '.ad-mock .big:not(:disabled)');
    await page.waitForTimeout(150);
    s = await look(page);
  }
  // The blast that comes with it kills, and that can win a badge with diamonds of its own.
  check(s.up && !s.screen && s.diamonds >= 100 && s.tokens === 2, network ? `${way}: whoever watches it is back up` : `${way}: one tap and you are back up, for nothing`, s);

  // 2. Down for the second time: that was it, and here are the brains.
  await page.evaluate(() => window.down());
  await page.waitForSelector('#over:not(.hidden)', { timeout: 15000 });
  await page.waitForFunction(() => document.getElementById('over').getAnimations({ subtree: true }).every((a) => a.playState === 'finished' || a.effect.getComputedTiming().iterations > 9), null, { polling: 100 });
  await page.waitForTimeout(300);
  const over = await look(page);
  await shot(page, `${pic}-2-results`);
  const won = await tiles(page);
  const more = Number(/\+(\d+)/.exec(over.double)?.[1] ?? 0);
  check(more >= 10 && (network ? over.talk.length > 0 : !over.talk.length), `${way}: the results offer twice the brains${network ? ' for an ad' : ' and speak of no ad'}`, over);
  await tap(page, '#over-ad');
  await page.waitForTimeout(150);
  s = await look(page);
  if (network) {
    check(s.ad && s.brains === over.brains, `${way}: the ad comes first`, s);
    await skip(page);
    s = await look(page);
    check(s.brains === over.brains && !!s.double, `${way}: whoever skips it gets nothing, and may try again`, s);
  } else {
    check(!s.ad && s.brains === over.brains + more && !s.double, `${way}: one tap doubles them, once`, { was: over.brains, more, ...s });
    // The page once started over at this point: everything you had won was gone, and came back piece by piece.
    await page.waitForTimeout(350);
    const now = await tiles(page);
    check(now.won === won.won + more && !now.gone.length && now.top === won.top, `${way}: the number grows, and all the rest stays where it is`, { won, now });
  }

  // 3. HQ, the shop.
  await page.evaluate(() => window.ui.openBase('store'));
  const shop = await look(page);
  await shot(page, `${pic}-3-shop`);
  check(/5 left/.test(shop.gift) && (network ? shop.talk.length > 0 : !shop.talk.length), `${way}: the shop has five times 5 diamonds a day${network ? ' for an ad each' : ' and speaks of no ad'}`, shop);
  check(shop.tokenSold === network, network ? `${way}: revive tokens are for sale` : `${way}: nobody is sold a revive that is free`, shop);
  await tap(page, '.st-way');
  await page.waitForTimeout(150);
  s = await look(page);
  if (network) {
    check(s.ad && s.diamonds === shop.diamonds, `${way}: the ad comes first`, s);
    await skip(page);
    s = await look(page);
    check(s.diamonds === shop.diamonds && /5 left/.test(s.gift), `${way}: whoever skips it gets nothing`, s);
  } else {
    check(!s.ad && s.diamonds === shop.diamonds + 5 && /4 left/.test(s.gift), `${way}: one tap brings 5 diamonds`, s);
    // The rest of them, as fast as a thumb can, without moving it.
    const box = await page.locator('.st-way').first().boundingBox();
    for (let i = 0; i < 7; i++) {
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(140);
    }
    s = await look(page);
    await shot(page, `${pic}-4-taken`);
    check(s.diamonds === shop.diamonds + 25 && /tomorrow/i.test(s.gift) && /base/.test(s.screen), `${way}: quick taps on the same place take the rest, five a day and no more`, s);
  }
  await page.context().close();
}

if (errors.length) console.log(errors.slice(0, 5).join('\n'));
check(!errors.length, 'no page errors');
await browser.close();
await server.close();
console.log(bad ? 'REWARDS FAILED' : 'REWARDS PASSED');
process.exit(bad ? 1 : 0);
