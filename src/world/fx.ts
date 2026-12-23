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

/** A light built into a model: where it sits, its halo, the pool it throws, and how it lives. */
interface Spark {
  x: number;
  y: number;
  h: number;
  r: number;
  a: number;
  rgb: string;
  /** Strength over time; `k` differs per piece so nothing beats in step. */
  f?: (t: number, k: number) => number;
  pool?: number;
  pa?: number;
}

const breathe = (t: number, k: number) => 0.8 + 0.2 * Math.sin(t * 1.6 + k);
const flame = (t: number, k: number) => 0.74 + 0.16 * Math.sin(t * 9 + k) + 0.1 * Math.sin(t * 15.7 + k * 2);
const fizz = (t: number, k: number) => 0.78 + 0.13 * Math.sin(t * 23 + k) + 0.09 * Math.sin(t * 37.1 + k * 3);
const alarm = (t: number, k: number) => ((t * 0.9 + k) % 1 < 0.5 ? 1 : 0.12);
const failing = (t: number, k: number) => (Math.sin(t * 7 + k) + Math.sin(t * 17.3 + k * 3) > -0.9 ? 1 : 0.25);

const SCREEN = { r: 26, a: 0.42, rgb: '90,215,245', h: 45, pool: 88, pa: 0.13, f: failing };
const SKYLIGHT = { r: 24, a: 0.34, rgb: '255,176,86', h: 76, pool: 120, pa: 0.12, f: breathe };
const SPARKS: Record<string, Spark[]> = {
  tube_a: [
    { x: 0, y: 0, h: 70, r: 38, a: 0.42, rgb: '70,255,176', f: breathe, pool: 150, pa: 0.17 },
    { x: 0, y: 25, h: 16, r: 9, a: 0.7, rgb: '120,255,190' },
  ],
  tube_b: [{ x: 0, y: 25, h: 16, r: 15, a: 0.9, rgb: '255,70,44', f: alarm, pool: 70, pa: 0.14 }],
  bench_h: [{ x: -62, y: -9, ...SCREEN }],
  bench_v: [{ x: -9, y: 50, ...SCREEN }],
  bench_s: [{ x: -9, y: 41, ...SCREEN }],
  cabinet: [
    { x: 11, y: -11, h: 54, r: 10, a: 0.9, rgb: '255,60,36', f: alarm, pool: 80, pa: 0.12 },
    { x: 16, y: -3, h: 53, r: 15, a: 0.4, rgb: '90,255,170', f: failing },
  ],
  hut: [
    { x: -58, y: 32, ...SKYLIGHT },
    { x: 46, y: 33, ...SKYLIGHT },
    { x: -20, y: -34, ...SKYLIGHT },
  ],
  crypt: [{ x: 58, y: -28, h: 60, r: 30, a: 0.3, rgb: '120,230,190', f: breathe }],
  crypt_b: [{ x: 58, y: -28, h: 60, r: 30, a: 0.3, rgb: '120,230,190', f: breathe }],
  flare: [
    { x: 0, y: 0, h: 4, r: 21, a: 0.62, rgb: '255,84,60', f: fizz, pool: 84, pa: 0.2 },
    { x: 0, y: 0, h: 5, r: 6, a: 0.95, rgb: '255,222,206', f: fizz },
  ],
  beacon: [{ x: 0, y: 0, h: 20, r: 17, a: 0.85, rgb: '255,150,40', f: alarm, pool: 70, pa: 0.16 }],
  candles: [{ x: 0, y: -1, h: 8, r: 22, a: 0.6, rgb: '255,176,80', f: flame, pool: 96, pa: 0.22 }],
};

/** Which pieces have lights built in, and which smoke: worked out once per map, not per frame. */
export const isLit = (p: Piece) => p.name in SPARKS;
export const isSmoky = (p: Piece) => p.name === 'car_burnt' || p.name === 'hut';
export const isCar = (p: Piece) => p.name === 'police' || p.name === 'car_red' || p.name === 'car_burnt';

/** Pools of light around lit models, for the small darkness layer. */
export function sparkPools(c: CanvasRenderingContext2D, v: View, p: Piece, t: number) {
  const list = SPARKS[p.name];
  if (!list || !near(v, p, 260)) return;
  for (const q of list) if (q.pool) glow(c, q.rgb, p.x + (p.flip ? -q.x : q.x), p.y + q.y + 14, q.pool, q.pa! * (q.f?.(t, p.x) ?? 1));
}

/** The lit parts themselves, drawn additively after the darkness. */
export function sparkLights(c: CanvasRenderingContext2D, v: View, p: Piece, t: number) {
  const list = SPARKS[p.name];
  if (!list || !near(v, p, 140)) return;
  for (const q of list) {
    const s = p.s ?? 1;
    const [x, y] = v.lite ? [p.x + (p.flip ? -q.x : q.x) * s, p.y + q.y * s] : up(v, p.x + (p.flip ? -q.x : q.x) * s, p.y + q.y * s, q.h);
    glow(c, q.rgb, x, y, q.r, q.a * (q.f?.(t, p.x) ?? 1));
  }
}

/** Smoke rising toward the camera: from the burnt wreck and from the huts' stove pipes. */
export function chimney(c: CanvasRenderingContext2D, v: View, p: Piece, t: number) {
  const wreck = p.name === 'car_burnt';
  if (!near(v, p, 200)) return;
  const x0 = p.x + (wreck ? 46 : p.flip ? -34 : 34);
  const y0 = p.y - (wreck ? 0 : 20);
  for (let i = 0; i < 6; i++) {
    const q = (t * 0.16 + i / 6 + p.x) % 1;
    const [x, y] = up(v, x0 + q * 46 + Math.sin(t * 0.7 + i * 2.1) * 7, y0 - q * 26 + Math.cos(t * 0.5 + i) * 5, (wreck ? 28 : 108) + q * (wreck ? 190 : 150));
    glow(c, wreck ? '34,34,38' : '150,160,172', x, y, (wreck ? 15 : 8) + q * (wreck ? 62 : 44), (wreck ? 0.34 : 0.3) * Math.min(1, q * 6) * (1 - q));
  }
  c.globalAlpha = 1;
}

export interface Vent {
  x: number;
  y: number;
  phase: string;
}
const VENT = 56;

/** The ring around a vent: quiet, flashing a warning, or blazing while it blows. */
export function ventGlow(c: CanvasRenderingContext2D, v: View, q: Vent, t: number) {
  if (Math.abs(q.x - v.x) > v.hw + 80 || Math.abs(q.y - v.y) > v.hh + 80) return;
  const idle = q.phase !== 'warn' && q.phase !== 'blast';
  glow(c, '255,90,30', q.x, q.y, 46, idle ? 0.14 + 0.05 * Math.sin(t * 2 + q.x) : 0.5);
  c.globalAlpha = 1;
  if (idle) return;
  const on = q.phase === 'blast' || Math.floor(t * 8) % 2 === 0;
  c.strokeStyle = q.phase === 'blast' ? '#ff6a3a' : on ? '#ffd23f' : 'rgba(255,210,63,0.3)';
  c.lineWidth = 6;
  c.beginPath();
  c.arc(q.x, q.y, VENT + 2, 0, Math.PI * 2);
  c.stroke();
}

const puffs = new Map<string, HTMLCanvasElement>();
/** A lumpy cloud lit from the upper left: a pale side, a shaded side and soft gaps. */
function puff(light: string, dark: string): HTMLCanvasElement {
  const key = light + dark;
  let cv = puffs.get(key);
  if (cv) return cv;
  let c: CanvasRenderingContext2D;
  [cv, c] = canvas(128, 128);
  let s = 11;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.3;
    const d = Math.sqrt(r()) * 34;
    const R = 13 + r() * 13;
    const x = 64 + Math.cos(a) * d;
    const y = 64 + Math.sin(a) * d;
    glow(c, dark, x + 4, y + 5, R, 0.34);
    glow(c, light, x - 3, y - 4, R * 0.8, 0.42);
  }
  c.globalAlpha = 1;
  puffs.set(key, cv);
  return cv;
}

/** Steam: a wisp from a quiet vent, a boiling column that fills the whole ring while it blows. */
export function drawSteam(c: CanvasRenderingContext2D, v: View, q: Vent, t: number) {
  if (Math.abs(q.x - v.x) > v.hw + 160 || Math.abs(q.y - v.y) > v.hh + 160) return;
  const blow = q.phase === 'blast';
  if (v.lite && !blow) return;
  const n = blow ? (v.lite ? 9 : 15) : q.phase === 'warn' ? 6 : 3;
  const img = puff('236,242,244', '128,140,148');
  for (let i = 0; i < n; i++) {
    const k = (t * (blow ? 1.25 : 0.32) + i / n) % 1;
    const a = i * 2.4 + q.x;
    const o = VENT * (blow ? 0.78 : 0.5) * Math.sqrt((i * 0.37 + 0.12) % 1);
    const [x, y] = up(v, q.x + Math.cos(a) * o + k * 10, q.y + Math.sin(a) * o - k * 14, k * (blow ? 240 : 170));
    const R = (blow ? 26 : 14) + k * (blow ? 52 : 46);
    c.globalAlpha = (blow ? 0.8 : 0.24) * Math.min(1, k * 7) * (1 - k);
    c.save();
    c.translate(x, y);
    c.rotate(i * 1.7 + t * (i % 2 ? 0.7 : -0.6));
    c.drawImage(img, -R, -R, R * 2, R * 2);
    c.restore();
  }
  c.globalAlpha = 1;
}

/** Falling snow over the whole screen: soft flakes at three depths, or long streaks in a blizzard. */
export function drawSnowfall(c: CanvasRenderingContext2D, w: number, h: number, t: number, wx: number, wy: number, n: number, blow: boolean) {
  const W = w + 60;
  const H = h + 60;
  const flake = colorBlob('255,255,255');
  c.lineCap = 'round';
  for (let layer = 0; layer < 3; layer++) {
    const z = 0.55 + layer * 0.42;
    if (blow) c.beginPath();
    for (let i = layer; i < n; i += 3) {
      const d = z * (0.88 + ((i * 37) % 10) / 40);
      const sway = blow ? 0 : Math.sin(t * (0.7 + ((i * 13) % 7) / 9) + i) * 16 * z;
      const x = ((((i * 211.7 + t * wx * d) % W) + W) % W) - 30 + sway;
      const y = ((((i * 97.3 + t * wy * d) % H) + H) % H) - 30;
      if (blow) {
        c.moveTo(x, y);
        c.lineTo(x - wx * 0.032 * d, y - wy * 0.032 * d);
      } else {
        const R = 1.7 + 1.9 * layer * (0.7 + ((i * 29) % 10) / 16);
        c.globalAlpha = layer === 2 ? 0.5 : 0.85;
        c.drawImage(flake, x - R, y - R, R * 2, R * 2);
      }
    }
    if (blow) {
      c.globalAlpha = 0.26 + 0.14 * layer;
      c.strokeStyle = '#ffffff';
      c.lineWidth = 0.8 + layer * 0.75;
      c.stroke();
    }
  }
  c.lineCap = 'butt';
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
