/**
 * The helicopter that drops you off and picks people up, made in Blender (art/chopper): how it flies and
 * how it looks. World units; the nose points along +x before `angle`. Seen from above, height reads as
 * "further up the screen", so it is drawn `high` units above the spot it hangs over.
 */
import sheetUrl from './assets/chopper.webp?url';
import { picture, RUN } from './load';
import { smooth } from './steer';

export const chopperSheet = sheetUrl;
/** How far up the screen the hoist hangs above the floor. */
export const ROPE = 120;
/** It always comes in on this heading; the light on the model is painted for it. */
const HEADING = 0.42;
const SIZE = 1.2;
/** Where the rope leaves the hoist, beside the right-hand door. */
const HOIST = { x: -4, y: 35 };
/** The lamp under the nose. */
const LAMP = { x: 62, y: 5.5 };

/** Where things sit on the sheet (art/chopper/pack.py): x, y, w, h in pixels. */
type Cell = readonly [number, number, number, number];
const BODY: Cell = [0, 0, 648, 324];
const ROTOR: Cell = [652, 0, 436, 436];
const DUST: Cell = [1092, 0, 320, 320];
const BODY_SHADE: Cell = [0, 328, 216, 108];
const ROTOR_SHADE: Cell = [220, 328, 108, 108];
const RED: Cell = [332, 328, 36, 36];
const GREEN: Cell = [372, 328, 36, 36];
const WHITE: Cell = [412, 328, 36, 36];

type Ctx = CanvasRenderingContext2D;
interface Point {
  x: number;
  y: number;
}

export interface Chopper {
  /** The mast, as drawn. */
  x: number;
  y: number;
  angle: number;
  /** How far it is above the floor, and how much bigger that makes it look. */
  high: number;
  scale: number;
  /** -1 nose up (braking) to 1 nose down (picking up speed). */
  lean: number;
  alpha: number;
}

let img: HTMLImageElement | undefined;
let ready = false;
/** A round spot of light with a crisp edge. */
let pool: HTMLCanvasElement | undefined;

/** Asks for its picture; until that is in, nothing is drawn. */
export function loadChopper() {
  img ??= picture(sheetUrl, RUN, () => (ready = true));
}

const DX = Math.cos(HEADING);
const DY = Math.sin(HEADING);

/** Hanging still with its rope over (x, y), rocking a little in its own wind. */
export function hovering(x: number, y: number, clock: number): Chopper {
  const angle = HEADING + Math.sin(clock * 1.9) * 0.025;
  const c = Math.cos(angle) * SIZE;
  const s = Math.sin(angle) * SIZE;
  return {
    x: x - (HOIST.x * c - HOIST.y * s) + Math.sin(clock * 1.3) * 4,
    y: y - ROPE - (HOIST.x * s + HOIST.y * c) + Math.cos(clock * 1.7) * 3,
    angle,
    high: ROPE,
    scale: SIZE,
    lean: Math.sin(clock * 1.1) * 0.12,
    alpha: 1,
  };
}

function climb(c: Chopper, up: number) {
  c.high += up;
  c.y -= up;
  c.scale *= 1 + up / 900;
}

/** On its way in: `k` 0 (out of sight) to 1 (over the spot). It comes down, brakes nose-up and levels out. */
export function arriving(x: number, y: number, clock: number, k: number): Chopper {
  const c = hovering(x, y, clock);
  const left = (1 - k) * (1 - k);
  climb(c, left * 160);
  c.x -= DX * left * 900;
  c.y -= DY * left * 900;
  c.angle -= left * 0.12;
  c.lean += k < 0.55 ? 0.6 - 1.6 * smooth(k / 0.55) : smooth((k - 0.55) / 0.45) - 1;
  return c;
}

/** On its way out: `k` 0 to 1. Nose down, faster and faster, climbing. */
export function leaving(x: number, y: number, clock: number, k: number): Chopper {
  const c = hovering(x, y, clock);
  climb(c, k * k * 420);
  c.x += DX * k * k * 1100;
  c.y += DY * k * k * 1100;
  c.lean += smooth(k / 0.3);
  c.alpha = 1 - Math.max(0, (k - 0.75) / 0.25);
  return c;
}

/** Flying over (x, y) without stopping: `t` = seconds since it was right above it, below 0 before that. */
export function passing(x: number, y: number, clock: number, t: number): Chopper {
  const c = hovering(x, y, clock);
  climb(c, 70);
  c.x += DX * t * 560;
  c.y += DY * t * 560;
  c.lean = 0.7;
  return c;
}

/** A point of the aircraft, in the world. */
function on(c: Chopper, p: Point): Point {
  const cos = Math.cos(c.angle) * c.scale;
  const sin = Math.sin(c.angle) * c.scale;
  return { x: c.x + p.x * cos - p.y * sin, y: c.y + p.x * sin + p.y * cos };
}

export const hoistOf = (c: Chopper) => on(c, HOIST);

function stamp(ctx: Ctx, [sx, sy, sw, sh]: Cell, x: number, y: number, w: number, h: number) {
  ctx.drawImage(img!, sx, sy, sw, sh, x, y, w, h);
}

/** On the floor under it: the dust its rotor blows away, and its shadow. */
export function drawChopperGround(ctx: Ctx, c: Chopper, clock: number, lite: boolean) {
  if (!ready) return;
  const y = c.y + c.high;
  const low = ROPE / c.high;
  ctx.save();
  // Rings of dust, one after the other, racing outward.
  const rings = lite ? 1 : 3;
  for (let i = 0; i < rings; i++) {
    const n = clock * 1.4 + i / rings;
    const t = n % 1;
    const r = 80 + 190 * t;
    ctx.save();
    ctx.translate(c.x, y);
    ctx.rotate(Math.floor(n) * 1.7 + i * 2.1);
    ctx.globalAlpha = c.alpha * low * 0.42 * Math.sin(Math.PI * t);
    stamp(ctx, DUST, -r, -r, r * 2, r * 2);
    ctx.restore();
  }
  ctx.translate(c.x + c.high * 0.2, y + c.high * 0.25);
  ctx.rotate(c.angle);
  ctx.globalAlpha = c.alpha * low * 0.5;
  stamp(ctx, BODY_SHADE, -142, -54, 216, 108);
  ctx.rotate(clock * 31);
  stamp(ctx, ROTOR_SHADE, -109, -109, 218, 218);
  ctx.restore();
}

/** The aircraft itself. */
export function drawChopper(ctx: Ctx, c: Chopper, clock: number) {
  if (!ready) return;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.angle);
  ctx.scale(c.scale, c.scale);
  ctx.globalAlpha = c.alpha;
  // Leaning makes it look shorter from above, and carries the rotor on top of it along.
  const len = 1 - Math.abs(c.lean) * 0.05;
  stamp(ctx, BODY, -142 * len, -54, 216 * len, 108);
  // Position lights: red on the left, green on the right, a white flash on the tail.
  ctx.globalCompositeOperation = 'lighter';
  stamp(ctx, RED, 6.5, -54, 18, 18);
  stamp(ctx, GREEN, 6.5, 36, 18, 18);
  if (clock % 1.1 < 0.09) stamp(ctx, WHITE, -128 * len - 22, -22, 44, 44);
  stamp(ctx, WHITE, LAMP.x - 15, LAMP.y - 15, 30, 30);
  ctx.globalCompositeOperation = 'source-over';
  ctx.translate(c.lean * 9, 0);
  ctx.rotate(clock * 31);
  stamp(ctx, ROTOR, -109, -109, 218, 218);
  ctx.restore();
}

/** A rope from the hoist to `to`, swinging a little. */
export function drawRope(ctx: Ctx, from: Point, to: Point, clock: number) {
  const mx = (from.x + to.x) / 2 + Math.sin(clock * 5) * 5;
  const my = (from.y + to.y) / 2;
  for (const [w, color] of [[3.2, '#17150f'], [1.3, '#8d8468']] as const) {
    ctx.lineWidth = w;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo(mx, my, to.x, to.y);
    ctx.stroke();
  }
}

/** The round spot its searchlight makes on the floor: cuts the darkness, or adds light, whatever `ctx` is set to. */
export function drawPool(ctx: Ctx, at: Point, r: number, alpha: number) {
  if (!pool) {
    pool = document.createElement('canvas');
    pool.width = pool.height = 128;
    const p = pool.getContext('2d')!;
    const g = p.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(205,225,255,1)');
    g.addColorStop(0.7, 'rgba(195,218,255,0.9)');
    g.addColorStop(0.86, 'rgba(185,210,255,0.4)');
    g.addColorStop(1, 'rgba(180,205,255,0)');
    p.fillStyle = g;
    p.fillRect(0, 0, 128, 128);
  }
  ctx.globalAlpha = alpha;
  ctx.drawImage(pool, at.x - r, at.y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

/** The beam from the lamp to that spot. For the glow pass. */
export function drawBeam(ctx: Ctx, c: Chopper, to: Point, r: number, alpha: number) {
  const from = on(c, LAMP);
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  if (!ready || d <= r) return;
  alpha *= Math.min(1, (d - r) / 260);
  const a = Math.atan2(to.y - from.y, to.x - from.x);
  const g = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
  g.addColorStop(0, `rgba(200,224,255,${0.55 * alpha})`);
  g.addColorStop(0.2, `rgba(180,210,255,${0.17 * alpha})`);
  g.addColorStop(1, `rgba(170,205,255,${0.03 * alpha})`);
  ctx.fillStyle = g;
  // From the lamp along both edges of the spot.
  const tilt = Math.acos(r / d);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.arc(to.x, to.y, r, a + Math.PI - tilt, a + Math.PI + tilt, true);
  ctx.closePath();
  ctx.fill();
}
