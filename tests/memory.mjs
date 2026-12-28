// Memory test: a long evening on a phone with 4 GB. Goes through all seven maps twice, fights every enemy and every boss
// on each of them, and checks that the pictures the game keeps stay within bounds and that the second round adds nothing.
// Usage: npm run test:memory. TABLE=1 shows after every map who keeps how much.
import { createServer } from 'vite';
import { chromium } from 'playwright';

/** MB of canvases a phone can spare for the game. */
const ROOM = 230;
/** MB of picture files: one map, the soldier, the enemies' files and one boss. Two maps at once would be some 35 MB more. */
const SHEETS = 185;
const MAPS = ['lot', 'gas', 'subway', 'graveyard', 'refinery', 'lab', 'outpost'];

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--js-flags=--expose-gc'] });
const page = await browser.newPage({ viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.625 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));

await page.addInitScript(() => {
  Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => 4 });
  const all = [];
  const from = () => new Error().stack.split('\n').map((l) => /\/src\/([\w/]+)\.ts/.exec(l)?.[1]).filter((f) => f && f !== 'world/assets' && f !== 'readability')[0] ?? 'page';
  const make = Document.prototype.createElement;
  Document.prototype.createElement = function (tag, ...a) {
    const el = make.call(this, tag, ...a);
    if (tag === 'canvas') all.push([new WeakRef(el), from()]);
    return el;
  };
  const Picture = window.Image;
  window.Image = class extends Picture {
    constructor(...a) {
      super(...a);
      all.push([new WeakRef(this), 'sheets']);
    }
  };
  /** MB of pictures that something still holds on to, by the file that made them. */
  window.keeps = async () => {
    for (let i = 0; i < 3; i++) {
      window.gc();
      await new Promise((ok) => setTimeout(ok));
    }
    const by = {};
    for (const [ref, file] of all) {
      const c = ref.deref();
      const n = c ? (c.naturalWidth ?? c.width) * (c.naturalHeight ?? c.height) * 4 : 0;
      if (n) by[file] = (by[file] ?? 0) + n / 1048576;
    }
    return by;
  };
});
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.ui);

const rounds = [];
for (const round of [1, 2])
  for (const map of MAPS) {
    await page.evaluate(async (map) => {
      const { ZOMBIES, BOSS_KINDS } = await import('/src/data.ts');
      const { spare } = await import('/src/bakery.ts');
      const { wantRig } = await import('/src/bossRig.ts');
      const g = window.game;
      document.querySelectorAll('.overlay').forEach((o) => o.classList.add('hidden'));
      g.configure('endless');
      g.state = 'menu'; // Only this test moves the clock.
      g.setMap(map);
      for (let i = 0; i < 400 && !g.world.hd; i++) await new Promise((ok) => setTimeout(ok, 25));
      if (!g.world.hd) throw new Error(`${map}: its art never came`);
      // Behind the loading card the new map is drawn before the run on it begins.
      g.render(1 / 30);
      g.newRun();
      g.state = 'menu';
      const small = Object.keys(ZOMBIES).filter((k) => !BOSS_KINDS.has(k));
      const crowds = [small.slice(0, 11), small.slice(11, 22), small.slice(22), [g.map.boss]];
      for (const kinds of crowds) {
        if (kinds[0] === g.map.boss) wantRig(g.map.boss);
        g.state = 'playing';
        g.wave = 3;
        g.zombies = [];
        kinds.forEach((k, i) => g.spawnZombie(k, g.p.x + Math.cos(i) * 170, g.p.y + Math.sin(i) * 120));
        for (let f = 0; f < 36; f++) {
          g.p.hp = g.stats.maxHp;
          // Healthy at first, then wounded, then dead.
          if (f === 12 || f === 20) for (const z of g.zombies) g.damageZombie(z, z.maxHp * 0.36, 0, false, 0, true);
          if (f === 28) for (const z of [...g.zombies]) g.damageZombie(z, 1e6, 0, false, 0, true);
          g.update(1 / 30);
          if (f % 6 === 0) g.render(1 / 30);
        }
        g.state = 'menu';
        spare(400);
        await new Promise((ok) => setTimeout(ok));
      }
    }, map);
    const by = await page.evaluate(() => window.keeps());
    const { sheets, ...own } = by;
    const mb = Object.values(own).reduce((a, b) => a + b, 0);
    rounds.push({ round, mb, sheets, enemies: own.swarmArt });
    if (process.env.TABLE) console.log(`round ${round} ${map.padEnd(9)} ${mb.toFixed(0)} MB, sheets ${sheets.toFixed(0)} | ${Object.entries(own).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')}`);
  }

let failed = false;
const check = (ok, what) => {
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
};
const most = Math.max(...rounds.map((r) => r.mb));
check(most < ROOM, `never more than ${ROOM} MB of pictures (${most.toFixed(0)})`);
// The enemies' pictures have a budget of their own (ROOM in swarmArt.ts) and fill it up slowly.
const [a, b] = [1, 2].map((n) => rounds.filter((r) => r.round === n).at(-1));
check(b.enemies < 100, `enemies stay within their budget (${b.enemies.toFixed(0)} MB)`);
check(b.mb - b.enemies - (a.mb - a.enemies) < 4, `the second round through all maps adds nothing else (${(a.mb - a.enemies).toFixed(0)} -> ${(b.mb - b.enemies).toFixed(0)} MB)`);
const files = Math.max(...rounds.map((r) => r.sheets));
check(files < SHEETS && b.sheets - a.sheets < 2, `the art of other maps is let go (never more than ${files.toFixed(0)} MB of files; ${a.sheets.toFixed(0)} -> ${b.sheets.toFixed(0)} MB)`);
check(!errors.length, `no page errors ${[...new Set(errors)].slice(0, 3).join(' | ')}`);
await browser.close();
await server.close();
console.log(failed ? 'MEMORY FAILED' : 'MEMORY PASSED');
process.exit(failed ? 1 : 0);
