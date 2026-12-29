/**
 * Boss attacks, lightning, beams and shock waves, from two sheets of pictures (art/fx): solid things, and
 * light. Light is white on black, gets its color here, and is only ever added to what is there.
 */
import fxUrl from './assets/fx.webp?url';
import lightUrl from './assets/fx-light.webp?url';
import { type M, place, under } from './affine';
import { bake, type Recipe } from './bakery';
import { FX, LIGHT } from './fxAtlas';
import { FIGHT, picture, RUN } from './load';

export type Piece = keyof typeof FX;
type Shaded = { [K in Piece]: (typeof FX)[K] extends { h: unknown } ? K : never }[Piece];
type Light = keyof typeof LIGHT;
type Ctx = CanvasRenderingContext2D;
interface Point {
  x: number;
  y: number;
}
interface Line {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const TAU = Math.PI * 2;

/** Shock waves and lightning can happen in the first seconds of a run; the solid things come a little later. */
export const lightSheet = lightUrl;
let solid = false;
let lit = false;
const things = picture(fxUrl, FIGHT, () => (solid = true));
const lights = picture(lightUrl, RUN, () => (lit = true));

/** 0 to 1, always the same for the same number. */
const pick = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** From the start of a line, facing its end. */
const along = (l: Line): M => place(l.x1, l.y1, Math.atan2(l.y2 - l.y1, l.x2 - l.x1));

// ------------------------------------------------------------------ solid things

/** Pixels per world unit on this screen. */
let px = 4;
const cuts = new Map<string, HTMLCanvasElement>();
/** Tells how sharp things have to be. */
export function fxDetail(d: number) {
  if (d < px * 1.15 && d > px * 0.6) return;
  px = d;
  cuts.clear();
}

/** One picture on a canvas of its own, no bigger than this screen can show: far quicker to draw than a piece of a big sheet. */
function cut(name: Piece, shadow: boolean): HTMLCanvasElement {
  const key = shadow ? `${name}*` : name;
  let cv = cuts.get(key);
  if (cv) return cv;
  const box = FX[name] as { s: readonly number[]; h?: readonly number[] };
  const [x, y, w, h, , , dw] = shadow ? box.h! : box.s;
  const k = Math.min(1, (px * 1.2 * dw) / w);
  cv = document.createElement('canvas');
  cv.width = Math.ceil(w * k);
  cv.height = Math.ceil(h * k);
  const c = cv.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  c.drawImage(things, x, y, w, h, 0, 0, cv.width, cv.height);
  cuts.set(key, cv);
  return cv;
}

/** The same picture in one color: its dark spots stay dark and its hottest ones white. */
function dyed(name: Piece, rgb: string): HTMLCanvasElement {
  const key = `${name} ${rgb}`;
  const done = cuts.get(key);
  if (done) return done;
  const from = cut(name, false);
  const cv = document.createElement('canvas');
  cv.width = from.width;
  cv.height = from.height;
  const c = cv.getContext('2d')!;
  try {
    const d = from.getContext('2d')!.getImageData(0, 0, cv.width, cv.height);
    const to = rgb.split(',').map(Number);
    for (let i = 0; i < d.data.length; i += 4) {
      const [r, g, b] = [d.data[i], d.data[i + 1], d.data[i + 2]];
      const white = Math.min(r, g, b);
      const strong = (Math.max(r, g, b) - white) / 255;
      for (let k = 0; k < 3; k++) d.data[i + k] = to[k] * strong + white;
    }
    c.putImageData(d, 0, 0);
  } catch {
    c.drawImage(from, 0, 0); // no pixel access: the picture as it is
  }
  cuts.set(key, cv);
  return cv;
}

/** Draws a thing around the canvas origin, pointing right, in world units. */
export function drawPiece(c: Ctx, name: Piece, scale = 1) {
  const [, , , , dx, dy, dw, dh] = FX[name].s;
  if (solid) return c.drawImage(cut(name, false), dx * scale, dy * scale, dw * scale, dh * scale);
  // Not in yet: a plain lump, so nothing that hurts is ever invisible.
  c.fillStyle = '#8b97a5';
  c.fillRect((dx + dw * 0.2) * scale, (dy + dh * 0.2) * scale, dw * 0.6 * scale, dh * 0.6 * scale);
}

/** The soft shadow it throws. Move the canvas to where that falls first. */
export function drawPieceShadow(c: Ctx, name: Shaded, scale = 1) {
  if (!solid) return;
  const [, , , , dx, dy, dw, dh] = FX[name].h;
  c.drawImage(cut(name, true), dx * scale, dy * scale, dw * scale, dh * scale);
}

const ICE: Piece[] = ['ice_a', 'ice_b', 'ice_c'];
const BONE: Piece[] = ['bone_a', 'bone_b', 'bone_c'];
/** Draws a piece somewhere in the world: the game knows the fastest way to turn its canvas. */
type Put = (name: Piece, x: number, y: number, angle: number, scale: number, alpha: number) => void;

/** How far apart the rows of crystals grow. */
const ROW = 30;
/**
 * Crystals that break out of the floor where a frost wave with radius `r` passes and sink back behind it.
 * They stand tallest exactly where the wave hurts: `width` to both sides of `r`.
 */
export function iceWave(put: Put, x: number, y: number, r: number, max: number, width: number) {
  for (let q = Math.max(1, Math.ceil((r - width - 34) / ROW)); q * ROW < Math.min(max, r + width); q++) {
    const R = q * ROW;
    const past = r + width - R;
    const up = Math.min(1, past / 20) * clamp01(1 - (past - width * 2) / 34);
    if (up <= 0) continue;
    const n = Math.max(6, Math.round((R * TAU) / 44));
    for (let i = 0; i < n; i++) {
      const h = pick(q * 57 + i);
      const a = ((i + (q % 2) / 2 + (h - 0.5) * 0.4) / n) * TAU;
      const d = R + (pick(q + i * 31) - 0.5) * 14;
      put(ICE[(i + q) % 3], x + Math.cos(a) * d, y + Math.sin(a) * d, a + (pick(i * 13 + q) - 0.5) * 0.7, (0.8 + 0.5 * h) * (0.3 + 0.7 * up), Math.min(1, up * 1.6));
    }
  }
}

/** A ring of crystals around something: frost gathering at the Titan's feet, or holding yours. */
export function iceRing(put: Put, x: number, y: number, r: number, n: number, scale: number, alpha: number, turn = 0) {
  for (let i = 0; i < n; i++) {
    const a = ((i + pick(i * 7) * 0.5) / n) * TAU + turn;
    put(ICE[i % 3], x + Math.cos(a) * r, y + Math.sin(a) * r, a + (pick(i) - 0.5) * 0.5, scale * (0.75 + 0.5 * pick(i * 3 + 1)), alpha);
  }
}

/** A row of bone spikes along a line, `up` (0 to 1) out of the floor. */
export function boneRow(put: Put, s: Line, up: number) {
  const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) || 1;
  const a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
  const c = Math.cos(a);
  const n = Math.sin(a);
  for (let i = 0, k = 8; k < len - 12; i++, k += 25) {
    const h = pick(i * 17 + s.x1);
    const side = i % 2 ? 1 : -1;
    const off = side * (3 + h * 4);
    put(BONE[Math.floor(h * 3)], s.x1 + c * k - n * off, s.y1 + n * k + c * off, a + side * (0.12 + 0.3 * h), (0.95 + 0.4 * pick(i * 5 + 2)) * (0.25 + 0.75 * up), Math.min(1, up * 2));
  }
}

/** The floor splitting open along a line: `far` (0 to 1) of the way there, gaping `wide` (0 to 1). */
export function drawCrack(c: Ctx, s: Line, far: number, wide: number, rgb = '') {
  const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) * far;
  if (!solid || len < 1) return;
  const [, , , , , , dw, dh] = FX.crack.s;
  const im = rgb ? dyed('crack', rgb) : cut('crack', false);
  const h = dh * wide;
  under(c, along(s), () => {
    for (let at = 0; at < len; at += dw) {
      const part = Math.min(1, (len - at) / dw);
      c.drawImage(im, 0, 0, im.width * part, im.height, at, -h / 2, dw * part, h);
    }
  });
}

/** Something thrown high: it comes down on (x, y), `q` (0 to 1) of its way there. */
export function drawThrown(c: Ctx, name: 'boulder' | 'glob', from: Point, to: Point, q: number, high: number) {
  const up = Math.sin(q * Math.PI) * high;
  const x = from.x + (to.x - from.x) * q;
  const y = from.y + (to.y - from.y) * q;
  const big = 1 + up / (high * 2.2);
  const a = name === 'boulder' ? q * 8 : Math.atan2(to.y - from.y - Math.cos(q * Math.PI) * Math.PI * high, to.x - from.x);
  // Its shadow gathers under it as it falls.
  c.globalAlpha = 0.2 + 0.4 * (1 - up / high);
  under(c, place(x + up * 0.12, y + up * 0.1, a), () => drawPieceShadow(c, name, big));
  c.globalAlpha = 1;
  under(c, place(x, y - up, a), () => drawPiece(c, name, big));
}

// ------------------------------------------------------------------ light

/** Only the brightest spots of the lights: they stay white in every color. */
const hots = new Map<Light, HTMLCanvasElement>();
function hot(name: Light): HTMLCanvasElement {
  let cv = hots.get(name);
  if (cv) return cv;
  const [x, y, w, h] = LIGHT[name];
  cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  c.drawImage(lights, x, y, w, h, 0, 0, w, h);
  c.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 3; i++) c.drawImage(lights, x, y, w, h, 0, 0, w, h);
  hots.set(name, cv);
  return cv;
}

const colored = new Map<string, HTMLCanvasElement>();
/** How many colored pictures stay in memory; the oldest goes first. */
const KEEP = 24;

function light(name: Light, color: string): HTMLCanvasElement | undefined {
  const key = name + color;
  const had = colored.get(key);
  if (had || !lit) return had;
  if (colored.size >= KEEP) colored.delete(colored.keys().next().value!);
  const [x, y, w, h] = LIGHT[name];
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  c.fillStyle = color;
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'multiply';
  c.drawImage(lights, x, y, w, h, 0, 0, w, h);
  c.globalCompositeOperation = 'lighter';
  c.drawImage(hot(name), 0, 0);
  colored.set(key, cv);
  return cv;
}

/** Shock waves in these colors can happen any moment: colors them ahead. */
export function wantShocks(colors: string[]) {
  bake('shocks', function* (): Recipe {
    yield hot('shock');
    for (const c of colors) yield light('shock', c);
  }, false, () => lit);
}

/** The spot where lightning or a beam strikes: threads of light in all directions. */
export function drawZap(c: Ctx, x: number, y: number, r: number, color: string, clock: number, alpha = 1) {
  const im = light('zap', color);
  if (!im) return;
  const n = Math.floor(clock * 26) + Math.floor(x);
  const w = im.width / 3;
  c.globalAlpha = alpha;
  under(c, place(x, y, pick(n) * TAU), () => c.drawImage(im, Math.floor(pick(n + 9) * 3) * w, 0, w, im.height, -r, -r, r * 2, r * 2));
}

/** Lightning. It jumps to another path 26 times a second. */
export function drawBolt(c: Ctx, b: Line & { color: string }, index: number, clock: number, alpha: number) {
  const im = light('arc', b.color);
  const len = Math.hypot(b.x2 - b.x1, b.y2 - b.y1) || 1;
  c.globalAlpha = alpha;
  if (!im) {
    c.strokeStyle = b.color;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(b.x1, b.y1);
    c.lineTo(b.x2, b.y2);
    return c.stroke();
  }
  const n = Math.floor(clock * 26) * 7 + index * 3;
  const count = Math.max(1, Math.round(len / 150));
  const L = len / count;
  const h = Math.min(46, Math.max(17, L * 0.3));
  under(c, along(b), () => {
    let side = 1;
    for (let i = 0; i < count; i++) {
      const k = Math.floor(pick(n + i) * 16);
      // Upside down it is another path.
      if (k & 1) c.scale(1, (side = -side) && -1);
      c.drawImage(im, ((k >> 1) % 2) * 256, (k >> 2) * 64, 256, 64, i * L, -h / 2, L, h);
    }
    c.scale(1, side);
  });
  drawZap(c, b.x2, b.y2, 17 + h * 0.45, b.color, clock + index, alpha);
  drawZap(c, b.x1, b.y1, 13, b.color, clock + index + 5, alpha * 0.8);
}

/** The wall of air a blast pushes ahead of it, `r` wide by now. */
export function drawShock(c: Ctx, x: number, y: number, r: number, color: string, alpha: number, lite: boolean) {
  const im = lite ? undefined : light('shock', color);
  c.globalAlpha = alpha;
  if (!im) {
    c.strokeStyle = color;
    c.lineWidth = 5;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    return c.stroke();
  }
  // The front of the wave is at 0.945 of the picture.
  const h = r / 0.945;
  under(c, place(x, y, pick(x + y) * TAU), () => c.drawImage(im, -h, -h, h * 2, h * 2));
}

/** How wide a frost wave gets before its cold air is only a line: a picture as big as the screen is slow to add. */
const WIDE = 300;
/** The cold air a frost wave drags along. */
export function drawRime(c: Ctx, x: number, y: number, r: number, alpha: number, lite: boolean) {
  const im = lite ? undefined : light('rime', '#a8dcff');
  const k = im ? clamp01((WIDE + 60 - r) / 60) : 0;
  if (k < 1) {
    c.globalAlpha = alpha * (1 - k) * 0.6;
    c.strokeStyle = '#cdeeff';
    c.lineWidth = 9;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.stroke();
  }
  if (!im || k <= 0) return;
  const h = r / 0.925;
  c.globalAlpha = alpha * k;
  under(c, place(x, y, pick(x - y) * TAU), () => c.drawImage(im, -h, -h, h * 2, h * 2));
}

/** A beam of light `half` wide to each side of its middle, haze included. */
export function drawBeamOf(c: Ctx, l: Line, half: number, color: string, clock: number) {
  const im = light('beam', color);
  const len = Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
  c.globalAlpha = 1;
  if (!im) {
    c.strokeStyle = color;
    c.lineWidth = half * 0.4;
    c.beginPath();
    c.moveTo(l.x1, l.y1);
    c.lineTo(l.x2, l.y2);
    return c.stroke();
  }
  const L = (half * 2 * im.width) / im.height;
  under(c, along(l), () => {
    // Twice, racing along at two speeds, so its threads never sit still.
    for (const [speed, a, h] of [[1500, 1, half], [-900, 0.55, -half * 1.25]] as const) {
      c.globalAlpha = a;
      const first = (((clock * speed) % L) + L) % L;
      for (let at = first - L; at < len; at += L) {
        const from = Math.max(0, at);
        const to = Math.min(len, at + L);
        if (to > from) c.drawImage(im, ((from - at) / L) * im.width, 0, ((to - from) / L) * im.width, im.height, from, -h, to - from, h * 2);
      }
    }
  });
  c.globalAlpha = 1;
}

/** Half the size of the black hole's swirl; the hole in its middle is 0.165 of that. */
const SWIRL = 158;
/** The gas around a black hole, `k` (0 to 1) grown. */
export function drawSwirl(c: Ctx, x: number, y: number, k: number, clock: number, lite: boolean) {
  const im = light('swirl', '#7a2cff');
  if (!im) return;
  const layer = (size: number, turn: number, a: number) => {
    const h = SWIRL * k * size;
    c.globalAlpha = a;
    under(c, place(x, y, turn), () => c.drawImage(im, -h, -h, h * 2, h * 2));
  };
  layer(1, clock * 3.4, 0.62);
  layer(0.74, clock * 6.2 + 1, 0.5);
  if (lite) return;
  // What it pulls in: a wide ring of gas that shrinks onto it, over and over.
  const q = (clock * 1.25) % 1;
  layer(1.35 - 0.75 * q, clock * 2.2 + Math.floor(clock * 1.25) * 2, 0.45 * Math.sin(q * Math.PI));
}

let core: HTMLCanvasElement | undefined;
/** The hole itself: nothing at all, with a thin ring of light bent around it. Not for the glow pass. */
export function drawCore(c: Ctx, x: number, y: number, k: number) {
  if (!core) {
    core = document.createElement('canvas');
    core.width = core.height = 128;
    const g = core.getContext('2d')!;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, col] of [
      [0, '#000'], [0.6, '#020005'], [0.68, 'rgba(60,20,120,1)'], [0.72, 'rgba(236,214,255,1)'],
      [0.77, 'rgba(190,130,255,0.75)'], [0.86, 'rgba(130,60,255,0.22)'], [1, 'rgba(120,50,255,0)'],
    ] as const) r.addColorStop(at, col);
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  }
  const h = (SWIRL * 0.74 * 0.165 * k) / 0.68;
  c.globalAlpha = 1;
  c.drawImage(core, x - h, y - h, h * 2, h * 2);
}

let blob: HTMLCanvasElement | null = null;

/** A glossy bubble of slime, r = its size. The caller sets how clear it is. */
export function drawBubble(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  if (!blob) {
    blob = document.createElement('canvas');
    blob.width = blob.height = 48;
    const g = blob.getContext('2d')!;
    const body = g.createRadialGradient(24, 26, 2, 24, 24, 23);
    body.addColorStop(0, 'rgba(120,190,30,0.55)');
    body.addColorStop(0.62, 'rgba(96,160,20,0.85)');
    body.addColorStop(0.86, 'rgba(44,84,10,0.95)');
    body.addColorStop(1, 'rgba(20,40,6,0)');
    g.fillStyle = body;
    g.fillRect(0, 0, 48, 48);
    // Light pooled at the bottom, a window reflected at the top.
    const low = g.createRadialGradient(28, 34, 1, 28, 33, 11);
    low.addColorStop(0, 'rgba(228,255,120,0.9)');
    low.addColorStop(1, 'rgba(228,255,120,0)');
    g.fillStyle = low;
    g.fillRect(0, 0, 48, 48);
    g.fillStyle = 'rgba(255,255,240,0.92)';
    g.beginPath();
    g.ellipse(17, 14, 5.5, 3.2, -0.6, 0, Math.PI * 2);
    g.fill();
  }
  ctx.drawImage(blob, x - r, y - r, r * 2, r * 2);
}
