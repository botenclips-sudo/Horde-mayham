// An impatient player on slow phones: taps whatever is there, at once, turns the phone, leaves the page and comes back.
// Looks for errors, for a game that stands still, for screens without a way out, and for "NaN" or "undefined" on them.
// Usage: npm run monkey. SECS=60 (per phone) SEED=1 PHONES=3 SLOW=3 (times slower) WHO=1 (starts with the second of
// the players below) SHOTS=dir LOG=1
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const env = process.env;
const SECS = Number(env.SECS || 60);
const SEED = Number(env.SEED || 1);
const PHONES = Number(env.PHONES || 3);
const SLOW = Number(env.SLOW || 3);
const WHO = Number(env.WHO || 0);
if (env.SHOTS) mkdirSync(env.SHOTS, { recursive: true });

const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();

/** Somebody new, somebody in the middle, and somebody who has everything. */
const PLAYERS = [
  { name: 'new', data: null },
  { name: 'level 6', data: { level: 6, xp: 40, best: 9, brains: 260, tutorial: true, runs: 5 } },
  { name: 'veteran', data: { level: 14, xp: 10, best: 27, brains: 9000, tutorial: true, runs: 60, diamonds: 900 } },
];

const dice = (seed) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

/** Runs in the page: what a finger can reach, and what is wrong. */
function helpers() {
  const seen = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4 || r.right < 4 || r.bottom < 4 || r.left > innerWidth - 4 || r.top > innerHeight - 4) return null;
    const x = Math.min(innerWidth - 3, Math.max(3, r.left + r.width / 2));
    const y = Math.min(innerHeight - 3, Math.max(3, r.top + r.height / 2));
    const top = document.elementFromPoint(x, y);
    return top && (el.contains(top) || top.contains(el)) ? { x, y, name: `${el.id || el.textContent.trim().replace(/\s+/g, ' ').slice(0, 26) || el.className}` } : null;
  };
  const buttons = () => [...document.querySelectorAll('button, [role="button"], input, summary')].filter((el) => !el.disabled && !el.closest('a') && el.getClientRects().length);
  window.monkey = {
    beat: 0,
    reach: () => buttons().map(seen).filter(Boolean),
    /** Brings one that is out of sight into view. */
    scroll(n) {
      const all = buttons();
      if (all.length) all[Math.floor(n * all.length)].scrollIntoView({ block: 'center' });
    },
    busy: () => !!document.getElementById('boot') || !document.getElementById('deploy').classList.contains('hidden'),
    /** Things no player should ever see, and numbers that make no sense. */
    wrong() {
      const g = window.game;
      const out = [];
      const words = /\bNaN\b|\bundefined\b|\[object |\bInfinity\b/.exec(document.body.innerText);
      if (words) out.push(`"${document.body.innerText.slice(Math.max(0, words.index - 30), words.index + 30).replace(/\s+/g, ' ')}" on the screen`);
      for (const [k, v] of Object.entries({ x: g.p.x, y: g.p.y, hp: g.p.hp, cash: g.cash, xp: g.xp ?? 0, wave: g.wave })) if (!Number.isFinite(v) || v < -1) out.push(`${k} is ${v}`);
      return out;
    },
    /** Moves a run along, so that late waves, bosses, deaths and the results come up too. */
    stir(n) {
      const g = window.game;
      if (g.state !== 'playing' || g.dropBusy?.()) return '';
      if (n < 0.1) return (g.p.hp = 1), g.hurtPlayer(9999), 'die';
      if (n < 0.2) return (g.cash += 1500), 'coins';
      if (n < 0.35) return (g.wave = Math.floor(n * 1000) % 26), 'other wave';
      if (n < 0.45) return (g.p.hp = g.stats.maxHp), 'heal';
      if (n > 0.8) return '';
      g.toSpawn = Math.min(g.toSpawn, 2);
      for (const z of [...g.zombies]) if (!z.dead) g.damageZombie(z, 1e6, 0, false, 0, true);
      return 'clear';
    },
  };
}

const problems = [];
async function phone(i) {
  const who = PLAYERS[(i + WHO) % PLAYERS.length];
  const rnd = dice(SEED * 1000 + i * 77 + 1);
  const name = `phone ${i + 1} (${who.name}, seed ${SEED})`;
  const ctx = await browser.newContext({ viewport: { width: [740, 844, 915][i % 3], height: [360, 390, 412][i % 3] }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const last = [];
  const note = (what) => {
    last.push(what);
    if (last.length > 14) last.shift();
    if (env.LOG) console.log(`${i + 1}: ${what}`);
  };
  const bad = (what) => {
    // Once is enough.
    if (problems.some((p) => p.key === what.slice(0, 90))) return;
    problems.push({ key: what.slice(0, 90) });
    console.log(`FAIL ${name}: ${what}\n     after: ${last.join(' > ')}`);
  };
  page.on('pageerror', (e) => bad(String(e.stack || e).split('\n').slice(0, 5).map((l) => l.trim()).join(' <- ')));
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  await page.addInitScript(helpers);
  await page.goto(url);
  if (who.data) {
    await page.waitForFunction(() => window.ui, null, { polling: 30 });
    await page.evaluate(async (d) => {
      const { meta } = await import('/src/meta.ts');
      const { runs, ...rest } = d;
      Object.assign(meta.data, rest);
      meta.data.totals.runs = runs;
      meta.save();
    }, who.data);
    await page.reload();
  }
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
  await page.waitForFunction(() => window.ui, null, { polling: 30 });
  await page.evaluate(() => {
    const { update } = window.game;
    window.game.update = function (dt) {
      window.monkey.beat++;
      return update.call(this, dt);
    };
  });

  const size = page.viewportSize();
  const end = Date.now() + SECS * 1000;
  const seen = new Set();
  let taps = 0;
  let runs = 0;
  let beat = 0;
  let beatAt = Date.now();
  let lost = 0;
  let state = 'menu';
  while (Date.now() < end) {
    const n = rnd();
    const at = await page.evaluate(() => ({ reach: window.monkey.reach(), state: window.game.state, wrong: window.monkey.wrong(), beat: window.monkey.beat, busy: window.monkey.busy() }));
    for (const w of at.wrong) bad(w);
    if (at.state !== state) {
      if (at.state === 'playing' && state !== 'paused') runs++;
      state = at.state;
      note(`[${state}]`);
    }
    if (Date.now() - beatAt > 2500) {
      if (at.beat === beat) bad('the game stands still');
      [beat, beatAt] = [at.beat, Date.now()];
    }
    // Nothing to tap, and no fight going on: a dead end, if it stays like that.
    lost = at.reach.length || at.state === 'playing' || at.busy ? 0 : lost || Date.now();
    if (lost && Date.now() - lost > 5000) {
      bad(`nothing to tap (${at.state})`);
      if (env.SHOTS) await page.screenshot({ path: `${env.SHOTS}/lost-${i}.png` });
      await page.reload();
      break;
    }
    if (n < 0.62 && at.reach.length) {
      // Half of the time the button that leads on, or it would only ever read the menus.
      const on = at.reach.filter((r) => /start|play|continue|next|wave|retry|again|resume|deploy|▶/i.test(r.name));
      const from = on.length && rnd() < 0.5 ? on : at.reach;
      const b = from[Math.floor(rnd() * from.length)];
      note(b.name);
      seen.add(b.name);
      taps++;
      await page.touchscreen.tap(b.x, b.y);
    } else if (n < 0.7) await page.evaluate((k) => window.monkey.scroll(k), rnd());
    else if (n < 0.76) await page.touchscreen.tap(rnd() * size.width, rnd() * size.height);
    else if (n < 0.8) note('Escape'), await page.keyboard.press('Escape');
    else if (n < 0.86) await page.keyboard.press(['KeyG', 'KeyR', 'Space', 'Digit1', 'Digit2', 'KeyQ', 'KeyE', 'KeyF'][Math.floor(rnd() * 8)]);
    else if (n < 0.875) {
      note('turns the phone');
      // The browser of this test can't change its size in full screen.
      const turn = async (to) => {
        await page.evaluate(() => document.fullscreenElement && document.exitFullscreen()).catch(() => {});
        await page.setViewportSize(to);
      };
      await turn(rnd() < 0.6 ? { width: size.height, height: size.width } : { width: 1180, height: 820 });
      await page.waitForTimeout(rnd() * 500);
      await turn(size);
    } else if (n < 0.89) {
      note('leaves and comes back');
      await page.evaluate(async () => {
        for (const hidden of [true, false]) {
          Object.defineProperty(document, 'hidden', { get: () => hidden, configurable: true });
          Object.defineProperty(document, 'visibilityState', { get: () => (hidden ? 'hidden' : 'visible'), configurable: true });
          document.dispatchEvent(new Event('visibilitychange'));
          await new Promise((ok) => setTimeout(ok, 80));
        }
      });
    } else {
      const did = await page.evaluate((k) => window.monkey.stir(k), rnd());
      if (did) note(`(${did})`);
    }
    // Mostly at once, now and then with a moment to look.
    await page.waitForTimeout(rnd() < 0.7 ? rnd() * 60 : rnd() * 700);
  }
  if (env.SHOTS) await page.screenshot({ path: `${env.SHOTS}/end-${i}.png` });
  console.log(`${name}: ${taps} taps on ${seen.size} different buttons, ${runs} times into a fight`);
  await ctx.close();
}

await Promise.all(Array.from({ length: PHONES }, (_, i) => phone(i)));
console.log(problems.length ? `MONKEY FOUND ${problems.length}` : 'MONKEY FOUND NOTHING');
await browser.close();
await server.close();
process.exit(problems.length ? 1 : 0);
