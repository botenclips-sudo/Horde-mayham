// Everything with everything: random guns, perks, gadgets, maps, modes, waves and missions, played in fast forward by
// somebody who mashes all buttons all the time. Nothing may throw, no number may go wrong, every wave has to end.
// A co-op round is played twice: as the host, with a friend who does anything at all, and then as that friend, who gets
// everything the host has sent.
// Usage: npm run test:mash. ROUNDS=36 SECS=20 (of play per round) SEED=1 ONLY=17 (one round again) LOG=1
import { createServer } from 'vite';
import { chromium } from 'playwright';

const env = process.env;
const ROUNDS = Number(env.ROUNDS || 36);
const SECS = Number(env.SECS || 20);
const SEED = Number(env.SEED || 1);
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const problems = [];

/** Runs in the page: one round. */
async function round({ seed, secs }) {
  const g = window.game;
  const [{ WEAPONS, PERKS }, { MAPS }, { OPS }, { meta }, { DEPLOYS }] = await Promise.all(['data', 'maps', 'campaign', 'meta', 'game'].map((f) => import(`/src/${f}.ts`)));
  let s = (seed * 2654435761) >>> 0;
  const native = Math.random;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const one = (list) => list[Math.floor(rnd() * list.length)];
  const DT = 1 / 60;
  const BUTTONS = ['dash', 'dash', 'nade', 'nade', 'deploy', 'swap', 'reload', 'q', 'e', 'f', 'g', 'r', '1', '2', '3', ' ', 'shift', 'wheelup', 'wheeldown', 'pause', 'escape'];
  const SQUAD = [{ id: 'me', name: 'Me', slot: 0 }, { id: 'pal', name: 'Pal', slot: 1 }];
  /** What the host sent, and when. */
  const tape = [];
  const did = { menus: 0, waves: 0, frames: 0 };
  let what = '';
  let wrong = '';
  const tap = () => {
    // Whatever menu is open: any button in it, but not the way out of the run.
    const menu = [...document.querySelectorAll('.overlay:not(.hidden)')].at(-1);
    const all = [...(menu?.querySelectorAll('button:not([disabled])') ?? [])].filter((b) => b.getClientRects().length && !/quit|menu|save|settings|again|share|clip|co-|help/i.test(b.id));
    if (!all.length) return false;
    did.menus++;
    one(all).click();
    return true;
  };
  const pal = { x: 1200, y: 800, a: 0, hp: 100, dn: 0, k: [1, 1, 0, 0, 0, 0, 0, 0, 1] };
  /** What the others get to see of what a friend does: a shock ring, a grenade in the air, a black hole. */
  const DOINGS = [
    ({ x, y }) => ['r', x, y, 160, 0.4, 'rgba(255,230,140,'],
    ({ x, y, a }) => ['g', x, y, Math.cos(a) * 560, Math.sin(a) * 560, 10, 260, 105, 135, Math.floor(rnd() * 16)],
    ({ x, y }) => ['v', x, y],
  ];
  const friend = (f) => {
    if (f % 6) return;
    if (rnd() < 0.1) pal.a = rnd() * 6.3;
    pal.x = Math.max(60, Math.min(2340, pal.x + Math.cos(pal.a) * 22));
    pal.y = Math.max(60, Math.min(1540, pal.y + Math.sin(pal.a) * 22));
    if (rnd() < 0.01) pal.dn = pal.dn ? 0 : 1;
    const say = (m) => g.netRecv('pal', JSON.parse(JSON.stringify(m)));
    say({ t: 'p', x: pal.x, y: pal.y, a: pal.a, vx: 0, vy: 0, hp: pal.dn ? 0 : pal.hp, mh: 100, dn: pal.dn, w: one(WEAPONS).id, f: rnd() < 0.6 ? 1 : 0, d: rnd() < 0.1 ? 1 : 0, k: pal.k, ev: rnd() < 0.05 ? [one(DOINGS)(pal)] : [] });
    if (rnd() < 0.02) pal.k = [1 + rnd() * 2, 1 + rnd(), rnd() * 200, one([0, 1]), one([0, 70]), Math.floor(rnd() * 5), one([0, 1]), Math.floor(rnd() * 5), 1 + rnd()];
    const z = one(g.zombies);
    // Every kind of hit: crit, quiet, fire, frost, mind, shield, and every way to die.
    if (z) say({ t: 'h', h: [[z.id, rnd() * 60, rnd() * 6.3, rnd() * 700, Math.floor(rnd() * 64) | (Math.floor(rnd() * 12) << 6)], [987654, 5, 0, 0, 0]] });
    if (rnd() < 0.01) say({ t: 'dep', k: one(['turret', 'mine', 'barricade', 'medic']), x: pal.x, y: pal.y, a: pal.a });
    if (rnd() < 0.01) say({ t: 'bar', i: Math.floor(rnd() * 12), d: 80 });
    if (rnd() < 0.03) say({ t: 'boom', x: pal.x, y: pal.y, d: 120, r: 130, n: rnd() < 0.5 ? 1 : 0, s: rnd() < 0.2 ? 1 : 0 });
    if (rnd() < 0.02) say({ t: 'dep', k: one(Object.keys(DEPLOYS)), x: pal.x, y: pal.y, a: pal.a });
    if (rnd() < 0.02) say({ t: 'bar', i: Math.floor(rnd() * 12), d: 50 });
  };
  const step = (f, mash) => {
    if (mash && f % 11 === 0) {
      const a = rnd() * 6.3;
      const b = rnd() * 6.3;
      g.input.touchMode = rnd() < 0.7;
      g.input.move = rnd() < 0.85 ? { id: 1, ox: 0, oy: 0, x: Math.cos(a) * 60, y: Math.sin(a) * 60 } : null;
      g.input.aim = rnd() < 0.4 ? { id: 2, ox: 0, oy: 0, x: Math.cos(b) * 60, y: Math.sin(b) * 60 } : null;
      g.input.mouse.down = rnd() < 0.5;
    }
    if (mash && rnd() < 0.14) g.input.press(one(BUTTONS));
    if (g.net === 'host') friend(f);
    g.update(DT);
    if (g.net) g.netTick(DT);
    if (f % 12 === 0) g.render(DT);
    did.frames++;
    for (const k of ['x', 'y', 'hp', 'vx', 'vy']) if (!Number.isFinite(g.p[k])) wrong ||= `player ${k} is ${g.p[k]}`;
    if (!Number.isFinite(g.cash) || !Number.isFinite(g.xp)) wrong ||= `coins ${g.cash}, xp ${g.xp}`;
    if (f % 30 === 0) for (const z of g.zombies) if (!Number.isFinite(z.x + z.y + z.hp)) wrong ||= `${z.def.kind} at ${z.x}, ${z.y} with ${z.hp} health`;
  };
  Math.random = rnd;
  try {
    window.ui.show(null);
    g.sfx.play = g.sfx.loop = g.sfx.setMusic = g.sfx.unlock = () => {};
    meta.data.tutorial = rnd() < 0.8;
    meta.data.totals.runs = one([0, 2, 9]);
    const op = rnd() < 0.2 ? one(OPS) : null;
    const mode = op ? 'story' : one(['endless', 'endless', 'coop', 'coop', 'hardcore', 'bossrush', 'daily']);
    const duo = mode === 'coop';
    if (op) g.configureOp(op);
    else g.configure(duo ? 'endless' : mode);
    if (!op && mode !== 'daily') g.setMap(one(MAPS).id);
    if (duo) {
      g.setSquad('host', 'me', SQUAD);
      g.mode = 'coop';
      g.netSend = (to, m) => tape.push([did.frames, to, JSON.stringify(m)]);
    }
    g.newRun();
    if (!op) {
      g.weapons = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => Object.assign(g.makeWeapon(one(WEAPONS)), { level: 1 + Math.floor(rnd() * 8) }));
      g.wi = 0;
      for (let i = Math.floor(rnd() * 16); i > 0; i--) g.pickPerk(one(PERKS));
      g.cash = Math.floor(rnd() * 4000);
    }
    g.kit = Array.from({ length: Math.floor(rnd() * 5) }, () => one(Object.keys(DEPLOYS)));
    g.grenadeCount = Math.floor(rnd() * 12);
    if (!op) {
      g.wave = rnd() < 0.12 ? 0 : Math.floor(rnd() * 32);
      g.state = 'between';
    }
    what = `${op ? op.id : mode} on ${g.map.id}, wave ${g.wave + 1}, ${g.weapons.map((w) => w.def.id).join('/')}, ${[...g.perkCounts].map(([k, n]) => k + n).join(' ')}`;
    if (op) g.startOp();
    else g.startWave();
    for (let f = 0; f < secs * 60 && !wrong; f++) {
      step(f, true);
      if (g.state === 'over' || g.state === 'menu') break;
      // Moves things along: an end to this wave, near death, or a boss that is nearly down.
      if (g.state === 'playing' && !g.entrance) {
        const n = rnd();
        if (n < 0.0025) for (const z of [...g.zombies]) if (!z.dead) g.damageZombie(z, 1e6, rnd() * 6.3, rnd() < 0.5, 300);
        if (n > 0.997) g.toSpawn = Math.min(g.toSpawn, 4);
        else if (n > 0.996) g.p.hp = 1 + rnd() * 9;
        else if (n > 0.99) g.p.hp = g.stats.maxHp;
      } else if (g.state !== 'playing' && f % 20 === 0 && (!tap() || (duo && rnd() < 0.3))) {
        window.ui.show(null);
        if (g.state === 'paused') g.resume();
        else if (g.state === 'between') (did.waves++, g.startWave());
      }
    }
    // Enough: does this one still come to an end?
    g.input.move = g.input.aim = null;
    g.input.mouse.down = false;
    let n = 0;
    for (; n < 60 * 90 && !wrong && !op && !['between', 'over', 'menu'].includes(g.state); n++) {
      g.p.hp = g.stats.maxHp;
      if (g.state === 'paused') {
        if (n % 5 === 0 && !tap()) g.resume();
        continue;
      }
      if (n % 30 === 0) {
        g.toSpawn = 0;
        for (const z of [...g.zombies]) if (!z.dead) g.damageZombie(z, 1e6, 0, false, 0, true);
      }
      step(n, false);
    }
    if (duo && !wrong) {
      // The same fight once more, on the friend's phone.
      what += ', as the friend';
      window.ui.show(null);
      g.leaveSquad();
      g.setSquad('client', 'pal', SQUAD);
      g.mode = 'coop';
      g.netSend = () => {};
      g.newRun();
      g.state = 'playing';
      const from = did.frames;
      const all = tape.splice(0).filter(([, to]) => !to || to === 'pal');
      const last = all.at(-1)?.[0] ?? 0;
      for (let f = 0; f < last && !wrong; f++) {
        while (all.length && all[0][0] <= did.frames - from) g.netRecv('me', JSON.parse(all.shift()[2]));
        if (g.state === 'over' || g.state === 'menu') break;
        if (g.state !== 'playing' && f % 20 === 0 && (!tap() || rnd() < 0.3)) {
          window.ui.show(null);
          if (g.state === 'paused') g.resume();
        }
        step(f, true);
      }
    }
    if (n >= 60 * 90) wrong = `the wave never ends: ${g.state}, ${g.zombies.length} left (${g.zombies.slice(0, 3).map((z) => z.def.kind)}), event ${g.event?.kind}, ${g.toSpawn} to come`;
    const words = /\bNaN\b|\bundefined\b|\[object |\bInfinity\b/.exec(document.body.innerText);
    if (words) wrong ||= `"${document.body.innerText.slice(Math.max(0, words.index - 30), words.index + 30).replace(/\s+/g, ' ')}" on the screen`;
  } catch (e) {
    wrong = String(e.stack || e).split('\n').slice(0, 6).map((l) => l.trim().replace(/http:\/\/[^/]+/, '')).join(' <- ');
  } finally {
    Math.random = native;
    g.input.clearPressed();
    g.entrance = null;
    g.leaveSquad();
    g.state = 'menu';
    window.ui.show('menu');
  }
  return { what, wrong, ...did };
}

const PAGES = env.ONLY ? 1 : 3;
const list = env.ONLY ? [Number(env.ONLY)] : Array.from({ length: ROUNDS }, (_, i) => SEED * 1000 + i);
const total = { frames: 0, menus: 0, waves: 0, rounds: 0 };
await Promise.all(
  Array.from({ length: PAGES }, async () => {
    const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true });
    page.on('pageerror', (e) => problems.push(`outside a round: ${String(e.stack || e).split('\n').slice(0, 4).join(' <- ')}`));
    await page.addInitScript(() => {
      // Time only moves when this test moves it.
      window.requestAnimationFrame = () => 0;
      Element.prototype.requestFullscreen = () => Promise.resolve();
    });
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForFunction(() => window.ui && !document.getElementById('boot'), null, { polling: 50, timeout: 60000 });
    while (list.length) {
      const seed = list.shift();
      const r = await page.evaluate(round, { seed, secs: SECS });
      if (env.LOG) console.log(`${seed}: ${r.what} (${r.frames} frames, ${r.menus} menu taps)`);
      if (r.wrong) {
        problems.push(r.wrong);
        console.log(`FAIL round ${seed} (${r.what})\n     ${r.wrong}`);
      }
      for (const k of ['frames', 'menus', 'waves']) total[k] += r[k];
      total.rounds++;
    }
  }),
);
for (const p of problems.filter((p) => p.startsWith('outside'))) console.log(`FAIL ${p}`);
console.log(`${total.rounds} rounds, ${Math.round(total.frames / 60)} s of play, ${total.menus} taps in menus, ${total.waves} more waves`);
console.log(problems.length ? `MASH FOUND ${problems.length}` : 'MASH PASSED');
await browser.close();
await server.close();
process.exit(problems.length ? 1 : 0);
