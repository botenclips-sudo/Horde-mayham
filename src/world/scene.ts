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
  /** Branches and the like: no solid sides, each layer just floats at its own height. */
  thin?: boolean;
}

/** Height of a piece's highest layer above the floor. */
export function topOf(p: Piece) {
  const e = entry(p.name);
  return e?.l ? e.l[e.l.length - 1].t * (p.h ?? 1) * (p.s ?? 1) : 0;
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
  const glass = p.name.startsWith('glass');
  for (const l of e.l) {
    const k0 = lean(l.b * hs);
    const k1 = lean(l.t * hs);
    if (!v.lite && !p.thin) {
      const n = Math.min(9, Math.ceil(((k1 - k0) * d * v.px) / 2.4));
      // The pane of a glass wall is see-through: its sides only tint what is behind them.
      const pane = glass && l.b > 0;
      const side = n > 0 ? tinted(e.s, l.r, pane ? '#9fdcd8' : l.c, pane ? 0.6 : 0.82) : null;
      if (pane) c.globalAlpha = 0.16;
      for (let i = 0; i < n; i++) stamp(c, v, side!, null, l.r, p, k0 + ((k1 - k0) * i) / n);
      if (pane) c.globalAlpha = 0.92;
    }
    stamp(c, v, white ? tinted(e.s, l.r, '#ffffff', 0.85) : img, white ? null : l.r, l.r, p, v.lite ? 1 : k1);
  }
  if (glass) c.globalAlpha = 1;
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
  /** A strip of light under the coping. */
  strip?: string;
}

const faces = new Map<string, HTMLCanvasElement>();

/** The inside face of a wall: courses of brick, darker toward the floor, lighter just under the coping. */
function faceOf(w: WallLook): HTMLCanvasElement {
  const key = `${w.face}${w.mortar}${w.row}${w.len}${w.strip}`;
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
  if (w.strip) {
    c.fillStyle = w.strip;
    for (let x = 8; x < 400; x += w.len) c.fillRect(x, 12, w.len - 16, 3);
  }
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

/** Zooms the canvas around the middle of the screen: how anything above the floor is placed. */
function rise(c: CanvasRenderingContext2D, v: View, k: number) {
  c.translate(v.x, v.y);
  c.scale(k, k);
  c.translate(-v.x, -v.y);
}

/** One upright face of a wall from `a` to `b`, standing on the line `at`: thin slices of masonry from floor to coping. */
function drawFace(c: CanvasRenderingContext2D, v: View, w: WallLook, hor: boolean, at: number, a: number, b: number) {
  const face = faceOf(w);
  const fs = face.width / 400;
  const k1 = lean(WALL_H);
  const d = Math.abs(hor ? at - v.y : at - v.x);
  const n = Math.min(26, Math.ceil((d * (k1 - 1) * v.px) / 1.6));
  const thick = Math.max(0.8, ((d * (k1 - 1)) / Math.max(1, n)) * 1.5);
  for (let j = 0; j < n; j++) {
    const t = (j + 0.5) / n;
    const sy = Math.min(face.height - 1, Math.floor((1 - t) * face.height));
    c.save();
    rise(c, v, 1 + (k1 - 1) * t);
    c.translate(hor ? 0 : at, hor ? at : 0);
    if (!hor) c.rotate(Math.PI / 2);
    for (let u = Math.floor(a / 400) * 400; u < b; u += 400) {
      const p = Math.max(a, u);
      const q = Math.min(b, u + 400);
      c.drawImage(face, (p - u) * fs, sy, (q - p) * fs, 1, p, -thick / 2, q - p + 0.3, thick);
    }
    c.restore();
  }
}

/** The coping on top of a wall, centred on the line `mid`. */
function drawCoping(c: CanvasRenderingContext2D, v: View, w: WallLook, hor: boolean, mid: number, a: number, b: number) {
  const e = entry(hor ? w.h : w.v);
  if (!e?.l) return;
  const [sx, sy, sw, sh, , , pw, ph] = e.l[0].r;
  const img = sheet(e.s);
  c.save();
  rise(c, v, v.lite ? 1 : lean(WALL_H));
  for (let u = Math.floor(a / 400) * 400; u < b; u += 400) {
    const p = Math.max(a, u);
    const q = Math.min(b, u + 400);
    if (hor) c.drawImage(img, sx + ((p - u) / 400) * sw, sy, ((q - p) / 400) * sw, sh, p, mid - ph / 2, q - p + 0.4, ph);
    else c.drawImage(img, sx, sy + ((p - u) / 400) * sh, sw, ((q - p) / 400) * sh, mid - pw / 2, p, pw, q - p + 0.4);
  }
  c.restore();
}

export function drawBorder(c: CanvasRenderingContext2D, v: View, runs: Run[], w: WallLook) {
  for (const r of runs) {
    // Distance from the middle of the screen to the inner edge, and whether it's near enough to see.
    const d = r.hor ? r.i - v.y : r.i - v.x;
    if (Math.abs(d) > (r.hor ? v.hh : v.hw) + 8) continue;
    const c0 = r.hor ? v.x : v.y;
    const half = r.hor ? v.hw : v.hh;
    const a = Math.max(r.a, c0 - half - 10);
    const b = Math.min(r.b, c0 + half + 10);
    if (b <= a) continue;
    if (!v.lite) drawFace(c, v, w, r.hor, r.i, a, b);
    drawCoping(c, v, w, r.hor, (r.o + r.i) / 2, Math.max(r.a, Math.floor(a / 400) * 400), Math.min(r.b, Math.ceil(b / 400) * 400));
  }
}

/** A free-standing masonry wall inside the map: the faces turned to the camera, then the coping. */
export function drawMasonry(c: CanvasRenderingContext2D, v: View, w: Wall, look: WallLook) {
  if (!seen(v, w.x + w.w / 2, w.y + w.h / 2, Math.max(w.w, w.h) / 2 + 20)) return;
  const x1 = w.x + w.w;
  const y1 = w.y + w.h;
  if (!v.lite) {
    if (v.y > y1) drawFace(c, v, look, true, y1, w.x, x1);
    else if (v.y < w.y) drawFace(c, v, look, true, w.y, w.x, x1);
    if (v.x > x1) drawFace(c, v, look, false, x1, w.y, y1);
    else if (v.x < w.x) drawFace(c, v, look, false, w.x, w.y, y1);
  }
  const hor = w.w >= w.h;
  if (hor) drawCoping(c, v, look, true, (w.y + y1) / 2, w.x, x1);
  else drawCoping(c, v, look, false, (w.x + x1) / 2, w.y, y1);
}

// ------------------------------------------------------------------ lamps

export interface Lamp {
  x: number;
  y: number;
  flicker: boolean;
}

export interface LampLook {
  /** Model of the head. */
  head: string;
  height: number;
  /** street = a mast leaning over the light, post = straight up under the head, hung = from a ceiling. */
  stand: 'street' | 'post' | 'hung';
  /** Colors: the wide pool on the ground, the halo around the head, the bulb. */
  pool: string;
  halo: string;
  bulb: string;
  /** How strong the pool is. */
  a: number;
}

export const STREET_LAMP: LampLook = { head: 'lamp_head', height: LAMP_H, stand: 'street', pool: '255,166,80', halo: '255,190,110', bulb: '255,226,170', a: 0.24 };

/** Where the mast stands: street lamps lean over the light they throw. */
export function lampFoot(l: Lamp, look: LampLook) {
  return { x: l.x + (look.stand === 'street' ? (l.x < WORLD_W / 2 ? -34 : 34) : 0), y: l.y };
}

export function lampHead(l: Lamp, v: View, look: LampLook) {
  const k = v.lite ? 1 : lean(look.height);
  return { x: v.x + (l.x - v.x) * k, y: v.y + (l.y - v.y) * k, k };
}

export function drawLamp(c: CanvasRenderingContext2D, v: View, l: Lamp, look: LampLook) {
  if (!seen(v, l.x, l.y, 90)) return;
  const f = lampFoot(l, look);
  const k = v.lite ? 1 : lean(look.height);
  const e = entry(look.head);
  const head = () => e?.l && stamp(c, v, sheet(e.s), e.l[0].r, e.l[0].r, { name: look.head, x: l.x, y: l.y, flip: look.stand === 'street' && l.x > WORLD_W / 2 }, k);
  if (look.stand === 'hung') return void head();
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
  head();
}

/** The model for a wall, sized so it covers the wall's collision box. */
export function fit(name: string, w: Wall, model: number, grow = 1): Piece {
  return { name, x: w.x + w.w / 2, y: w.y + w.h / 2, s: ((w.w > w.h ? w.w : w.h) / model) * grow };
}

export type { AtlasLayer };
