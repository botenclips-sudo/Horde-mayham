// Extraction test: every 5th wave of a solo Endless run the chopper asks "extract or stay",
// staying raises the haul bonus, extracting banks it, dying or quitting loses half.
// Usage: npm run test:extract. SHOTS=dir saves phone-sized screenshots.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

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
const shot = async (name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });

const newRun = (mode = 'endless') =>
  page.evaluate(async (mode) => {
    const { meta } = await import('/src/meta.ts');
    meta.data.totals.runs = 5;
    meta.data.tutorial = 99;
    const g = window.game;
    g.configure(mode);
    g.setMap('lot');
    g.newRun();
    for (const o of document.querySelectorAll('.overlay')) o.classList.add('hidden');
  }, mode);

/** Plays wave n (god mode, the horde force-killed) until it clears; takes any level-up cards. */
const clearWave = (n) =>
  page.evaluate((n) => {
    const g = window.game;
    g.wave = n - 1;
    g.state = 'between';
    g.startWave();
    g.drop.t = g.drop.dur;
    for (let i = 0; i < 60 * 90 && g.state !== 'between'; i++) {
      g.p.hp = g.stats.maxHp;
      if (i % 20 === 0) for (const z of g.zombies) if (!z.dead) g.damageZombie(z, 1e7, 0, false, 0, true);
      g.update(1 / 60);
      if (g.state === 'paused') document.querySelector('#perk-cards .card')?.click();
    }
    return { state: g.state, wave: g.wave };
  }, n);
/** A tap in the moment a screen comes up was meant for the fight (tests/taps.mjs). */
const lookFirst = () => page.waitForTimeout(450);
const takeLevelUps = async () => {
  for (let i = 0; i < 8 && (await page.isVisible('#perks')); i++) await page.click('#perk-cards .card');
};

// 1. Wave 4 ends in the breather, wave 5 in the chopper choice.
await newRun();
let r = await clearWave(4);
await takeLevelUps();
check((await page.isVisible('#breather')) && !(await page.isVisible('#extract')), 'wave 4: breather, no chopper');
await page.evaluate(() => (window.game['report'].brains = 40));
r = await clearWave(5);
await takeLevelUps();
check(r.wave === 5 && (await page.isVisible('#extract')), `wave 5: the chopper asks extract or stay (${JSON.stringify(r)})`);
await shot('01-chopper-choice');

// 2. Stay: shop opens, the bonus goes up, and the HUD shows it.
await lookFirst();
await page.click('#extract-stay');
r = await page.evaluate(() => ({ passed: window.game.choppersPassed, mult: window.game.haulMult() }));
await takeLevelUps(); // level-ups wait until the chopper has its answer
check((await page.isVisible('#shop')) && r.passed === 1 && r.mult === 1.25, `stay: shop opens, next haul x${r.mult}`);
await page.click('#next-wave');

// 3. Wave 10: extract banks the haul x1.25 and ends the run as a win.
r = await clearWave(10);
await takeLevelUps();
check(await page.isVisible('#extract'), 'wave 10: chopper again');
const sub = await page.textContent('#extract-go-sub');
check(/×1\.25/.test(sub), `extract card shows the bonus ("${sub}")`);
const before = await page.evaluate(() => window.game['report'].brains);
await lookFirst();
await page.click('#extract-go');
// The chopper pulls you up and flies off before the results show; a tap skips that.
r = await page.evaluate(async () => {
  const g = window.game;
  const seen = { state: g.state, up: g['ride'].up >= 0, over: !document.querySelector('#over').classList.contains('hidden') };
  while (g['ride'].up < 0.5) await new Promise(requestAnimationFrame);
  g.input.mouse.down = true;
  while (g.state === 'between') await new Promise(requestAnimationFrame);
  g.input.mouse.down = false;
  return { ...seen, skippedAt: g['ride'].up };
});
check(r.state === 'between' && r.up && !r.over && r.skippedAt < 1, `the ride home plays first, and a tap skips it (${JSON.stringify(r)})`);
await page.waitForSelector('#over:not(.hidden)', { timeout: 5000 });
const head = await page.textContent('#over h2');
const stats = await page.textContent('#over-stats');
r = await page.evaluate(() => window.game.summary().report);
check(/Extracted/.test(head) && /Got out/.test(stats), `game over says Extracted ("${head}")`);
check(r.extracted && r.brains === Math.round(before * 1.25), `haul banked x1.25 (${before} -> ${r.brains})`);
await shot('02-extracted');

// 4. Dying before the chopper loses half the haul.
await newRun();
await clearWave(1);
await takeLevelUps();
r = await page.evaluate(() => {
  const g = window.game;
  g.state = 'between';
  g.startWave();
  g['report'].brains = 31;
  g.endRun();
  return g.summary().report;
});
check(r.brains === 15 && r.haulLost === 16 && !r.extracted, `death loses half the haul (${JSON.stringify({ b: r.brains, lost: r.haulLost })})`);
await page.waitForSelector('#over:not(.hidden)', { timeout: 5000 });
check(/Missed the chopper/.test(await page.textContent('#over-stats')), 'game over says the haul was lost');

// 5. Co-op-free modes only: Boss Rush and the daily never ask.
r = await page.evaluate(async () => {
  const g = window.game;
  const out = {};
  for (const m of ['bossrush', 'daily', 'endless', 'hardcore']) {
    g.configure(m);
    g.newRun();
    out[m] = g.extractable();
  }
  return out;
});
check(r.endless && r.hardcore && !r.bossrush && !r.daily, `extraction in Endless + Hardcore only (${JSON.stringify(r)})`);

// 6. A saved run keeps the bonus and the answered chopper.
r = await page.evaluate(() => {
  const g = window.game;
  g.configure('endless');
  g.newRun();
  g.wave = 10;
  g.state = 'between';
  g.passChopper();
  const s = JSON.parse(JSON.stringify(g.runSave()));
  g.newRun();
  g.loadRun(s);
  return { passed: g.choppersPassed, waiting: g.chopperWaiting() };
});
check(r.passed === 1 && !r.waiting, `save keeps the bonus and doesn't re-ask (${JSON.stringify(r)})`);

check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
await server.close();
if (fails.length) {
  console.log(`EXTRACT FAILED (${fails.length})`);
  process.exit(1);
}
console.log('EXTRACT PASSED');
