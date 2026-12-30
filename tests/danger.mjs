// Danger levels: the ladder opens one rung at a time, the twists apply, a saved run keeps its level, brains pay more.
// Usage: npm run test:danger
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { tap } from './tap.mjs';

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.ui);

const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fails.push(what);
};

const r = await page.evaluate(async () => {
  const { danger } = await import('/src/danger.ts');
  const { meta } = await import('/src/meta.ts');
  const g = window.game;
  meta.data.tutorial = true;
  const out = {};
  out.start = [danger.open, danger.pick];
  danger.pick = 3;
  out.locked = danger.pick;
  out.early = danger.cleared(0, 9);
  out.first = danger.cleared(0, 10);
  out.again = danger.cleared(0, 12);
  out.second = danger.cleared(1, 10);
  for (let i = 2; i < 5; i++) danger.cleared(i, 10);
  out.top = danger.cleared(5, 30);
  out.open = danger.open;
  out.stored = JSON.parse(localStorage.getItem('horde-danger')).open;
  // The twists reach the run, only in Endless.
  const crowd = (pick) => {
    danger.pick = pick;
    g.configure('endless');
    g.newRun();
    g.wave = 6;
    g.startWave();
    return g.toSpawn;
  };
  out.calm = crowd(0);
  out.wild = crowd(3);
  danger.pick = 5;
  g.configure('daily');
  out.daily = g.danger;
  g.configure('endless');
  g.newRun();
  g.wave = 6;
  g.startWave();
  out.level = g.danger;
  // A saved run keeps the level it was started on, whatever is picked since.
  const save = JSON.parse(JSON.stringify(g.waveSave));
  danger.pick = 0;
  g.loadRun(save);
  out.resumed = g.danger;
  // Brains.
  const rep = () => ({ ...g.summary().report, brains: 100, wave: 1, kills: 0, bosses: 0, elites: 0 });
  meta.data.missions.forEach((m) => (m.done = true));
  out.plain = meta.finishRun(rep(), 'endless', 'lot', null, 0).brainsGained;
  out.paid = meta.finishRun(rep(), 'endless', 'lot', null, 2).brainsGained;
  return out;
});
check(r.start[0] === 0 && r.start[1] === 0, 'starts with danger off and everything locked');
check(r.locked === 0, 'a locked level cannot be picked');
check(r.early === 0 && r.first === 1 && r.again === 0, 'beating wave 10 opens level 1, once');
check(r.second === 2 && r.open === 5 && r.top === 0 && r.stored === 5, 'each level opens the next, up to 5');
check(r.wild > r.calm * 1.2, `level 3 brings a bigger horde (${r.calm} -> ${r.wild})`);
check(r.daily === 0 && r.level === 5, 'only Endless uses it');
check(r.resumed === 5, 'a continued run keeps its level');
check(r.paid === r.plain + 40 || Math.abs(r.paid - r.plain * 1.4) <= 1, `level 2 pays 40% more brains (${r.plain} -> ${r.paid})`);

// The picker shows it.
await page.evaluate(() => window.ui.openModes());
const ui = await page.evaluate(() => ({ chips: document.querySelectorAll('.dg-chip').length, fits: document.querySelector('#danger-row').getBoundingClientRect().bottom <= innerHeight, start: document.querySelector('#start').getBoundingClientRect().bottom <= innerHeight }));
check(ui.chips === 6 && ui.fits && ui.start, 'the ladder and START fit on a landscape phone');
await tap(page, '.dg-chip:nth-of-type(3)');
check((await page.evaluate(() => window.game.danger)) === 2, 'tapping a level picks it');

// Blasts from guns never hurt the shooter (they go off right in front of you when you are swarmed). A thrown grenade still does.
const own = await page.evaluate(() => {
  const g = window.game;
  const blast = (extra) => {
    g.configure('endless');
    g.newRun();
    g.wave = 6;
    g.startWave();
    g.drop.phase = 'off';
    g.zombies = [];
    g.toSpawn = 0;
    g.p.hp = g.stats.maxHp;
    const before = g.p.hp;
    g.grenades = [{ x: g.p.x, y: g.p.y, vx: 0, vy: 0, z: 0, vz: 0, fuse: 0.01, dmg: 100, ...extra }];
    for (let i = 0; i < 60; i++) {
      g.zombies = [];
      g.update(1 / 60);
    }
    return Math.round(before - g.p.hp);
  };
  return { launcher: blast({ impact: true }), cluster: blast({ impact: true, cluster: true }), thrown: blast({}) };
});
check(own.launcher === 0 && own.cluster === 0 && own.thrown > 0, `own blasts: launcher ${own.launcher}, cluster ${own.cluster}, thrown ${own.thrown}`);

check(errors.length === 0, `no page errors${errors.length ? `: ${errors[0]}` : ''}`);
await browser.close();
await server.close();
console.log(fails.length ? `DANGER FAILED (${fails.length})` : 'DANGER PASSED');
process.exit(fails.length ? 1 : 0);
