// The weekly run (src/weekly.ts): the date says which rule is on, each rule does what it says, and the week pays its
// goals once without touching anything else. SHOTS=dir saves pictures. Usage: npm run test:weekly
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { tap } from './tap.mjs';

const { SHOTS } = process.env;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const errors = [];
const fails = [];
const check = (ok, what, more) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === undefined ? '' : `: ${JSON.stringify(more)}`}`);
  if (!ok) fails.push(what);
};

/** A game with this rule on, for somebody who has played before. */
async function open(rule) {
  const page = await newPage(rule);
  await page.evaluate(() => {
    Object.assign(meta.data, { level: 9, best: 12, tutorial: 99, mode: 'endless' });
    meta.data.totals.runs = 9;
  });
  return page;
}
/** The same game, opened again. */
async function again(page) {
  await page.evaluate(() => meta.save());
  await page.reload();
  await ready(page);
}
async function newPage(rule) {
  const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  await page.addInitScript(() => (Element.prototype.requestFullscreen = undefined));
  await page.goto(rule ? `${url}?rule=${rule}` : url);
  await ready(page);
  return page;
}
async function ready(page) {
  await page.waitForFunction(() => window.ui && !document.getElementById('boot'), null, { polling: 100 });
  await page.evaluate(async () => {
    window.meta = (await import('/src/meta.ts')).meta;
    window.week = await import('/src/weekly.ts');
    window.data = await import('/src/data.ts');
    /** Wave `wave` of a weekly run, without the chopper. */
    window.fight = (wave) => {
      const g = window.game;
      g.configure('weekly');
      g.newRun();
      g.drop.phase = 'done';
      g.returnBorrowed();
      g.wave = wave - 1;
      g.state = 'between';
      g.startWave();
      g.entrance = null;
      window.ui.show(null);
      return g;
    };
    /** This many seconds, picture by picture. */
    window.run = (secs) => {
      for (let i = 0; i < secs * 60; i++) window.game.update(1 / 60);
    };
    window.empty = () => {
      const g = window.game;
      g.zombies = [];
      g.toSpawn = g.addsLeft = 0;
      // Neither the surprise that is on nor the one this wave still has coming.
      g.event = null;
      g.nextUp = '';
    };
  });
}
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });

// ------------------------------------------------------------------ the calendar
const page = await open();
const dates = await page.evaluate(() => {
  const { RULES, thisWeek, timeLeft, weekNo, weekOf } = window.week;
  const start = weekNo(new Date(2026, 11, 28));
  const weeks = Array.from({ length: RULES.length * 7 }, (_, i) => weekOf(start + i));
  return {
    start,
    ends: [new Date(2027, 0, 3, 23, 59), new Date(2027, 0, 4, 0, 0), new Date(2027, 2, 28, 12), new Date(2027, 2, 29, 12)].map((d) => weekNo(d) - start),
    first: [weeks[0].rule.id, weeks[0].map],
    rules: new Set(weeks.slice(0, RULES.length).map((w) => w.rule.id)).size,
    pairs: new Set(weeks.map((w) => `${w.rule.id} ${w.map}`)).size,
    before: weekOf(start - 1).rule.id,
    left: [new Date(2026, 11, 28, 0, 5), new Date(2027, 0, 2, 12), new Date(2027, 0, 3, 18), new Date(2027, 0, 3, 23, 50)].map((d) => timeLeft(d)),
    now: thisWeek().no === weekNo(),
  };
});
check(dates.ends.join() === '0,1,12,13' && dates.now, 'a week goes from Monday to Sunday, also when the clocks change', dates);
check(dates.first.join() === 'roulette,subway' && dates.rules === 8 && dates.pairs === 56 && dates.before, 'eight weeks have eight rules, and each comes back on another map', dates);
check(dates.left.join() === '7 days left,2 days left,6 hours left,1 hour left', 'it says how long it stays', dates.left);

// ------------------------------------------------------------------ the way in
const look = () =>
  page.evaluate(() => ({
    title: [document.getElementById('today-name').textContent, document.getElementById('today-sub').textContent, document.getElementById('today-run').classList.contains('fresh')],
    on: document.querySelector('.ms-mode.on')?.dataset.mode,
    event: document.querySelector('.ms-map.event.on')?.dataset.event,
    name: document.getElementById('ms-name')?.textContent,
    text: document.getElementById('mode-info')?.textContent,
    goals: [...document.querySelectorAll('.wk-goal')].map((g) => g.className.replace('wk-goal', '').trim() + g.textContent),
    rule: window.week.thisWeek().rule.name,
    signs: window.week.thisWeek().rule.signs.map((s) => s[1]),
  }));
await again(page);
const daily = await look();
check(daily.title[0] === 'Daily run' && daily.title[2], 'the title shows the daily run first', daily.title);
await page.evaluate(async () => (meta.data.daily = { day: (await import('/src/meta.ts')).today(), best: 7, runs: 1 }));
await again(page);
const weekly = await look();
check(weekly.title[0] === weekly.rule && /Wave 5/.test(weekly.title[1]) && weekly.title[2], "once that is played, this week's rule and its next goal", weekly.title);
await shot(page, '1-title');
await tap(page, '#today-run');
const deploy = await look();
check(deploy.on === 'daily' && deploy.event === 'weekly' && deploy.name === deploy.rule && deploy.signs.every((t) => deploy.text.includes(t)) && /left/.test(deploy.text), 'a tap opens it on the Deploy screen, with what is different', deploy);
check(deploy.goals.length === 3 && deploy.goals[0].startsWith('next') && deploy.goals.slice(1).every((g) => !g.startsWith('done')), 'and what it pays', deploy.goals);
await page.waitForTimeout(700);
await shot(page, '2-deploy');
await tap(page, '.ms-map.event[data-event=daily]');
const other = await look();
check(other.event === 'daily' && !other.goals.length && other.name !== other.rule, 'the daily run is one tap away', other);
await tap(page, '.ms-mode[data-mode=endless]');
await tap(page, '.ms-mode[data-mode=daily]');
check((await look()).event === 'weekly', 'whoever has played today gets to see the week first');

// ------------------------------------------------------------------ what it leaves alone, and what it pays
const saved = await page.evaluate(() => {
  const g = window.game;
  g.configure('endless');
  g.newRun();
  g.drop.phase = 'done';
  g.wave = 6;
  g.state = 'between';
  const save = JSON.stringify(g.runSave());
  localStorage.setItem('horde-run-save', save);
  return save.length;
});
await again(page);
await tap(page, '#today-run');
await tap(page, '#start');
await page.waitForFunction(() => window.game.state === 'playing', null, { polling: 50, timeout: 20000 });
const begun = await page.evaluate(() => ({ mode: game.mode, rule: game.rule?.name, map: game.map.id === window.week.thisWeek().map, save: localStorage.getItem('horde-run-save')?.length, asked: game.canSave() }));
check(begun.mode === 'weekly' && begun.rule === weekly.rule && begun.map && begun.save === saved && !begun.asked, 'START begins it, and the run you can continue stays where it is', { begun, saved });
const paid = await page.evaluate(() => {
  const d = meta.data;
  const was = JSON.stringify([d.bests, d.records, d.best]);
  d.badges = window.data ? [...d.badges] : [];
  d.xp = -1e9;
  const run = (wave, day) => {
    const had = d.brains;
    const gear = d.gear.length;
    const r = meta.finishRun({ ...window.game.constructor.emptyReport(), wave }, 'weekly', 'lot', null, 0, day);
    const extra = r.badges.reduce((a, b) => a + b.reward, 0) + r.missionsDone.reduce((a, m) => a + m.reward, 0);
    return { got: d.brains - had - extra, gear: d.gear.length - gear, prize: !!r.prize, lines: r.rewards.filter((x) => /^Weekly/.test(x)), best: r.newBest };
  };
  const out = { four: run(4), five: run(5), again: run(5), far: run(16), more: run(20) };
  out.now = { ...window.week.weekly.now };
  out.same = JSON.stringify([d.bests, d.records, d.best]) === was;
  // A run that was lost last week and is paid now.
  out.old = run(12, '2026-12-21');
  out.still = window.week.weekly.now.paid;
  const no = window.week.weekNo();
  out.next = window.week.weekly.played(no + 1, 11).length;
  return out;
});
check(!paid.four.got && paid.four.best && paid.five.got === 40 && paid.five.lines.length === 1 && !paid.again.got && !paid.again.best, 'wave 5 pays, once', paid);
check(paid.far.got === 80 && paid.far.gear === 1 && paid.far.prize && paid.far.lines.length === 2 && !paid.more.got && !paid.more.gear, 'wave 15 in one go pays both of the others', paid);
check(paid.now.best === 20 && paid.now.runs === 5 && paid.now.paid === 3 && paid.same, 'it has a best of its own, and leaves the other modes theirs', paid);
check(!paid.old.got && paid.still === 3 && paid.next === 2, 'last week pays nothing any more, and next Monday all of it is open again', paid);
await page.close();

// ------------------------------------------------------------------ what each rule does
const RULES = {
  async roulette(page) {
    const r = await page.evaluate(() => {
      const g = window.fight(3);
      const guns = [];
      const levels = [];
      for (let wave = 3; wave < 12; wave++) {
        g.wave = wave;
        g.waveCleared();
        guns.push(g.weapons.map((w) => w.def.id).join());
        levels.push(g.weapons[0].level);
      }
      const { usual } = window.week;
      const items = g.shopItems().map((i) => i.id);
      g.cash = 5000;
      const [level, gun] = [g.weapons[0].level, g.weapons[0].def.id];
      g.buy('luck');
      const luck = g.weapons[0].level;
      g.buy('spin');
      const spun = g.weapons[0].def.id;
      // Twenty guns for wave 9: about as good as each other, and better with luck.
      const power = (n) => {
        const all = Array.from({ length: 40 }, () => {
          const { def, level } = window.week.spinGun(9, n);
          return window.data.gunPower(def, level)[0];
        });
        return all.reduce((a, b) => a + b) / all.length;
      };
      return { guns, levels, items, level, luck, max: window.data.GUN_LEVELS, gun, spun, plain: power(0), lucky: power(3), usual: usual(9)[0] };
    });
    check(new Set(r.guns.slice(0, 8)).size === 8 && r.guns.every((g) => !g.includes(',')), 'roulette: one gun in your hands, another one every wave, none of the last ones again', r.guns);
    check(!r.items.some((i) => /^(buy|up):/.test(i)) && r.items.includes('spin') && r.items.includes('luck'), 'the shop sells no guns, but luck and another spin', r.items);
    check(r.luck === Math.min(r.max, r.level + 1) && r.spun !== r.gun, 'both work', r);
    check(r.plain > r.usual * 0.55 && r.plain < r.usual * 1.15 && r.lucky > r.plain * 1.25, 'the guns are about as good as what people have by then, and better with luck', r);
    await page.evaluate(() => {
      const g = window.fight(4);
      window.empty();
      g.banner.t = 0;
      g.waveCleared();
      g.banner.t = 0;
      g.calm = true;
    });
    const turning = await page.evaluate(() => {
      const g = window.game;
      const seen = new Set();
      for (let i = 0; i < 60; i++) {
        g.update(1 / 60);
        seen.add(g.wheel.gun.id);
      }
      return { seen: seen.size, turning: g.wheel.turning, state: g.state };
    });
    await page.evaluate(() => window.game.render(1 / 60));
    await shot(page, 'roulette-1-turning');
    const stopped = await page.evaluate(() => {
      window.run(1);
      const g = window.game;
      return { turning: g.wheel.turning, same: g.wheel.gun === g.weapons[0].def };
    });
    await page.evaluate(() => window.game.render(1 / 60));
    await shot(page, 'roulette-2-yours');
    check(turning.seen > 5 && turning.turning && !stopped.turning && stopped.same, 'the wheel turns over your head and stops at the gun you have', { turning, stopped });
    await page.evaluate(() => {
      window.game.cash = 1234;
      window.ui.showShop();
    });
    await tap(page, '.shop-item[data-id=spin]');
    await page.waitForFunction(() => document.querySelector('.shop-item.landed'), null, { polling: 50, timeout: 5000 }).catch(() => check(false, 'the wheel in the shop stops'));
    const shop = await page.evaluate(() => [document.querySelector('.shop-item.mine .label').textContent, window.game.weapons[0].def.name]);
    check(shop[0] === shop[1], 'the shop shows the new gun', shop);
    await shot(page, 'roulette-3-shop');
  },

  async parade(page) {
    const r = await page.evaluate(() => {
      const { BOSS_KINDS } = window.data;
      const waves = [];
      for (const wave of [1, 2, 3, 4, 5, 9, 10]) {
        const g = window.fight(wave);
        const boss = g.zombies.filter((z) => BOSS_KINDS.has(z.def.kind));
        const [z] = boss;
        const was = [g.report.brains, g.report.bosses];
        if (z) g.killZombie(z);
        waves.push({ wave, n: boss.length, mini: !!z?.mini, brains: g.report.brains - was[0], counted: g.report.bosses - was[1], next: g.ahead().boss });
      }
      const xp = (bosses) => {
        meta.data.xp = -1e9;
        meta.data.xpBoost = 0;
        const had = meta.data.xp;
        meta.finishRun({ ...window.game.constructor.emptyReport(), wave: 10, bosses }, 'weekly', 'lot');
        return meta.data.xp - had;
      };
      return { waves, xp: [xp(2), xp(10)] };
    });
    const by = (wave) => r.waves.find((w) => w.wave === wave);
    check(r.waves.every((w) => w.n === 1 && w.mini === (w.wave !== 10)), 'parade: a boss in every wave, a big one in wave 10', r.waves);
    check(by(3).brains < by(5).brains / 2 && by(3).brains > 0, 'the ones on top pay less', r.waves);
    check(r.xp[0] === r.xp[1], 'and no more XP than the bosses of a normal run', r.xp);
  },

  async giants(page) {
    const r = await page.evaluate(() => {
      const g = window.fight(6);
      const { ZOMBIES, BOSS_KINDS } = window.data;
      const size = (kind) => {
        const z = g.spawnZombie(kind, g.p.x + 400, g.p.y);
        z.dead = true;
        return z.r / ZOMBIES[kind].radius;
      };
      const kinds = Object.keys(ZOMBIES).filter((k) => ZOMBIES[k].speed && !BOSS_KINDS.has(k) && k !== 'goldback');
      return { walker: size('walker'), boss: size('boss'), egg: size('egg'), widest: Math.max(...kinds.map((k) => size(k) * ZOMBIES[k].radius)), many: g.toSpawn };
    });
    check(r.walker > 1.8 && r.boss === 1 && r.egg === 1 && r.widest <= 36, 'giants: nearly twice as big, but not the bosses, and nobody too wide for the gaps', r);
  },

  async double(page) {
    const r = await page.evaluate(() => {
      const g = window.fight(6);
      const { PERKS } = window.data;
      const perk = (id) => PERKS.find((p) => p.id === id);
      const out = {};
      const base = g.stats.damage;
      g.pickPerk(perk('hollow'));
      out.once = [g.perkCounts.get('hollow'), g.stats.damage - base];
      const three = PERKS.find((p) => p.max === 3 && p.rarity !== 'evolution');
      g.pickPerk(three);
      g.pickPerk(three);
      out.full = [g.perkCounts.get(three.id), three.max];
      g.rollPerks = () => [perk('hollow'), three.id === 'crit' ? perk('trigger') : perk('crit'), perk('blastdash')];
      return out;
    });
    check(r.once[0] === 2 && r.full[0] === r.full[1], 'double dose: a card is worth two levels, never more than there are', r);
    await page.evaluate(() => {
      window.empty();
      window.game.state = 'between';
      window.ui.showPerks();
    });
    await page.waitForTimeout(300);
    const cards = await page.evaluate(() => [...document.querySelectorAll('#perk-cards .card')].map((c) => c.textContent.replace(/\s+/g, ' ')));
    await shot(page, 'double-cards');
    check(/LV 2 ▸ 4/.test(cards[0]) && /LV 2/.test(cards[1]) && !/LV 2/.test(cards[2]), 'and the cards say so', cards);
  },

  async saws(page) {
    const r = await page.evaluate(() => {
      const g = window.fight(6);
      return { guns: g.weapons.map((w) => w.def.id), blades: g.perkCounts.get('blades'), stats: g.stats.blades, shop: g.shopItems().map((i) => i.id) };
    });
    check(r.guns.join() === 'pistol' && r.blades === 3 && r.stats === 3, 'buzzsaw: a pistol and three saw blades', r);
    check(!r.shop.some((i) => i.startsWith('buy:')) && r.shop.includes('up:pistol'), 'the shop only makes the pistol better', r.shop);
  },

  async tiny(page) {
    const r = await page.evaluate(() => {
      const g = window.fight(6);
      const many = g.toSpawn;
      const z = g.spawnZombie('walker', g.p.x + 400, g.p.y);
      g.rule = null;
      g.casts.set(7, null);
      g.casts.set(6, null);
      const norm = g.spawnZombie('walker', g.p.x + 400, g.p.y);
      return { many, r: z.r / norm.r, hp: z.maxHp / norm.maxHp };
    });
    check(r.r < 0.7 && r.hp < 0.7, 'tiny terror: small and weak', r);
  },

  async blood(page) {
    const r = await page.evaluate(() => {
      const g = window.fight(6);
      window.empty();
      g.waveCleared = () => {};
      const max = g.stats.maxHp;
      const out = { max };
      g.p.hp = max;
      g.toSpawn = 1;
      g.updateSpawning = () => {};
      window.run(8);
      out.dry = g.p.hp;
      window.run(60);
      out.last = [g.p.hp, g.down, g.state];
      const z = g.spawnZombie('walker', g.p.x + 500, g.p.y);
      g.killZombie(z);
      out.kill = g.p.hp;
      for (let i = 0; i < 60; i++) g.killZombie(g.spawnZombie('walker', g.p.x + 500, g.p.y));
      out.sixty = g.p.hp;
      out.shop = g.shopItems().map((i) => i.id);
      return out;
    });
    check(r.dry < r.max * 0.85 && r.dry > r.max * 0.7, 'bloodthirst: you run dry', r);
    check(r.last[0] > 0 && r.last[0] <= 1.5 && !r.last[1] && r.last[2] === 'playing', 'but that alone never kills you', r);
    check(r.kill > r.last[0] + 1 && r.sixty < r.max * 0.5, 'a kill gives some of it back, a whole crowd at once only so much', r);
    check(!r.shop.includes('heal'), 'and there is no medkit to buy', r.shop);
  },

  async pinball(page) {
    const r = await page.evaluate(() => {
      const g = window.fight(6);
      window.empty();
      g.toSpawn = 1;
      g.updateSpawning = () => {};
      const free = (z) => ((z.speed = 0), z);
      const a = free(g.spawnZombie('walker', g.p.x + 120, g.p.y));
      const b = free(g.spawnZombie('walker', g.p.x + 210, g.p.y));
      a.hp = a.maxHp = b.hp = b.maxHp = 1000;
      g.damageZombie(a, 1, 0, false, 10);
      const speed = Math.hypot(a.kx, a.ky);
      window.run(0.5);
      const out = { speed, hit: 1000 - b.hp, moved: b.x - (g.p.x + 210) };
      // One against the wall at the edge of the map.
      const c = free(g.spawnZombie('walker', 70, g.p.y));
      c.hp = c.maxHp = 1000;
      g.damageZombie(c, 1, Math.PI, false, 10);
      window.run(0.6);
      out.wall = 999 - c.hp;
      const boss = g.spawnZombie('boss', g.p.x + 300, g.p.y);
      g.damageZombie(boss, 1, 0, false, 10);
      out.boss = Math.hypot(boss.kx, boss.ky);
      return out;
    });
    check(r.speed > 500 && r.boss < 100, 'pinball: a hit sends them flying, but not a boss', r);
    check(r.hit > 200 && r.moved > 10, 'into the others, who take off as well', r);
    check(r.wall > 200, 'and a wall hurts', r);
  },
};
const ONLY = process.env.ONLY?.split(',');
for (const [rule, test] of Object.entries(RULES)) {
  if (ONLY && !ONLY.includes(rule)) continue;
  const page = await open(rule);
  await test(page);
  await page.close();
}

check(!errors.length, 'no errors', errors.slice(0, 3));
await browser.close();
await server.close();
console.log(fails.length ? `WEEKLY FAILED: ${fails.length}` : 'WEEKLY PASSED');
process.exit(fails.length ? 1 : 0);
