/** Things on the map that move by themselves: flashing police lights, a smoldering wreck, hazard lights, mist. */
import { canvas, colorBlob } from './assets';
import type { Piece, View } from './scene';

const CAM = 1150;

const glow = (c: CanvasRenderingContext2D, rgb: string, x: number, y: number, r: number, a: number) => {
  if (a <= 0.004) return;
  c.globalAlpha = Math.min(1, a);
  c.drawImage(colorBlob(rgb), x - r, y - r, r * 2, r * 2);
};

/** Where a point `h` above the floor shows up. */
const up = (v: View, x: number, y: number, h: number): [number, number] => {
  const k = CAM / (CAM - h);
  return [v.x + (x - v.x) * k, v.y + (y - v.y) * k];
};

const near = (v: View, p: Piece, r: number) => Math.abs(p.x - v.x) < v.hw + r && Math.abs(p.y - v.y) < v.hh + r;

/** How lit a car's lights are at time `t`: [strength, color, side]. */
function policeBeat(t: number): { on: boolean; red: boolean } {
  // Two quick flashes of red, then two of blue.
  const beat = (t * 1.35) % 1;
  const q = (beat % 0.5) / 0.5;
  return { on: q < 0.22 || (q > 0.34 && q < 0.6), red: beat < 0.5 };
}
const ember = (t: number) => 0.7 + 0.18 * Math.sin(t * 11) + 0.12 * Math.sin(t * 17.3 + 1);
const blink = (t: number) => (t * 1.1) % 1 < 0.45;

/** The wide pools of light cars throw on the ground: painted on the small darkness layer, so they cost next to nothing. */
export function carPools(c: CanvasRenderingContext2D, v: View, p: Piece, t: number) {
  if (!near(v, p, 280)) return;
  if (p.name === 'police') {
    const { on, red } = policeBeat(t);
    if (on) glow(c, red ? '255,34,30' : '40,96,255', p.x - 12, p.y + (red ? -70 : 70), 220, 0.24);
  } else if (p.name === 'car_red') {
    if (blink(t)) for (const x of [66, -69]) glow(c, '255,140,30', p.x + x, p.y, 74, 0.24);
  } else if (p.name === 'car_burnt') glow(c, '255,96,24', p.x + 44, p.y + 2, 130, 0.26 * ember(t));
}

/** The lamps themselves, drawn additively after the darkness. `t` = seconds. */
export function carLights(c: CanvasRenderingContext2D, v: View, p: Piece, t: number) {
  if (!near(v, p, 120)) return;
  if (p.name === 'police') {
    const { on, red } = policeBeat(t);
    if (!on) return;
    const [x, y] = up(v, p.x - 12, p.y + (red ? -9 : 9), 55);
    glow(c, red ? '255,34,30' : '40,96,255', x, y, 34, 0.8);
    glow(c, red ? '255,200,190' : '200,220,255', x, y, 11, 0.9);
  } else if (p.name === 'car_red') {
    // Hazard lights somebody left on.
    if (blink(t)) for (const [dx, dy] of [[66, -25], [66, 25], [-69, -25], [-69, 25]]) glow(c, '255,180,80', p.x + dx, p.y + dy, 13, 0.85);
  } else if (p.name === 'car_burnt') {
    // Embers under the hood.
    const f = ember(t);
    glow(c, '255,120,36', p.x + 48, p.y - 4, 26, 0.5 * f);
    glow(c, '255,180,90', p.x + 52 + Math.sin(t * 7) * 2, p.y + 6, 9, 0.7 * f);
  }
}

/** Smoke rising toward the camera from the burnt wreck. */
export function wreckSmoke(c: CanvasRenderingContext2D, v: View, p: Piece, t: number) {
  if (p.name !== 'car_burnt' || v.lite || !near(v, p, 200)) return;
  for (let i = 0; i < 6; i++) {
    const q = (t * 0.16 + i / 6) % 1;
    const [x, y] = up(v, p.x + 46 + q * 46 + Math.sin(t * 0.7 + i * 2.1) * 7, p.y - q * 26 + Math.cos(t * 0.5 + i) * 5, 28 + q * 190);
    glow(c, '34,34,38', x, y, 15 + q * 62, 0.34 * Math.min(1, q * 6) * (1 - q));
  }
  c.globalAlpha = 1;
}

let mistCv: HTMLCanvasElement | null = null;
const MIST = 256;

/** A soft cloud picture that tiles. */
function mist(): HTMLCanvasElement {
  if (mistCv) return mistCv;
  const [cv, c] = canvas(MIST, MIST);
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const x = r() * MIST;
    const y = r() * MIST;
    const R = 26 + r() * 58;
    for (const ox of [-MIST, 0, MIST])
      for (const oy of [-MIST, 0, MIST]) glow(c, '255,255,255', x + ox, y + oy, R, 0.1 + r() * 0.12);
  }
  return (mistCv = cv);
}

const M = typeof DOMMatrix === 'undefined' ? null : new DOMMatrix();

/** Mist drifting over the ground. `c` is the darkness layer, in world units. */
export function drawMist(c: CanvasRenderingContext2D, v: View, t: number, rgb: string, a: number) {
  if (!M) return;
  const p = c.createPattern(dye(mist(), rgb), 'repeat')!;
  for (const [size, vx, vy, k] of [
    [900, 13, 5, 1],
    [560, -9, 7, 0.7],
  ]) {
    M.a = M.d = size / MIST;
    M.e = (t * vx) % size;
    M.f = (t * vy) % size;
    p.setTransform(M);
    c.globalAlpha = a * k;
    c.fillStyle = p;
    c.fillRect(v.x - v.hw, v.y - v.hh, v.hw * 2, v.hh * 2);
  }
  c.globalAlpha = 1;
}

const dyes = new Map<string, HTMLCanvasElement>();
function dye(img: HTMLCanvasElement, rgb: string) {
  let d = dyes.get(rgb);
  if (d) return d;
  const [cv, c] = canvas(MIST, MIST);
  d = cv;
  c.drawImage(img, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = `rgb(${rgb})`;
  c.fillRect(0, 0, MIST, MIST);
  dyes.set(rgb, d);
  return d;
}
