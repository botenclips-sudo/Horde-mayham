// Human-like playtest: plays whole runs from a real save at phone size through the real menus, and
// reports how the run felt in numbers (time per wave, damage per wave, dead air, level-ups, what killed it).
// The bot only sees what is on screen, reacts late and misjudges, so its results move the way a person's would.
//
// Usage: node tests/playtest.mjs
//   RUNS=5        runs in a row on the same save (a "career"); brains are spent between runs like a player would
//   CAREERS=1     independent fresh saves (each its own seed)
//   SKILL=average novice | average | good
//   SEED=1        same seed, same randomness
//   SHOTS=dir     phone screenshots every few seconds of play and of every menu it meets
//   JSON=file     full results, for before/after comparisons
//   MAXWAVE=40    stop a run that gets this far
//   MODE / MAP    play something other than what a fresh save starts with
//   BRAINS=300    spent before the first run, to play as somebody who has been here a while
//   BEST=15       and who has been this far: they get led waves (src/casts.ts) instead of introductions
//   STORY=1       the story missions in order, RUNS tries in all: the next one opens when you win. STORY=4 starts at mission 4
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const env = process.env;
const RUNS = Number(env.RUNS || 5);
const CAREERS = Number(env.CAREERS || 1);
const SKILL = env.SKILL || 'average';
const SEED = Number(env.SEED || 1);
const MAXWAVE = Number(env.MAXWAVE || 40);
const STORY = Number(env.STORY || 0);
const SHOTS = env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const errors = [];

async function career(seed) {
  const page = await browser.newPage({ viewport: { width: Number(env.W || 740), height: Number(env.H || 360) }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  page.on('console', (m) => m.type() === 'error' && !/supabase|Failed to load resource|net::/i.test(m.text()) && errors.push(m.text()));
  await page.addInitScript(botScript, { seed, skill: SKILL });
  await page.goto(url);
  // On a timer: the bot has stopped the frame clock that Playwright would check on.
  await page.waitForFunction(() => window.ui, null, { polling: 50 });
  await page.evaluate(async () => {
    window.metaMod = (await import('/src/meta.ts')).meta;
    const data = await import('/src/data.ts');
    window.weaponsMod = data.WEAPONS;
    window.bossKinds = data.BOSS_KINDS;
  });
  let n = 0;
  const shot = async (name) => {
    if (!SHOTS) return;
    await page.evaluate(() => window.game.render(1 / 60));
    await page.screenshot({ path: `${SHOTS}/c${seed}-${String(n++).padStart(3, '0')}-${name}.png` });
  };
  await shot('title');
  const out = [];
  for (let r = 1; r <= RUNS; r++) {
    await page.evaluate((o) => window.bot.begin(o), { mode: STORY ? 'campaign' : env.MODE, map: env.MAP, story: STORY, brains: Number(env.BRAINS || 0), best: Number(env.BEST || 0) });
    let last = null;
    for (;;) {
      // A slice of play; screenshots land between slices.
      last = await page.evaluate((a) => window.bot.play(a), { secs: SHOTS ? 6 : 120, maxWave: MAXWAVE, stopOnMenus: !!SHOTS });
      if (last.menu) await shot(`r${r}-w${last.wave}-${last.menu}`);
      else await shot(`r${r}-w${last.wave}`);
      if (last.over) break;
      if (last.menu) await page.evaluate(() => window.bot.answer());
    }
    const res = await page.evaluate(() => window.bot.end());
    out.push(res);
    await shot(`r${r}-over`);
    const bought = await page.evaluate(() => window.bot.spend());
    res.bought = bought;
    if (!env.QUIET) console.log(`career ${seed} run ${r}: ${line(res)}`);
  }
  await page.close();
  return out;
}

const f1 = (v) => (Math.round(v * 10) / 10).toString();
function line(r) {
  if (r.op) return `mission ${r.op} ${r.won ? `won, ${r.stars} star${r.stars > 1 ? 's' : ''}` : `lost${r.killer ? ` to ${r.killer}` : ''} with ${Math.round(r.share * 100)}% done`}${r.gen === undefined ? '' : ` · generator ${Math.round(r.gen * 100)}%`} · ${Math.round(r.time)} s · ${r.kills} kills · ${r.took} hits taken · bought ${r.bought.join(', ') || '-'}`;
  return `wave ${r.wave} ${r.end}${r.killer ? ` by ${r.killer}` : ''} · ${Math.floor(r.time / 60)}:${String(Math.round(r.time % 60)).padStart(2, '0')} · ${r.kills} kills · lvl ${r.level}, ${r.perks} perks, evo ${r.evos} · guns ${r.guns.join('/')} · dead air ${Math.round(r.deadAir * 100)}% · menus ${r.menus} · brains +${r.brains} · bought ${r.bought.join(', ') || '-'}`;
}

/** Runs in the page before the game loads: seeded randomness, a stopped frame loop, and the bot. */
function botScript({ seed, skill }) {
  let s = (seed * 2654435761) >>> 0;
  const native = Math.random;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // Seeded only while the bot is driving: the music scheduler runs in real time and would eat random numbers.
  const seeded = (f) => (...a) => {
    Math.random = rnd;
    try {
      return f(...a);
    } finally {
      Math.random = native;
    }
  };
  // Time only moves when the bot steps it.
  window.requestAnimationFrame = () => 0;
  Element.prototype.requestFullscreen = () => Promise.resolve(); // resizing mid-run would change what the bot sees
  const every = window.setInterval.bind(window);
  window.setInterval = (f, ms, ...a) => (ms >= 1000 ? 0 : every(f, ms, ...a));
  const S = {
    novice: { react: 0.42, notice: 0.35, wobble: 0.55, dash: 0.25, nade: 0.15, fear: 85 },
    average: { react: 0.26, notice: 0.7, wobble: 0.3, dash: 0.6, nade: 0.5, fear: 120 },
    good: { react: 0.17, notice: 0.93, wobble: 0.12, dash: 0.9, nade: 0.8, fear: 150 },
  }[skill];
  const $ = (id) => document.getElementById(id);
  const open = () => ['perks', 'shop', 'extract', 'revive', 'over', 'breather'].find((id) => $(id) && !$(id).classList.contains('hidden')) ?? null;
  const DT = 1 / 60;
  const B = (window.bot = {
    async begin({ mode, map, story, brains, best }) {
      const g = window.game;
      // Sounds draw random numbers on a real-time throttle, which would break the seed.
      g.sfx.play = g.sfx.loop = g.sfx.setMusic = g.sfx.unlock = () => {};
      const m = window.metaMod;
      if (map) {
        m.data.map = map;
        m.data.level = Math.max(m.data.level, (await import('/src/maps.ts')).mapById(map).unlock);
      }
      if (mode) {
        m.data.mode = mode;
        const { MODES } = await import('/src/meta.ts');
        m.data.level = Math.max(m.data.level, MODES.find((x) => x.id === mode).unlock);
      }
      m.data.best = Math.max(m.data.best, best);
      if ((story || brains) && !B.settled) {
        // Nobody starts here: the first run of a save is always Endless.
        B.settled = true;
        m.data.totals.runs = Math.max(3, m.data.totals.runs);
        const ops = (await import('/src/campaign.ts')).OPS;
        for (const op of ops.slice(0, Math.max(0, story - 1))) m.data.campaign[op.id] = 1;
        // What the missions before this one would have paid, spent the usual way.
        m.data.brains = Math.max(m.data.brains, brains || 130 * (story - 1));
        B.spend();
      }
      // The buttons a player would press.
      if (!$('over').classList.contains('hidden')) $('again').click();
      else {
        $('play').click();
        if (story) document.querySelectorAll('.ms-map.op')[story - 1].click();
        if (!$('modes').classList.contains('hidden')) $('start').click();
      }
      // The deploy card may come first. Boss Rush opens on a draft.
      while (g.state !== 'playing' && $('perks').classList.contains('hidden')) await new Promise((ok) => setTimeout(ok, 20));
      B.t = 0;
      B.dir = { x: 0, y: 0 };
      B.think = 0;
      B.seen = new WeakMap();
      B.R = { waves: [], hits: {}, menus: 0, menuList: [], quiet: 0, played: 0, levelT: [], hpT: 0, minHp: 1, dashes: 0, nades: 0, spent: 0 };
      B.waveStart = null;
      B.brains0 = m.data.brains;
      B.R.events = [];
      if (!('__told' in g)) g.__told = g.hooks.onWaveEvent;
      const told = g.__told;
      g.hooks.onWaveEvent = (kind, how) => {
        told?.(kind, how);
        if (how === 'start') B.R.events.push({ kind, wave: g.wave, at: B.t, hp: g.p.hp, how: 'died' });
        else Object.assign(B.R.events.at(-1), { how, secs: B.t - B.R.events.at(-1).at, lost: B.R.events.at(-1).hp - g.p.hp });
      };
      const kill = (g.__kill ??= g.killZombie);
      g.killZombie = function (z, a) {
        const n = this.kills;
        kill.call(this, z, a);
        const hw = this.w / 2 / this.zoom;
        const hh = this.h / 2 / this.zoom;
        if (this.kills > n && B.waveStart && (Math.abs(z.x - this.cam.x) > hw + z.r || Math.abs(z.y - this.cam.y) > hh + z.r)) B.waveStart.off++;
      };
      const hurt = (g.__hurt ??= g.hurtPlayer);
      g.hurtPlayer = function (amount, from, who, knock, cause) {
        const hp = this.p.hp;
        hurt.call(this, amount, from, who ?? this.p, knock, cause);
        const lost = hp - this.p.hp;
        if ((who ?? this.p) === this.p && lost > 0) {
          let kind = from?.def?.kind ?? B.hazard();
          // Explosions: a bursting Bloater, a Bomber or barrel, or your own grenade; and when, to spot chains.
          if (kind === 'explode') {
            kind = cause ?? 'blast';
            (B.R.booms ??= []).push([+B.t.toFixed(2), Math.round(lost), g.wave]);
          }
          B.lastHit = kind;
          B.hitNow += lost;
          B.R.hits[kind] = (B.R.hits[kind] ?? 0) + lost;
          if (B.waveStart) B.waveStart.dmg += lost;
        }
      };
    },
    /** What a hit without a zombie behind it came from (read off the call stack). */
    hazard() {
      const st = new Error().stack ?? '';
      const m = st.match(/update(Mortars|Hazards|Novas|Spikes|Trains|Vents|Vortexes)|explode|zeroLaser|updateConsoles/);
      return m ? m[0].replace('update', '').toLowerCase() : 'other';
    },
    play({ secs, maxWave, stopOnMenus }) {
      const g = window.game;
      const until = B.t + secs;
      while (B.t < until) {
        const menu = open();
        if (menu && menu !== 'breather') {
          if (menu === 'over') return { over: true, wave: g.wave };
          if (stopOnMenus && B.shotFor !== menu + B.R.menus) {
            B.shotFor = menu + B.R.menus;
            return { menu, wave: g.wave };
          }
          B.answer();
          continue;
        }
        if (menu === 'breather') {
          // The world goes on in the break: walk around and pick up what the wave left behind.
          for (let t = 0; t < 3; t += DT) B.step();
          B.closeWave();
          // Peek into the shop only when there's real money to spend.
          if (g.cash > 600 && rnd() < 0.5) $('breather-shop').click();
          else $('breather-go').click();
          continue;
        }
        if (g.state === 'over') return { over: true, wave: g.wave };
        if (g.wave > maxWave) {
          g.endRun();
          B.capped = true;
          return { over: true, wave: g.wave };
        }
        if (!B.waveStart || B.waveStart.wave !== g.wave) {
          B.closeWave();
          B.waveStart = { wave: g.wave, t: 0, dmg: 0, minHp: 1, quiet: 0, lv: 0, peak: 0, sum: 0, alive: 0, off: 0, kills: g.kills, live: 0 };
        }
        B.step();
      }
      return { wave: g.wave };
    },
    closeWave() {
      if (!B.waveStart) return;
      B.waveStart.kills = window.game.kills - B.waveStart.kills;
      B.R.waves.push(B.waveStart);
      B.waveStart = null;
    },
    step() {
      const g = window.game;
      const lv = g.xpLevel;
      g.input.touchMode = true;
      g.input.aim = null; // auto-fire, the default on a phone
      B.think -= DT;
      if (B.think <= 0) {
        B.think = S.react * (0.7 + rnd() * 0.6);
        B.decide();
      }
      const d = B.dir;
      g.input.move = d.x || d.y ? { id: 1, ox: 0, oy: 0, x: d.x * 60, y: d.y * 60 } : null;
      const hp0 = g.p.hp;
      B.hitNow = 0;
      g.update(DT);
      // Acid and toxic puddles drain health without a "hit".
      const drained = hp0 - g.p.hp - B.hitNow;
      if (drained > 0.01) {
        B.lastHit = 'puddle';
        B.R.hits.puddle = (B.R.hits.puddle ?? 0) + drained;
        B.waveStart.dmg += drained;
      }
      B.t += DT;
      // The camera normally follows in render(), which the bot skips.
      if (g.drop.phase === 'heli') g.cam = { ...g.heliCam() };
      else {
        const k = 1 - Math.exp(-DT * 6);
        g.cam.x += (g.p.x + Math.cos(g.p.angle) * 80 - g.cam.x) * k;
        g.cam.y += (g.p.y + Math.sin(g.p.angle) * 80 - g.cam.y) * k;
      }
      const w = B.waveStart;
      B.R.played += DT;
      w.t += DT;
      // A wave this long means somebody can't be reached: note who and where.
      if (w.t > 200 && !w.stuck)
        w.stuck = { map: g.map.id, me: [g.p.x | 0, g.p.y | 0], gun: g.weapons[g.wi].def.id, toSpawn: g.toSpawn, quietT: Math.round(g.quietT), left: g.zombies.filter((z) => !z.dead).slice(0, 5).map((z) => `${z.def.kind}@${z.x | 0},${z.y | 0} hp ${Math.round(z.hp)}/${Math.round(z.maxHp)} sp ${Math.round(z.speed)}${z.lurk ? ' lurking' : ''}${z.charm > 0 ? ' charmed' : ''}`) };
      const vis = B.visible();
      if (!vis.length && g.drop.phase !== 'heli') {
        w.quiet += DT;
        // Where the quiet comes from: the break, the WAVE CLEARED moment, the walk-in at the start, or a hole mid-fight.
        const why = g.calm ? 'break' : g.clearT >= 0 ? 'cleared' : w.kills === g.kills ? 'walkIn' : g.toSpawn <= 0 ? 'lastFew' : 'gap';
        (B.R.why ??= {})[why] = (B.R.why[why] ?? 0) + DT;
        B.R.quiet += DT;
      }
      for (const z of g.zombies) {
        if (z.dead || !window.bossKinds.has(z.def.kind)) continue;
        const b = ((B.R.bosses ??= {})[z.def.kind] ??= { t: 0, seen: 0 });
        b.t += DT;
        if (vis.includes(z)) b.seen += DT;
      }
      w.peak = Math.max(w.peak, vis.length);
      w.sum += vis.length * DT;
      w.alive += g.zombies.length * DT;
      const hp = g.p.hp / g.stats.maxHp;
      w.minHp = Math.min(w.minHp, hp);
      if (hp < 0.35) B.R.hpT += DT;
      if (g.xpLevel > lv) {
        w.lv++;
        B.R.levelT.push(Math.round(B.t));
      }
    },
    visible() {
      const g = window.game;
      const hw = g.w / 2 / g.zoom + 10;
      const hh = g.h / 2 / g.zoom + 10;
      return g.zombies.filter((z) => !z.dead && Math.abs(z.x - g.cam.x) < hw && Math.abs(z.y - g.cam.y) < hh);
    },
    decide() {
      const g = window.game;
      const p = g.p;
      const see = B.visible().filter((z) => !z.lurk && !(z.charm > 0));
      const sp = 230 * g.stats.speed;
      // Things on the floor to stay out of; each one is noticed or missed once.
      const spots = [];
      const notice = (o) => {
        if (!B.seen.has(o)) B.seen.set(o, rnd() < S.notice);
        return B.seen.get(o);
      };
      for (const m of g.mortars) if (notice(m)) spots.push([m.tx ?? m.x, m.ty ?? m.y, (m.r ?? 72) + 26, 3]);
      for (const m of g.puddles) if (notice(m)) spots.push([m.x, m.y, m.r + 16, 1.2]);
      for (const m of g.vents) if (m.phase !== 'idle' && notice(m)) spots.push([m.x, m.y, 80, 2]);
      for (const m of g.spits) if (notice(m)) spots.push([m.x + m.vx * 0.2, m.y + m.vy * 0.2, 34, 1.6]);
      for (const m of g.spikes) if (notice(m)) for (let k = 0; k <= 1; k += 0.1) spots.push([m.x1 + (m.x2 - m.x1) * k, m.y1 + (m.y2 - m.y1) * k, 44, 2]);
      // Short-range guns (flamethrower, shotgun) mean stepping in, not hanging back out of reach.
      const gun = g.weapons[g.wi].def;
      const reach = gun.speed ? gun.speed * gun.life : 400;
      // Something worth walking to.
      let goal = null;
      let best = Infinity;
      const want = (o, w) => {
        const d = Math.hypot(o.x - p.x, o.y - p.y) * w;
        if (d < best && d < 700) (best = d), (goal = o);
      };
      for (const k of g.pickups) want(k, k.kind === 'health' ? (p.hp < g.stats.maxHp * 0.6 ? 0.3 : 3) : k.kind === 'crate' ? 0.4 : k.kind === 'xp' ? 0.9 : 1.3);
      for (const k of g.powers) want(k, 0.5);
      const surv = g.drop.survivor;
      if (surv && surv.state === 'run') goal = surv;
      // The surprise of this wave: do what its line says, most of the time.
      const E = g.event;
      let hold = null;
      let pull = 0.55;
      if (E && notice(E)) {
        const [m] = E.marks();
        const d = m ? Math.hypot(m.x - p.x, m.y - p.y) : 0;
        if (m && E.kind === 'supply') {
          if (d < 95) hold = m;
          else (goal = m), (pull = 1.1);
        } else if (m && E.kind !== 'bounty' && d > Math.min(E.kind === 'nest' ? 190 : 170, reach * 0.7)) (goal = m), (pull = 0.95);
        best = goal === m ? 0 : best;
      }
      // Story missions: be where the mission is.
      const M = g.op?.goal.type;
      if (M === 'collect' || M === 'evac' || M === 'defend') {
        const spots = M === 'collect' ? g.opS.drives : [M === 'evac' ? g.opS.zone : g.opS.gen].filter(Boolean);
        const far = (o) => Math.hypot(o.x - p.x, o.y - p.y);
        const m = [...spots].sort((a, b) => far(a) - far(b))[0];
        if (m && M === 'evac' && far(m) < m.r - 18) hold = m;
        else if (m && far(m) > (M === 'defend' ? 230 : 0)) (goal = m), (pull = M === 'defend' ? 0.8 : 1), (best = 0);
      }
      const lane = E?.kind === 'stampede' && notice(E.lane) ? E.lane : null;
      if (!goal && !see.length) {
        // Nobody in sight: walk toward the nearest edge arrow (the HUD points at them), or the middle.
        let nz = null;
        for (const z of g.zombies) if (!z.dead && !z.lurk && (!nz || Math.hypot(z.x - p.x, z.y - p.y) < Math.hypot(nz.x - p.x, nz.y - p.y))) nz = z;
        goal = nz ?? { x: 1000, y: 700 };
      }
      const fearK = Math.min(1, Math.max(0.55, reach / 330));
      if (!goal || best > 220) {
        let nz = null;
        let nd = Infinity;
        for (const z of see) {
          const d = Math.hypot(z.x - p.x, z.y - p.y) - z.r;
          if (d < nd) (nd = d), (nz = z);
        }
        if (nz && nd > reach * 0.8) goal = nz;
      }
      let bestS = -Infinity;
      let dir = { x: 0, y: 0 };
      const LOOK = 0.55;
      for (let i = 0; i < 17; i++) {
        const a = (i / 16) * Math.PI * 2;
        const dx = i === 16 ? 0 : Math.cos(a);
        const dy = i === 16 ? 0 : Math.sin(a);
        let sc = i === 16 ? -0.15 : 0;
        for (const l of [LOOK * 0.4, LOOK]) {
          const x = p.x + dx * sp * l;
          const y = p.y + dy * sp * l;
          for (const z of see) {
            const zx = z.x + Math.cos(z.face) * z.speed * l * 0.7;
            const zy = z.y + Math.sin(z.face) * z.speed * l * 0.7;
            const d = Math.hypot(zx - x, zy - y) - z.r - 16;
            const f = S.fear * fearK * (z.r > 24 ? 1.35 : 1);
            if (d < f) sc -= ((f - d) / f) ** 2 * 2.2 + (d < 8 ? 1.5 : 0);
          }
          for (const [hx, hy, hr, hw] of spots) if (Math.hypot(hx - x, hy - y) < hr) sc -= hw;
          if (hold && Math.hypot(hold.x - x, hold.y - y) > 92) sc -= 1.6;
          if (lane) {
            const [lx, ly] = [x - lane.from.x, y - lane.from.y];
            if (Math.abs(ly * Math.cos(lane.a) - lx * Math.sin(lane.a)) < 104) sc -= 2.2;
          }
          if (g.pointInWall(x, y) || x < 70 || y < 70 || x > g.ground.width * 2 - 70 || y > g.ground.height * 2 - 70) sc -= 3;
        }
        // Stay out of corners.
        const cx = (p.x + dx * 200 - g.ground.width) / g.ground.width;
        const cy = (p.y + dy * 200 - g.ground.height) / g.ground.height;
        sc -= (Math.max(0, Math.abs(cx) - 0.7) + Math.max(0, Math.abs(cy) - 0.6)) * 3;
        if (goal) {
          const gd = Math.hypot(goal.x - p.x, goal.y - p.y) || 1;
          sc += ((dx * (goal.x - p.x)) / gd + (dy * (goal.y - p.y)) / gd) * (goal === surv ? 1.6 : pull);
        }
        sc += (dx * B.dir.x + dy * B.dir.y) * 0.25; // thumbs don't flick back and forth
        sc += (rnd() - 0.5) * S.wobble * 2;
        if (sc > bestS) (bestS = sc), (dir = { x: dx, y: dy });
      }
      // Around walls the horde's own path map knows the way; people see it too.
      B.dir = dir;
      const near = see.filter((z) => Math.hypot(z.x - p.x, z.y - p.y) < 85 + z.r).length;
      const told = (g.coach?.tip === 'dash' && see.length > 0 && rnd() < 0.15) // the coach tip says so
        || (g.zombies.some((z) => z.latch && !z.dead) && rnd() < S.dash * 0.6); // PARASITE! DASH TO SHAKE IT OFF
      if ((near >= 3 || bestS < -4 || told) && g.dashCd <= 0 && (told || rnd() < S.dash)) {
        g.input.pressed.add('dash');
        B.R.dashes++;
      }
      const crowd = see.filter((z) => {
        const d = Math.hypot(z.x - p.x, z.y - p.y);
        return d > 90 && d < 330 && Math.abs(Math.atan2(Math.sin(Math.atan2(z.y - p.y, z.x - p.x) - p.angle), Math.cos(Math.atan2(z.y - p.y, z.x - p.x) - p.angle))) < 0.5;
      }).length;
      if ((crowd >= 6 || see.some((z) => z.r > 34)) && g.grenadeCount > 0 && rnd() < S.nade * 0.5) {
        g.input.pressed.add('nade');
        B.R.nades++;
      }
      if (g.kit?.length && see.length > 8 && rnd() < 0.3) g.input.pressed.add('deploy');
    },
    answer() {
      const g = window.game;
      const menu = open();
      if (!menu) return;
      B.R.menus++;
      B.R.menuList.push(menu);
      if (menu === 'perks') {
        // Mostly the shiniest card, like people do.
        const cards = [...document.querySelectorAll('#perk-cards .card')];
        const val = (c) => (c.classList.contains('evolution') ? 9 : c.classList.contains('epic') ? 3 : c.classList.contains('rare') ? 2 : 1) + rnd() * 2;
        cards.sort((a, b) => val(b) - val(a));
        cards[0].click();
      } else if (menu === 'extract') {
        const hp = g.p.hp / g.stats.maxHp;
        if (g.choppersPassed >= 1 && hp < 0.4 && rnd() < 0.5) {
          B.R.extracted = true;
          $('extract-go').click();
        } else $('extract-stay').click();
      } else if (menu === 'revive') $('rv-no').click();
      else if (menu === 'shop') {
        B.closeWave();
        const before = g.cash;
        const pick = (re) => [...document.querySelectorAll('#shop-items .shop-item:not([disabled])')].find((b) => re.test(b.querySelector('.label').textContent));
        const price = (b) => Number(b.querySelector('.price').textContent.replace(/\D/g, ''));
        if (g.p.hp < g.stats.maxHp * 0.55) pick(/Medkit/)?.click();
        for (let k = 0; k < 6; k++) {
          // The dearest gun they can afford, then upgrades for the gun in hand, then armor.
          const guns = [...document.querySelectorAll('#shop-items .shop-item[data-id^="buy:"]:not([disabled])')].sort((a, b) => price(b) - price(a));
          const gunVal = window.weaponsMod.find((w) => w.id === g.weapons[g.wi].def.id)?.price ?? 0;
          // With a purse to spend before a boss, tastes differ.
          const liked = g.mode === 'bossrush' ? guns.filter((b) => price(b) > price(guns[0]) * 0.55) : guns;
          const gun = liked[Math.floor(rnd() * (g.mode === 'bossrush' ? liked.length : 1))];
          if (gun && price(gun) > gunVal * 1.3 && g.weapons.length < 4) gun.click();
          else {
            const up = document.querySelector(`#shop-items .shop-item[data-id="up:${g.weapons[g.wi].def.id}"]:not([disabled])`) ?? pick(/Armor|turret/i);
            if (!up) break;
            up.click();
          }
        }
        B.R.spent += before - g.cash;
        $('next-wave').click();
      }
    },
    end() {
      const g = window.game;
      B.closeWave();
      const m = window.metaMod;
      const rep = g.summary().report;
      const R = B.R;
      // The death screen waits on a real-time timer; bank the run now by letting it fire.
      return new Promise((res) => {
        const go = () => {
          if ($('over').classList.contains('hidden')) return setTimeout(go, 50);
          res({
            wave: g.wave, end: rep.extracted ? 'extracted' : B.capped ? 'capped' : 'died', killer: rep.extracted || B.capped ? '' : B.lastHit, time: R.played, kills: g.kills, level: g.xpLevel,
            perks: [...g.perkCounts.values()].reduce((a, b) => a + b, 0), evos: [...g.perkCounts.keys()].filter((k) => ['chainbombs', 'icehalo', 'droneswarm', 'bloodlust', 'headhunter', 'thunderdash', 'midas', 'railstorm'].includes(k)).length,
            build: [...g.perkCounts].map(([k, v]) => `${k}${v}`), guns: g.weapons.map((w) => `${w.def.id}${w.level}`), deadAir: R.quiet / R.played, why: R.why ?? {}, menus: R.menus, menuList: R.menuList, waves: R.waves, hits: R.hits, booms: R.booms ?? [], events: R.events ?? [], bosses: R.bosses ?? {}, levelT: R.levelT, lowHp: R.hpT,
            dashes: R.dashes, nades: R.nades, cash: Math.round(g.cash), combo: g.bestCombo, brains: m.data.brains - B.brains0, meta: { level: m.data.level, brains: m.data.brains, best: m.data.best, runs: m.data.totals.runs },
            ...(g.op && { op: Number(g.op.id.slice(2)), won: g.opS.done, stars: g.opS.done ? document.querySelectorAll('#over-stats p.gold').length : 0, took: rep.hitsTaken, share: g.goalShare(), gen: g.opS.gen ? Math.max(0, g.opS.gen.hp / g.opS.gen.max) : undefined, hpLeft: Math.max(0, g.p.hp / g.stats.maxHp), killer: g.opS.done ? '' : g.p.hp > 0 ? 'the clock' : B.lastHit }),
            missions: m.data.missions.filter((x) => x.done).length,
            missionSet: m.missionSet ?? 1,
            // How close the nearest thing on the end screen is (1 = can be bought right now).
            close: m.closeGoals?.(g.wave, m.data.mode).map((x) => +x.frac.toFixed(2)) ?? [],
          });
          B.capped = false;
        };
        go();
      });
    },
    /** Spends brains the way the title screen's NEXT goal suggests: guns first, then the cheapest training. */
    spend() {
      const m = window.metaMod;
      const got = [];
      for (let k = 0; k < 12; k++) {
        const goal = m.nextGoal();
        if (goal.frac < 1 || !goal.tab) break;
        const gun = window.weaponsMod.find((w) => goal.text === `Unlock the ${w.name}`);
        if (gun) {
          if (!m.unlockGun(gun.id)) break;
          if (!m.data.loadout.includes(gun.id)) m.equip(gun.id);
          // Best gun first in hand.
          m.data.loadout.sort((a, b) => window.weaponsMod.find((w) => w.id === b).price - window.weaponsMod.find((w) => w.id === a).price);
          got.push(gun.id);
        } else {
          const ids = ['hp', 'dmg', 'speed', 'crit', 'greed', 'cash', 'armor', 'nades', 'revive'];
          const before = m.data.brains;
          const id = ids.find((id) => goal.text === `Train ${{ hp: 'Toughness', dmg: 'Firepower', speed: 'Cardio', crit: 'Sharpshooter', greed: 'Scavenger', cash: 'Savings', armor: 'Kevlar', nades: 'Demolitions', revive: 'Second Wind' }[id]}`);
          if (!id || !m.buyTraining(id) || m.data.brains === before) break;
          got.push(id);
        }
      }
      m.save();
      return got;
    },
  });
  for (const k of ['begin', 'play', 'answer', 'spend']) B[k] = seeded(B[k]);
}

const all = [];
const PAR = Math.min(CAREERS, SHOTS ? 1 : 4);
let next = 0;
await Promise.all(
  Array.from({ length: PAR }, async () => {
    while (next < CAREERS) {
      const c = next++;
      all[c] = await career(SEED + c);
    }
  }),
);

// ------------------------------------------------------------ summary
const med = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
console.log(`\n${SKILL}, ${CAREERS} careers x ${RUNS} runs`);
console.log('run  wave(med, range)  minutes  first level  dead air  menus/min  evo  brains');
for (let r = 0; r < RUNS; r++) {
  const rs = all.map((c) => c[r]);
  const w = rs.map((x) => x.wave);
  console.log(`${String(r + 1).padStart(3)}  ${String(med(w)).padStart(4)} (${Math.min(...w)}-${Math.max(...w)})`.padEnd(24), f1(mean(rs.map((x) => x.time)) / 60).padStart(6), `${med(rs.map((x) => x.levelT[0] ?? 0))}s`.padStart(10), `${Math.round(mean(rs.map((x) => x.deadAir)) * 100)}%`.padStart(9), f1(mean(rs.map((x) => (x.menus / x.time) * 60))).padStart(9), f1(mean(rs.map((x) => x.evos))).padStart(6), String(Math.round(mean(rs.map((x) => x.brains)))).padStart(6));
}
const flat = all.flat();
if (STORY) {
  console.log('\nmission  tries  won  tries to win (med, worst)  secs  hits taken  stars  health left  lost to');
  for (let n = STORY; n <= 8; n++) {
    const rs = flat.filter((r) => r.op === n);
    if (!rs.length) continue;
    const won = rs.filter((r) => r.won);
    const need = all.map((c) => c.filter((r) => r.op === n)).filter((c) => c.some((r) => r.won)).map((c) => c.findIndex((r) => r.won) + 1);
    const by = {};
    for (const r of rs) if (!r.won) by[r.killer] = (by[r.killer] ?? 0) + 1;
    console.log(String(n).padStart(7), String(rs.length).padStart(6), `${Math.round((won.length / rs.length) * 100)}%`.padStart(5), `${med(need)}, ${Math.max(0, ...need)}`.padStart(18), f1(mean(rs.map((r) => r.time))).padStart(12), f1(mean(rs.map((r) => r.took))).padStart(9), f1(mean(won.map((r) => r.stars))).padStart(8), `${Math.round(mean(won.map((r) => r.hpLeft)) * 100)}%`.padStart(9), `  ${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  }
}
{
  const sum = {};
  let played = 0;
  for (const r of flat) {
    played += r.time;
    for (const [k, v] of Object.entries(r.why)) sum[k] = (sum[k] ?? 0) + v;
  }
  console.log('\nnobody on screen:', Object.entries(sum).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((v / played) * 100)}%`).join(', '));
}
{
  const near = flat.filter((r) => r.close?.length);
  if (near.length) console.log('end screen: something affordable', `${Math.round((near.filter((r) => r.close[0] >= 1).length / near.length) * 100)}%,`, 'a goal at least 70% done', `${Math.round((near.filter((r) => r.close.some((f) => f >= 0.7 && f < 1)).length / near.length) * 100)}%`);
}
{
  // How the surprises go: how many came up, how many were won, how long they took and what they cost.
  const seen = {};
  for (const r of flat) for (const e of r.events ?? []) (seen[e.kind] ??= []).push(e);
  const over = (es) => es.filter((e) => e.how !== 'died');
  for (const [kind, es] of Object.entries(seen).sort())
    console.log(`event ${kind.padEnd(9)} ${String(es.length).padStart(3)} times, won ${Math.round((es.filter((e) => e.how === 'won').length / es.length) * 100)}%, died in it ${es.filter((e) => e.how === 'died').length}, ${f1(mean(over(es).map((e) => e.secs)))} s, health lost ${f1(mean(over(es).map((e) => e.lost)))}`);
}
{
  // A boss nobody sees is no boss fight.
  const sum = {};
  for (const r of flat)
    for (const [k, b] of Object.entries(r.bosses)) {
      const o = (sum[k] ??= { n: 0, t: 0, seen: 0 });
      o.n++;
      o.t += b.t;
      o.seen += b.seen;
    }
  for (const [k, o] of Object.entries(sum)) console.log(`boss ${k.padEnd(10)} ${String(o.n).padStart(3)} runs, ${f1(o.t / o.n)} s each, on screen ${Math.round((o.seen / o.t) * 100)}% of the time`);
}
console.log('\nwave  runs  secs  quiet  dmg taken  lowest hp  on screen (avg, peak, alive)  level-ups  kills off screen  deaths');
const maxW = Math.max(...flat.map((r) => r.wave));
for (let w = 1; w <= Math.min(maxW, 30); w++) {
  const ws = flat.flatMap((r) => r.waves.filter((x) => x.wave === w));
  if (!ws.length) continue;
  const deaths = flat.filter((r) => r.end === 'died' && r.wave === w).length;
  console.log(String(w).padStart(4), String(ws.length).padStart(5), f1(mean(ws.map((x) => x.t))).padStart(6), f1(mean(ws.map((x) => x.quiet))).padStart(5), f1(mean(ws.map((x) => x.dmg))).padStart(8), `${Math.round(mean(ws.map((x) => x.minHp)) * 100)}%`.padStart(9), f1(mean(ws.map((x) => x.sum / x.t))).padStart(12), f1(mean(ws.map((x) => x.peak))).padStart(6), f1(mean(ws.map((x) => x.alive / x.t))).padStart(6), f1(mean(ws.map((x) => x.lv))).padStart(12), `${Math.round((mean(ws.map((x) => x.off)) / Math.max(1, mean(ws.map((x) => x.kills)))) * 100)}%`.padStart(14), String(deaths).padStart(12));
}
for (const r of flat) for (const w of r.waves) if (w.stuck) console.log('LONG WAVE', w.wave, JSON.stringify(w.stuck));
const hits = {};
for (const r of flat) for (const [k, v] of Object.entries(r.hits)) hits[k] = (hits[k] ?? 0) + v;
const tot = Object.values(hits).reduce((a, b) => a + b, 0) || 1;
console.log('\ndamage from:', Object.entries(hits).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k} ${Math.round((v / tot) * 100)}%`).join(', '));
const killers = {};
for (const r of flat) if (r.killer) killers[r.killer] = (killers[r.killer] ?? 0) + 1;
console.log('killed by:', Object.entries(killers).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
if (env.JSON) writeFileSync(env.JSON, JSON.stringify(all));
console.log(errors.length ? `ERRORS ${errors.length}: ${errors.slice(0, 3).join(' | ')}` : 'no page errors');
await browser.close();
await server.close();
process.exitCode = errors.length ? 1 : 0;
