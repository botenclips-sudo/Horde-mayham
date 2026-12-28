// What a player of the version before finds after an update: their progress and saved run, and the copy of the game
// that is kept on the phone (pwa/sw.js), which has to move over by itself and still start without internet.
// tests/saves holds progress and runs written by versions that were live, named by date. When what is saved changes,
// add a file from the version that was live until then; never change one.
// Usage: npm run test:update
import { build, createServer } from 'vite';
import { chromium } from 'playwright';
import { createServer as http } from 'node:http';
import { cpSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { tap } from './tap.mjs';

const PHONE = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true };
const errors = [];
let bad = 0;
const check = (ok, what, more) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === undefined ? '' : `: ${JSON.stringify(more)}`}`);
  if (!ok) bad++;
};
const browser = await chromium.launch();
const titleUp = (page) => page.waitForFunction(() => !document.querySelector('#boot') && !document.querySelector('#menu').classList.contains('hidden'), null, { timeout: 60000 });

const tmp = mkdtempSync(join(tmpdir(), 'update-'));
const [NEW, OLD] = ['new', 'old'].map((d) => join(tmp, d));
// First, and forgotten afterwards: whichever of the two starts first decides for this whole process whether it is
// development, and only a real build has the worker, only the dev server has window.ui.
await build({ logLevel: 'error', build: { outDir: NEW, emptyOutDir: true } });
delete process.env.NODE_ENV;

// 1. Progress and saved runs of older versions.
const dev = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await dev.listen();
for (const file of readdirSync('tests/saves')) {
  for (const { save, run } of JSON.parse(readFileSync(join('tests/saves', file), 'utf8'))) {
    const page = await browser.newPage(PHONE);
    page.on('pageerror', (e) => errors.push(String(e.stack || e)));
    await page.addInitScript(([save, run]) => {
      localStorage.setItem('horde-save', JSON.stringify(save));
      localStorage.setItem('horde-run-save', JSON.stringify(run));
    }, [save, run]);
    await page.goto(dev.resolvedUrls.local[0]);
    await page.waitForFunction(() => window.ui);
    await titleUp(page);
    const name = `${file.slice(0, 10)}, ${run.mode} wave ${run.wave}`;
    const now = await page.evaluate(async () => (await import('/src/meta.ts')).meta.data);
    // Daily missions are dealt again on a new day; everything else belongs to the player.
    const lost = Object.keys(save).filter((k) => !k.startsWith('mission') && JSON.stringify(save[k]) !== JSON.stringify(now[k]));
    check(!lost.length, `${name}: all progress is there`, lost.map((k) => [k, save[k], now[k]]));
    const line = await page.evaluate(() => {
      const el = document.querySelector('#continue-sub');
      const text = document.createRange();
      text.selectNodeContents(el);
      return { text: el.textContent, rows: text.getClientRects().length, seen: el.offsetParent !== null };
    });
    check(line.seen && line.rows === 1, `the title offers to go on, on one line: ${line.text}`, line);
    await tap(page, '#continue');
    await page.waitForFunction((wave) => window.game.wave === wave && window.game.state === 'between', run.wave, { timeout: 60000 });
    const got = await page.evaluate(() => {
      const g = window.game;
      const it = { mode: g.mode, map: g.map.id, guns: g.weapons.map((w) => ({ id: w.def.id, level: w.level })), perks: [...g.perkCounts], cash: g.cash, kills: g.kills, kit: g.kit, lv: g.xpLevel };
      const sound = [g.p.hp, ...Object.values(g.stats)].every((v) => typeof v !== 'number' || Number.isFinite(v));
      window.ui.show(null);
      g.startWave();
      let most = 0;
      for (let i = 0; i < 480; i++) {
        g.update(1 / 60);
        g.p.hp = Math.max(60, g.p.hp);
        most = Math.max(most, g.zombies.length);
      }
      return { ...it, sound, most };
    });
    const off = ['mode', 'map', 'guns', 'perks', 'cash', 'kills', 'kit', 'lv'].filter((k) => JSON.stringify(run[k]) !== JSON.stringify(got[k]));
    check(!off.length && got.sound && got.most > 0, 'the run goes on with the same guns, perks and coins, and its next wave plays', off.map((k) => [k, run[k], got[k]]));
    await page.close();
  }
}
await dev.close();

// 2. The copy on the phone. The older version is this one with other file names, which is all the worker goes by.
cpSync(NEW, OLD, { recursive: true });
const names = readdirSync(join(OLD, 'assets')).filter((f) => /\.(js|css)$/.test(f)).map((f) => [f, f.replace('-', '-0ld')]);
for (const [from, to] of names) renameSync(join(OLD, 'assets', from), join(OLD, 'assets', to));
for (const f of ['index.html', 'sw.js', ...names.map((n) => join('assets', n[1]))]) {
  let text = readFileSync(join(OLD, f), 'utf8');
  for (const [from, to] of names) text = text.replaceAll(from, to);
  writeFileSync(join(OLD, f), text);
}
let root = OLD;
let online = true;
const missing = [];
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const server = http((req, res) => {
  if (!online) return req.socket.destroy();
  const path = new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html');
  try {
    const body = readFileSync(join(root, path));
    // GitHub Pages lets a browser keep every file for ten minutes.
    res.writeHead(200, { 'content-type': TYPE[extname(path)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }).end(body);
  } catch {
    missing.push(path);
    res.writeHead(404).end();
  }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/`;
const phone = await browser.newContext(PHONE);
const open = async () => {
  const page = await phone.newPage();
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  await page.goto(url);
  await titleUp(page);
  return page;
};
const files = (dir) => readdirSync(join(dir, 'assets')).map((f) => `assets/${f}`);
const running = (page, dir) => page.evaluate((names) => names.some((n) => document.querySelector('script[type=module]').src.endsWith(n)), files(dir));
/** Waits until the phone holds every file of a version, and nothing else when `only` is set. Returns what is wrong. */
const kept = async (page, dir, only) => {
  let wrong = [];
  for (const end = Date.now() + 45000; Date.now() < end; await page.waitForTimeout(300)) {
    const have = await page.evaluate(async (home) => {
      const all = await Promise.all((await caches.keys()).map(async (k) => (await caches.open(k)).keys()));
      return all.flat().map((r) => r.url.slice(home.length)).filter((n) => n.startsWith('assets/'));
    }, url);
    const want = files(dir);
    wrong = [...want.filter((f) => !have.includes(f)), ...(only ? have.filter((f) => !want.includes(f)) : [])];
    if (!wrong.length) break;
  }
  return wrong;
};
let page = await open();
let wrong = await kept(page, OLD);
check((await running(page, OLD)) && !wrong.length, 'the older version is kept on the phone', wrong);
await page.close();
root = NEW;
page = await open();
// The browser may still show the page it has for up to ten minutes. That one has to work, and a reload brings the new one.
if (!(await running(page, NEW))) {
  await page.reload();
  await titleUp(page);
}
check(await running(page, NEW), 'after an update the new version starts');
wrong = await kept(page, NEW, true);
check(!wrong.length, 'and takes the place of the old one on the phone in the same visit', wrong);
check(!missing.length, 'no file was asked for in vain', missing);
await page.close();
online = false;
// Not out of the browser's own store, which a phone empties whenever it likes.
await (await phone.newCDPSession(await phone.newPage())).send('Network.clearBrowserCache');
page = await open();
check(await running(page, NEW), 'without internet the new version starts');
await tap(page, '#play');
await page.waitForFunction(() => document.querySelector('#menu').classList.contains('hidden'), null, { timeout: 20000 });
check(true, 'and plays');

check(!errors.length, 'no page errors', errors);
await browser.close();
server.close();
rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `${bad} checks failed` : 'All good.');
process.exit(bad ? 1 : 0);
