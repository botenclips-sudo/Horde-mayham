/**
 * The soldier during a run: parts rendered in Blender (art/operator/soldier.py), moved like a puppet.
 *
 *  - The legs run where you walk while the body aims. Walking backwards plays the steps backwards.
 *  - The hands hold each gun where it is held. Shoulders, elbows and the kick of a shot follow from that.
 *  - A reload is the left hand's work: old magazine out, a new one from the chest, back to the barrel.
 *  - A shot lights up whatever faces the muzzle.
 *
 * The survivor runs on the same legs, with a head, a jacket and bare hands of their own.
 */
import { apply, clamp, I, type M, mul, place, under, wrap, type XY } from './affine';
import { bake, type Recipe } from './bakery';
import { drawGunRim, drawGunTop } from './gunArt';
import { picture, RUN } from './load';
import { outline } from './readability';
import { ARM_CIV, ARM_L, ARM_R, type ArmMeta, HIP, HIP_CIV, SOLDIER_PARTS, SOLDIER_PX } from './soldierMeta';
import partsUrl from './assets/soldier/parts.webp?url';
import tintUrl from './assets/soldier/tint.webp?url';
import litUrl from './assets/soldier/lit.webp?url';

// ------------------------------------------------------------------ pictures

/** How somebody is dressed. */
export interface Look {
  jacket: string;
  /** '' = the silver it was rendered in. */
  hair?: string;
  /** Line of light around them, "r,g,b". */
  rim: string;
  civ?: boolean;
}

export const soldierSheets = [partsUrl, tintUrl, litUrl];
/** One picture of half a walk for each step; the other half is the same mirrored. */
const STEPS = Object.keys(SOLDIER_PARTS).filter((n) => /^leg\d/.test(n)).length;
const UPPER = ['torso', 'upperL', 'upperR', 'foreL', 'foreR', 'handL', 'handR', 'head'];
const UPPER_CIV = ['civtorso', 'upperR', 'civfore', 'civhead'];
const LEGS = [...Array.from({ length: STEPS }, (_, i) => `leg${i}`), 'legstand'];
const JACKET = /^(torso|upper|fore|civtorso|civfore|down|civdown)/;

let sheets: HTMLImageElement[] = [];
let arrived = 0;
/** Pixels per game unit of the finished pictures: half of what the sheets have on small screens. */
let px = SOLDIER_PX;
const cache = new Map<string, HTMLCanvasElement>();

export function loadSoldier() {
  if (sheets.length) return;
  sheets = soldierSheets.map((u) => picture(u, RUN, () => void arrived++));
}

export const soldierReady = () => arrived === soldierSheets.length;

/** How many screen pixels a game unit of the soldier covers. Bigger screens than before get sharper pictures. */
export function soldierDetail(need: number) {
  const want = need > SOLDIER_PX * 0.55 ? SOLDIER_PX : SOLDIER_PX / 2;
  if (px === want || (px === SOLDIER_PX && cache.size)) return;
  px = want;
  cache.clear();
}

/** Somebody in these clothes is about to walk around: gets every picture ready in quiet moments. */
export function wantSoldier(look: Look) {
  bake(`soldier ${look.jacket} ${look.hair ?? ''} ${look.rim} ${look.civ ? 'civ' : ''}`, function* (): Recipe {
    for (const n of [...(look.civ ? [...UPPER_CIV, 'civdown'] : [...UPPER, 'down']), ...LEGS]) {
      yield part(n, look);
      yield shape(n, 'rim', look);
      yield shape(n, 'shade', look);
    }
    if (!look.civ) for (const n of UPPER) yield part(n, look, true);
  }, false, soldierReady);
}

/** Shots in this color are about to light them up. */
export function wantLit(color: string) {
  bake(`lit ${color}`, function* (): Recipe {
    for (const n of UPPER) yield lit(n, color);
  }, false, soldierReady);
}

function sheetOf(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** One part in the colors of a look. `hit` = the flash when something bites. */
function part(name: string, look: Look, hit = false): HTMLCanvasElement {
  const color = JACKET.test(name) ? look.jacket : name === 'head' ? (look.hair ?? '') : '';
  const key = `${name}|${color}|${hit}`;
  const known = cache.get(key);
  if (known) return known;
  const [sx, sy, w, h] = SOLDIER_PARTS[name];
  const k = px / SOLDIER_PX;
  const c = sheetOf(w * k, h * k);
  const g = c.getContext('2d')!;
  const cut = (to: CanvasRenderingContext2D, img: HTMLImageElement) => to.drawImage(img, sx, sy, w, h, 0, 0, w * k, h * k);
  cut(g, sheets[0]);
  if (color) {
    // Color where the cloth is, then its gloss back on top: tinted highlights would look like paint.
    const m = sheetOf(w * k, h * k);
    const q = m.getContext('2d')!;
    cut(q, sheets[1]);
    q.globalCompositeOperation = 'source-in';
    q.fillStyle = color;
    q.fillRect(0, 0, m.width, m.height);
    g.globalCompositeOperation = 'multiply';
    g.drawImage(m, 0, 0);
    g.globalCompositeOperation = 'screen';
    cut(g, sheets[1]);
    // Both leave color where there is no soldier.
    g.globalCompositeOperation = 'destination-in';
    cut(g, sheets[0]);
  }
  if (hit) {
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(255,112,92,0.42)';
    g.fillRect(0, 0, c.width, c.height);
  }
  cache.set(key, c);
  return c;
}

/** Room around a part for its rim and its shadow, in game units. */
const PAD = 5;

/** The line of light around a part, or its soft shadow. */
function shape(name: string, what: 'rim' | 'shade', look: Look): HTMLCanvasElement {
  const key = `${name}|${what}|${what === 'rim' ? look.rim : ''}`;
  const known = cache.get(key);
  if (known) return known;
  const src = part(name, look);
  const q = what === 'rim' ? 1 : 0.25;
  const pad = PAD * px;
  const c = sheetOf((src.width + pad * 2) * q, (src.height + pad * 2) * q);
  const g = c.getContext('2d', { willReadFrequently: what === 'rim' })!;
  g.scale(q, q);
  g.drawImage(src, pad, pad);
  let out = c;
  if (what === 'rim') out = outline(c, look.rim, px * 0.62, 0.95);
  else {
    // Drawn this small and blown up again it is soft by itself; a second, smaller copy takes the last edges off.
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#000';
    g.fillRect(0, 0, c.width / q, c.height / q);
    out = sheetOf(c.width, c.height);
    const o = out.getContext('2d')!;
    const r = PAD * px * q * 0.32;
    o.globalAlpha = 1 / 7;
    for (let i = 0; i < 12; i++) o.drawImage(c, Math.cos(i * 2.4) * r * Math.sqrt((i + 0.5) / 12), Math.sin(i * 2.4) * r * Math.sqrt((i + 0.5) / 12));
  }
  cache.set(key, out);
  return out;
}

/** What a shot in this color lights up on a part. */
function lit(name: string, color: string): HTMLCanvasElement {
  const key = `${name}|lit|${color}`;
  const known = cache.get(key);
  if (known) return known;
  const [sx, sy, w, h] = SOLDIER_PARTS[name];
  const c = sheetOf(w / 2, h / 2);
  const g = c.getContext('2d')!;
  g.drawImage(sheets[2], sx / 2, sy / 2, w / 2, h / 2, 0, 0, w / 2, h / 2);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = 0.7;
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  cache.set(key, c);
  return c;
}

// ------------------------------------------------------------------ how they move

/** World units of a whole stride: the foot on the floor stays where it is. */
const STRIDE = 90;

/** What a body remembers from one frame to the next. */
export interface Body {
  x: number;
  y: number;
  t: number;
  /** Strides walked. */
  walked: number;
  /** Seconds until the legs stand still. */
  moving: number;
  /** How much of a run it is, 0 to 1. */
  run: number;
  legs: number;
  back: boolean;
  /** How far the shoulders lag behind the aim. */
  lag: number;
  aim: number;
  /** Leans into the run. */
  lean: XY;
}

export const newBody = (x: number, y: number, aim: number): Body => ({ x, y, t: 0, walked: 0, moving: 0, run: 0, legs: aim, back: false, lag: 0, aim, lean: [0, 0] });

/** Call once a frame. `clock` in seconds; a stopped clock freezes everything. */
export function walk(b: Body, x: number, y: number, aim: number, clock: number) {
  const dt = clamp(clock - b.t, 0, 0.1);
  b.t = clock;
  const dx = x - b.x;
  const dy = y - b.y;
  const step = Math.hypot(dx, dy);
  b.x = x;
  b.y = y;
  if (dt <= 0) return;
  const speed = step < 60 ? step / dt : 0; // further than that is a respawn
  const going = speed > 18;
  b.moving = going ? 0.1 : Math.max(0, b.moving - dt);
  b.run += ((b.moving > 0 ? 1 : 0) - b.run) * (1 - Math.exp(-dt * 12));
  let to = b.legs;
  if (going) {
    const way = Math.atan2(dy, dx);
    const off = Math.abs(wrap(way - aim));
    // Backwards, not turned around; and no flipping back and forth when it is a close call.
    if (off > 2.1) b.back = true;
    else if (off < 1.75) b.back = false;
    to = b.back ? way + Math.PI : way;
    b.walked += ((b.back ? -1 : 1) * step) / STRIDE;
  } else if (b.moving <= 0 && Math.abs(wrap(aim - b.legs)) > 0.7) to = aim; // turns on the spot: the feet follow late
  b.legs += wrap(to - b.legs) * (1 - Math.exp(-dt * (going ? 16 : 9)));
  // The hips only twist so far.
  const twist = wrap(b.legs - aim);
  if (Math.abs(twist) > 1.9) b.legs = aim + Math.sign(twist) * 1.9;
  b.lag = clamp((b.lag - wrap(aim - b.aim)) * Math.exp(-dt * 15), -0.42, 0.42);
  b.aim = aim;
  const k = 1 - Math.exp(-dt * 9);
  const pull = going ? Math.min(3.2, speed / 130) : 0;
  b.lean[0] += ((step ? dx / step : 0) * pull - b.lean[0]) * k;
  b.lean[1] += ((step ? dy / step : 0) * pull - b.lean[1]) * k;
}

/** What the soldier is doing right now. */
export interface Act {
  gun: string;
  /** Length of the gun, for the flat one until its picture is in. */
  length: number;
  /** How far a shot pushes the gun back in game units, and how it twists. */
  kick: number;
  twist: number;
  /** 0 = the gun is on the hip, 1 = up. */
  draw: number;
  /** 0 to 1 through a reload, -1 = none. */
  reload: number;
  /** 0 to 1 through a throw, -1 = none. */
  toss: number;
  /** 1 = this very moment a shot lights them up, in this color. */
  flash: number;
  glow: string;
  hit: boolean;
  /** Simple shadow and no light, for slow phones. */
  lite: boolean;
  /** Draws what else belongs on the gun, in the gun's own place. */
  extra?: () => void;
}

export const IDLE: Act = { gun: '', length: 0, kick: 0, twist: 0, draw: 1, reload: -1, toss: -1, flash: 0, glow: '#ffb050', hit: false, lite: false };

/** Where the left hand goes, in game units on the gun: x toward the muzzle, y to the right. Under the gun with the third number. */
const HOLD: Record<string, [number, number, under?: 1]> = {
  pistol: [12.4, -2.6, 1], smg: [23, -3.6], shotgun: [26.5, -3.8], rifle: [25.5, -3.8], flamer: [27.5, -4.2], rocket: [24, -6.8], launcher: [29, -4.6],
  sniper: [23.5, -4], freeze: [25, -4.4], tesla: [23.5, -4.6], minigun: [15.5, -5.6], crossbow: [20, -2.6], autoshotgun: [26, -4.2], ripper: [17, -3.6],
  acid: [26.5, -4.2], swarm: [24, -8.4], glaive: [18.5, -4], harpoon: [24.5, -3.6], cluster: [25, -8.2], railgun: [24, -4.2], plasma: [22.5, -4.4],
  mindray: [20, -4.6], singularity: [22, -4.6], prism: [20.5, -4.8],
};
const TRIGGER: XY = [ARM_R.hand[0], ARM_R.hand[1]];
/** The magazines on the chest, and where one goes into the gun. */
const CHEST: XY = [7.5, -6];
const WELL: XY = [16.5, -2.2];

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => k * k * (3 - 2 * k);

/** The left hand through a reload: when, where, and whether it carries a magazine. */
const HANDS: [at: number, x: number, y: number, on: 'gun' | 'body' | 'hold', mag?: 1][] = [
  [0, 0, 0, 'hold'],
  [0.13, WELL[0], WELL[1], 'gun'],
  [0.24, WELL[0] - 3, WELL[1] - 8, 'gun', 1],
  [0.4, CHEST[0], CHEST[1], 'body'],
  [0.47, CHEST[0], CHEST[1] + 1, 'body', 1],
  [0.64, WELL[0] - 1, WELL[1] - 5, 'gun', 1],
  [0.71, WELL[0], WELL[1], 'gun', 1],
  [0.76, WELL[0], WELL[1] - 3, 'gun'],
  [0.8, WELL[0], WELL[1] - 0.6, 'gun'],
  [0.88, WELL[0] + 2.5, -3.4, 'gun'],
  [0.93, WELL[0] - 2, -3.8, 'gun'],
  [1, 0, 0, 'hold'],
];
/** The old magazine leaves the hand here (see Game.dropMag). */
export const MAG_OUT = 0.26;

/** Turns and stretches a part so that its joints a0, b0 end up at a, b. `hold` is the end that must be exact. */
function bone(a0: XY, b0: XY, a: XY, b: XY, hold: 'a' | 'b'): M {
  const l0 = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]);
  const k = clamp(Math.hypot(b[0] - a[0], b[1] - a[1]) / l0, 0.62, 1.5);
  const t0 = Math.atan2(b0[1] - a0[1], b0[0] - a0[0]);
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const [p0, p] = hold === 'a' ? [a0, a] : [b0, b];
  return mul(mul(place(p[0], p[1], t), [k, 0, 0, 1, 0, 0]), mul(place(0, 0, -t0), [1, 0, 0, 1, -p0[0], -p0[1]]));
}

/** How much of a bent elbow sticks out sideways, measured in the pose it was rendered in. */
const outward = (arm: ArmMeta) => {
  const [e, d, h] = triangle(arm, arm.shoulder, arm.hand);
  const [ux, uy] = [(arm.hand[0] - arm.shoulder[0]) / d, (arm.hand[1] - arm.shoulder[1]) / d];
  const off = -(arm.elbow[0] - arm.shoulder[0]) * uy + (arm.elbow[1] - arm.shoulder[1]) * ux;
  return { off: off / Math.max(1, h), along: e };
};

/** Seen from above: how far along the way to the hand the elbow is (0..1), the distance, and how far it bends off that line. */
function triangle(arm: ArmMeta, s: XY, h: XY): [number, number, number] {
  const [l1, l2, drop] = arm.reach;
  const d = Math.max(0.5, Math.hypot(h[0] - s[0], h[1] - s[1]));
  const D = Math.min(Math.hypot(d, drop), l1 + l2 - 0.01);
  const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D);
  return [a / D, d, Math.sqrt(Math.max(0, l1 * l1 - a * a))];
}

const BEND = { L: outward(ARM_L).off, R: outward(ARM_R).off };

function elbowAt(arm: ArmMeta, bend: number, s: XY, h: XY): XY {
  const [t, d, high] = triangle(arm, s, h);
  const ux = (h[0] - s[0]) / d;
  const uy = (h[1] - s[1]) / d;
  return [s[0] + ux * t * d - uy * high * bend, s[1] + uy * t * d + ux * high * bend];
}

interface Placed {
  pic: string;
  m: M;
}

/** Upper arm, forearm and glove from the shoulder to a place for the hand. */
function reach(side: 'L' | 'R', torso: M, hand: XY): { fore: Placed; hand: Placed; upper: Placed; turn: number } {
  const arm = side === 'L' ? ARM_L : ARM_R;
  const s = apply(torso, ...arm.shoulder);
  // Further than the arm is long: the hand stops short.
  const d = Math.hypot(hand[0] - s[0], hand[1] - s[1]);
  const max = (arm.reach[0] + arm.reach[1]) * 0.98;
  if (d > max) hand = [s[0] + ((hand[0] - s[0]) * max) / d, s[1] + ((hand[1] - s[1]) * max) / d];
  const e = elbowAt(arm, BEND[side], s, hand);
  const l = Math.hypot(hand[0] - e[0], hand[1] - e[1]) || 1;
  const w = Math.hypot(arm.hand[0] - arm.wrist[0], arm.hand[1] - arm.wrist[1]);
  const wrist: XY = [hand[0] - ((hand[0] - e[0]) * w) / l, hand[1] - ((hand[1] - e[1]) * w) / l];
  const t0 = Math.atan2(arm.hand[1] - arm.wrist[1], arm.hand[0] - arm.wrist[0]);
  const t = Math.atan2(hand[1] - e[1], hand[0] - e[0]);
  return {
    upper: { pic: `upper${side}`, m: bone(arm.shoulder, arm.elbow, s, e, 'a') },
    fore: { pic: `fore${side}`, m: bone(arm.elbow, arm.wrist, e, wrist, 'b') },
    hand: { pic: `hand${side}`, m: mul(place(hand[0], hand[1], t - t0), [1, 0, 0, 1, -arm.hand[0], -arm.hand[1]]) },
    turn: t,
  };
}

/** The legs under a body that leans, seen from the aim. */
function legsOf(b: Body, hip: XY, sway: number): Placed {
  const a = wrap(b.legs - b.aim);
  const at = place(hip[0], hip[1] + sway, a);
  if (b.moving <= 0) return { pic: 'legstand', m: at };
  const f = Math.floor((((b.walked % 1) + 1) % 1) * STEPS * 2) % (STEPS * 2);
  return f < STEPS ? { pic: `leg${f}`, m: at } : { pic: `leg${f - STEPS}`, m: mul(at, [1, 0, 0, -1, 0, 0]) };
}

/** Puts a soldier with a gun together: every part with its place, from the floor up. '#gun' stands for the gun. */
function assemble(b: Body, a: Act, clock: number): { parts: Placed[]; gun: M } {
  const ph = b.walked * Math.PI * 2;
  const s1 = Math.sin(ph) * b.run;
  const c2 = Math.cos(ph * 2) * b.run;
  const breath = Math.sin(clock * 2.3) * (1 - b.run);
  // What the wind-up of a run does is given in the world; here everything is seen along the aim.
  const c = Math.cos(b.aim);
  const s = Math.sin(b.aim);
  const lx = b.lean[0] * c + b.lean[1] * s;
  const ly = -b.lean[0] * s + b.lean[1] * c;

  const busy = a.reload >= 0 ? ease(clamp(Math.min(a.reload / 0.12, (1 - a.reload) / 0.1), 0, 1)) : 0;
  const hip = 1 - ease(clamp(a.draw, 0, 1));
  // A slap on the magazine and the slide going home shake the gun.
  const knock = a.reload >= 0 ? Math.max(0, 1 - Math.abs(a.reload - 0.715) / 0.035) * 1.2 - Math.max(0, 1 - Math.abs(a.reload - 0.93) / 0.03) * 1.4 : 0;
  const gun = mul(
    place(lx * 0.5 - a.kick - busy * 2.6 - hip * 14 + c2 * 0.35, ly * 0.5 + busy * 1.2 + hip * 12 + s1 * 0.35 + knock, a.twist - busy * 0.2 + hip * 1.4 + s1 * 0.018),
    I,
  );
  const size = 1 + breath * 0.009;
  const torso = place(lx - a.kick * 0.32 + c2 * 0.55, ly + s1 * 0.75, b.lag * 0.8 + s1 * 0.055, size);
  const head = place(lx * 1.25 - a.kick * 0.18 + c2 * 0.3 + breath * 0.12, ly * 1.25 + s1 * 0.45, b.lag * 0.25);

  const right = reach('R', torso, apply(gun, ...TRIGGER));
  const hold = HOLD[a.gun] ?? [24, -4];
  let left = apply(gun, hold[0], hold[1]);
  let mag = false;
  if (a.reload >= 0) {
    let i = 1;
    while (i < HANDS.length - 1 && HANDS[i][0] < a.reload) i++;
    const spot = ([, x, y, on]: (typeof HANDS)[number]): XY => (on === 'hold' ? apply(gun, hold[0], hold[1]) : apply(on === 'gun' ? gun : torso, x, y));
    const [p, q] = [HANDS[i - 1], HANDS[i]];
    const k = ease(clamp((a.reload - p[0]) / (q[0] - p[0]), 0, 1));
    const [u, v] = [spot(p), spot(q)];
    left = [mix(u[0], v[0], k), mix(u[1], v[1], k)];
    mag = !!q[4] && (!!p[4] || k > 0.5) && !(a.reload > MAG_OUT && a.reload < 0.42);
  } else if (a.toss >= 0) {
    // Straight out with it, across the body, and back to the gun.
    const k = a.toss;
    const swing = ease(clamp((k - 0.08) / 0.4, 0, 1));
    const from = apply(torso, 12, -29);
    const to = apply(torso, 31, -11);
    const t = k < 0.2 ? ease(k / 0.2) : k < 0.5 ? 1 : 1 - ease((k - 0.5) / 0.5);
    left = [mix(left[0], mix(from[0], to[0], swing), t), mix(left[1], mix(from[1], to[1], swing), t)];
  } else if (hip > 0) {
    const rest = apply(torso, 9, -9);
    left = [mix(left[0], rest[0], hip), mix(left[1], rest[1], hip)];
  }
  const l = reach('L', torso, left);

  const parts: Placed[] = [legsOf(b, [HIP[0] + lx * 0.4, ly * 0.4], 0), { pic: 'torso', m: torso }, right.fore, right.hand, right.upper];
  const weapon = { pic: '#gun', m: gun };
  const under = hold[2] && a.reload < 0 && a.toss < 0;
  if (under) parts.push(l.fore, l.hand, l.upper, weapon);
  else {
    // The magazine goes in from below.
    if (mag) parts.push({ pic: 'mag', m: mul(place(left[0], left[1], l.turn), [1, 0, 0, 1, 5, 0]) });
    parts.push(weapon, l.fore, l.hand, l.upper);
  }
  parts.push({ pic: 'head', m: head });
  return { parts, gun };
}

/** Empty hands, arms pumping. */
function assembleRunner(b: Body, clock: number): Placed[] {
  const ph = b.walked * Math.PI * 2;
  const s1 = Math.sin(ph) * b.run;
  const c2 = Math.cos(ph * 2) * b.run;
  const torso = place(c2 * 0.6, s1 * 0.8, b.lag * 0.8 + s1 * 0.10, 1 + Math.sin(clock * 5) * 0.012);
  const head = place(c2 * 0.4, s1 * 0.5 + Math.sin(clock * 1.7) * 0.3, b.lag * 0.3 + Math.sin(clock * 2.1) * 0.12);
  const parts: Placed[] = [legsOf(b, HIP_CIV, 0), { pic: 'civtorso', m: torso }];
  for (const side of [1, -1]) {
    // The arm on the other side of the leg in front. The left one is the right one mirrored.
    const w = (1 + side * Math.cos(ph) * b.run) / 2;
    const flip: M = [1, 0, 0, side, 0, 0];
    const sh = apply(torso, ARM_CIV.shoulder[0], ARM_CIV.shoulder[1] * side);
    const own: XY = [sh[0], sh[1] * side];
    const e: XY = [own[0] + mix(-12, 3, w), own[1] + mix(2.6, 5, w)];
    const hand: XY = [own[0] + mix(-3.5, 14.5, w), own[1] + mix(5.5, -1.5, w)];
    parts.push({ pic: 'civfore', m: mul(flip, bone(ARM_CIV.elbow, ARM_CIV.hand, e, hand, 'b')) }, { pic: 'upperR', m: mul(flip, bone(ARM_R.shoulder, ARM_R.elbow, own, e, 'a')) });
  }
  parts.push({ pic: 'civhead', m: head });
  return parts;
}

// ------------------------------------------------------------------ on the screen

/** One layer of all parts. The canvas stands at the soldier, turned to the aim, in game units. */
function layer(ctx: CanvasRenderingContext2D, parts: Placed[], draw: (p: Placed) => void) {
  for (const p of parts) under(ctx, p.m, () => draw(p));
}

function put(ctx: CanvasRenderingContext2D, name: string, pic: HTMLCanvasElement, pad = 0) {
  const [, , w, h, x, y] = SOLDIER_PARTS[name];
  ctx.drawImage(pic, x - pad, y - pad, w / SOLDIER_PX + pad * 2, h / SOLDIER_PX + pad * 2);
}

function drawParts(ctx: CanvasRenderingContext2D, parts: Placed[], look: Look, a: Act, aim: number) {
  const alpha = ctx.globalAlpha;
  // The shadow falls the same way for everybody, however they turn.
  const c = Math.cos(aim);
  const s = Math.sin(aim);
  const [dx, dy] = [2.2 * c + 3.6 * s, -2.2 * s + 3.6 * c];
  ctx.translate(dx, dy);
  ctx.globalAlpha = alpha * 0.5;
  if (a.lite) {
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 16, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  } else layer(ctx, parts, (p) => p.pic !== '#gun' && put(ctx, p.pic, shape(p.pic, 'shade', look), PAD));
  ctx.translate(-dx, -dy);
  ctx.globalAlpha = alpha;
  // One line of light around the whole soldier: all rims first, then the parts cover what lies inside.
  layer(ctx, parts, (p) => {
    if (p.pic === '#gun') drawGunRim(ctx, a.gun, look.rim);
    else put(ctx, p.pic, shape(p.pic, 'rim', look), PAD);
  });
  layer(ctx, parts, (p) => {
    if (p.pic !== '#gun') return put(ctx, p.pic, part(p.pic, look, a.hit && UPPER.includes(p.pic)));
    ctx.globalAlpha = alpha * clamp(a.draw * 2.5, 0, 1);
    drawGunTop(ctx, a.gun, a.length);
    a.extra?.();
    ctx.globalAlpha = alpha;
  });
  if (a.flash > 0.04 && !a.lite) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha * clamp(a.flash, 0, 1) * 0.48;
    layer(ctx, parts, (p) => UPPER.includes(p.pic) && put(ctx, p.pic, lit(p.pic, a.glow)));
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'source-over';
  }
}

/** Draws a soldier with a gun. The canvas stands at their feet, not turned, one unit = one game unit of the soldier. */
export function drawSoldier(ctx: CanvasRenderingContext2D, b: Body, look: Look, a: Act, clock: number) {
  ctx.save();
  ctx.rotate(b.aim);
  drawParts(ctx, assemble(b, a, clock).parts, look, a, b.aim);
  ctx.restore();
}

/** Draws the survivor, running or standing. */
export function drawRunner(ctx: CanvasRenderingContext2D, b: Body, look: Look, clock: number, lite: boolean) {
  ctx.save();
  ctx.rotate(b.aim);
  drawParts(ctx, assembleRunner(b, clock), look, { ...IDLE, lite }, b.aim);
  ctx.restore();
}

/** Draws somebody on the floor: a soldier leans on one hand, the other on the wound; the survivor lies where they fell. */
export function drawDowned(ctx: CanvasRenderingContext2D, look: Look, clock: number) {
  const breath = 1 + Math.sin(clock * 3.1) * 0.008;
  const pic = look.civ ? 'civdown' : 'down';
  ctx.save();
  ctx.translate(-4, 0);
  ctx.scale(breath, breath);
  ctx.save();
  ctx.translate(2, 3);
  ctx.globalAlpha *= 0.55;
  put(ctx, pic, shape(pic, 'shade', look), PAD);
  ctx.restore();
  put(ctx, pic, shape(pic, 'rim', look), PAD);
  put(ctx, pic, part(pic, look));
  ctx.restore();
}

/** What stays behind for a moment in a dash: the whole soldier as one shape of light. */
export function ghostOf(b: Body, look: Look, a: Act, clock: number, color: string): HTMLCanvasElement {
  const k = Math.min(3, px); // pixels per game unit: gone before anybody counts them
  const c = sheetOf(110 * k, 110 * k);
  const g = c.getContext('2d')!;
  g.translate(c.width / 2, c.height / 2);
  g.scale(k, k);
  g.rotate(b.aim);
  layer(g, assemble(b, a, clock).parts, (p) => (p.pic === '#gun' ? drawGunTop(g, a.gun, a.length) : put(g, p.pic, part(p.pic, look))));
  // Still the soldier, but made of light: the shading stays, the colors go.
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = 0.62;
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** How wide a ghost is, in game units of the soldier. */
export const GHOST_UNITS = 110;
