// What loads when (src/load.ts, src/loading.ts): the title waits only for its own pictures, a run starts without the
// sounds, the music, the perk cards and the shop's guns, and nothing breaks if those never arrive, or if you pick another
// map while the first one is still being painted.
// Usage: npm run test:loading
import { createServer } from 'vite';
import { chromium } from 'playwright';

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const errors = [];
let bad = 0;
const check = (ok, what, more) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === undefined ? '' : `: ${JSON.stringify(more)}`}`);
  if (!ok) bad++;
};

/** Opens the game as a new player. `lost(name)` says which files never arrive, `init` runs in the page before the game. */
async function open(lost = () => false, init = () => {}) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  await page.addInitScript(init);
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  const asked = [];
  await page.route(/\.(webp|png|mp3)(\?|$)/, async (route) => {
    const { pathname, search } = new URL(route.request().url());
    // The dev server also hands out a file's address under its name.
    if (/[?&](import|url)/.test(search)) return route.continue();
    const name = pathname.split('/assets/').pop();
    asked.push(name);
    if (lost(name)) return route.abort();
    // Slow enough that what is asked for later really comes later.
    await new Promise((ok) => setTimeout(ok, 40));
    return route.continue();
  });
  await page.goto(url);
  // The loading screen starts to fade: the title is there.
  await page.waitForFunction(() => document.querySelector('#boot.done') || !document.getElementById('boot'));
  return { page, asked, title: asked.length };
}
const start = (page) =>
  page.evaluate(() => [...document.querySelectorAll('#menu button')].find((b) => /PLAY/.test(b.textContent) && b.offsetParent).click()).then(() => page.waitForFunction(() => window.game.state !== 'menu', null, { timeout: 40000, polling: 50 }));

const SPARE = ['guns.webp', 'perks.webp', 'tools.webp', 'boom-poison.webp', 'sfx/kit.mp3', 'music/band.mp3', 'events.webp', 'gear.webp', 'medals.webp'];

// 1. Somebody taps PLAY as soon as the title is up.
{
  const { page, asked, title } = await open();
  const early = asked.slice(0, title).filter((f) => SPARE.includes(f));
  check(!early.length, 'the title is up before anything it does not show', early);
  await start(page);
  const need = await page.evaluate(async () => (await import('/src/world/assets.ts')).pictures((await import('/src/world/places/index.ts')).dressFor((await import('/src/maps.ts')).mapById('lot')).art).map((u) => u.split('/assets/').pop()));
  const last = Math.max(...need.map((f) => asked.indexOf(f)));
  const before = SPARE.filter((f) => asked.includes(f) && asked.indexOf(f) < last);
  check(need.length > 3 && last > 0 && !before.length, 'the first map comes before the sounds, the cards and the shop', { before, need: need.length, last });
  const heard = await page.evaluate(async () => {
    const { kitReady } = await import('/src/sfx/kit.ts');
    const { bandReady } = await import('/src/music/band.ts');
    for (let i = 0; i < 300 && !(kitReady() && bandReady()); i++) await new Promise((ok) => setTimeout(ok, 100));
    return [kitReady(), bandReady()];
  });
  check(heard[0] && heard[1] && ['guns.webp', 'perks.webp'].every((f) => asked.includes(f)), 'and those follow by themselves while you fight', { heard, asked: asked.slice(title) });
  const pic = await page.evaluate(() => {
    window.ui.showPerks('TEST', () => {});
    return [document.querySelectorAll('#perk-cards .pk-art .pk-pic').length, document.querySelectorAll('#perk-cards .card').length];
  });
  check(pic[0] === 3 && pic[1] === 3, 'the first perk cards have their pictures', pic);
  await page.close();
}

// 2. The same with a connection that loses all of them.
{
  const { page } = await open((f) => SPARE.includes(f));
  const menu = await page.evaluate(() => document.querySelector('#m-gun').textContent.trim() || document.querySelector('#m-gun').childElementCount);
  check(!!menu, 'the title has something in place of the gun');
  await start(page);
  const played = await page.evaluate(async () => {
    const g = window.game;
    for (let i = 0; i < 60 * 12 && g.state !== 'over'; i++) {
      g.p.hp = g.stats.maxHp;
      if (g.state === 'playing') g.update(1 / 60);
      if (i % 30 === 0) g.render(1 / 60);
      if (i % 120 === 0) await new Promise((ok) => setTimeout(ok));
    }
    g.throwGrenade?.();
    window.ui.showPerks('TEST', () => {});
    return { state: g.state, icons: [...document.querySelectorAll('#perk-cards .pk-art .pk-icon')].filter((e) => e.textContent.trim() || e.childElementCount).length };
  });
  check(played.icons === 3, 'without them you still play, and the cards show their small icons', played);
  await page.close();
}

// 3. Another map is picked while the floor of the title's map is still being painted, on a phone with little time to spare.
for (const how of ['co-op', 'PLAY']) {
  const { page } = await open(undefined, () => {
    window.requestIdleCallback = (f) => setTimeout(() => f({ timeRemaining: () => 3 }), 60);
  });
  await page.waitForFunction(() => window.game.world.job, null, { polling: 5, timeout: 40000 });
  const seen = await page.evaluate(async (how) => {
    const g = window.game;
    const was = g.world.job?.key;
    let frames = 0;
    const update = g.update;
    g.update = function (dt) {
      frames++;
      return update.call(this, dt);
    };
    if (how === 'PLAY') {
      const { meta } = await import('/src/meta.ts');
      Object.assign(meta.data, { level: 12, best: 30, map: 'graveyard' });
      window.ui.openModes();
      [...document.querySelectorAll('button')].find((b) => b.offsetParent && /^START/.test(b.textContent)).click();
      for (let i = 0; i < 200 && g.state !== 'playing'; i++) await new Promise((ok) => setTimeout(ok, 50));
    } else g.setMap('graveyard');
    const atStart = g.world.hd;
    for (let i = 0; i < 100 && !g.world.hd; i++) await new Promise((ok) => setTimeout(ok, 50));
    // One set of pictures that can't be made: the rest are, and the game goes on.
    const { bake } = await import('/src/bakery.ts');
    let next = false;
    bake('test: broken', function* () {
      throw new Error('broken on purpose');
    });
    bake('test: next', function* () {
      next = true;
    });
    await new Promise((ok) => setTimeout(ok, 700));
    const from = frames;
    await new Promise((ok) => setTimeout(ok, 700));
    return { was, atStart, state: g.state, floor: g.world.floorOf, next, frames: frames - from };
  }, how);
  check(seen.was?.startsWith('lot') && seen.floor.startsWith('graveyard') && seen.frames > 3, `${how} on another map while the old floor is in the making: the game goes on, with the new floor`, seen);
  if (how === 'PLAY') check(seen.state === 'playing' && seen.atStart, 'and the run starts with its floor painted', seen);
  else check(seen.next && errors.some((e) => e.includes('broken on purpose')), 'a set of pictures that fails is reported and holds nothing up', seen);
  errors.splice(0, errors.length, ...errors.filter((e) => !e.includes('broken on purpose')));
  await page.close();
}

// The code never arrives, there is no internet at all, or the browser is too old to read it. A tap tries again.
for (const [how, says] of [['lost', 'could not be loaded'], ['offline', 'No internet'], ['old', 'Update your browser']]) {
  const page = await browser.newPage();
  if (how === 'offline') await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', { get: () => false }));
  let tries = 0;
  await page.route(/\/src\/main\.ts/, (route) => (tries++, how === 'old' ? route.fulfill({ contentType: 'text/javascript', body: 'const = 1;' }) : route.abort()));
  await page.goto(url);
  const text = page.locator('.bt-msg');
  await page.waitForFunction(() => document.querySelector('.bt-msg').textContent);
  const said = await text.textContent();
  await page.locator('#boot').click();
  await page.waitForFunction(() => document.querySelector('.bt-msg')?.textContent);
  check(said.includes(says) && tries === 2, `${how}: "${said}"`, tries);
  await page.close();
}

check(!errors.length, 'no errors', errors.slice(0, 3));
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
