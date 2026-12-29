// Sharpness test: "Auto" starts sharp, gives up the shadows and then draws fewer pixels when a fight lags, climbs again
// after smooth ones, remembers what it found, and never takes a step up in the middle of a run. Also checks that clips stay small.
import { createServer } from 'vite';
import { chromium } from 'playwright';

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fails.push(what);
};
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.ui);
// The title is up before the map's pictures are in.
await page.waitForFunction(() => window.game.ready(window.game.map.id), null, { timeout: 60000 });

const r = await page.evaluate(async () => {
  const { Sharpness } = await import('/src/sharpness.ts');
  const { settings } = await import('/src/settings.ts');
  /** Fights for some seconds at a frame rate and collects what the game was told to give up. */
  const fight = (s, seconds, fps, crowd) => {
    const told = [];
    for (let t = 0; t < seconds; t += 1 / fps) told.push(s.watch(1 / fps, crowd));
    return told.filter(Boolean);
  };
  const out = {};
  window.game.render = () => {};
  localStorage.removeItem('horde-sharpness');
  const s = new Sharpness();
  out.start = s.ratio;
  out.shade = [s.shadows, fight(s, 1.6, 30, 5), s.shadows, s.ratio, new Sharpness().shadows];
  out.few = fight(s, 6, 30, 5);
  out.floor = s.ratio;
  out.horde = fight(s, 2.6, 30, 60);
  out.low = s.ratio;
  const again = new Sharpness();
  out.kept = again.ratio;
  fight(again, 50, 60, 60);
  out.hasty = again.waiting;
  fight(again, 50 * 9, 60, 60);
  out.waiting = again.waiting;
  out.during = again.ratio;
  again.step();
  out.after = again.ratio;
  settings.quality = 'high';
  out.high = again.ratio;
  out.shadeHigh = again.shadows;
  settings.quality = 'low';
  out.lowest = again.ratio;
  out.shadeLow = again.shadows;
  settings.quality = 'auto';
  // As sharp as the screen can be and still no lag: the shadows get another try, but not before many smooth fights.
  Object.assign(again, { at: 5, top: 5, due: false, rounds: 0 });
  fight(again, 50 * 4, 60, 60);
  out.shadeSoon = again.shadows;
  fight(again, 50 * 5, 60, 60);
  out.shadeBack = [again.shadows, new Sharpness().shadows];
  // In the game: a step up waits for the loading card, and the canvas follows.
  const g = window.game;
  Object.assign(g.sharp, { at: 2, top: 5, due: false });
  g.resize();
  const before = [g.canvas.width, g.ready(g.map.id)];
  g.sharp.due = true;
  const due = [g.canvas.width, g.ready(g.map.id)];
  g.sharpen();
  out.game = { before, due, after: [g.canvas.width, g.ready(g.map.id)] };
  window.clips.start();
  out.film = Math.min(window.clips.film.width, window.clips.film.height);
  window.clips.stop();
  return out;
});
check(r.start >= 1.5 && r.start <= 3, `starts sharp (${r.start})`);
const [had, told, has, ratio, kept] = r.shade;
check(had && !told.length && !has && ratio === r.start && !kept, `at the first lag the shadows go, and nothing else (${r.shade})`);
check(r.shadeHigh && !r.shadeLow && !r.shadeSoon && r.shadeBack.every(Boolean), `they come back after many smooth fights; always there on High, never on Low (${[r.shadeHigh, r.shadeLow, r.shadeSoon, ...r.shadeBack]})`);
check(r.few.length > 0 && r.few.every((x) => x === 'pixels') && r.floor === 1.5, `lag with few enemies only costs pixels (${r.few}, down to ${r.floor})`);
check(r.horde[0] === 'lite' && r.low < 1.5, `lag with a horde also makes enemies simpler (${r.horde}, ${r.low})`);
check(r.kept === r.low, `remembers what it found (${r.kept})`);
check(!r.hasty && r.waiting && r.during === r.low && r.after > r.low, `climbs only after many smooth fights, and only when told to (${r.during} to ${r.after})`);
check(r.high === 3 && r.lowest === 1, `High is the full screen, Low is 1 (${r.high}, ${r.lowest})`);
const { before, due, after } = r.game;
check(before[1] && !due[1] && due[0] === before[0] && after[1] && after[0] > before[0], `a sharper picture waits for the loading card (${before[0]} to ${after[0]} pixels)`);
check(r.film > 0 && r.film <= 540, `clips are filmed small (${r.film})`);
check(errors.length === 0, `no page errors ${errors[0] ?? ''}`);
await browser.close();
await server.close();
process.exit(fails.length ? 1 : 0);
