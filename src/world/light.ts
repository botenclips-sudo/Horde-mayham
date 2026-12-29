/**
 * Flashlight: a soft beam sprite instead of a hard wedge, and walls that throw shadows in it.
 * The beam is drawn on its own small canvas, shadows are cut out of it, and the result both
 * lifts the darkness and adds a little warm light to what it hits.
 */
import { bake, type Recipe } from '../bakery';
import type { Wall } from '../maps';
import { canvas } from './assets';

const LEN = 256;
const HALF = 230;
let beamCv: HTMLCanvasElement | null = null;

const ss = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How bright a torch is `a` off its middle and `r` of its reach away, 0 to 1. */
export function beamAt(a: number, r: number): number {
  const core = 1 - ss(0.2, 0.56, a);
  const skirt = 1 - ss(0.4, 1.0, a);
  // A real torch has a brighter ring near the edge of its hot spot.
  const ring = 0.12 * Math.exp(-(((a - 0.27) / 0.07) ** 2));
  const reach = (1 - ss(0.35, 1, r)) * ss(0, 0.05, r);
  return Math.min(1, (core * 0.92 + ring) * reach + skirt * 0.36 * (1 - ss(0.2, 0.85, r)));
}

/** The beam pointing right from (0, HALF): bright core, soft skirt, fading with distance. */
function beam(): HTMLCanvasElement {
  if (beamCv) return beamCv;
  const [c, x] = canvas(LEN, HALF * 2);
  const pic = x.createImageData(LEN, HALF * 2);
  const d = pic.data;
  // The lower half is the upper half, mirrored.
  for (let y = 0; y <= HALF; y++) {
    const up = (HALF - y) * LEN * 4;
    const low = y < HALF ? (HALF + y) * LEN * 4 : up;
    for (let i = 0; i < LEN; i++) {
      const v = beamAt(Math.atan2(y, i + 0.01), Math.sqrt(i * i + y * y) / LEN);
      const k = i * 4;
      d[up + k] = d[low + k] = 255;
      d[up + k + 1] = d[low + k + 1] = 240;
      d[up + k + 2] = d[low + k + 2] = 214;
      d[up + k + 3] = d[low + k + 3] = v * 255;
    }
  }
  x.putImageData(pic, 0, 0);
  return (beamCv = c);
}

/** Paints the beam before the first run needs it. */
export const wantTorch = () =>
  bake('torch', function* (): Recipe {
    yield beam();
  });

export interface Torch {
  x: number;
  y: number;
  a: number;
  len: number;
  power: number;
}

/** Draws every torch and the shadows walls cast in its light. `c` is already in world units. */
export function drawTorches(c: CanvasRenderingContext2D, torches: Torch[], walls: Wall[], shadows: boolean) {
  const spr = beam();
  for (const t of torches) {
    c.save();
    c.translate(t.x, t.y);
    c.rotate(t.a);
    c.globalAlpha = t.power;
    c.globalCompositeOperation = 'lighter';
    c.drawImage(spr, 0, (-HALF / LEN) * t.len, t.len, ((HALF * 2) / LEN) * t.len);
    c.restore();
  }
  // With more than one light the shadows would cut holes in each other's beams, so only a lone torch throws them.
  if (!shadows || torches.length !== 1) return;
  const t = torches[0];
  c.globalCompositeOperation = 'destination-out';
  c.globalAlpha = 0.82;
  c.fillStyle = '#000';
  for (const w of walls) {
    if (w.kind === 'border' || w.kind === 'glass') continue;
    const nx = Math.max(w.x, Math.min(t.x, w.x + w.w));
    const ny = Math.max(w.y, Math.min(t.y, w.y + w.h));
    if (Math.hypot(nx - t.x, ny - t.y) > t.len || (nx === t.x && ny === t.y)) continue;
    shadow(c, t, w);
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
}

/** The area a box hides from the light: its two outermost corners stretched away from the torch. */
function shadow(c: CanvasRenderingContext2D, t: Torch, w: Wall) {
  // Start a little inside the box so the lit face keeps its light.
  const i = Math.min(8, w.w * 0.2, w.h * 0.2);
  const x0 = w.x + i;
  const x1 = w.x + w.w - i;
  const y0 = w.y + i;
  const y1 = w.y + w.h - i;
  const pts = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  const mid = Math.atan2((y0 + y1) / 2 - t.y, (x0 + x1) / 2 - t.x);
  let lo = 0;
  let hi = 0;
  let a0 = Infinity;
  let a1 = -Infinity;
  pts.forEach(([x, y], k) => {
    let a = Math.atan2(y - t.y, x - t.x) - mid;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    if (a < a0) (a0 = a), (lo = k);
    if (a > a1) (a1 = a), (hi = k);
  });
  const far = (k: number) => {
    const dx = pts[k][0] - t.x;
    const dy = pts[k][1] - t.y;
    const d = Math.hypot(dx, dy) || 1;
    return [t.x + (dx / d) * 1400, t.y + (dy / d) * 1400];
  };
  const [ax, ay] = far(lo);
  const [bx, by] = far(hi);
  c.beginPath();
  c.moveTo(pts[lo][0], pts[lo][1]);
  c.lineTo(ax, ay);
  c.lineTo(bx, by);
  c.lineTo(pts[hi][0], pts[hi][1]);
  c.closePath();
  c.fill();
}
