/**
 * The test player: plays the real game through its real buttons, in a page of its own, with time and randomness in
 * its hands. It only sees what is on screen, reacts late and misjudges, like a person would. Whole runs:
 * tests/playtest.mjs. Single waves, to measure something in them: tests/measure.mjs.
 */

/** A page with the bot in it. */
export async function openBot(browser, url, { seed, skill, width = 740, height = 360, sharp = 1, fps = Number(process.env.FPS || 60), errors }) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: sharp });
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  page.on('console', (m) => m.type() === 'error' && !/supabase|Failed to load resource|net::/i.test(m.text()) && errors.push(m.text()));
  await page.addInitScript(botScript, { seed, skill, fps });
  await page.goto(url);
  // On a timer: the bot has stopped the frame clock that Playwright would check on.
  await page.waitForFunction(() => window.ui, null, { polling: 50 });
  await page.evaluate(async () => {
    window.metaMod = (await import('/src/meta.ts')).meta;
    window.castById = (await import('/src/casts.ts')).castById;
    const data = (window.dataMod = await import('/src/data.ts'));
    window.weaponsMod = data.WEAPONS;
    window.bossKinds = data.BOSS_KINDS;
  });
  return page;
}

/** Runs in the page before the game loads: seeded randomness, a stopped frame loop (unless somebody else runs it), and the bot. */
export function botScript({ seed, skill, running, fps = 60 }) {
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
  Element.prototype.requestFullscreen = () => Promise.resolve(); // resizing mid-run would change what the bot sees
  if (!running) {
    // Time only moves when the bot steps it.
    window.requestAnimationFrame = () => 0;
    const every = window.setInterval.bind(window);
    window.setInterval = (f, ms, ...a) => (ms >= 1000 ? 0 : every(f, ms, ...a));
  }
  const S = {
    // `off`: how far off their aim is (in radians, mostly), `lag`: how long the thumb takes to follow. Both are guesses.
    novice: { react: 0.42, notice: 0.35, wobble: 0.55, dash: 0.25, nade: 0.15, fear: 85, off: 0.22, lag: 0.18 },
    average: { react: 0.26, notice: 0.7, wobble: 0.3, dash: 0.6, nade: 0.5, fear: 120, off: 0.14, lag: 0.12 },
    good: { react: 0.17, notice: 0.93, wobble: 0.12, dash: 0.9, nade: 0.8, fear: 150, off: 0.08, lag: 0.07 },
  }[skill];
  const $ = (id) => document.getElementById(id);
  const open = () => ['perks', 'shop', 'extract', 'revive', 'over', 'breather'].find((id) => $(id) && !$(id).classList.contains('hidden')) ?? null;
  const DT = 1 / fps;
  const B = (window.bot = {
    open, S, rnd,
    /** Everything it knows and counts in a run. */
    fresh() {
      Object.assign(B, { t: 0, asked: false, dir: { x: 0, y: 0 }, think: 0, prey: null, eye: 0, slip: 0, slipT: 0, point: null, tapping: 0, seen: new WeakMap(), cues: new WeakMap(), hitNow: 0, waveStart: null });
      B.R = { waves: [], hits: {}, events: [], menus: 0, menuList: [], stops: [], quiet: 0, played: 0, levelT: [], hpT: 0, minHp: 1, dashes: 0, nades: 0, spent: 0 };
    },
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
      if (!$('over').classList.contains('hidden')) {
        $('again').click();
        // The next mission is told first.
        if (!$('modes').classList.contains('hidden')) $('start').click();
      } else {
        $('play').click();
        if (story) document.querySelectorAll('.ms-map.op')[story - 1].click();
        if (!$('modes').classList.contains('hidden')) $('start').click();
      }
      // The deploy card may come first. Boss Rush opens on a draft.
      while (g.state !== 'playing' && $('perks').classList.contains('hidden')) await new Promise((ok) => setTimeout(ok, 20));
      B.fresh();
      B.brains0 = m.data.brains;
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
          B.asked = g.cash > 600 && rnd() < 0.5;
          $(B.asked ? 'breather-shop' : 'breather-go').click();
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
          B.waveStart = { wave: g.wave, t: 0, dmg: 0, minHp: 1, quiet: 0, lv: 0, peak: 0, sum: 0, alive: 0, off: 0, kills: g.kills, live: 0, slow: 0, shouts: 0, loot: 0, chase: 0, arm: g.bestPower().map((n) => +n.toFixed(2)) };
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
      B.think -= DT;
      if (B.think <= 0) {
        B.think = S.react * (0.7 + rnd() * 0.6);
        B.decide();
      }
      const d = B.dir;
      g.input.move = d.x || d.y ? { id: 1, ox: 0, oy: 0, x: d.x * 60, y: d.y * 60 } : null;
      const a = B.aim(DT);
      g.input.aim = a === null ? null : { id: 2, ox: 0, oy: 0, x: Math.cos(a) * 60, y: Math.sin(a) * 60 };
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
      // Dying bosses and the camera go on in render(), which the bot skips.
      if (g.state !== 'paused') g.updateFinales(DT);
      if (g.drop.phase === 'heli') g.cam = { ...g.heliCam() };
      else {
        const k = 1 - Math.exp(-DT * 6);
        g.cam.x += (g.p.x + Math.cos(g.p.angle) * 80 - g.cam.x) * k;
        g.cam.y += (g.p.y + Math.sin(g.p.angle) * 80 - g.cam.y) * k;
      }
      const w = B.waveStart;
      B.R.played += DT;
      w.t += DT;
      if (g.slowT > 0) w.slow += DT;
      if (g.shout !== B.shout) {
        B.shout = g.shout;
        if (!g.shout.warn && g.shout.t > 0) w.shouts++;
      }
      // Loot on the floor, and the longest anything needed from "comes to you" to "is yours".
      w.loot += g.pickups.length * DT;
      for (const k of g.pickups) if (k.pulled) w.chase = Math.max(w.chase, (k.__t = (k.__t ?? 0) + DT));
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
    /** Where the right thumb points: at the nearest one, late and a little off. Null while it is off the stick, to tap a button or to rest. */
    aim(dt) {
      const g = window.game;
      const p = g.p;
      const away = (z) => Math.hypot(z.x - p.x, z.y - p.y);
      const to = (z) => Math.atan2(z.y - p.y, z.x - p.x);
      const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      B.tapping -= dt;
      B.eye -= dt;
      if (B.prey && (B.prey.dead || B.prey.charm > 0)) {
        // The next one takes a moment to pick. The thumb stays where it was, and so do the shots.
        B.prey = null;
        B.eye = Math.min(B.eye, S.react * (0.5 + rnd() * 0.5));
      }
      if (B.eye <= 0) {
        B.eye = S.react * (1.5 + rnd());
        const gun = g.weapons[g.wi].def;
        const far = Math.min(560, gun.speed * gun.life || 420);
        const clear = (z) => away(z) < far + z.r && g.rayWall(p.x, p.y, to(z), away(z)) >= away(z) - z.r;
        const see = B.visible().filter((z) => !z.lurk && !(z.charm > 0)).sort((a, b) => away(a) - away(b)).slice(0, 8).filter(clear);
        // What a surprise is about comes first, unless somebody has their claws in you.
        const prize = ['gold', 'nest', 'bounty'].includes(g.event?.kind) && see[0] && away(see[0]) > see[0].r + 62 && see.find((z) => z.role === g.event.kind);
        B.prey = prize || see[0] || null;
        if (!B.prey) B.point = null;
      }
      if (B.prey) {
        if ((B.slipT -= dt) <= 0) {
          B.slipT = 0.35;
          B.slip = S.off * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
        }
        const want = to(B.prey) + B.slip;
        B.point = B.point === null ? want : B.point + turn(want - B.point) * (1 - Math.exp(-dt / S.lag));
      }
      return B.tapping > 0 ? null : B.point;
    },
    /** Presses a thumb button, with the thumb that aims. */
    tap(id) {
      window.game.input.pressed.add(id);
      B.tapping = 0.35;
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
      // What a boss is about to do is painted on the floor (Game.drawBossWarnings): seen or missed once each time.
      const zones = [];
      let rush = false;
      const off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
      const cone = (z, a, half, r) => (x, y) => Math.hypot(x - z.x, y - z.y) < r && off(Math.atan2(y - z.y, x - z.x), a) < half;
      for (const z of see) {
        const [cue, left] = z.boss?.state === 'windup' ? ['charge', z.boss.t] : z.jug?.windup > 0 ? ['slam', z.jug.windup] : z.reap?.windup > 0 ? ['sweep', z.reap.windup] : z.zero?.laserW > 0 ? ['laser', z.zero.laserW] : ['', 0];
        const was = B.cues.get(z);
        if (was?.cue !== cue) B.cues.set(z, { cue, seen: rnd() < S.notice });
        if (!cue || !B.cues.get(z).seen) continue;
        const [c, n] = [Math.cos(z.face), Math.sin(z.face)];
        const zone = {
          charge: (x, y) => Math.abs((y - z.y) * c - (x - z.x) * n) < z.r + 34 && (x - z.x) * c + (y - z.y) * n > -z.r,
          slam: (x, y) => Math.hypot(x - z.x, y - z.y) < (z.mini ? 200 : 260),
          sweep: z.reap && cone(z, z.reap.aim, 1.2, 238),
          laser: z.zero && cone(z, z.zero.laserA + z.zero.laserDir * 0.97, 1.1, 700),
        }[cue];
        zones.push(zone);
        if (zone(p.x, p.y) && left < 0.4) rush = true;
      }
      // A ring of ice: through it with a dash, at the right moment.
      for (const o of g.novas) {
        const gap = Math.hypot(p.x - o.x, p.y - o.y) - o.r;
        if (gap > 0 && gap < 110 && gap + o.r < o.max && notice(o)) rush = true;
      }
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
      for (const k of g.pickups) {
        // A medkit stays where it is until you need it.
        if (k.into || (k.kind === 'health' && p.hp > g.stats.maxHp - 10)) continue;
        want(k, k.kind === 'health' ? (p.hp < g.stats.maxHp * 0.6 ? 0.3 : 3) : k.kind === 'crate' ? 0.4 : k.kind === 'xp' ? 0.9 : 1.3);
      }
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
          for (const inside of zones) if (inside(x, y)) sc -= 3;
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
      if ((near >= 3 || bestS < -4 || told || rush) && g.dashCd <= 0 && (told || rnd() < S.dash)) {
        B.tap('dash');
        B.R.dashes++;
      }
      const crowd = see.filter((z) => {
        const d = Math.hypot(z.x - p.x, z.y - p.y);
        return d > 90 && d < 330 && Math.abs(Math.atan2(Math.sin(Math.atan2(z.y - p.y, z.x - p.x) - p.angle), Math.cos(Math.atan2(z.y - p.y, z.x - p.x) - p.angle))) < 0.5;
      }).length;
      if ((crowd >= 6 || see.some((z) => z.r > 34)) && g.grenadeCount > 0 && rnd() < S.nade * 0.5) {
        B.tap('nade');
        B.R.nades++;
      }
      if (g.kit?.length && see.length > 8 && rnd() < 0.3) B.tap('deploy');
    },
    answer() {
      const g = window.game;
      const menu = open();
      if (!menu) return;
      B.R.menus++;
      B.R.menuList.push(menu);
      // When it came up, and how: in the break, in the middle of a fight, or because the bot asked for it.
      if (menu !== 'revive') B.R.stops.push([+B.t.toFixed(1), menu, g.wave, B.asked ? 'asked' : g.state === 'paused' ? 'fight' : 'break']);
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
            // Gun Roulette sells no upgrades, only luck.
            const up = pick(/^Luck/) ?? document.querySelector(`#shop-items .shop-item[data-id="up:${g.weapons[g.wi].def.id}"]:not([disabled])`) ?? pick(/Armor|turret/i);
            if (!up) break;
            up.click();
          }
        }
        B.R.spent += before - g.cash;
        B.asked = false;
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
          // The story has seen its end before anything is counted.
          if (!$('ending').classList.contains('hidden')) $('ending-back').click();
          if ($('over').classList.contains('hidden')) return setTimeout(go, 50);
          res({
            wave: g.wave, end: rep.extracted ? 'extracted' : B.capped ? 'capped' : 'died', killer: rep.extracted || B.capped ? '' : B.lastHit, time: R.played, kills: g.kills, level: g.xpLevel,
            perks: [...g.perkCounts.values()].reduce((a, b) => a + b, 0), evos: [...g.perkCounts.keys()].filter((k) => ['chainbombs', 'icehalo', 'droneswarm', 'bloodlust', 'headhunter', 'thunderdash', 'midas', 'railstorm'].includes(k)).length,
            build: [...g.perkCounts].map(([k, v]) => `${k}${v}`), guns: g.weapons.map((w) => `${w.def.id}${w.level}`), deadAir: R.quiet / R.played, why: R.why ?? {}, menus: R.menus, menuList: R.menuList, stops: R.stops, waves: R.waves, hits: R.hits, booms: R.booms ?? [], events: R.events ?? [], bosses: R.bosses ?? {}, levelT: R.levelT, lowHp: R.hpT,
            dashes: R.dashes, nades: R.nades, cash: Math.round(g.cash), combo: g.bestCombo, brains: m.data.brains - B.brains0, meta: { level: m.data.level, brains: m.data.brains, best: m.data.best, runs: m.data.totals.runs },
            ...(g.op && { op: Number(g.op.id.slice(2)), won: g.opS.done, stars: g.opS.done ? document.querySelectorAll('#over-stats p.gold').length : 0, took: rep.hitsTaken, share: g.goalShare(), gen: g.opS.gen ? Math.max(0, g.opS.gen.hp / g.opS.gen.max) : undefined, hpLeft: Math.max(0, g.p.hp / g.stats.maxHp), killer: g.opS.done ? '' : g.p.hp > 0 ? 'the clock' : B.lastHit }),
            missions: m.data.missions.filter((x) => x.done).length,
            kinds: rep.killsByKind,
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
    /**
     * One wave by itself, with your health filled up all the time, to measure something in it (tests/measure.mjs).
     * `secs`: it never runs dry and stops after that long; without, it ends when it is cleared. `cast` / `boss`: who
     * comes. `target`: nobody but this boss, who never loses health. `mortal`: health runs out like it does in a run.
     * `net`, `cash`, `xp` of the result: health lost less what healed you, in full bars, and what the wave brought in.
     */
    trial({ guns, perks, wave, map, seed, secs, cast, boss, target, mortal }) {
      s = (seed * 2654435761) >>> 0;
      const g = window.game;
      const m = window.metaMod.data;
      const { WEAPONS, PERKS } = window.dataMod;
      g.sfx.play = g.sfx.loop = g.sfx.setMusic = g.sfx.unlock = () => {};
      // Somebody who has met everyone.
      [m.totals.runs, m.tutorial, m.best] = [9, 99, 60];
      g.configure('endless');
      g.setMap(map);
      g.newRun();
      g.weapons = guns.map(([id, level]) => Object.assign(g.makeWeapon(WEAPONS.find((w) => w.id === id)), { level }));
      g.wi = 0;
      for (const [id, n] of perks) for (let i = 0; i < n; i++) g.pickPerk(PERKS.find((p) => p.id === id));
      g.levelsQueued = 0;
      window.ui.show(null);
      g.wave = wave - 1;
      g.state = 'between';
      g.casts.set(wave, cast ? window.castById(cast, wave) : null);
      if (boss) g.bosses.set(wave, boss);
      g.planner.next = () => '';
      g.startWave();
      g.entrance = null;
      g.drop.phase = 'done';
      for (const w of g.weapons) w.ammo = g.weaponMag(w);
      B.fresh();
      B.waveStart = { wave, t: 0, dmg: 0, minHp: 1, quiet: 0, lv: 0, peak: 0, sum: 0, alive: 0, off: 0, kills: 0, live: 0, slow: 0, shouts: 0, loot: 0, chase: 0 };
      let [t, dealt, hurt, worst, down, crowd, net, xp] = [0, 0, 0, 0, 0, 0, 0, 0];
      const purse = g.cash;
      const last = [];
      const by = {};
      const damage = (g.__damage ??= g.damageZombie);
      g.damageZombie = function (z, ...a) {
        const hp = Math.max(0, z.hp);
        damage.call(this, z, ...a);
        if (t > 3) dealt += hp - Math.max(0, z.hp);
      };
      const hurtMe = (g.__hurtMe ??= g.hurtPlayer);
      g.hurtPlayer = function (n, from, who, knock, cause) {
        const hp = this.p.hp;
        hurtMe.call(this, n, from, who ?? this.p, knock, cause);
        const lost = hp - this.p.hp;
        if (lost <= 0) return;
        const kind = from?.def?.kind ?? cause ?? 'other';
        by[kind] = (by[kind] ?? 0) + lost;
        B.lastHit = kind;
        B.hitNow += lost;
      };
      const it = target && ((g.zombies = []), g.spawnZombie(target, 1500, 800));
      for (; secs ? t < secs : t < 240 && g.state === 'playing' && g.clearT < 0; t += DT) {
        if (secs) {
          // Nothing but the gun, and no end to them.
          g.barrels = [];
          g.grenadeCount = 0;
          g.toSpawn = it ? 1 : 99;
          if (g.state !== 'playing') g.state = 'playing';
        }
        if (it) {
          for (const z of g.zombies) if (z !== it) z.dead = true;
          it.hp = it.maxHp;
          g.spawnT = 9;
        }
        g.xp = 0;
        g.levelsQueued = 0;
        g.powers = [];
        // Not quite full, or nothing could heal.
        const hp = mortal ? g.p.hp : (g.p.hp = g.stats.maxHp - 5);
        B.step();
        xp += g.levelsQueued ? 0 : g.xp;
        net += (hp - g.p.hp) / g.stats.maxHp;
        const lost = Math.max(0, hp - g.p.hp);
        hurt += lost;
        last.push([t, lost]);
        while (last[0][0] < t - 5) last.shift();
        worst = Math.max(worst, last.reduce((n, x) => n + x[1], 0));
        crowd += g.zombies.length * DT;
        if (!down && t > 3 && !g.zombies.some((z) => window.bossKinds.has(z.def.kind) && !z.dead)) down = t;
        if (window.ui.open) window.ui.show(null);
      }
      return { t, dealt: dealt / Math.max(1, t - 3), hurt, worst, down: down || t, crowd: crowd / t, net, xp, cash: g.cash - purse, by, died: g.p.hp <= 0 ? B.lastHit : '' };
    },
  });
  for (const k of ['begin', 'play', 'answer', 'spend', 'trial']) B[k] = seeded(B[k]);
}
