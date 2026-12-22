/**
 * Draws a map's solid things (cars, crates, walls, lamps) from the Blender renders, with height.
 *
 * The camera hangs CAM_H above the floor, so the top of anything tall slides away from the
 * middle of the screen: you see the side of a wall that faces you, and it shifts as you move.
 * Sides are built by stacking darkened copies of the top between floor and roof.
 */
import { BORDER, isInnerGate, type MapDef, type Wall, WORLD_H, WORLD_W } from '../maps';
import { type AtlasLayer, canvas, entry, type Rect, sheet, tinted } from './assets';

/** Camera height in world units. Lower = stronger lean. */
const CAM_H = 1150;
export const WALL_H = 78;
const LAMP_H = 150;

const lean = (h: number) => CAM_H / (CAM_H - h);

export interface View {
  /** World point in the middle of the screen. */
  x: number;
  y: number;
  /** Half the visible area in world units. */
  hw: number;
  hh: number;
  /** Canvas pixels per world unit. */
  px: number;
  /** Weak phone: tops only, no sides. */
  lite: boolean;
}

/** One model standing on the map. */
export interface Piece {
  name: string;
  x: number;
  y: number;
  /** Size multiplier. */
  s?: number;
  /** Taller or flatter than modeled. */
  h?: number;
  flip?: boolean;
}

const seen = (v: View, x: number, y: number, r: number) => Math.abs(x - v.x) < v.hw + r && Math.abs(y - v.y) < v.hh + r;

/** Draws one picture of a prop at height `k` (see lean). */
function stamp(c: CanvasRenderingContext2D, v: View, img: CanvasImageSource, r: Rect | null, l: Rect, p: Piece, k: number) {
  const s = (p.s ?? 1) * k;
  const x = v.x + (p.x - v.x) * k + (p.flip ? -l[4] : l[4]) * s;
  const y = v.y + (p.y - v.y) * k + l[5] * s;
  const w = l[6] * s;
  const h = l[7] * s;
  if (p.flip) {
    c.save();
    c.translate(x, y);
    c.scale(-1, 1);
    if (r) c.drawImage(img, r[0], r[1], r[2], r[3], -w / 2, -h / 2, w, h);
    else c.drawImage(img, -w / 2, -h / 2, w, h);
    c.restore();
  } else if (r) c.drawImage(img, r[0], r[1], r[2], r[3], x - w / 2, y - h / 2, w, h);
  else c.drawImage(img, x - w / 2, y - h / 2, w, h);
}

export function drawPiece(c: CanvasRenderingContext2D, v: View, p: Piece, white = false) {
  const e = entry(p.name);
  if (!e?.l) return;
  const big = e.l[0].r;
  if (!seen(v, p.x, p.y, Math.max(big[6], big[7]) * (p.s ?? 1) * 0.6 + 30)) return;
  const img = sheet(e.s);
  const hs = (p.h ?? 1) * (p.s ?? 1);
  const d = Math.hypot(p.x - v.x, p.y - v.y);
  for (const l of e.l) {
    const k0 = lean(l.b * hs);
    const k1 = lean(l.t * hs);
    if (!v.lite) {
      const n = Math.min(9, Math.ceil(((k1 - k0) * d * v.px) / 2.4));
      const side = n > 0 ? tinted(e.s, l.r, l.c, 0.82) : null;
      for (let i = 0; i < n; i++) stamp(c, v, side!, null, l.r, p, k0 + ((k1 - k0) * i) / n);
    }
    stamp(c, v, white ? tinted(e.s, l.r, '#ffffff', 0.85) : img, white ? null : l.r, l.r, p, v.lite ? 1 : k1);
  }
}

/** The shadow a piece throws, flat on the floor. */
export function drawShadow(c: CanvasRenderingContext2D, p: Piece, a = 1) {
  const e = entry(p.name);
  if (!e?.h) return;
  const s = p.s ?? 1;
  const r = e.h;
  c.globalAlpha = a;
  c.drawImage(sheet(e.s), r[0], r[1], r[2], r[3], p.x + (r[4] - r[6] / 2) * s, p.y + (r[5] - r[7] / 2) * s, r[6] * s, r[7] * s);
  c.globalAlpha = 1;
}

// ------------------------------------------------------------------ perimeter wall

export interface WallLook {
  /** Atlas strips for the top of a wall running across / down the screen. */
  h: string;
  v: string;
  /** Colors of the inner face: masonry and mortar. */
  face: string;
  mortar: string;
  /** Height of one course of bricks or panels, and how long each one is. */
  row: number;
  len: number;
}

const faces = new Map<string, HTMLCanvasElement>();

/** The inside face of a wall: courses of brick, darker toward the floor, lighter just under the coping. */
function faceOf(w: WallLook): HTMLCanvasElement {
  const key = w.face + w.mortar;
  let f = faces.get(key);
  if (f) return f;
  const S = 1.5;
  const [cv, c] = canvas(400 * S, WALL_H * S);
  f = cv;
  c.scale(S, S);
  c.fillStyle = w.mortar;
  c.fillRect(0, 0, 400, WALL_H);
  let i = 0;
  for (let y = 0, r = 0; y < WALL_H; y += w.row, r++)
    for (let x = r % 2 ? -w.len / 2 : 0; x < 400; x += w.len) {
      const n = Math.abs(Math.sin(++i * 12.9898) * 43758.5453) % 1;
      c.fillStyle = w.face;
      c.fillRect(x + 0.6, y + 0.6, w.len - 1.2, w.row - 1.2);
      c.fillStyle = n < 0.5 ? `rgba(0,0,0,${0.4 * (0.5 - n) * 2})` : `rgba(255,220,190,${0.16 * (n - 0.5) * 2})`;
      c.fillRect(x + 0.6, y + 0.6, w.len - 1.2, w.row - 1.2);
    }
  const g = c.createLinearGradient(0, 0, 0, WALL_H);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.12, 'rgba(0,0,0,0.12)');
  g.addColorStop(1, 'rgba(0,0,0,0.72)');
  c.fillStyle = g;
  c.fillRect(0, 0, 400, WALL_H);
  faces.set(key, cv);
  return f;
}

interface Run {
  /** Across (top and bottom walls) or down (left and right). */
  hor: boolean;
  /** The outer and inner edge. */
  o: number;
  i: number;
  a: number;
  b: number;
}

/** The perimeter, split at the gates. */
export function borderRuns(map: MapDef): Run[] {
  const out: Run[] = [];
  const cut = (hor: boolean, o: number, i: number, len: number, holes: number[]) => {
    let a = 0;
    for (const h of [...holes].sort((x, y) => x - y)) {
      if (h - 50 > a) out.push({ hor, o, i, a, b: h - 50 });
      a = h + 50;
    }
    if (a < len) out.push({ hor, o, i, a, b: len });
  };
  const g = map.gates.filter((q) => !isInnerGate(q));
  cut(true, 0, BORDER, WORLD_W, g.filter((q) => q.y < BORDER * 2).map((q) => q.x));
  cut(true, WORLD_H, WORLD_H - BORDER, WORLD_W, g.filter((q) => q.y > WORLD_H - BORDER * 2).map((q) => q.x));
  cut(false, 0, BORDER, WORLD_H, g.filter((q) => q.x < BORDER * 2).map((q) => q.y));
  cut(false, WORLD_W, WORLD_W - BORDER, WORLD_H, g.filter((q) => q.x > WORLD_W - BORDER * 2).map((q) => q.y));
  return out;
}

export function drawBorder(c: CanvasRenderingContext2D, v: View, runs: Run[], w: WallLook) {
  const face = faceOf(w);
  const fs = face.width / 400;
  const k1 = v.lite ? 1 : lean(WALL_H);
  for (const r of runs) {
    // Distance from the middle of the screen to the inner edge, and whether it's near enough to see.
    const d = r.hor ? r.i - v.y : r.i - v.x;
    if (Math.abs(d) > (r.hor ? v.hh : v.hw) + 8) continue;
    const c0 = r.hor ? v.x : v.y;
    const half = r.hor ? v.hw : v.hh;
    const a = Math.max(r.a, c0 - half - 10);
    const b = Math.min(r.b, c0 + half + 10);
    if (b <= a) continue;
    const at = (k: number) => {
      c.translate(v.x, v.y);
      c.scale(k, k);
      c.translate(-v.x, -v.y);
    };
    if (!v.lite) {
      // Inner face, one thin slice per couple of pixels of lean, floor to coping.
      const n = Math.min(26, Math.ceil((Math.abs(d) * (k1 - 1) * v.px) / 1.6));
      const thick = Math.max(0.8, ((Math.abs(d) * (k1 - 1)) / Math.max(1, n)) * 1.5);
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n;
        const sy = Math.min(face.height - 1, Math.floor((1 - t) * face.height));
        c.save();
        at(1 + (k1 - 1) * t);
        c.translate(r.hor ? 0 : r.i, r.hor ? r.i : 0);
        if (!r.hor) c.rotate(Math.PI / 2);
        for (let u = Math.floor(a / 400) * 400; u < b; u += 400) {
          const p = Math.max(a, u);
          const q = Math.min(b, u + 400);
          c.drawImage(face, (p - u) * fs, sy, (q - p) * fs, 1, p, -thick / 2, q - p + 0.3, thick);
        }
        c.restore();
      }
    }
    // The coping on top.
    const e = entry(r.hor ? w.h : w.v);
    if (!e?.l) continue;
    const [sx, sy, sw, sh, , , pw, ph] = e.l[0].r;
    const img = sheet(e.s);
    c.save();
    at(k1);
    const mid = (r.o + r.i) / 2;
    for (let u = Math.floor(a / 400) * 400; u < b; u += 400) {
      const p = Math.max(r.a, u);
      const q = Math.min(r.b, u + 400);
      if (r.hor) c.drawImage(img, sx + ((p - u) / 400) * sw, sy, ((q - p) / 400) * sw, sh, p, mid - ph / 2, q - p + 0.4, ph);
      else c.drawImage(img, sx, sy + ((p - u) / 400) * sh, sw, ((q - p) / 400) * sh, mid - pw / 2, p, pw, q - p + 0.4);
    }
    c.restore();
  }
}

// ------------------------------------------------------------------ street lamps

export interface Lamp {
  x: number;
  y: number;
  flicker: boolean;
}

/** Lamps lean over the light they throw: foot on one side, head above the lit spot. */
export function lampFoot(l: Lamp) {
  return { x: l.x + (l.x < WORLD_W / 2 ? -34 : 34), y: l.y };
}

export function lampHead(l: Lamp, v: View) {
  const k = v.lite ? 1 : lean(LAMP_H);
  return { x: v.x + (l.x - v.x) * k, y: v.y + (l.y - v.y) * k, k };
}

export function drawLamp(c: CanvasRenderingContext2D, v: View, l: Lamp) {
  if (!seen(v, l.x, l.y, 90)) return;
  const f = lampFoot(l);
  const k = v.lite ? 1 : lean(LAMP_H);
  const at = (x: number, y: number) => [v.x + (x - v.x) * k, v.y + (y - v.y) * k];
  const [tx, ty] = at(f.x, f.y);
  c.lineCap = 'round';
  for (const [w, col] of [
    [6.5, '#0d1013'],
    [4.6, '#3a4148'],
    [1.5, '#717b85'],
  ] as const) {
    const o = col === '#717b85' ? -1 : 0;
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(f.x + o, f.y + o);
    c.lineTo(tx + o, ty + o);
    const [hx, hy] = at(l.x, l.y);
    c.lineTo(hx + o, hy + o);
    c.stroke();
  }
  const flat = v.lite ? { ...v, lite: true } : v;
  const e = entry('lamp_head');
  if (e?.l) stamp(c, flat, sheet(e.s), e.l[0].r, e.l[0].r, { name: 'lamp_head', x: l.x, y: l.y, flip: l.x > WORLD_W / 2 }, k);
}

/** The model for a wall, sized so it covers the wall's collision box. */
export function fit(name: string, w: Wall, model: number, grow = 1): Piece {
  return { name, x: w.x + w.w / 2, y: w.y + w.h / 2, s: ((w.w > w.h ? w.w : w.h) / model) * grow };
}

export type { AtlasLayer };
