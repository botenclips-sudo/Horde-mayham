// Plays with a pretend controller: through the menus, into a fight, a break and back, and checks that the frame
// can reach every button of every screen. SHOTS=dir saves pictures.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const errors = [];
let bad = 0;
const check = (ok, what, more = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === '' ? '' : `: ${more}`}`);
  if (!ok) bad++;
};

const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
await page.addInitScript(() => {
  const pad = { id: 'Pretend Pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), shakes: 0 };
  pad.vibrationActuator = { playEffect: async () => void pad.shakes++ };
  window.fake = pad;
  window.plug = false;
  navigator.getGamepads = () => (window.plug ? [pad] : []);
});
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.ui && document.getElementById('boot') === null, null, { timeout: 60000 }).catch(() => {});
await page.waitForFunction(() => window.ui);

const frames = (n) => page.evaluate((n) => new Promise((ok) => {
  const step = () => (n-- > 0 ? requestAnimationFrame(step) : ok());
  step();
}), n);
const [A, B, X, Y, START, UP, DOWN, LEFT, RIGHT] = [0, 1, 2, 3, 9, 12, 13, 14, 15];
const tap = async (i) => {
  await page.evaluate((i) => (window.fake.buttons[i] = { pressed: true, value: 1 }), i);
  await frames(3);
  await page.evaluate((i) => (window.fake.buttons[i] = { pressed: false, value: 0 }), i);
  await frames(3);
};
const push = (...axes) => page.evaluate((a) => (window.fake.axes = a), axes);
const open = () => page.evaluate(() => [...document.querySelectorAll('.overlay')].find((o) => !o.classList.contains('hidden'))?.id ?? '');
const at = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.className || '');
const shot = (name) => SHOTS && page.screenshot({ path: `${SHOTS}/pad-${name}.png` });

// 1. The title: the first press only shows the frame.
await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  meta.data.totals.runs = 5;
  meta.data.level = 12;
  meta.data.brains = 900;
  meta.data.tutorial = 99;
  window.plug = true;
  window.ui.show('menu');
});
await tap(A);
check((await open()) === 'menu' && (await at()) === 'play', 'the first press wakes the frame up on PLAY', `${await open()} ${await at()}`);
check(await page.evaluate(() => document.body.classList.contains('pad') && !document.getElementById('nav-frame').hidden), 'the frame shows');
await shot('title');

// 2. Every button of every screen can be reached with the stick.
const reach = async (name, prepare) => {
  await page.evaluate(prepare);
  await frames(4);
  const lost = await page.evaluate(() => {
    const f = window.pad.frame;
    f.show();
    const root = f.root();
    const all = f.all(root);
    const been = new Set([f.at]);
    const line = [f.at];
    while (line.length) {
      const e = line.shift();
      for (const way of ['up', 'down', 'left', 'right']) {
        const n = f.next(e, way);
        if (n && !been.has(n)) been.add(n), line.push(n);
      }
    }
    return { screen: root.id, n: all.length, lost: all.filter((e) => !been.has(e)).map((e) => e.id || e.textContent.trim().slice(0, 30)) };
  });
  check(lost.n > 0 && !lost.lost.length, `${name}: all ${lost.n} buttons can be reached`, lost.lost.join(', '));
  await shot(name);
};
await reach('title', () => window.ui.show('menu'));
await reach('deploy', () => window.ui.openModes());
await reach('squad', () => window.ui.openCoop());
for (const tab of ['armory', 'training', 'missions', 'gear', 'store', 'badges', 'ranks', 'save']) await reach(`hq-${tab}`, `window.ui.openBase('${tab}')`);
await reach('settings', () => document.getElementById('settings-btn').click());
const music = await page.evaluate(() => {
  const r = document.querySelector('.set-range');
  r.focus();
  return Number(r.value);
});
await tap(LEFT);
check((await page.evaluate(() => Number(document.querySelector('.set-range').value))) < music, 'a slider moves with the stick');
await tap(B);
check((await open()) === 'menu', 'B goes back', await open());

// The end of the story, line by line.
await page.evaluate(async () => {
  const { OPS } = await import('/src/campaign.ts');
  const { meta } = await import('/src/meta.ts');
  for (const op of OPS) meta.data.campaign[op.id] = 1;
  meta.data.mode = 'campaign';
  window.ui.openModes();
  document.querySelector('.ms-end').click();
});
await frames(4);
await tap(A);
check((await open()) === 'ending', 'A before anybody has said a word does not leave the ending', await open());
await page.waitForSelector('.en-say');
for (let i = 0; i < 3; i++) {
  await page.waitForTimeout(450);
  await tap(A);
}
check((await open()) === 'ending' && (await page.locator('.en-end').count()) === 1, 'A goes from line to line', await open());
await page.waitForTimeout(450);
await tap(A);
check((await open()) === 'modes', 'and on from the last picture', await open());
await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  meta.data.campaign = {};
  meta.data.mode = 'endless';
});

// 3. Into a fight without touching the glass.
await page.evaluate(() => {
  window.ui.show('menu');
  window.pad.frame.hide();
});
await tap(A);
await tap(A);
if ((await open()) === 'modes') await tap(Y);
await page.waitForFunction(() => window.game.state === 'playing', null, { timeout: 30000 });
await page.evaluate(() => {
  const g = window.game;
  g.drop.phase = 'off';
  g.gameOver = () => {};
  g.nextUp = '';
  g.zombies = [];
  g.toSpawn = 40;
  g.kit = ['turret'];
});
await frames(3);
const spot = () => page.evaluate(() => ({ x: window.game.p.x, y: window.game.p.y, a: window.game.p.angle, dash: window.game.dashCd, nades: window.game.grenades.length, kit: window.game.kit.length, shots: window.game.bullets.length, state: window.game.state }));
const from = await spot();
await push(1, 0, 0, 0);
await frames(20);
const to = await spot();
check(to.x > from.x + 15 && Math.abs(to.y - from.y) < 12, 'the left stick walks', JSON.stringify([from, to]));
await push(0.1, -0.05, 0, 0);
await frames(20);
const rest = await spot();
await frames(8);
check(Math.abs((await spot()).x - rest.x) < 1, 'a stick that rests a little off the middle does nothing');
await push(0, 0, 0, -1);
await frames(12);
const aim = await spot();
check(Math.abs(aim.a + Math.PI / 2) < 0.5 && aim.shots > 0, 'the right stick aims and fires', JSON.stringify(aim));
await push(0, 0, 0, 0);
await tap(A);
check((await spot()).dash > 0, 'A dashes');
await tap(B);
await frames(4);
check((await spot()).nades > 0, 'B throws a grenade');
await tap(DOWN);
check((await spot()).kit === 0, 'down on the D-pad sets up the turret');
await page.evaluate(() => (window.game.kit = ['turret']));
await frames(2);
await shot('fight');
check((await page.evaluate(() => window.game.input.buttons.map((b) => b.key).filter(Boolean).join())) === 'A,B,▼', 'the corner says what to press');
await page.evaluate(() => {
  // Somebody may have bitten you a moment ago, and it doesn't shake twice for that.
  window.game.haptics.reset();
  window.fake.shakes = 0;
  window.game.haptics.play('hurt');
});
check((await page.evaluate(() => window.fake.shakes)) === 1, 'it shakes when you get hurt');

// 4. Pause and back, a perk, and the break.
await tap(START);
check((await open()) === 'pause', 'START pauses', await open());
await frames(4);
await shot('pause');
await tap(START);
check((await open()) === '' && (await spot()).state === 'playing', 'and START goes on', await open());
await page.evaluate(() => {
  window.game.state = 'paused';
  window.ui.showPerks('Level 3!', () => {
    window.ui.show(null);
    window.game.state = 'playing';
  });
});
await tap(RIGHT);
await tap(RIGHT);
await page.waitForTimeout(700); // the cards are being dealt
await shot('perks');
const perks = await page.evaluate(() => [...window.game.perkCounts.values()].reduce((a, b) => a + b, 0));
await tap(A);
await page.waitForTimeout(900);
await frames(3);
check((await page.evaluate(() => [...window.game.perkCounts.values()].reduce((a, b) => a + b, 0))) === perks + 1, 'A picks the card in the frame');
await page.evaluate(() => {
  const g = window.game;
  g.zombies = [];
  g.state = 'between';
  // The next kill could be the one for a level, and the perk cards would come up instead of the pause at the end.
  g.xpNeed = () => Infinity;
  window.ui.showBreather();
});
await frames(4);
await shot('break');
const wave = await page.evaluate(() => window.game.wave);
await tap(A);
check((await page.evaluate(() => window.game.wave)) === wave, 'A in the moment the break begins was meant for the fight');
await page.waitForTimeout(420);
await tap(A);
await frames(4);
check((await page.evaluate(() => window.game.wave)) === wave + 1, 'A on GO starts the next wave');

// 5. A finger on the glass puts it away; pulling the plug pauses.
await page.touchscreen.tap(200, 200);
check(await page.evaluate(() => !document.body.classList.contains('pad') && window.game.input.touchMode && !window.game.input.pad), 'a touch brings the thumb buttons back');
await tap(X);
await page.evaluate(() => {
  window.plug = false;
  window.dispatchEvent(new Event('gamepaddisconnected'));
});
await frames(3);
check((await open()) === 'pause', 'pulling the plug pauses', await open());

console.log(`${bad} problems, ${errors.length} errors`);
errors.slice(0, 5).forEach((e) => console.log(e));
await browser.close();
await server.close();
process.exit(bad || errors.length ? 1 : 0);
