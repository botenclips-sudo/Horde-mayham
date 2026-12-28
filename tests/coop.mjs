// Co-op sync test: a host and a guest in two tabs (?local, plus ?local&relay for the relay path).
// Fails if they disagree on the wave or zombie count, or if either page throws. And two phones with different versions
// of the game are told so, instead of playing a broken fight.
// Usage: npm run test:coop
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { tap } from './tap.mjs';
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
let failed = false;
for (const relay of [false, true]) {
const url = server.resolvedUrls.local[0] + '?local' + (relay ? '&relay' : '');
const ctx = await browser.newContext({ viewport: { width: 860, height: 400 } });
const errs = [];
const mk = async (n) => { const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(n + ': ' + e)); await p.goto(url); await p.waitForFunction(() => window.ui); return p; };
const host = await mk('host');
const guest = await mk('guest');
await tap(host, '#coop-btn'); await host.fill('#co-name', 'Host'); await tap(host, '#co-host');
await host.waitForFunction(() => /\w{4}/.test(document.getElementById('co-codeview')?.textContent || ''), null, { timeout: 10000 });
const code = (await host.textContent('#co-codeview')).replace(/[^A-Z0-9]/gi, '').slice(-4);
await tap(guest, '#coop-btn'); await guest.fill('#co-name', 'Guest'); await guest.fill('#co-code', code); await tap(guest, '#co-join');
await host.waitForTimeout(2500);
await tap(host, '#co-start').catch((e) => errs.push('start: ' + e));
// Both land behind the loading card.
for (const pg of [host, guest]) await pg.waitForFunction(() => window.game.state === 'playing', null, { timeout: 30000 }).catch(() => errs.push('never landed'));
// The host decides who comes next, a cast (direct) or a boss (relay). Settled before the fight: the first wave may be
// over before this test has seen enough of it.
if (relay) for (const pg of [host, guest]) await pg.evaluate(() => (window.game.wave = 4));
await host.evaluate(async () => {
  const { castById } = await import('/src/casts.ts');
  const g = window.game;
  g.casts.set(g.wave + 1, castById('new:dog,leaper', g.wave + 1));
});
await host.waitForTimeout(2000);
for (let i = 0; i < 6; i++) {
  await host.evaluate(() => { const g = window.game; g.p.hp = 9999; g.input.mouse.down = true; });
  await guest.evaluate(() => { const g = window.game; g.p.hp = 9999; g.input.mouse.down = true; });
  await host.waitForTimeout(2500);
  const read = (pg) => pg.evaluate(() => ({ s: window.game.state, w: window.game.wave, z: window.game.zombies.filter((z) => !z.dead).length, allies: window.game.allies.length }));
  // Allow a zombie or two of drift: snapshots are a few frames apart.
  const same = (h, g) => h.s === g.s && h.w === g.w && Math.abs(h.z - g.z) <= 2 && h.allies === 1 && g.allies === 1;
  let [h, g] = await Promise.all([read(host), read(guest)]);
  let ok = same(h, g);
  // A snapshot can be in flight during a spawn burst (mostly on the relay path); a real desync
  // persists, so read again once before failing.
  for (let t = 0; t < 3 && !ok; t++) {
    await host.waitForTimeout(400);
    [h, g] = await Promise.all([read(host), read(guest)]);
    ok = same(h, g);
  }
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${relay ? 'relay ' : 'direct'} host`, JSON.stringify(h), 'guest', JSON.stringify(g));
}
// The guest is told who comes next in time for the shop.
await host.evaluate(() => {
  const g = window.game;
  if (g.state !== 'playing') return;
  g.toSpawn = g.addsLeft = 0;
  g.event = null;
  for (const z of g.zombies) z.dead = true;
});
const next = (pg) => pg.waitForFunction(() => window.game.state === 'between' && (window.game.ahead().boss || (window.game.ahead().cast?.name ?? 'nobody')), null, { timeout: 15000 }).then((h) => h.jsonValue()).catch(() => 'never got there');
const [mine, theirs] = await Promise.all([next(host), next(guest)]);
const agreed = mine === theirs && (relay ? /^(THE|MOTHER) / : /DOG PACKS/).test(mine);
if (!agreed) failed = true;
console.log(`${agreed ? 'ok  ' : 'FAIL'} ${relay ? 'relay ' : 'direct'} both are told who comes next: ${mine} / ${theirs}`);
if (errs.length) {
  failed = true;
  console.log('errors', errs);
}
await ctx.close();
}
// One phone has an older version: '' stands for one from before versions were compared, which says nothing.
for (const [who, mine, theirs, guestSees, hostSees] of [
  ['the guest', '2026-12-25T05:00', '2026-12-20T05:00', /^That game has a newer version than yours\. UPDATE$/, /^Guest has an older version/],
  ['the host', '2026-12-20T05:00', '2026-12-25T05:00', /older version than yours\. The host/, /^Guest has a newer version than yours\. UPDATE$/],
  ['the guest, by far', '2026-12-25T05:00', '', /^That game has a newer version than yours\. UPDATE$/, /^Guest has an older version/],
]) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const open = async (built) => {
    const page = await ctx.newPage();
    await page.route('**/src/version.ts*', (r) => r.fulfill({ contentType: 'text/javascript', body: `export const BUILT = '${built}';` }));
    await page.goto(server.resolvedUrls.local[0] + '?local');
    await page.waitForFunction(() => window.ui);
    await tap(page, '#coop-btn');
    return page;
  };
  const [host, guest] = [await open(mine), await open(theirs)];
  await host.fill('#co-name', 'Host');
  await tap(host, '#co-host');
  await host.waitForFunction(() => /^[A-Z]{4}$/.test(document.getElementById('co-codeview').textContent));
  await guest.fill('#co-name', 'Guest');
  await guest.fill('#co-code', await host.textContent('#co-codeview'));
  await tap(guest, '#co-join');
  await guest.waitForFunction(() => !/^(Joining|)…?$/.test(document.getElementById('co-msg').textContent), null, { timeout: 9000 }).catch(() => {});
  const said = await Promise.all([guest, host].map(async (p) => (await p.textContent('#co-msg')) + ((await p.isVisible('#co-update')) ? ' UPDATE' : '')));
  const ok = guestSees.test(said[0]) && hostSees.test(said[1]) && (await host.locator('#co-players li:not(.free)').count()) === 1;
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} older version on the phone of ${who}: "${said[0]}" / "${said[1]}"`);
  if (process.env.SHOTS) for (const [n, p] of [['guest', guest], ['host', host]]) await p.screenshot({ path: `${process.env.SHOTS}/${n}-${mine.slice(8, 10)}${theirs.slice(8, 10)}.png` });
  if (/UPDATE/.test(said[0])) {
    // The button brings the newest version, and the room code is still there.
    const back = guest.waitForEvent('load');
    await tap(guest, '#co-update');
    await back;
    await guest.waitForFunction(() => window.ui && !document.querySelector('#coop').classList.contains('hidden') && /^[A-Z]{4}$/.test(document.querySelector('#co-code').value), null, { timeout: 15000 }).catch(() => ((failed = true), console.log('FAIL the room code is gone after the update')));
  }
  await ctx.close();
}
await browser.close();
await server.close();
console.log(failed ? 'COOP FAILED' : 'COOP PASSED');
process.exit(failed ? 1 : 0);
