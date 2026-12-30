// What you have you keep: two copies of the game open at once, a phone that closes it at the worst moment, a run
// over midnight, and thumbs that tap twice.
// Usage: npm run test:keep   (ONLY=twice,oneRun,waiting,closed,midnight for some of it)
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { tap } from './tap.mjs';

const ONLY = process.env.ONLY?.split(',');
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const fails = [];
const errors = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fails.push(what);
};

/** A phone of its own, with progress of its own. */
const phone = () => browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
/** Opens the game on it. */
async function open(ctx, time, how = '') {
  const page = await ctx.newPage();
  if (time) await page.clock.install({ time });
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  await page.addInitScript(() => (Element.prototype.requestFullscreen = undefined));
  await page.goto(url + how);
  await ready(page);
  return page;
}
async function ready(page) {
  await page.waitForFunction(() => window.ui, null, { polling: 100 });
  await page.evaluate(async () => {
    window.meta = (await import('/src/meta.ts')).meta;
    const { OPS } = await import('/src/campaign.ts');
    /** Somebody who has been here for a while. */
    window.veteran = (more) => {
      Object.assign(window.meta.data, { level: 9, brains: 5000, diamonds: 5000, tutorial: true, best: 14, ...more });
      window.meta.data.totals.runs = 12;
      window.meta.save();
    };
    /** Into a fight in this mode, some way in. */
    window.fight = (mode, wave = 7) => {
      const g = window.game;
      if (mode === 'campaign') g.configureOp(OPS[0]);
      else g.configure(mode);
      if (mode === 'endless') g.setMap('lot');
      g.newRun();
      g.report.brains = 60;
      g.kills = 200;
      if (mode === 'campaign') g.startOp();
      else {
        g.wave = wave - 1;
        g.state = 'between';
        g.startWave();
      }
      g.entrance = null;
      g.drop.phase = 'done';
      g.reviveLeft = 0;
      window.ui.show(null);
    };
  });
}
const have = (page) => page.evaluate(() => ({ xp: window.meta.data.xp + 1000 * window.meta.data.level, brains: window.meta.data.brains, runs: window.meta.data.totals.runs, kills: window.meta.data.totals.kills }));
/** The page as the player finds it the next time. */
async function again(page) {
  await page.reload();
  await ready(page);
}
/** A run in this mode has begun, through the menus. */
const playing = (page, mode) => page.waitForFunction((m) => window.game.mode === m && window.game.state === 'playing', mode, { polling: 100, timeout: 15000 });
const shown = (page, id) => page.evaluate((id) => !document.getElementById(id).classList.contains('hidden'), id);

const parts = {
  /** The app on the home screen and an old browser tab share one save. */
  async twice() {
    const ctx = await phone();
    const old = await open(ctx);
    await old.evaluate(() => window.veteran());
    const app = await open(ctx);
    await app.evaluate(() => (window.meta.unlockGun('smg'), (window.meta.data.level = 11), window.meta.save()));
    // Back in the old tab, a tap on another mode is enough to write its save.
    await old.bringToFront();
    await old.waitForTimeout(150);
    await old.evaluate(() => window.ui.openModes());
    await tap(old, '.ms-mode:not([disabled]) >> nth=1');
    const third = await open(ctx);
    const r = await third.evaluate(() => ({ smg: window.meta.data.unlocked.includes('smg'), level: window.meta.data.level, mode: window.meta.data.mode }));
    check(r.smg && r.level === 11, `a gun bought in the app is still there after a tap in an old tab (${JSON.stringify(r)})`);
    const seen = await old.evaluate(() => ({ level: document.getElementById('m-level').textContent, brains: document.getElementById('m-brains').textContent, has: String(window.meta.data.brains) }));
    check(seen.level === '11' && seen.brains === seen.has, `and the old tab shows it (${JSON.stringify(seen)})`);
    // Settings are kept in one piece too.
    await old.evaluate(async () => (await import('/src/settings.ts')).setSetting('buttonSize', 'large'));
    await app.waitForTimeout(150);
    await app.evaluate(async () => (await import('/src/settings.ts')).setSetting('music', 40));
    const set = await old.evaluate(() => JSON.parse(localStorage.getItem('horde-settings')));
    check(set.buttonSize === 'large' && set.music === 40, `two settings changed in two windows both stay (${set.buttonSize}, music ${set.music})`);
    await ctx.close();
  },

  /** One run at a time: who goes on with it, or starts one, takes it away from the other window. */
  async oneRun() {
    const ctx = await phone();
    const a = await open(ctx);
    await a.evaluate(() => (window.veteran(), 0));
    await again(a);
    await tap(a, '#today-run');
    await tap(a, '#start');
    await playing(a, 'daily');
    await a.waitForTimeout(3300); // it is kept every three seconds
    const start = await have(a);
    const b = await open(ctx);
    await b.waitForTimeout(400);
    check((await have(b)).runs === start.runs, 'a daily run that goes on in another window is not paid yet');
    await a.close();
    await b.waitForFunction((n) => window.meta.data.totals.runs === n, start.runs + 1, { polling: 100, timeout: 4000 }).catch(() => {});
    const paid = await have(b);
    check(paid.runs === start.runs + 1 && (await shown(b, 'notice')), `that window is closed: now it is, and the title says so (runs +${paid.runs - start.runs})`);

    // The run waits in one window and is continued in the other.
    await tap(b, '#play');
    await tap(b, '.ms-mode:has-text("Endless")');
    await tap(b, '#start');
    await playing(b, 'endless');
    await b.evaluate(() => window.fight('endless'));
    await b.evaluate(() => (window.game.hurtPlayer = () => {})); // nobody plays here, and nobody may die here before the other window goes on
    const c = await open(ctx);
    check(await shown(c, 'continue'), 'an endless run in one window can be continued in the other');
    await tap(c, '#continue');
    await c.waitForFunction(() => window.game.state === 'between' || window.game.state === 'playing' || window.game.state === 'paused', null, { polling: 100, timeout: 15000 });
    await b.waitForTimeout(300);
    const left = await b.evaluate(() => ({ state: window.game.state, title: !document.getElementById('menu').classList.contains('hidden') }));
    check(left.state === 'menu' && left.title, `and the first window is back on the title (${left.state})`);
    await c.evaluate(() => window.game.endRun());
    const end = await have(c);
    check(end.runs === paid.runs + 1, `paid once (runs +${end.runs - paid.runs})`);
    await ctx.close();
  },

  /** A run that waits to be continued ends only if you say so. */
  async waiting() {
    const ctx = await phone();
    const page = await open(ctx);
    await page.evaluate(() => (window.veteran({ mode: 'endless', map: 'lot' }), window.fight('endless')));
    await again(page);
    const before = await have(page);
    // A daily run and a mission in between.
    for (const mode of ['daily', 'campaign']) {
      await page.evaluate(async () => {
        const m = window.meta.data;
        const { OPS } = await import('/src/campaign.ts');
        m.campaign[OPS[0].id] = 1;
        window.meta.save();
      });
      if (mode === 'daily') await tap(page, '#today-run');
      else {
        await tap(page, '#play');
        await tap(page, '.ms-mode:has-text("Story")');
      }
      await tap(page, '#start');
      await playing(page, mode);
      await page.evaluate(() => (window.game.endRun(), 0));
      await page.waitForFunction(() => !document.getElementById('over').classList.contains('hidden'), null, { polling: 100 });
      await tap(page, '#over-back');
      check(await shown(page, 'continue'), `it still waits after a ${mode === 'daily' ? 'daily run' : 'mission'}`);
    }
    const between = await have(page);
    check(between.runs === before.runs + 2, `(runs +${between.runs - before.runs})`);
    await tap(page, '#play');
    await tap(page, '.ms-mode:has-text("Endless")');
    await tap(page, '#start');
    await page.waitForTimeout(600);
    const text = await page.textContent('#notice');
    check((await shown(page, 'notice')) && (await shown(page, 'modes')) && /wave 7.*keep 30 of its 60/i.test(text), `one tap on START asks first ("${text}")`);
    await tap(page, '#start');
    await page.waitForFunction(() => window.game.state === 'playing' && window.game.wave === 1, null, { polling: 100, timeout: 15000 });
    const after = await have(page);
    check(after.runs === between.runs + 1 && after.brains >= between.brains + 30, `the second starts, and the old run is paid (runs +${after.runs - between.runs}, brains +${after.brains - between.brains})`);
    await ctx.close();
  },

  /** Phones close a game that is out of sight, and people swipe it away the moment they die. */
  async closed() {
    for (const [name, mode, end] of [
      ['right after you died', 'endless', (g) => g.endRun()],
      ['while it asked "Revive?"', 'endless', (g) => ((g.reviveOffered = false), (g.p.hp = 0), g.gameOver())],
      ['in the middle of a daily run', 'daily', () => {}],
      ['in the middle of a mission', 'campaign', () => {}],
      ['right after you lost a mission', 'campaign', (g) => g.endRun()],
      ['the moment you won a mission', 'campaign', (g) => g.winOp()],
    ]) {
      const ctx = await phone();
      const page = await open(ctx);
      await page.evaluate(() => window.veteran());
      const before = await have(page);
      await page.evaluate((mode) => window.fight(mode), mode);
      await page.waitForTimeout(200);
      await page.evaluate(`(${end})(window.game)`);
      await page.waitForTimeout(100);
      await again(page);
      await page.waitForTimeout(100);
      const after = await have(page);
      const goes = await page.evaluate(() => !document.getElementById('continue').classList.contains('hidden'));
      check(after.runs === before.runs + 1 && after.xp > before.xp && after.brains > before.brains && !goes, `closed ${name}: the run is paid out (runs +${after.runs - before.runs}, XP +${after.xp - before.xp}, brains +${after.brains - before.brains}${goes ? ', and it can be continued' : ''})`);
      await again(page);
      await page.waitForTimeout(100);
      const later = await have(page);
      check(later.runs === after.runs && later.brains === after.brains, `  and only once (${later.runs - after.runs} more runs)`);
      if (/won/.test(name)) check(await page.evaluate(async () => window.meta.data.campaign[(await import('/src/campaign.ts')).OPS[0].id] > 0), '  and the mission is done');
      await ctx.close();
    }
    // Revived, and then the phone closed it: the wave starts over, and so does not the offer.
    const back = await open(await phone(), null, '?mockads'); // with an ad network, or nobody would need a token
    await back.evaluate(() => (window.veteran({ reviveTokens: 1 }), window.fight('endless'), (window.game.p.hp = 0), window.game.gameOver()));
    await tap(back, '#rv-token');
    await again(back);
    const up = await back.evaluate(() => ({ goes: !document.getElementById('continue').classList.contains('hidden'), tokens: window.meta.data.reviveTokens, offered: JSON.parse(localStorage.getItem('horde-run-save') ?? '{}').reviveOffered }));
    check(up.goes && !up.tokens && up.offered, `closed after a revive: the run goes on, with the offer used up (${JSON.stringify(up)})`);
    await back.context().close();
    // The browser crashed: nobody told the game that it is over.
    const ctx = await phone();
    const page = await open(ctx);
    await page.evaluate(() => window.veteran());
    await page.evaluate(() => (window.fight('endless'), window.addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true)));
    await page.evaluate(() => Object.defineProperty(document, 'hidden', { get: () => false }));
    await page.reload();
    await page.waitForFunction(() => window.ui, null, { polling: 100 });
    const go = await page.evaluate(() => ({ on: !document.getElementById('continue').classList.contains('hidden'), text: document.getElementById('continue-sub').textContent }));
    check(go.on && /WAVE 7/.test(go.text), `a crash in the middle of wave 7: the run goes on from there (${go.on ? go.text : 'no Continue'})`);
    await ctx.close();
  },

  /** The daily run belongs to the day it was started on. */
  async midnight() {
    const ctx = await phone();
    const page = await open(ctx, new Date(2026, 11, 25, 23, 50));
    await page.evaluate(() => window.veteran());
    const map = await page.evaluate(() => (window.fight('daily'), window.game.map.id));
    await page.clock.fastForward('20:00');
    await page.evaluate(() => window.game.endRun());
    await page.clock.runFor(1500);
    const r = await page.evaluate(async () => {
      const { dailySetup } = await import('/src/meta.ts');
      document.getElementById('over-back').click();
      return { daily: window.meta.data.daily, today: document.getElementById('today-sub').textContent, map: dailySetup().map };
    });
    check(r.daily.day === '2026-12-25' && r.daily.best === 7, `a daily run over midnight counts for the day it was started on (${JSON.stringify(r.daily)}, on ${map})`);
    check(/\+50/.test(r.today), `and the new day's run is still to be played ("${r.today}")`);
    // The app sleeps in the pocket for a day.
    const old = await page.evaluate(() => (window.fight('daily'), window.game.endRun(), window.meta.data.missionDay));
    await page.clock.runFor(1500);
    await tap(page, '#over-back');
    await page.clock.fastForward('26:00:00');
    await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
    const next = await page.evaluate(() => ({ day: window.meta.data.missionDay, today: document.getElementById('today-sub').textContent }));
    check(next.day !== old && /\+50/.test(next.today), `a day later it has new missions and a new daily run without a restart (${old}, then ${next.day}: "${next.today}")`);
    await ctx.close();
  },
};
for (const [name, part] of Object.entries(parts)) if (!ONLY || ONLY.includes(name)) await part();
check(!errors.length, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
await browser.close();
await server.close();
process.exit(fails.length ? 1 : 0);
