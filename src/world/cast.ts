/**
 * Shadows that move. Whoever stands in a light throws one away from it: your torch, your friends' torches, street
 * lamps, muzzle flashes and blasts. Each light counts as much as it lights that spot, so a shadow swings over when
 * somebody walks from one into the next. They lie on the floor, below everybody: nobody gets harder to see.
 */
import { canvas } from './assets';
import { beamAt } from './light';

/** A light that throws shadows. */
export interface Shine {
  x: number;
  y: number;
  /** How far it reaches. */
  r: number;
  /** How bright, 0 to 1. */
  power: number;
  /** How low it stands: a torch or a blast makes long shadows, a lamp on its post short ones. */
  low: number;
  /** A torch: where it points. */
  a?: number;
}

/** One shadow: where it falls, how far past the body, and how dark. */
export interface Fall {
  a: number;
  len: number;
  dark: number;
}

/** The shadows of the last one asked about. Used again for everybody, so a crowd costs no memory. */
export const falls: Fall[] = Array.from({ length: 3 }, () => ({ a: 0, len: 0, dark: 0 }));

/** What lights a shadow itself: the night sky. */
const SKY = 0.4;
const DARKEST = 0.95;
/** Lighter than this it is not worth drawing. They fade out toward it, so nothing pops. */
const FAINT = 0.12;
/** The longest a shadow gets, in body radiuses. */
const LONGEST = 3;

/** Works out the shadows of a body of radius `r` and height `tall` at a spot. They are in `falls` then; returns how many. */
export function castBy(shines: Shine[], x: number, y: number, r: number, tall = 1): number {
  let n = 0;
  let all = SKY;
  for (const s of shines) {
    const dx = x - s.x;
    const dy = y - s.y;
    const d = Math.hypot(dx, dy);
    // Whoever carries a light stands in its middle.
    if (d > s.r || d < r * 0.5) continue;
    const a = Math.atan2(dy, dx);
    let w = s.power;
    if (s.a === undefined) {
      const t = 1 - d / s.r;
      w *= t * t * (3 - 2 * t);
    } else {
      const off = Math.abs(a - s.a) % (Math.PI * 2);
      w *= beamAt(Math.min(off, Math.PI * 2 - off), d / s.r);
    }
    if (w < 0.06) continue;
    all += w;
    // Two lights on the same side, like your torch and the flash of your gun, make one shadow.
    let same = -1;
    for (let i = 0; i < n; i++) if (Math.cos(falls[i].a - a) > 0.97) same = i;
    if (same >= 0) {
      falls[same].dark += w;
      continue;
    }
    let at = n;
    if (n < falls.length) n++;
    else {
      at = 0;
      for (let i = 1; i < n; i++) if (falls[i].dark < falls[at].dark) at = i;
      if (falls[at].dark >= w) continue;
    }
    const most = r * LONGEST;
    falls[at].a = a;
    falls[at].len = most * (1 - Math.exp((-d * s.low * tall) / most));
    falls[at].dark = w;
  }
  for (let i = 0; i < n; i++) falls[i].dark = Math.max(0, (falls[i].dark * DARKEST) / all - FAINT) / (1 - FAINT);
  return n;
}

// ------------------------------------------------------------------ their shapes

/** Pixels per shape: so few that a shadow comes out soft. */
const CELL = 40;
const COLS = 16;
const ROWS = 14;
/** The part of a cell that is not empty. */
type Cut = [x: number, y: number, w: number, h: number];
const cells = new Map<string, number>();
const cuts: Cut[] = [];
let sheet: [HTMLCanvasElement, CanvasRenderingContext2D] | null = null;
let desk: CanvasRenderingContext2D | null = null;

/**
 * Which cell of the sheet the shape `key` is in; `paint` draws it the first time, from the middle, `wide` pixels wide.
 * All of them are on one sheet: a crowd's shadows are then a single picture to the graphics chip.
 */
export function shape(key: string, paint: (c: CanvasRenderingContext2D, wide: number) => void): number {
  const done = cells.get(key);
  if (done !== undefined) return done;
  if (cells.size >= COLS * ROWS) return cells.get('round') ?? 0;
  const at = cells.size;
  cells.set(key, at);
  sheet ??= canvas(COLS * CELL, ROWS * CELL);
  if (!desk) {
    const c = document.createElement('canvas');
    c.width = c.height = CELL;
    desk = c.getContext('2d', { willReadFrequently: true })!;
    desk.imageSmoothingQuality = 'high';
    desk.fillStyle = '#000';
  }
  const c = desk;
  c.clearRect(0, 0, CELL, CELL);
  c.save();
  c.translate(CELL / 2, CELL / 2);
  // Twice, or thin legs would leave next to nothing.
  for (let i = 0; i < 2; i++) paint(c, CELL);
  c.restore();
  // Whatever it looks like: its shadow is black.
  c.globalCompositeOperation = 'source-in';
  c.fillRect(0, 0, CELL, CELL);
  c.globalCompositeOperation = 'source-over';
  cuts[at] = cutOf(c.getImageData(0, 0, CELL, CELL).data);
  sheet[1].drawImage(c.canvas, (at % COLS) * CELL, Math.floor(at / COLS) * CELL);
  return at;
}

/** Where in a cell anything is: drawing the empty rest of it would cost time for nothing. */
function cutOf(px: Uint8ClampedArray): Cut {
  let [x0, y0, x1, y1] = [CELL, CELL, 0, 0];
  for (let i = 3; i < px.length; i += 4) {
    if (px[i] < 10) continue;
    const n = (i - 3) / 4;
    const [x, y] = [n % CELL, Math.floor(n / CELL)];
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x + 1);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y + 1);
  }
  return x1 > x0 ? [x0, y0, x1 - x0, y1 - y0] : [0, 0, 1, 1];
}

/** Draws a shape around the middle of the canvas, `size` wide. */
export function drawShape(c: CanvasRenderingContext2D, at: number, size: number) {
  const [x, y, w, h] = cuts[at];
  const k = size / CELL;
  c.drawImage(sheet![0], (at % COLS) * CELL + x, Math.floor(at / COLS) * CELL + y, w, h, x * k - size / 2, y * k - size / 2, w * k, h * k);
}

/** A round body, for everything without a shape of its own. */
export const round = () =>
  shape('round', (c, wide) => {
    const g = c.createRadialGradient(0, 0, wide * 0.18, 0, 0, wide * 0.46);
    g.addColorStop(0, '#000');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(-wide / 2, -wide / 2, wide, wide);
  });

/** How wide the shape of somebody standing is, in units: they are in its middle, looking right. */
export const STANDING = 40;

/** Somebody standing: head and shoulders. */
export const standing = () =>
  shape('standing', (c, wide) => {
    c.scale(wide / STANDING, wide / STANDING);
    c.beginPath();
    c.ellipse(-1, 0, 7, 13, 0, 0, Math.PI * 2);
    c.arc(1, 0, 7, 0, Math.PI * 2);
    c.fill();
    c.scale(STANDING / wide, STANDING / wide);
  });
