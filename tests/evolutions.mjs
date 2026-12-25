// Perk evolutions test: recipes unlock their evolution card, every evolution and new perk does
// something in a real fight, and the reroll button works. Usage: npm run test:evolutions.
// SHOTS=dir also saves phone-sized screenshots.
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

// Fresh endless run, past the drop, with a meta level high enough that no perk is locked.
await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  meta.data.totals.runs = 5;
  meta.data.tutorial = 99;
  meta.data.level = 99;
  const g = window.game;
  g.configure('endless');
  g.setMap('lot');
  g.newRun();
});

// 1. Every recipe: max the first perk, own the second, and the evolution is offered first.
const evos = await page.evaluate(async () => {
  const { PERKS } = await import('/src/data.ts');
  const g = window.game;
  const out = [];
  for (const evo of PERKS.filter((p) => p.recipe)) {
    g.newRun();
    const [a, b] = evo.recipe;
    const before = g.rollPerks(3).some((p) => p.id === evo.id);
    const A = PERKS.find((p) => p.id === a);
    for (let i = 0; i < A.max; i++) g.pickPerk(A);
    const notYet = g.rollPerks(3).some((p) => p.id === evo.id);
    g.pickPerk(PERKS.find((p) => p.id === b));
    const roll = g.rollPerks(3);
    const s0 = JSON.stringify(g.stats);
    g.pickPerk(roll[0]);
    const again = g.rollPerks(3).some((p) => p.id === evo.id);
    out.push({ id: evo.id, before, notYet, first: roll[0].id === evo.id, changed: JSON.stringify(g.stats) !== s0, again });
  }
  return out;
});
for (const e of evos) check(!e.before && !e.notYet && e.first && e.changed && !e.again, `${e.id}: offered only when its recipe is complete, changes stats, once (${JSON.stringify(e)})`);
check(evos.length === 8, `8 evolutions (${evos.length})`);

// 2. In a fight: each new perk / evolution has a visible effect.
const fight = await page.evaluate(async () => {
  const { PERKS } = await import('/src/data.ts');
  const g = window.game;
  const give = (...ids) => ids.forEach((id) => g.pickPerk(PERKS.find((p) => p.id === id)));
  const setup = () => {
    g.newRun();
    g.state = 'between';
    g.startWave();
    g.drop.t = g.drop.dur;
    g.update(1 / 60);
    g.input.touchMode = false;
  };
  const spawnRing = (n, d) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const z = g.spawnZombie('walker', g.p.x + Math.cos(a) * d, g.p.y + Math.sin(a) * d);
      z.hp = z.maxHp = 400;
    }
  };
  const res = {};
  // Payload: 10 shots fire at least one explosive round.
  setup();
  give('payload');
  let boom = 0;
  for (let i = 0; i < 60 * 4; i++) {
    g.p.hp = 9999;
    g.input.mouse.down = true;
    g.update(1 / 60);
    boom += g.bullets.filter((b) => b.payload).length > 0 ? 1 : 0;
  }
  g.input.mouse.down = false;
  res.payload = boom > 0;
  // Blast Dash: dashing hurts the zombies around you.
  setup();
  give('blastdash');
  g.zombies = [];
  spawnRing(6, 90);
  const hp0 = g.zombies.reduce((s, z) => s + z.hp, 0);
  g.dashCd = 0;
  g.input['pressed'].add('dash');
  g.update(1 / 60);
  res.blastdash = g.zombies.reduce((s, z) => s + z.hp, 0) < hp0;
  // Pyre: a kill sets the neighbours on fire.
  setup();
  give('pyre');
  g.zombies = [];
  spawnRing(5, 300);
  const [v, ...rest] = g.zombies;
  for (const z of rest) {
    z.x = v.x + 30;
    z.y = v.y;
  }
  g.damageZombie(v, 1e6, 0, false, 0, true);
  res.pyre = rest.some((z) => z.burn > 0);
  // Ice Halo: blades chill what they cut.
  setup();
  give('blades', 'blades', 'blades', 'blades', 'frost', 'icehalo');
  g.zombies = [];
  spawnRing(12, 92);
  for (let i = 0; i < 60; i++) {
    g.p.hp = 9999;
    g.update(1 / 60);
  }
  res.icehalo = g.zombies.some((z) => z.slow > 0 || z.frozenT > 0 || (z.chillN ?? 0) > 0);
  // Headhunter: crits multiply by 4.
  res.headhunter = g.stats.critMult === 2.5;
  give('crit', 'crit', 'crit', 'crit', 'hollow', 'headhunter');
  res.headhunter = res.headhunter && g.stats.critMult === 4;
  return res;
});
for (const [k, v] of Object.entries(fight)) check(v, `${k} works in a fight`);

// 3. The perk screen: evolution card glows first, cards show recipe hints, reroll re-deals.
await page.evaluate(async () => {
  const { PERKS } = await import('/src/data.ts');
  const g = window.game;
  g.newRun();
  g.state = 'between';
  g.startWave();
  g.drop.t = g.drop.dur;
  g.update(1 / 60);
  for (let i = 0; i < 3; i++) g.pickPerk(PERKS.find((p) => p.id === 'ricochet'));
  g.pickPerk(PERKS.find((p) => p.id === 'explode'));
  g.state = 'paused';
  window.ui.showPerks('Level 7!', () => {});
});
const first = await page.getAttribute('#perk-cards .card:first-child', 'class');
check(/evolution/.test(first), `evolution card comes first (${first})`);
if (SHOTS) await page.screenshot({ path: `${SHOTS}/01-evolution-card.png` });
const hints = await page.$$eval('#perk-cards .evo-hint', (els) => els.map((e) => e.textContent));
await page.evaluate(() => window.game.pickPerk({ ...window.game.rollPerks(1)[0] }));
const rr0 = await page.evaluate(() => window.game.rerolls);
await page.evaluate(() => window.ui.showPerks('Level 8!', () => {}));
const hintAny = await page.$$eval('#perk-cards .evo-hint', (els) => els.map((e) => e.textContent));
// Nobody means a tap in the first moment of new cards (src/taps.ts).
await page.waitForTimeout(600);
await page.click('#perk-reroll');
const rr1 = await page.evaluate(() => window.game.rerolls);
check(rr1 === rr0 - 1, `reroll spends one (${rr0} -> ${rr1})`);
check([...hints, ...hintAny].some((h) => /→/.test(h)), `cards can show recipe hints (${JSON.stringify(hintAny)})`);
await page.waitForTimeout(600);
await page.click('#perk-reroll');
check(await page.isHidden('#perk-reroll'), 'reroll button hides when none are left');
if (SHOTS) await page.screenshot({ path: `${SHOTS}/02-hints.png` });

check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
await server.close();
if (fails.length) {
  console.log(`EVOLUTIONS FAILED (${fails.length})`);
  process.exit(1);
}
console.log('EVOLUTIONS PASSED');
