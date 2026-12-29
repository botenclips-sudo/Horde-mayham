// Fingers are faster than eyes (src/taps.ts). The second half of a double tap, and a tap that was on its way when a
// screen came up over the fight, must not do something nobody has read yet: scrap the next piece of gear, buy the next
// gun, spend diamonds on a revive. Tapping the same upgrade again and again still works as fast as you can.
// All taps are real fingers on the glass.
// Usage: npm run test:taps
import { createServer } from 'vite';
import { chromium } from 'playwright';

const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const errors = [];
let bad = 0;
const check = (ok, what, more) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === undefined ? '' : `: ${JSON.stringify(more)}`}`);
  if (!ok) bad++;
};
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
await page.addInitScript(() => (Element.prototype.requestFullscreen = undefined));
// With an ad network, or a revive would not cost anything (tests/rewards.mjs).
await page.goto(server.resolvedUrls.local[0] + '?mockads');
await page.waitForFunction(() => window.ui);
await page.evaluate(async () => {
  window.meta = (await import('/src/meta.ts')).meta;
  window.data = await import('/src/data.ts');
  window.prices = await import('/src/diamonds.ts');
  window.gear = await import('/src/gear.ts');
  /** Somebody with money, and everything still to buy. */
  window.rich = (more) => {
    const d = meta.data;
    Object.assign(d, { level: 12, brains: 50000, diamonds: 5000, tutorial: 99, best: 14, unlocked: ['pistol', 'rifle'], loadout: ['pistol'], gear: [], equipped: {}, reviveTokens: 0, xpBoost: 0, train: {}, ...more });
    d.totals.runs = 12;
    meta.save();
  };
  /** Another piece of gear, from the best to the worst. */
  let uid = 9000;
  window.stash = (rarities) => (meta.data.gear = rarities.map((rarity, i) => ({ uid: uid++, id: gear.GEAR[i % gear.GEAR.length].id, rarity, roll: 0.5 })));
  /** In the middle of a fight. */
  window.fight = (wave = 7) => {
    const g = window.game;
    window.ui.show(null);
    g.configure('endless');
    g.setMap('lot');
    g.newRun();
    g.wave = wave - 1;
    g.state = 'between';
    g.startWave();
    g.entrance = null;
    g.drop.phase = 'done';
    g.cash = 50000;
    return g;
  };
  window.rich();
});
/** What you own, and where you are. */
const look = () =>
  page.evaluate(() => {
    const d = meta.data;
    const g = window.game;
    return {
      brains: d.brains, diamonds: d.diamonds, gear: d.gear.map((x) => x.uid), worn: Object.values(d.equipped).filter(Boolean), guns: d.unlocked.length, tokens: d.reviveTokens, boost: d.xpBoost,
      cash: Math.floor(g.cash), arms: g.weapons.length, nades: g.grenades, state: g.state, revive: !!g.awaitingRevive, screen: [...document.querySelectorAll('.overlay:not(.hidden)')].map((e) => e.id).join(),
    };
  });
/** Where the finger goes: the middle of the button that is there now. */
const spot = async (what) => {
  const el = page.locator(what).first();
  await el.scrollIntoViewIfNeeded();
  const b = await el.boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
};
const finger = await page.context().newCDPSession(page);
/**
 * Taps the same place `n` times, `gap` ms from one to the next, the first time at `at` (in ms, as Date.now). The finger
 * brings its own clock, so a busy test machine can't stretch it.
 */
const tap = async (what, { n = 1, gap = 130, at = Date.now() } = {}) => {
  const [x, y] = await spot(what);
  const touch = (type, touchPoints, ms) => finger.send('Input.dispatchTouchEvent', { type, touchPoints, timestamp: ms / 1000 });
  await Promise.all(Array.from({ length: n }, (_, i) => [touch('touchStart', [{ x, y }], at + i * gap), touch('touchEnd', [], at + i * gap + 30)]).flat());
  await page.waitForTimeout(60);
};
/** Waits for a screen, and says when exactly it came up. */
const cameUp = (id) =>
  page.evaluate(
    (id) =>
      new Promise((ok) => {
        const el = document.getElementById(id);
        const look = () => !el.classList.contains('hidden') && (see.disconnect(), ok(performance.timeOrigin + performance.now()));
        const see = new MutationObserver(look);
        see.observe(el, { attributes: true });
        look();
      }),
    id,
  );
const hq = async (tab, more) => {
  await page.evaluate(([tab, more]) => (window.rich(more), window.ui.openBase(tab)), [tab, more]);
  await page.waitForTimeout(500);
};
const cut = (a, b, k) => a[k] - b[k];

// 1. Things that make room for the next one.
await hq('gear');
await page.evaluate(() => (window.stash(['epic', 'epic', 'rare', 'rare', 'rare', 'common']), window.ui.openBase('gear')));
await page.waitForTimeout(500);
let was = await look();
await tap('.gr-item button:has-text("Scrap")', { n: 2 });
let now = await look();
check(was.gear.length - now.gear.length === 1, 'two quick taps on Scrap scrap one piece of gear, not the next one too', { was: was.gear.length, now: now.gear.length });
await page.waitForTimeout(500);
was = await look();
await tap('.gr-item button:has-text("Wear")', { n: 2 });
now = await look();
check(now.worn.length === was.worn.length + 1, 'two quick taps on Wear put on one piece', { was: was.worn, now: now.worn });

await hq('armory');
was = await look();
const price = await page.evaluate(() => Number([...document.querySelectorAll('.gun-card.locked .buy.pay span')][3].textContent.replace(/\D/g, '')));
await tap('.gun-card.locked .buy.pay >> nth=3', { n: 2 });
now = await look();
check(now.guns === was.guns + 1 && cut(was, now, 'brains') === price, 'two quick taps on Unlock buy one gun', { guns: now.guns - was.guns, paid: cut(was, now, 'brains'), price });

await hq('missions');
was = await look();
await tap('.mission .reroll', { n: 2 });
now = await look();
const swap = await page.evaluate(() => prices.DIAMOND_PRICE.reroll);
check(cut(was, now, 'diamonds') === swap, 'two quick taps on Swap change a mission once', { paid: cut(was, now, 'diamonds'), swap });

// 2. Diamonds.
await hq('store');
for (const [name, price, k] of [['Revive token', 'reviveToken', 'tokens'], ['Double XP', 'xpBoost', 'boost']]) {
  await page.waitForTimeout(500);
  was = await look();
  await tap(`.st-row:has-text("${name}") button`, { n: 2 });
  now = await look();
  const cost = await page.evaluate((p) => prices.DIAMOND_PRICE[p], price);
  check(cut(was, now, 'diamonds') === cost && now[k] > was[k], `two quick taps on ${name} buy one`, { paid: cut(was, now, 'diamonds'), cost });
}
await page.waitForTimeout(500);
was = await look();
await tap('.st-row:has-text("Elite crate") button', { n: 2 });
now = await look();
check(now.gear.length === was.gear.length + 1 && now.screen === 'crate', 'two quick taps on a crate open one', { got: now.gear.length - was.gear.length, screen: now.screen });
await page.locator('.cr-again').waitFor({ state: 'visible', timeout: 5000 });
await page.waitForTimeout(2600);
was = await look();
await tap('.cr-again', { n: 2 });
now = await look();
check(now.gear.length === was.gear.length + 1, 'and two on "Open another" one more', { got: now.gear.length - was.gear.length });

// 3. The shop between waves.
await page.evaluate(() => {
  const g = window.fight();
  g.zombies = [];
  g.state = 'between';
  window.ui.showShop();
});
await page.waitForTimeout(500);
was = await look();
await tap('.shop-item[data-id^="buy:"] >> nth=1', { n: 2 });
now = await look();
check(now.arms === was.arms + 1, 'two quick taps on a new gun in the shop buy that gun', { got: now.arms - was.arms, paid: cut(was, now, 'cash') });

// 4. The same thing again and again, as fast as you like.
await hq('training');
was = await page.evaluate(() => meta.train('hp'));
await tap('.tr-card >> nth=0', { n: 3, gap: 110 });
now = await page.evaluate(() => meta.train('hp'));
check(now - was === 3, 'three quick taps on a training are three steps', { was, now });
await page.evaluate(() => (window.rich(), window.ui.openBase('armory'), [...document.querySelectorAll('.up-open')][0].click()));
await page.waitForTimeout(500);
const id = await page.evaluate(() => Object.keys(meta.data.upgrades).length);
was = await page.evaluate(() => meta.data.brains);
await tap('.bn-track button >> nth=0', { n: 3, gap: 110 });
now = await page.evaluate(() => ({ steps: document.querySelectorAll('.bn-track:first-of-type .bn-pips .on').length, all: document.querySelector('.bn-track .bn-pips')?.querySelectorAll('.on').length, paid: meta.data.brains }));
check(now.all >= 3, 'and on an upgrade, too', { now, was, id });

// Rerolls are few, and the cards are new each time.
await page.evaluate(() => {
  const g = window.fight();
  g.zombies = [];
  g.state = 'between';
  g.rerolls = 3;
  window.ui.showPerks();
});
await page.waitForTimeout(600);
await tap('#perk-reroll', { n: 2 });
check((await page.evaluate(() => window.game.rerolls)) === 2, 'but two quick taps on REROLL use up one', await page.evaluate(() => window.game.rerolls));

// 5. Questions.
await page.evaluate(() => {
  window.fight();
  window.game.pause();
});
await page.waitForTimeout(500);
await tap('#quit', { n: 2 });
now = await look();
check(now.screen === 'pause', 'two quick taps on Quit do not end the run before you have read the question', now);
await page.waitForTimeout(600);
if ((await look()).screen === 'pause') await tap('#quit');
now = await look();
check(now.screen === 'menu', 'one more tap does', now);

await page.evaluate(() => {
  const g = window.fight();
  g.report.brains = 60;
  g.waveSave.report.brains = 60;
  localStorage.setItem('horde-run-save', JSON.stringify(g.waveSave));
  meta.data.mode = 'endless';
  meta.data.map = 'lot';
  g.newRun();
  g.state = 'menu';
  window.ui.openModes();
});
await page.waitForTimeout(500);
const waits = () => page.evaluate(() => !!localStorage.getItem('horde-run-save'));
await tap('#start', { n: 2 });
check((await waits()) && (await page.evaluate(() => /Tap again/.test(document.getElementById('notice').textContent))), 'two quick taps on START do not end the saved run before you have read the question');
await page.waitForTimeout(600);
if (await waits()) await tap('#start');
await page.waitForFunction(() => window.game.state === 'playing', null, { polling: 50, timeout: 12000 }).catch(() => {});
check(!(await waits()) && (await look()).state === 'playing', 'one more tap does', await look());

// 6. Screens that come up while you fight.
const die = () =>
  page.evaluate(() => {
    const g = window.fight();
    g.reviveOffered = false;
    g.stats.revives = 0;
    g.p.hp = 0.001;
    g.invuln = 0;
    g.hurtPlayer(500);
  });
await page.evaluate(() => window.rich());
let up = cameUp('revive');
await die();
was = await look();
await tap('#rv-dia', { at: (await up) + 200 });
now = await look();
check(cut(was, now, 'diamonds') === 0 && now.revive, 'a tap in the moment you go down spends no diamonds', { paid: cut(was, now, 'diamonds'), now });
await page.waitForTimeout(500);
if (now.revive) await tap('#rv-dia');
now = await look();
check(cut(was, now, 'diamonds') > 0 && !now.revive, 'half a second later it does', { paid: cut(was, now, 'diamonds'), now });
await page.evaluate(() => window.ui.show(null));
up = cameUp('revive');
await die();
await tap('#rv-no', { at: (await up) + 200 });
now = await look();
check(now.revive, 'and a tap in that moment does not give up either');
await page.waitForTimeout(500);
up = cameUp('over');
if (now.revive) await tap('#rv-no');
await tap('#again', { at: (await up) + 200 });
check((await look()).screen === 'over', 'nor does it leave the results before you have seen them', await look());

await page.evaluate(() => window.ui.show('menu'));
if (errors.length) console.log(errors.join('\n'));
check(!errors.length, 'no page errors');
await browser.close();
await server.close();
console.log(bad ? 'TAPS FAILED' : 'TAPS PASSED');
process.exit(bad ? 1 : 0);
