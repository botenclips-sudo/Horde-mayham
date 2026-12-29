/**
 * Swarm bosses as rigs: each boss is a set of separate HD parts rendered in Blender
 * (art/swarm/build_rig.py) that are put back together and animated here.
 *
 *  - Legs are two pieces (femur, tibia) solved with 2-bone IK onto feet that stay planted on the
 *    floor and step in alternating groups, so a boss walks, turns and charges without sliding.
 *  - Scythes, claws, mandibles, wings, tendrils and abdomens sit on damped springs: they breathe
 *    and sway when idle, wind up during telegraphs, snap through a strike and overshoot back.
 *  - Bullets hit a part: that part flashes, kicks away from the shot, and the game sprays sparks
 *    (chitin) or goo (soft parts) from it.
 *
 * Only the right-hand copy of a mirrored limb is rendered; the left one is drawn flipped.
 */
import { apply, clamp, I, type M, mul, under, wrap } from './affine';
import { bake, type Recipe, unbake } from './bakery';
import { drawFiltered } from './filter';
import { picture, RUN, type Stage } from './load';
import { RIG_META, RigPart } from './rigMeta';
import { Tint, TINTS } from './zombieArt';
import { rimmed } from './swarmArt';
import { insideOf, paintWounds, woundsReady } from './wounds';

const urls = import.meta.glob('./assets/rig/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const MIRROR: M = [1, 0, 0, -1, 0, 0];
const MIRRORED = /^(femur|tibia|upper|fore|finger|mand|stalk|strap)/;
/** Draw order inside a layer (lower first). */
const PRIO: Record<string, number> = { body: 0, abdomen: 1, shell: 2, elytraL: 2, elytraR: 2, brain: 2, bigeye: 3, wingL: 3, wingR: 3, mand: 0, head: 1, stalk: 2 };

/** Where goo and sparks come from, per boss. */
export const RIG_GOO: Record<string, string> = {
  boss: '#c8ff5a', juggernaut: '#ffb050', brood: '#ffd060', reaper: '#c8a0ff', sludge: '#c8ff3a', titan: '#bfe8ff', zero: '#ff6ad8',
};

// ------------------------------------------------------------------ assets
interface Atlas {
  img: HTMLImageElement;
  ready: boolean;
  glow?: HTMLImageElement;
  glowReady: boolean;
  cache: Map<string, HTMLCanvasElement>;
}
const atlases = new Map<string, Atlas>();

export function hasRig(kind: string) {
  return !!RIG_META[kind] && !!urls[`./assets/rig/${kind}.webp`];
}

export function loadRig(kind: string, stage: Stage = RUN): Atlas | null {
  const known = atlases.get(kind);
  if (known) return known;
  if (!hasRig(kind)) return null;
  const a: Atlas = {
    ready: false,
    glowReady: false,
    cache: new Map(),
    img: picture(urls[`./assets/rig/${kind}.webp`], stage, () => {
      a.ready = true;
      if (wanted.has(kind)) wantRig(kind);
    }),
  };
  const glow = RIG_META[kind].glow && urls[`./assets/rig/${kind}_glow.webp`];
  if (glow) a.glow = picture(glow, stage, () => (a.glowReady = true));
  atlases.set(kind, a);
  return a;
}

/** Throws all finished parts out, so they are made again the way they have to look now. */
export function repaintRigs() {
  for (const [kind, a] of atlases) {
    a.cache.clear();
    unbake(`rig ${kind}`);
  }
}

const wanted = new Set<string>();

/** This boss comes next: gets its parts ready in quiet moments, and forgets the parts of every boss not in `keep`. */
export function wantRig(kind: string, keep: string[] = [kind]) {
  for (const [k, a] of atlases) {
    if (k === kind || keep.includes(k) || !a.cache.size) continue;
    a.cache.clear();
    unbake(`rig ${k}`);
  }
  const a = loadRig(kind);
  if (!a) return;
  if (!a.ready) return void wanted.add(kind);
  wanted.delete(kind);
  bake(`rig ${kind}`, () => everyPart(kind, a));
}

function* everyPart(kind: string, a: Atlas): Recipe {
  const parts = Object.entries(RIG_META[kind].parts);
  for (const [name, p] of parts) yield partCanvas(kind, a, name, p, Tint.None, 0);
  for (const [name, p] of parts) yield partCanvas(kind, a, name, p, Tint.Hit, 0);
  for (const hurt of [1, 2]) for (const [name, p] of parts) yield partCanvas(kind, a, name, p, Tint.None, hurt);
  for (const level of [1, 2]) for (const [name, p] of parts) if (p.w) yield crackCanvas(kind, a, name, p, level);
}

/**
 * Light breaking out of the shell: jagged cracks that run from the wounds of a part and stop at its edge. Half
 * the size of the part, like the glow. Level 2 has more and longer ones.
 */
function crackCanvas(kind: string, a: Atlas, name: string, p: RigPart, level: number): HTMLCanvasElement {
  const key = `${name}|cracks|${level}`;
  const known = a.cache.get(key);
  if (known) return known;
  const [ax, ay, aw, ah] = p.a;
  const c = canvas(aw / 2, ah / 2);
  const g = c.getContext('2d')!;
  let seed = name.length * 7919 + name.charCodeAt(0) * 104729;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cracks = new Path2D();
  const spots = p.w!.slice(0, level === 1 ? Math.max(1, Math.round(p.w!.length * 0.4)) : undefined);
  for (const [wx, wy, size] of spots) {
    const turn = rnd() * Math.PI * 2;
    const n = 2 + level;
    for (let i = 0; i < n; i++) {
      // One run from the rim of the wound outward: wide at its start, a hair at its tip.
      let dir = turn + ((i + rnd() * 0.5) / n) * Math.PI * 2;
      const at = [[wx / 2 + Math.cos(dir) * size * 0.15, wy / 2 + Math.sin(dir) * size * 0.15]];
      const steps = 4 + level;
      for (let k = 0; k < steps; k++) {
        dir += (rnd() - 0.5) * 1.5;
        const step = size * (0.05 + 0.07 * rnd());
        at.push([at[k][0] + Math.cos(dir) * step, at[k][1] + Math.sin(dir) * step]);
      }
      const half = (k: number) => size * 0.017 * (1 - k / steps);
      const side = (k: number, w: number) => {
        const [x0, y0] = at[Math.max(0, k - 1)];
        const [x1, y1] = at[Math.min(steps, k + 1)];
        const l = Math.hypot(x1 - x0, y1 - y0) || 1;
        return [at[k][0] - ((y1 - y0) / l) * w, at[k][1] + ((x1 - x0) / l) * w] as const;
      };
      cracks.moveTo(...side(0, half(0)));
      for (let k = 1; k <= steps; k++) cracks.lineTo(...side(k, half(k)));
      for (let k = steps; k >= 0; k--) cracks.lineTo(...side(k, -half(k)));
      cracks.closePath();
    }
  }
  g.fillStyle = '#fff2dc';
  g.shadowColor = insideOf(kind);
  for (const blur of [14, 5]) {
    g.shadowBlur = blur;
    g.fill(cracks);
  }
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(a.img, ax, ay, aw, ah, 0, 0, c.width, c.height);
  a.cache.set(key, c);
  return c;
}

/** True once the boss's parts are loaded (until then the game draws the fallback art). */
export function rigReady(kind: string) {
  return !!loadRig(kind)?.ready;
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c;
}

const LIFT = 'brightness(1.04) saturate(1.06)';
function partCanvas(kind: string, a: Atlas, name: string, p: RigPart, tint: Tint, hurt: number): HTMLCanvasElement {
  const h = tint === Tint.None && p.w && woundsReady() ? hurt : 0;
  const key = `${name}|${tint}|${h}`;
  const hit = a.cache.get(key);
  if (hit) return hit;
  let out: HTMLCanvasElement;
  if (tint !== Tint.None || h > 0) {
    const base = partCanvas(kind, a, name, p, Tint.None, 0);
    out = canvas(base.width, base.height);
    const g = out.getContext('2d')!;
    g.drawImage(base, 0, 0);
    if (tint === Tint.Hit) {
      // Flares up but keeps its shape: on something this big a plain white tint is one blank blob.
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.6;
      g.drawImage(base, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = 0.14;
      g.fillStyle = '#fff1d8';
      g.fillRect(0, 0, out.width, out.height);
    } else if (tint !== Tint.None) {
      const [color, alpha] = TINTS[tint];
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = alpha;
      g.fillStyle = color;
      g.fillRect(0, 0, out.width, out.height);
    } else paintWounds(out, kind, name.length * 13 + name.charCodeAt(name.length - 1), p.w!, h);
  } else {
    const [ax, ay, aw, ah] = p.a;
    const src = canvas(aw, ah);
    src.getContext('2d', { willReadFrequently: true })!.drawImage(a.img, ax, ay, aw, ah, 0, 0, aw, ah);
    const rim = rimmed(src, undefined, undefined, 0.45);
    out = canvas(aw, ah);
    const g = out.getContext('2d')!;
    drawFiltered(g, LIFT, rim, 0, 0);
  }
  a.cache.set(key, out);
  return out;
}

// ------------------------------------------------------------------ rig instances
interface Inst {
  id: string;
  part: string;
  p: RigPart;
  side: 1 | -1;
  parent: number; // index into insts, -1 = root
  piv: [number, number];
  /** Tendril chains: which tendril and which segment. */
  chain?: number;
  seg?: number;
  leg?: number; // leg pair index
  sortKey: number;
}

interface Skeleton {
  insts: Inst[];
  draw: number[]; // indices in draw order
  legs: { pair: number; side: 1 | -1; femur: number; tibia: number; hip: [number, number]; knee: [number, number]; foot: [number, number]; L1: number; L2: number; bend: number }[];
}

const skeletons = new Map<string, Skeleton>();
const TENDRILS = 9;

function skeleton(kind: string): Skeleton {
  let sk = skeletons.get(kind);
  if (sk) return sk;
  const def = RIG_META[kind];
  const insts: Inst[] = [];
  const idx = new Map<string, number>();
  const add = (part: string, side: 1 | -1, chain?: number) => {
    const p = def.parts[part];
    const suffix = (side < 0 ? '_L' : '') + (chain !== undefined ? `#${chain}` : '');
    const id = part + suffix;
    let parent = -1;
    if (p.par && def.parts[p.par]) {
      const pm = MIRRORED.test(p.par);
      const pid = p.par + (pm && side < 0 ? '_L' : '') + (chain !== undefined && p.par.startsWith('tend') ? `#${chain}` : '');
      parent = idx.get(pid) ?? -1;
    }
    const seg = part.startsWith('tend') ? Number(part.slice(4)) : undefined;
    const leg = /^(femur|tibia)\d/.test(part) ? Number(part.slice(5)) : undefined;
    const prio = PRIO[part.replace(/\d+$/, '')] ?? PRIO[part] ?? 1;
    insts.push({ id, part, p, side, parent, piv: [p.p[0], p.p[1] * side], chain, seg, leg, sortKey: p.l * 100 + prio * 10 + (seg ?? 0) });
    idx.set(id, insts.length - 1);
  };
  // Parents always come before children in def.order (build order), except tendrils (body last).
  const order = [...def.order].sort((a, b) => (a === 'body' ? -1 : b === 'body' ? 1 : 0));
  for (const part of order) {
    if (part.startsWith('tend')) {
      for (let c = 0; c < TENDRILS; c++) add(part, 1, c);
    } else if (MIRRORED.test(part)) {
      add(part, 1);
      add(part, -1);
    } else add(part, 1);
  }
  const legs: Skeleton['legs'] = [];
  for (const [j, pts] of Object.entries(def.joints)) {
    if (!j.startsWith('leg')) continue;
    const pair = Number(j.slice(3));
    for (const side of [1, -1] as const) {
      const [hip, knee, foot] = pts.map((q) => [q[0], q[1] * side] as [number, number]);
      const L1 = Math.hypot(knee[0] - hip[0], knee[1] - hip[1]);
      const L2 = Math.hypot(foot[0] - knee[0], foot[1] - knee[1]);
      const cr = (foot[0] - hip[0]) * (knee[1] - hip[1]) - (foot[1] - hip[1]) * (knee[0] - hip[0]);
      legs.push({
        pair, side, hip, knee, foot, L1, L2, bend: cr >= 0 ? 1 : -1,
        femur: idx.get(`femur${pair}${side < 0 ? '_L' : ''}`)!,
        tibia: idx.get(`tibia${pair}${side < 0 ? '_L' : ''}`)!,
      });
    }
  }
  const draw = insts.map((_, i) => i).sort((a, b) => insts[a].sortKey - insts[b].sortKey);
  sk = { insts, draw, legs };
  skeletons.set(kind, sk);
  return sk;
}

// ------------------------------------------------------------------ per-boss state
interface Spring {
  v: number; // value
  dv: number;
}
const spring = (): Spring => ({ v: 0, dv: 0 });
function step(s: Spring, target: number, k: number, damp: number, dt: number) {
  s.dv += (k * (target - s.v) - damp * Math.sqrt(k) * 2 * s.dv) * dt;
  s.v += s.dv * dt;
}

interface Foot {
  x: number;
  y: number;
  sx: number;
  sy: number;
  t: number; // 0..1 while stepping, -1 planted
  lift: number;
}

export interface RigInput {
  /** Telegraphing an attack (limbs pull back, red blink in the game). */
  windup: boolean;
  /** Charging / dashing. */
  charge: boolean;
  /** Out of breath: it stands there with its wing cases wide open. */
  spent?: boolean;
  /** Timers that reset when the boss strikes (melee, sweeps, spits, throws, tendrils). */
  strikes: number[];
  /** Timers that reset when the boss "pumps" (lays eggs, summons, fires a mortar). */
  pumps: number[];
  /** Player angle relative to the boss's facing. */
  look: number;
  /** Patient Zero: evolution phase. */
  phase?: number;
}

export interface RigState {
  kind: string;
  last: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: number;
  t: number;
  feet: Foot[];
  ang: Spring[];
  ox: Spring[];
  oy: Spring[];
  sc: Spring[];
  flash: number[];
  world: M[]; // last pose (body space, R units), for the glow pass and hit tests
  wind: Spring;
  strikeT: number;
  strikeSide: number;
  pumpT: number;
  prevWind: boolean;
  prevStrikes: number[];
  prevPumps: number[];
  fxT: number;
  init: boolean;
  /** Patient Zero: seconds since it tore the harness off (below 0 = still on). */
  loose: number;
}

export function newRig(kind: string): RigState {
  const n = skeleton(kind).insts.length;
  const mk = () => Array.from({ length: n }, spring);
  return {
    kind, last: -1, x: 0, y: 0, vx: 0, vy: 0, face: 0, t: Math.random() * 10,
    feet: skeleton(kind).legs.map(() => ({ x: 0, y: 0, sx: 0, sy: 0, t: -1, lift: 0 })),
    ang: mk(), ox: mk(), oy: mk(), sc: mk(), flash: Array(n).fill(0), world: Array(n).fill(I),
    wind: spring(), strikeT: 9, strikeSide: 0, pumpT: 9, prevWind: false, prevStrikes: [], prevPumps: [], fxT: 0, init: false, loose: -1,
  };
}

/** Strike envelope: a fast snap (0.07s) then a slower recovery. */
const strikeEnv = (t: number) => (t < 0.07 ? t / 0.07 : Math.max(0, 1 - (t - 0.07) / 0.38));
const pumpEnv = (t: number) => (t < 0.12 ? t / 0.12 : Math.max(0, 1 - (t - 0.12) / 0.5));

/**
 * Advances the rig: world position z (x, y), facing, radius-scaled size S (world units per R).
 * Called once per drawn frame.
 */
export function updateRig(st: RigState, x: number, y: number, face: number, S: number, clock: number, inp: RigInput) {
  const sk = skeleton(st.kind);
  const dt = st.last < 0 ? 0 : clamp(clock - st.last, 0, 0.05);
  st.last = clock;
  st.t += dt;
  // Smooth velocity and turning (the AI snaps its facing; a 3-ton crab shouldn't).
  if (!st.init) {
    st.x = x;
    st.y = y;
    st.face = face;
  }
  if (dt > 0) {
    const ivx = (x - st.x) / dt;
    const ivy = (y - st.y) / dt;
    const k = 1 - Math.exp(-dt * 10);
    st.vx += (clamp(ivx, -1500, 1500) - st.vx) * k;
    st.vy += (clamp(ivy, -1500, 1500) - st.vy) * k;
  }
  st.x = x;
  st.y = y;
  const turn = wrap(face - st.face);
  st.face = wrap(st.face + turn * (1 - Math.exp(-dt * (inp.charge ? 14 : 7))));
  const fc = Math.cos(st.face);
  const fs = Math.sin(st.face);
  const toWorld = (bx: number, by: number): [number, number] => [x + (bx * fc - by * fs) * S, y + (bx * fs + by * fc) * S];
  const toBody = (wx: number, wy: number): [number, number] => {
    const dx = (wx - x) / S;
    const dy = (wy - y) / S;
    return [dx * fc + dy * fs, -dx * fs + dy * fc];
  };
  const speed = Math.hypot(st.vx, st.vy);

  // Attack events.
  if (inp.windup && !st.prevWind) st.strikeT = 9;
  if (!inp.windup && st.prevWind) {
    st.strikeT = 0;
    st.strikeSide = 0;
  }
  st.prevWind = inp.windup;
  inp.strikes.forEach((v, i) => {
    const p = st.prevStrikes[i];
    if (st.init && p !== undefined && v > p + 0.15) {
      st.strikeT = 0;
      st.strikeSide = Math.random() < 0.5 ? -1 : 1;
    }
    st.prevStrikes[i] = v;
  });
  inp.pumps.forEach((v, i) => {
    const p = st.prevPumps[i];
    if (st.init && p !== undefined && v > p + 0.5) st.pumpT = 0;
    st.prevPumps[i] = v;
  });
  st.strikeT += dt;
  st.pumpT += dt;
  // Met in a later form (a second screen joining late): the harness is long gone.
  if ((inp.phase ?? 1) > 1) st.loose = st.loose < 0 ? (st.init ? 0 : BURST + 1) : st.loose + dt;
  step(st.wind, inp.windup ? 1 : 0, 60, 0.9, dt);
  const W = st.wind.v;
  const SE = strikeEnv(st.strikeT);
  const PE = pumpEnv(st.pumpT);

  // ---- feet: planted in the world, stepping in two alternating groups
  const thresh = inp.charge ? 0.2 : 0.3;
  const dur = clamp((0.9 * thresh * S) / Math.max(speed, 1), 0.09, 0.28);
  const lead = dur * 0.6;
  const stepping = [false, false];
  sk.legs.forEach((lg, i) => {
    if (st.feet[i].t >= 0) stepping[(lg.pair + (lg.side > 0 ? 0 : 1)) % 2] = true;
  });
  const reach = (lg: Skeleton['legs'][number]) => {
    // Brood rears its front legs up to stab; everyone else keeps feet at rest spread.
    if (st.kind === 'brood' && lg.pair === 0 && (W > 0.05 || SE > 0)) {
      const up = Math.max(W, SE);
      return [lg.foot[0] + 0.55 * up, lg.foot[1] * (1 - 0.45 * up)] as [number, number];
    }
    return lg.foot;
  };
  sk.legs.forEach((lg, i) => {
    const f = st.feet[i];
    const [hx, hy] = reach(lg);
    let [wx, wy] = toWorld(hx, hy);
    wx += st.vx * lead;
    wy += st.vy * lead;
    if (!st.init || Math.hypot(f.x - wx, f.y - wy) > 1.8 * S) {
      f.x = wx;
      f.y = wy;
      f.t = -1;
    }
    const group = (lg.pair + (lg.side > 0 ? 0 : 1)) % 2;
    const d = Math.hypot(f.x - wx, f.y - wy);
    const rearing = st.kind === 'brood' && lg.pair === 0 && (W > 0.05 || SE > 0);
    if (f.t < 0 && (rearing ? d > 0.02 * S : (d > thresh * S && !stepping[1 - group]) || d > thresh * 2.2 * S)) {
      f.t = 0;
      f.sx = f.x;
      f.sy = f.y;
      stepping[group] = true;
    }
    if (f.t >= 0) {
      f.t += dt / (rearing ? 0.12 : dur);
      const u = Math.min(1, f.t);
      const e = u * u * (3 - 2 * u);
      f.x = f.sx + (wx - f.sx) * e;
      f.y = f.sy + (wy - f.sy) * e;
      f.lift = Math.sin(u * Math.PI);
      if (u >= 1) {
        f.t = -1;
        f.lift = 0;
      }
    }
    if (rearing) f.lift = Math.max(f.lift, 0.7 * Math.max(W, SE));
  });
  if (!st.init) sk.insts.forEach((ins, i) => ins.part === 'bigeye' && (inp.phase ?? 1) < 3 && (st.sc[i].v = -1));
  st.init = true;

  // ---- springs: every instance gets a target angle / offset / scale
  const t = st.t;
  const gaitW = speed > 5 ? 1 : 0;
  sk.insts.forEach((ins, i) => {
    const part = ins.part;
    const sd = ins.side;
    let ta = 0;
    let tx = 0;
    let ty = 0;
    let ts = 0;
    let k = 160;
    let damp = 0.55;
    if (part === 'body') {
      ts = 0.015 * Math.sin(t * 1.7) + (st.kind === 'juggernaut' ? -0.06 * SE : 0) + (inp.spent ? 0.035 * Math.sin(t * 9) : 0);
      tx = -0.07 * W + 0.14 * SE + (inp.charge ? 0.05 : 0);
      ta = 0.04 * Math.sin(t * 5.2) * gaitW * 0.5;
      if (st.kind === 'sludge') {
        ts = 0.05 * Math.sin(t * 4) * (0.4 + gaitW) + 0.1 * PE;
        tx += 0.06 * Math.sin(t * 4) * gaitW;
      }
    } else if (part === 'abdomen') {
      ta = 0.07 * Math.sin(t * 2.1) + (st.kind === 'brood' ? 0.05 * Math.sin(t * 3.3) : 0);
      ts = 0.03 * Math.sin(t * 2.6) + 0.12 * PE;
      k = 60;
    } else if (part === 'shell') {
      ta = 0.06 * Math.sin(t * 2.8) * (0.5 + gaitW);
      ts = 0.15 * PE;
      tx = -0.06 * PE;
      k = 90;
      damp = 0.3;
    } else if (part === 'brain') {
      ts = 0.04 * Math.sin(t * 3.1) + 0.06 * W * Math.sin(t * 25) + 0.08 * PE + ((inp.phase ?? 1) >= 3 ? 0.05 : 0);
      k = 220;
    } else if (part === 'strap') {
      // Strains with every breath of the brain, then both halves fly apart.
      ts = 0.02 * Math.sin(t * 3.1) + 0.03 * W * Math.sin(t * 25);
    } else if (part === 'bigeye') {
      ts = (inp.phase ?? 1) >= 3 ? 0.05 * Math.sin(t * 2.2) + 0.12 * W : -1;
      ta = clamp(inp.look, -0.6, 0.6);
      k = 40;
    } else if (part.startsWith('elytra')) {
      // Wing cases flare open while it winds up and charges, buzzing, and hang wide open when it is out of breath.
      const open = inp.spent ? 1.7 + 0.12 * Math.sin(t * 9) : Math.max(W, inp.charge ? 0.75 : 0);
      ta = (part === 'elytraL' ? 1 : -1) * (open * 0.42 + (open > 0.1 && !inp.spent ? 0.04 * Math.sin(t * 60) : 0));
      k = 200;
    } else if (part.startsWith('wing')) {
      const sgn = part === 'wingL' ? 1 : -1;
      ta = sgn * (0.05 * Math.sin(t * 9) + 0.35 * W - 0.15 * SE + (inp.charge ? 0.1 * Math.sin(t * 40) : 0));
      k = 120;
    } else if (part === 'head') {
      ta = clamp(inp.look, -0.45, 0.45) * 0.7 + 0.05 * Math.sin(t * 1.3);
      tx = 0.1 * SE - 0.05 * W;
      if (st.kind === 'juggernaut') {
        ta = W > 0.2 ? 0.22 * Math.sin(t * 16) : ta * 0.4;
        tx = 0.12 * SE + (inp.charge ? 0.06 : 0);
        if (inp.spent) {
          ta = 0.1 * Math.sin(t * 3);
          tx = -0.05 + 0.03 * Math.sin(t * 9);
        }
      }
      k = 120;
    } else if (part === 'mand') {
      const open = clamp(0.12 + 0.08 * Math.sin(t * 5 + sd) + 0.8 * W + 0.9 * SE, 0, 1.2);
      ta = sd * (open * 0.55 - 0.15);
      k = 260;
    } else if (part === 'stalk') {
      ta = sd * (0.25 * Math.sin(t * 2.2 + sd * 1.3) + 0.2 * W);
      k = 70;
      damp = 0.35;
    } else if (part === 'upper' || part === 'fore') {
      const up = part === 'upper';
      const solo = st.strikeSide === 0 || st.strikeSide === sd ? 1 : 0.3;
      const se = SE * solo;
      const sway = 0.08 * Math.sin(t * 3 + (sd > 0 ? 0 : Math.PI)) * (0.4 + gaitW);
      if (st.kind === 'titan') {
        // Crab claws: raised wide and open, then slammed shut in front.
        ta = sd * (up ? sway + 0.45 * W - 0.4 * se : 0.35 * W - 0.55 * se);
      } else if (st.kind === 'reaper') {
        // Scythes: hauled far back, then a huge sweep across the front.
        ta = sd * (up ? sway + 0.95 * W - 0.85 * se : 0.1 * Math.sin(t * 2) + 1.0 * W - 0.9 * se);
      } else {
        ta = sd * (up ? sway + 0.7 * W - 0.6 * se : 0.1 * Math.sin(t * 2.3) + 0.85 * W - 0.75 * se);
      }
      if (inp.charge) ta += sd * (up ? -0.25 : -0.35);
      k = se > 0.01 ? 420 : 170;
      damp = 0.5;
    } else if (part.startsWith('finger')) {
      // finger0 opens towards +y (canvas), finger1 towards -y; mirrored side flips.
      const fs2 = part === 'finger0' ? 1 : -1;
      const open = 0.08 * Math.sin(t * 2.5) + 0.55 * W - 0.35 * SE;
      ta = sd * fs2 * open;
      k = 300;
    } else if (part.startsWith('tend')) {
      // Patient Zero's tendrils: a travelling wave down each chain; they spread on a windup and
      // lash forward on a strike.
      const c = ins.chain!;
      const j = ins.seg!;
      const n = (inp.phase ?? 1) >= 2 ? TENDRILS : 7;
      const live = c < n;
      if (j === 0) {
        const base = Math.PI * 0.6 + (c / Math.max(1, n - 1)) * Math.PI * 0.8;
        const front = base < Math.PI ? 1 : -1;
        ta = live ? base + front * (0.25 * W - 0.9 * SE) : Math.PI;
        k = 90;
      } else {
        const front = (Math.PI * 0.6 + (c / Math.max(1, n - 1)) * Math.PI * 0.8) < Math.PI ? 1 : -1;
        ta = (0.18 + 0.1 * j) * Math.sin(t * 3 + c * 2.1 - j * 0.9) * (1 - 0.6 * W) - front * 0.35 * SE;
        k = 120;
        damp = 0.4;
      }
      ts = live ? 0 : -1;
    }
    step(st.ang[i], ta, k, damp, dt);
    step(st.ox[i], tx, k, damp, dt);
    step(st.oy[i], ty, k, damp, dt);
    step(st.sc[i], ts, part === 'body' || part === 'brain' ? 220 : k, 0.5, dt);
    if (st.flash[i] > 0) st.flash[i] -= dt;
  });

  // ---- pose: forward kinematics, legs by IK
  const legAng = new Map<number, number>();
  const legLift = new Map<number, number>();
  sk.legs.forEach((lg, i) => {
    const f = st.feet[i];
    const [fx, fy] = toBody(f.x, f.y);
    const dx = fx - lg.hip[0];
    const dy = fy - lg.hip[1];
    const dist = clamp(Math.hypot(dx, dy), Math.abs(lg.L1 - lg.L2) + 0.02, (lg.L1 + lg.L2) * 0.995);
    const a0 = Math.atan2(dy, dx);
    const ca = clamp((lg.L1 * lg.L1 + dist * dist - lg.L2 * lg.L2) / (2 * lg.L1 * dist), -1, 1);
    const ka = a0 + lg.bend * Math.acos(ca);
    const kx = lg.hip[0] + Math.cos(ka) * lg.L1;
    const ky = lg.hip[1] + Math.sin(ka) * lg.L1;
    const fem = ka - Math.atan2(lg.knee[1] - lg.hip[1], lg.knee[0] - lg.hip[0]);
    const tibAbs = Math.atan2(fy - ky, fx - kx) - Math.atan2(lg.foot[1] - lg.knee[1], lg.foot[0] - lg.knee[0]);
    legAng.set(lg.femur, wrap(fem));
    legAng.set(lg.tibia, wrap(tibAbs - fem));
    legLift.set(lg.femur, f.lift * 0.06);
    legLift.set(lg.tibia, f.lift * 0.1);
  });

  const world = st.world;
  for (let i = 0; i < sk.insts.length; i++) {
    const ins = sk.insts[i];
    const par = ins.parent >= 0 ? world[ins.parent] : I;
    let a = st.ang[i].v;
    let s = 1 + st.sc[i].v;
    const la = legAng.get(i);
    if (la !== undefined) {
      a = la + st.ang[i].v * 0.5;
      s = 1 + (legLift.get(i) ?? 0);
    }
    const [px, py] = ins.piv;
    let L: M;
    if (ins.part === 'strap' && st.loose > 0) {
      a += ins.side * st.loose * 3.4;
      s += st.loose * 0.5;
      st.oy[i].v = ins.side * (1 - Math.exp(-st.loose * 4)) * 1.5;
      st.ox[i].v = -0.5 * st.loose;
    }
    if (ins.seg === 0) {
      // Tendril root: orbit the chain around the body, then wave about its own root.
      L = [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0];
      L = mul(L, [s, 0, 0, s, st.ox[i].v, st.oy[i].v]);
    } else {
      const c = Math.cos(a) * s;
      const sn = Math.sin(a) * s;
      // T(o) T(p) R S T(-p)
      L = [c, sn, -sn, c, px - (c * px - sn * py) + st.ox[i].v, py - (sn * px + c * py) + st.oy[i].v];
    }
    world[i] = mul(par, L);
  }
}

/** How long the pieces of the harness fly. */
const BURST = 0.7;

/** Parts that are not there (yet, or any more): unused tendrils, the torn-off harness, the eye of the last form. */
const gone = (st: RigState, ins: Inst, i: number) => (ins.seg !== undefined && st.sc[i].v < -0.5) || (ins.part === 'strap' && st.loose > BURST) || (ins.part === 'bigeye' && st.sc[i].v < -0.95);

/** Draws the rig at the boss's position. Returns false if the parts aren't loaded yet. */
export function drawRig(ctx: CanvasRenderingContext2D, st: RigState, S: number, tint: Tint, hurt: number, only?: Set<number>): boolean {
  const a = loadRig(st.kind);
  if (!a || !a.ready) return false;
  const sk = skeleton(st.kind);
  const alpha = ctx.globalAlpha;
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(st.face);
  ctx.scale(S, S);
  for (const i of sk.draw) {
    const ins = sk.insts[i];
    if ((only && !only.has(i)) || gone(st, ins, i)) continue;
    const p = ins.p;
    const tn = st.flash[i] > 0 ? Tint.Hit : tint;
    const img = partCanvas(st.kind, a, ins.part, p, tn, hurt);
    const m = ins.side < 0 ? mul(st.world[i], MIRROR) : st.world[i];
    ctx.globalAlpha = alpha * (ins.part === 'strap' && st.loose > 0 ? Math.min(1, (1 - st.loose / BURST) * 3) : 1);
    under(ctx, m, () => ctx.drawImage(img, p.r[0], p.r[1], p.r[2], p.r[3]));
  }
  ctx.restore();
  return true;
}

/** The glow of one boss is put together on this first, so a part can hide what glows underneath it. */
const PAD = 360;
const pads = new Map<number, CanvasRenderingContext2D>();
/** How far the parts of each boss reach from its middle (R units), limbs stretched out. */
const reaches = new Map<string, number>();

function reachOf(kind: string) {
  let far = reaches.get(kind);
  if (far === undefined) {
    far = 1;
    for (const { r } of Object.values(RIG_META[kind].parts)) for (const x of [r[0], r[0] + r[2]]) for (const y of [r[1], r[1] + r[3]]) far = Math.max(far, Math.hypot(x, y));
    reaches.set(kind, (far *= 1.12));
  }
  return far;
}

/** Pixels across the shape of a boss's shadow: soft, but its legs can be told apart. */
const SHADE = 112;

/** The shape of its shadow, all limbs where they are now, looking right: a picture and how wide it is in R units. */
export function rigShade(st: RigState): [pic: HTMLCanvasElement, wide: number] | null {
  const a = loadRig(st.kind);
  if (!a?.ready) return null;
  const sk = skeleton(st.kind);
  const far = reachOf(st.kind);
  const k = SHADE / 2 / far;
  let g = pads.get(SHADE);
  if (!g) pads.set(SHADE, (g = canvas(SHADE, SHADE).getContext('2d')!));
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, SHADE, SHADE);
  for (const i of sk.draw) {
    const ins = sk.insts[i];
    if (gone(st, ins, i)) continue;
    const p = ins.p;
    const m = ins.side < 0 ? mul(st.world[i], MIRROR) : st.world[i];
    g.setTransform(m[0] * k, m[1] * k, m[2] * k, m[3] * k, m[4] * k + SHADE / 2, m[5] * k + SHADE / 2);
    g.drawImage(partCanvas(st.kind, a, ins.part, p, Tint.None, 0), p.r[0], p.r[1], p.r[2], p.r[3]);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#000';
  g.fillRect(0, 0, SHADE, SHADE);
  g.globalCompositeOperation = 'source-over';
  return [g.canvas, far * 2];
}

/**
 * What shines by itself (eggs, eyes, ice, weak spots), drawn after the darkness. heat = how much brighter than
 * normal (0 to 1). cracks = light that breaks out of a wounded shell: how bad (1 or 2), and how bright now.
 */
export function drawRigGlow(ctx: CanvasRenderingContext2D, st: RigState, S: number, heat = 0, cracks?: { level: number; alpha: number }, only?: Set<number>) {
  const a = loadRig(st.kind);
  if (!a || !a.ready || !a.glow || !a.glowReady) return;
  const sk = skeleton(st.kind);
  const far = reachOf(st.kind);
  // Glow may be soft, thin cracks may not.
  const size = cracks ? PAD * 2 : PAD;
  const k = size / 2 / far;
  let g = pads.get(size);
  if (!g) pads.set(size, (g = canvas(size, size).getContext('2d')!));
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, size, size);
  for (const i of sk.draw) {
    const ins = sk.insts[i];
    if ((only && !only.has(i)) || gone(st, ins, i)) continue;
    const p = ins.p;
    const m = ins.side < 0 ? mul(st.world[i], MIRROR) : st.world[i];
    g.setTransform(m[0] * k, m[1] * k, m[2] * k, m[3] * k, m[4] * k + size / 2, m[5] * k + size / 2);
    // The big eye has a pupil to look at you with: its own light would wash it out.
    if (ins.part === 'bigeye') g.globalAlpha = 0.35;
    g.drawImage(a.glow, p.a[0] / 2, p.a[1] / 2, p.a[2] / 2, p.a[3] / 2, p.r[0], p.r[1], p.r[2], p.r[3]);
    g.globalAlpha = 1;
    if (!cracks || !p.w) continue;
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = cracks.alpha;
    g.drawImage(crackCanvas(st.kind, a, ins.part, p, cracks.level), p.r[0], p.r[1], p.r[2], p.r[3]);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(st.face);
  ctx.drawImage(g.canvas, -far * S, -far * S, far * 2 * S, far * 2 * S);
  if (heat > 0) {
    ctx.globalAlpha *= heat;
    ctx.drawImage(g.canvas, -far * S, -far * S, far * 2 * S, far * 2 * S);
  }
  ctx.restore();
}

/**
 * The boss taken apart: every limb with whatever hangs off it, the body last. `at` is the limb's middle in
 * the world.
 */
export function rigLimbs(st: RigState, S: number): { ids: Set<number>; at: [number, number]; body: boolean }[] {
  const sk = skeleton(st.kind);
  const core = sk.insts.findIndex((n) => n.part === 'body');
  const top = (i: number): number => {
    const up = sk.insts[i].parent;
    return i === core || up < 0 || up === core ? i : top(up);
  };
  const limbs = new Map<number, Set<number>>();
  sk.insts.forEach((ins, i) => {
    if (gone(st, ins, i)) return;
    const t = top(i);
    if (!limbs.has(t)) limbs.set(t, new Set());
    limbs.get(t)!.add(i);
  });
  const c = Math.cos(st.face);
  const s = Math.sin(st.face);
  return [...limbs]
    .map(([t, ids]) => {
      let x = 0;
      let y = 0;
      for (const i of ids) {
        const { r } = sk.insts[i].p;
        const my = r[1] + r[3] / 2;
        const [bx, by] = apply(st.world[i], r[0] + r[2] / 2, sk.insts[i].side < 0 ? -my : my);
        x += bx / ids.size;
        y += by / ids.size;
      }
      return { ids, at: [st.x + (x * c - y * s) * S, st.y + (x * s + y * c) * S] as [number, number], body: t === core };
    })
    .sort((a, b) => +a.body - +b.body);
}

/** Where the eyes are now (world), following the head. */
export function rigEyes(st: RigState, S: number): [number, number, number] | null {
  const sk = skeleton(st.kind);
  const def = RIG_META[st.kind];
  const h = sk.insts.findIndex((n) => n.part === 'head');
  const j = def.joints.head;
  if (h < 0 || !j) return null;
  const [cx, cy] = j[1];
  const [bx, by] = apply(st.world[h], cx + 0.12, cy);
  const fc = Math.cos(st.face);
  const fs = Math.sin(st.face);
  return [st.x + (bx * fc - by * fs) * S, st.y + (bx * fs + by * fc) * S, st.face + Math.atan2(st.world[h][1], st.world[h][0])];
}

/**
 * A bullet (travelling at `angle`) hit the boss: find the part it struck, flash it and kick it
 * away from the shot. Returns the world hit point and whether the part is hard chitin.
 */
export function hitRig(st: RigState, S: number, angle: number, dmg: number): { x: number; y: number; hard: boolean; part: string } | null {
  if (!st.init) return null;
  const sk = skeleton(st.kind);
  const fc = Math.cos(st.face);
  const fs = Math.sin(st.face);
  // Body-space direction of the shot, and where it came in (the near edge, jittered a bit).
  const ba = angle - st.face;
  const dx = Math.cos(ba);
  const dy = Math.sin(ba);
  const j = (Math.random() - 0.5) * 1.1;
  const hx = -dx * 0.85 - dy * j;
  const hy = -dy * 0.85 + dx * j;
  let best = -1;
  let bd = 1e9;
  for (let i = 0; i < sk.insts.length; i++) {
    const ins = sk.insts[i];
    if (gone(st, ins, i)) continue;
    const r = ins.p.r;
    const cx0 = r[0] + r[2] / 2;
    const cy0 = r[1] + r[3] / 2;
    const m = st.world[i];
    const [cx, cy] = apply(m, cx0, ins.side < 0 ? -cy0 : cy0);
    // Big parts (body) are easier to hit than their centre suggests.
    const d = Math.hypot(cx - hx, cy - hy) - Math.min(r[2], r[3]) * 0.35;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  if (best < 0) return null;
  const ins = sk.insts[best];
  const kick = clamp(dmg / 40, 0.2, 1.2);
  st.flash[best] = 0.09;
  const m = st.world[best];
  const [px, py] = apply(m, ins.piv[0], ins.piv[1]);
  // Torque: lever from the pivot to the hit point, crossed with the shot direction.
  const lx = hx - px;
  const ly = hy - py;
  const torque = Math.sign(lx * dy - ly * dx) || 1;
  if (ins.part === 'body' || ins.part === 'head' || ins.part === 'abdomen' || ins.part === 'brain' || ins.part === 'shell') {
    st.ox[best].dv += dx * kick * 1.6;
    st.oy[best].dv += dy * kick * 1.6;
    st.ang[best].dv += torque * kick * 0.8;
  } else st.ang[best].dv += torque * kick * 6;
  st.fxT -= 1;
  const wx = st.x + (hx * fc - hy * fs) * S;
  const wy = st.y + (hx * fs + hy * fc) * S;
  return { x: wx, y: wy, hard: ins.p.hard, part: ins.part };
}
