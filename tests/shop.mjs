// The shops. In a run (Game.shopItems, buy): what is on offer, what level a new gun comes at, what its card promises,
// and that the strongest guns keep that promise. In HQ (src/storePage.ts): trying on, buying, wearing, and that
// everything costs what it always did.
// Usage: npm run test:shop. SHOTS=dir saves a picture of both.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { tap } from './tap.mjs';
import { thumb } from './aim.mjs';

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
await page.addInitScript(thumb);
// With an ad network, or revive tokens would not be for sale (tests/rewards.mjs).
await page.goto(server.resolvedUrls.local[0] + '?mockads');
await page.waitForFunction(() => window.ui);
await page.evaluate(async () => {
  window.meta = (await import('/src/meta.ts')).meta;
  window.data = await import('/src/data.ts');
  window.prices = await import('/src/diamonds.ts');
  meta.data.totals.runs = 9;
  meta.data.tutorial = 99;
  /** A break after wave 7 with these guns, and money. */
  window.holding = (guns, cash = 5000) => {
    const g = window.game;
    g.configure('endless');
    g.setMap('lot');
    g.newRun();
    window.ui.show(null);
    g.weapons = guns.map(([id, level]) => Object.assign(g.makeWeapon(data.WEAPONS.find((w) => w.id === id)), { level }));
    g.wi = 0;
    g.wave = 7;
    g.state = 'between';
    g.cash = cash;
    g.zombies = [];
    return g;
  };
});

// 1. What is on offer, and the level it comes at.
const run = await page.evaluate(() => {
  const at = (g, id) => g.shopItems().find((i) => i.id === `buy:${id}`)?.level;
  let g = window.holding([['rifle', 1]]);
  const plain = { pistol: at(g, 'pistol') ?? null, prism: at(g, 'prism') ?? null, minigun: at(g, 'minigun') };
  g = window.holding([['rifle', 9]]);
  const late = { minigun: at(g, 'minigun'), smg: at(g, 'smg'), cheap: g.shopItems().find((i) => i.id === 'buy:smg').price };
  const cash = g.cash;
  g.buy('buy:minigun');
  const got = { level: g.weapons.at(-1).level, paid: cash - g.cash, price: data.WEAPONS.find((w) => w.id === 'minigun').price, held: g.weapons[g.wi].def.id };
  // A gun you only borrowed says nothing about what you paid for.
  g = window.holding([['rifle', 2], ['minigun', 14]]);
  g.weapons[1].loaner = 'heat';
  const loan = { rocket: at(g, 'rocket'), best: g.bestPower() };
  g = window.holding([['rifle', data.GUN_LEVELS]]);
  return { plain, late, got, loan, maxed: g.shopItems().some((i) => i.id === 'up:rifle') };
});
check(run.plain.pistol === null && run.plain.prism === null && run.plain.minigun === 1, 'no free pistol, no Prism Laser you have not unlocked, and early guns come at level 1', run.plain);
check(run.late.minigun >= 3 && run.late.minigun < 9 && run.late.smg === 9 && run.late.smg > run.late.minigun, 'what you paid for upgrades counts for a new gun too, but it never beats your best one', run.late);
check(run.got.level === run.late.minigun && run.got.paid === run.got.price && run.got.held === 'minigun', 'it costs what it says, comes at the level it says, and is in your hands', run.got);
check(run.loan.rocket <= 2 && run.loan.best[0] < 3, 'a borrowed gun counts for nothing', run.loan);
check(!run.maxed, 'a gun at the top level has no more upgrades');

// 2. Its card compares it with the best you have.
const card = await page.evaluate(() => {
  window.holding([['rifle', 4]]);
  window.ui.showShop();
  const few = document.querySelectorAll('.shop-item .power').length;
  document.querySelector('.shop-more').click();
  const cards = [...document.querySelectorAll('.shop-item')];
  const text = document.querySelector('.shop-item[data-id="buy:launcher"] .power')?.textContent;
  return { few, text, n: cards.filter((c) => c.querySelector('.power')).length, over: cards.filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => c.textContent.slice(0, 30)) };
});
check(/CROWDS[+−]\d+%.*BOSSES[+−]\d+%/.test(card.text ?? '') && card.few === 3 && card.n > 20, 'every new gun says how much better it is against crowds and bosses', card);
check(!card.over.length, 'and nothing sticks out of a card', card.over);
if (SHOTS) await page.waitForTimeout(500), await page.screenshot({ path: `${SHOTS}/run-shop.png` });

// 3. Two of the new promises, in the game.
const hits = await page.evaluate(() => {
  const g = window.holding([['rocket', 1]]);
  g.startWave();
  g.toSpawn = 0;
  g.zombies = [];
  [g.p.x, g.p.y] = [900, 700];
  g.input.touchMode = true;
  const put = (x, y, kind = 'tank') => Object.assign(g.spawnZombie(kind, x, y), { speed: 0, hp: 9000, maxHp: 9000 });
  const [front, beside] = [put(1080, 700), put(1080, 754)];
  g.fire = g.fire ?? (() => {});
  const w = g.weapons[0];
  g.input.mouse.x = 700;
  g.p.angle = 0;
  for (let i = 0; i < 240 && front.hp === 9000; i++) (g.p.hp = g.stats.maxHp), window.aimAt(front), g.update(1 / 60);
  g.input.aim = null;
  const rocket = { front: 9000 - front.hp, beside: 9000 - beside.hp, dmg: w.def.damage };
  // Ice makes them brittle.
  g.zombies = [];
  const [cold, warm] = [put(1300, 300), put(1300, 1200)];
  cold.frozenT = 5;
  g.damageZombie(cold, 100, 0);
  g.damageZombie(warm, 100, 0);
  return { rocket, cold: 9000 - cold.hp, warm: 9000 - warm.hp };
});
check(hits.rocket.front > hits.rocket.beside * 1.4 && hits.rocket.beside > 0, 'a rocket hurts whoever it hits head on much more than the one next to them', hits.rocket);
check(Math.abs(hits.cold / hits.warm - 1.5) < 0.01, 'frozen solid, they take half as much again', hits);

// 4. HQ: nothing here changes its price by accident. These are the owner's to change.
const price = await page.evaluate(() => ({ ...prices.DIAMOND_PRICE, ...Object.fromEntries(prices.SKINS.map((s) => [s.id, s.price])), bundle: prices.BRAIN_BUNDLE, runs: prices.XP_BOOST_RUNS }));
const PRICES = { prism: 250, stash: 100, eliteCrate: 60, brains: 30, reviveToken: 20, reviveNow: 25, xpBoost: 40, reroll: 8, arctic: 120, neon: 180, blood: 220, gold: 300, bundle: 300, runs: 3 };
check(JSON.stringify(price) === JSON.stringify(PRICES), 'diamond prices are what they were', price);

// 5. The fitting room: trying on is free, buying takes the price once, and what you own you just put on.
// The diamond packs are only there in a dev build.
await page.addStyleTag({ content: '.packs, .store-head { display: none !important; }' });
await page.evaluate(() => {
  Object.assign(meta.data, { diamonds: 1000, brains: 100, level: 12, skin: '', skins: [], reviveTokens: 0, xpBoost: 0, stash: false });
  window.game.state = 'menu';
  window.ui.openBase('store');
});
const shop = async () => page.evaluate(() => ({ gems: meta.data.diamonds, skin: meta.data.skin, skins: [...meta.data.skins], name: document.querySelector('.st-who b').textContent, note: document.querySelector('.st-fit > :last-child').textContent }));
await tap(page, '.st-rack button:nth-child(5)');
let s = await shop();
check(s.name === 'Golden Commando' && s.gems === 1000 && !s.skins.length && /300/.test(s.note), 'a jacket can be tried on for free', s);
if (SHOTS) await page.waitForTimeout(700), await page.screenshot({ path: `${SHOTS}/hq-shop.png` });
await tap(page, '.st-fit > button.buy');
s = await shop();
check(s.gems === 700 && s.skins.join() === 'gold' && s.skin === 'gold' && /wear it/.test(s.note), 'buying it takes its price once, and you wear it', s);
await tap(page, '.st-rack button:nth-child(1)');
await tap(page, '.st-fit > button.buy');
s = await shop();
check(s.gems === 700 && s.skin === '' && s.name === 'Classic', 'the white one you always had goes back on for nothing', s);

// 6. The rest: every button takes exactly its price and gives what it says.
const rest = await page.evaluate(() => {
  const d = meta.data;
  const tap = (name) => {
    const row = [...document.querySelectorAll('.st-row')].find((r) => r.textContent.includes(name));
    const was = d.diamonds;
    row.querySelector('button').click();
    return was - d.diamonds;
  };
  const out = { brains: [tap('300 brains'), d.brains], token: [tap('Revive token'), d.reviveTokens], xp: [tap('Double XP'), d.xpBoost], stash: [tap('Bigger stash'), d.stash] };
  out.gone = !document.querySelector('.st-row:last-child button');
  const was = d.diamonds;
  document.querySelector('.st-prism button').click();
  out.prism = [was - d.diamonds, d.unlocked.includes('prism')];
  d.diamonds = 5;
  window.ui.openBase('store');
  out.poor = [...document.querySelectorAll('.st-page button.buy')].filter((b) => /\d/.test(b.textContent) && !b.disabled).length;
  return out;
});
check(rest.brains.join() === '30,400' && rest.token.join() === '20,1' && rest.xp.join() === '40,3' && rest.stash.join() === '100,true' && rest.prism.join() === '250,true', 'every button takes its price and gives what it says', rest);
check(rest.gone && !rest.poor, 'what you have is not sold twice, and nothing can be bought without the diamonds', rest);

// 7. It fits a small phone.
for (const [width, height] of [[844, 390], [667, 375], [740, 360]]) {
  await page.setViewportSize({ width, height });
  const fit = await page.evaluate(() => {
    window.ui.openBase('store');
    const out = [...document.querySelectorAll('.st-page > section')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < 0).length;
    const cut = [...document.querySelectorAll('.st-page button, .st-free button')].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent);
    const low = [...document.querySelectorAll('.st-page button.buy')].map((b) => Math.round(b.getBoundingClientRect().bottom - innerHeight)).filter((n) => n > 0);
    return { out, cut, low };
  });
  check(!fit.out && !fit.cut.length && !fit.low.length, `everything is on one screen at ${width}x${height}`, fit);
}

if (errors.length) console.log('page errors', errors.slice(0, 5));
await browser.close();
await server.close();
console.log(bad || errors.length ? 'SHOP FAILED' : 'SHOP PASSED');
process.exit(bad || errors.length ? 1 : 0);
