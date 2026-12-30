// Thumbs test: real touches on the real screens, with the game's own clock running. One thumb rests on the move
// stick for the whole run, the way people hold a phone, and the other one taps. Checks that the world goes on
// between two waves, that the resting thumb keeps steering through wave starts, perks and pauses, and that the
// other one can press buttons meanwhile. Usage: npm run test:thumbs (starts its own Vite dev server).
import { createServer } from 'vite';
import { chromium } from 'playwright';

const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => m.type() === 'error' && !/supabase|Failed to load resource|net::/i.test(m.text()) && errors.push(m.text()));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.ui);

const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fails.push(what);
};

// Two fingers, sent as the browser would get them from the glass. A touchEnd names the fingers that leave.
const cdp = await context.newCDPSession(page);
const down = new Map();
const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
const press = async (id, x, y) => {
  down.set(id, { id, x, y });
  await send('touchStart', [...down.values()]);
};
const drag = async (id, x, y) => {
  Object.assign(down.get(id), { x, y });
  await send('touchMove', [...down.values()]);
};
const lift = async (id) => {
  const finger = down.get(id);
  down.delete(id);
  await send('touchEnd', [finger]);
};
/** The free finger taps the middle of an element. */
const tap = async (selector) => {
  const box = await page.locator(selector).first().boundingBox();
  await press(2, box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(40);
  await lift(2);
};
const until = (state, timeout = 9000) => page.waitForFunction((s) => window.game.state === s, state, { timeout }).then(() => true, () => false);
/** How far the soldier walks in half a second of game time. */
const walks = () =>
  page.evaluate(async () => {
    const g = window.game;
    const { x, y } = g.p;
    const t = g.clock;
    while (g.clock < t + 0.5 && g.live) await new Promise((r) => requestAnimationFrame(r));
    return Math.round(Math.hypot(g.p.x - x, g.p.y - y));
  });
const state = () =>
  page.evaluate(() => {
    const g = window.game;
    const open = [...document.querySelectorAll('.overlay:not(.hidden)')].map((o) => o.id).join(' ');
    return { state: g.state, wave: g.wave, live: g.live, thumb: !!g.input.move, open, bar: !document.getElementById('breather').classList.contains('hidden'), left: Number(document.getElementById('breather-count').textContent) };
  });
/** The last enemy of the wave drops. */
const clearWave = () =>
  page.evaluate(() => {
    const g = window.game;
    g.toSpawn = 0;
    for (const z of g.zombies) z.dead || g.damageZombie(z, 1e6, 0, false, 0, true);
  });

/** A perk is saved and it is time for a stop: the game opens the cards by itself when the wave ends. */
const levelUp = async () => {
  await page.evaluate(() => {
    window.game.levelsQueued++;
    window.game.sinceStop = 60;
  });
  await clearWave();
  await page.waitForFunction(() => !document.getElementById('perks').classList.contains('hidden'));
  await page.waitForTimeout(900); // cards ignore taps while they are being dealt
};

// A returning player starts an Endless run on the Parking Lot. Nothing can hurt them here, and levels only come
// when a check asks for one.
await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  meta.data.totals.runs = 5;
  meta.data.tutorial = 99;
  const g = window.game;
  g.configure('endless');
  g.setMap('lot');
  g.newRun();
  g.hurtPlayer = () => {};
  g.gainXp = () => {};
  window.ui.show(null);
  g.planner.next = () => ''; // a surprise would keep the wave going
  g.wave = 5; // wave 6: no chopper drop, and waves 6 to 8 all end in a plain break, not in the shop
  g.startWave();
});
await page.waitForFunction(() => window.game.live);

// The thumb goes down once, here, and stays.
await press(1, 150, 260);
await drag(1, 195, 262);
let d = await walks();
check(d > 40, `the thumb steers (${d} units in half a second)`);
// The other thumb aims and fires, up and to the left, while the first one walks to the right. Off the glass, not a shot.
const shots = (ms) =>
  page.evaluate(async (ms) => {
    const g = window.game;
    let n = 0;
    let was = g.weapons[g.wi].ammo;
    for (const t = performance.now(); performance.now() < t + ms; ) {
      await new Promise((r) => requestAnimationFrame(r));
      const { ammo } = g.weapons[g.wi];
      if (ammo < was) n++;
      was = ammo;
    }
    return { n, angle: g.p.angle, vx: g.p.vx };
  }, ms);
const quiet = await shots(700);
await press(2, 480, 260);
await drag(2, 450, 230);
const loud = await shots(1500);
await lift(2);
await page.waitForTimeout(100);
const after = await shots(700);
check(!quiet.n && loud.n > 1 && !after.n && Math.abs(loud.angle + (Math.PI * 3) / 4) < 0.01 && loud.vx > 40, `the other thumb aims and fires, and nothing else does (${JSON.stringify([quiet, loud, after])})`);

// 1. The wave ends and the perk cards open under the resting thumb. The other finger takes one. Then comes the break:
// the world goes on, and the thumb still steers.
await levelUp();
let s = await state();
check(s.open === 'perks' && !s.live, `perk cards are open (${JSON.stringify(s)})`);
await tap('#perk-cards .card');
await page.waitForFunction(() => window.game.live, null, { timeout: 2000 }).catch(() => {});
await page.evaluate(() => ((window.game.p.x = 700), (window.game.p.y = 800)));
s = await state();
check(s.bar && s.live && s.wave === 6, `the other finger picks a card while the thumb rests on the stick, and the break is alive (${JSON.stringify(s)})`);
d = await walks();
check(d > 40, `the same thumb still steers after the perk (${d})`);

// 2. Pause and back, in the break.
const pause = await page.evaluate(() => {
  const g = window.game;
  const b = g.input.buttons.find((b) => b.id === 'pause');
  return { x: b.x * g.input.unit, y: b.y * g.input.unit };
});
await press(2, pause.x, pause.y);
await page.waitForTimeout(60);
await lift(2);
await page.waitForFunction(() => !document.getElementById('pause').classList.contains('hidden'), null, { timeout: 3000 }).catch(() => {});
s = await state();
check(s.open === 'pause' && !s.live && !s.bar, `the pause button works in the break (${JSON.stringify(s)})`);
await tap('#resume');
await page.waitForTimeout(100);
s = await state();
check(s.state === 'between' && s.live && s.bar && s.left >= 2, `Resume goes back to the break, with time to look around (${JSON.stringify(s)})`);

// 3. The next wave rolls in by itself, and the thumb never let go.
check(await until('playing'), 'the next wave starts by itself');
await page.evaluate(() => ((window.game.p.x = 700), (window.game.p.y = 800)));
// The thumb counts again from the first frame of the wave on.
await page.waitForFunction(() => window.game.input.move, null, { timeout: 500 }).catch(() => {});
s = await state();
d = await walks();
check(s.wave === 7 && s.thumb && d > 40, `the thumb steers straight into wave ${s.wave} (${d})`);

// 4. A thumb that leaves the glass while a menu is open must not keep the soldier running afterwards.
await levelUp();
await lift(1);
await tap('#perk-cards .card');
await page.waitForFunction(() => window.game.live, null, { timeout: 2000 }).catch(() => {});
s = await state();
d = await walks();
check(s.live && !s.thumb && d < 12, `a thumb lifted over a menu lets go for good (${d})`);

// 5. GO skips the rest of the break, with the thumb down again.
await until('playing');
await press(1, 150, 260);
await drag(1, 105, 262);
await clearWave();
await until('between');
s = await state();
await page.waitForTimeout(450); // a tap in the moment the break begins was meant for the fight (tests/taps.mjs)
const t = Date.now();
await tap('#breather-go');
check((await until('playing', 2500)) && s.wave === 8, `the other finger presses GO (${Date.now() - t} ms)`);

// 6. One wrong tap on Quit does not end a run: it asks first, and Resume still goes back in.
const quits = () => page.evaluate(() => ({ asks: document.getElementById('quit').classList.contains('sure'), state: window.game.state, wave: window.game.wave }));
await page.evaluate(() => window.game.pause());
await tap('#quit');
let q = await quits();
check(q.asks && q.state === 'paused', `the first tap on Quit asks (${JSON.stringify(q)})`);
await tap('#resume');
check((await until('playing')) && (await quits()).wave === 9, 'and Resume goes back into the fight');
await page.evaluate(() => window.game.pause());
q = await quits();
check(!q.asks, 'next time it asks again');
await tap('#quit');
await page.waitForTimeout(500); // time to read the question
await tap('#quit');
q = await quits();
check(q.state === 'menu' && q.wave === 0, `the second tap ends the run (${JSON.stringify(q)})`);

console.log(`page errors: ${errors.length}`, errors.slice(0, 3));
await browser.close();
await server.close();
if (fails.length || errors.length) {
  console.error(`FAILED: ${fails.join('; ')}`);
  process.exit(1);
}
console.log('Thumbs test passed.');
process.exit(0);
