/**
 * Bakes a map's floor once into one big canvas: tiled materials, worn paint, cracks, puddles,
 * litter, and the shadows of everything that never moves.
 */
import { BORDER, type MapDef, type Wall, WORLD_H, WORLD_W } from '../maps';
import { canvas, colorBlob, entry, sheet } from './assets';
import { splat, type Splat } from './blood';

/** World units covered by one 512 px ground tile. */
const TILE = 512 / 1.5;
/** Materials laid in a grid, and how many cells one picture is across: patches of them must line up. */
const GRID: Record<string, number> = { concrete: 4, tiles: 20, clinic: 6, deck: 3 };

export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Painter {
  readonly rnd: () => number;
  /** Areas where nothing gets scattered: tracks, grates, open graves. */
  keep: [x: number, y: number, w: number, h: number][] = [];

  constructor(
    readonly c: CanvasRenderingContext2D,
    readonly map: MapDef,
    seed: number,
  ) {
    this.rnd = seeded(seed);
  }

  rand(a: number, b: number) {
    return a + this.rnd() * (b - a);
  }

  pick<T>(a: readonly T[]): T {
    return a[Math.floor(this.rnd() * a.length)];
  }

  /** A ground material as a fill style, at any scale and angle. */
  mat(name: string, scale = 1, angle = 0): CanvasPattern {
    return this.pattern(sheet('mat-' + name), scale, angle);
  }

  private pattern(img: CanvasImageSource, scale: number, angle: number) {
    const p = this.c.createPattern(img, 'repeat')!;
    p.setTransform(new DOMMatrix().rotateSelf((angle * 180) / Math.PI).scaleSelf((TILE / 512) * scale));
    return p;
  }

  private paints = new Map<string, HTMLCanvasElement>();

  /** Road paint with the wear already rubbed out of it. */
  worn(color: string, scale = 1): CanvasPattern {
    let t = this.paints.get(color);
    if (!t) {
      const [cv, x] = canvas(512, 512);
      this.paints.set(color, (t = cv));
      x.fillStyle = color;
      x.fillRect(0, 0, 512, 512);
      x.globalCompositeOperation = 'destination-out';
      x.drawImage(sheet('mat-wear'), 0, 0);
    }
    return this.pattern(t, scale, 0);
  }

  /** Fills an area with a material, broken up by soft patches cut from other parts of it so the tiling never shows. */
  floor(name: string, x: number, y: number, w: number, h: number, scale = 1) {
    const { c } = this;
    c.fillStyle = this.mat(name, scale);
    c.fillRect(x, y, w, h);
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    const S = 420;
    const k = (TILE / 512) * scale;
    const cell = GRID[name] ? (TILE * scale) / GRID[name] : 0;
    const snap = (v: number) => (cell ? Math.round(v / cell) * cell : v);
    for (let i = 0; i < 4; i++) {
      const [st, s] = canvas(S, S);
      const p = s.createPattern(sheet('mat-' + name), 'repeat')!;
      const m = new DOMMatrix();
      if (cell) m.translateSelf(-cell * Math.floor(this.rand(1, GRID[name])), -cell * Math.floor(this.rand(1, GRID[name]))).scaleSelf(k);
      else m.rotateSelf([97, 211, 318, 24][i]).scaleSelf(k * [1.16, 0.93, 1.05, 1.1][i]);
      p.setTransform(m);
      s.fillStyle = p;
      s.fillRect(0, 0, S, S);
      s.globalCompositeOperation = 'destination-in';
      s.drawImage(colorBlob('0,0,0'), 0, 0, S, S);
      for (let j = 0; j < (w * h) / 500000 + 1; j++) c.drawImage(st, snap(x + this.rand(-S / 2, w - S / 2)), snap(y + this.rand(-S / 2, h - S / 2)));
    }
    c.restore();
  }

  /** Knocks tiles out of a tiled floor, down to the screed: `n` holes of up to `size` tiles. */
  gaps(name: string, n: number, size: number, x = 0, y = 0, w = WORLD_W, h = WORLD_H) {
    const { c } = this;
    const cell = TILE / GRID[name];
    for (let i = 0, tries = 0; i < n && tries < n * 9; tries++) {
      let gx = Math.floor(this.rand(x, x + w - cell) / cell);
      let gy = Math.floor(this.rand(y, y + h - cell) / cell);
      if (!this.free(gx * cell + cell / 2, gy * cell + cell / 2, cell)) continue;
      i++;
      for (let k = 0, m = 1 + Math.floor(this.rnd() * size); k < m; k++) {
        const px = gx * cell;
        const py = gy * cell;
        c.fillStyle = this.mat('concrete', 0.6, 0.4);
        c.fillRect(px, py, cell + 0.5, cell + 0.5);
        c.fillStyle = 'rgba(14,12,9,0.42)';
        c.fillRect(px, py, cell + 0.5, cell + 0.5);
        // The neighbours stand proud: shadow along the top and left edges, a glint on the other two.
        const t = Math.min(5, cell * 0.16);
        c.fillStyle = 'rgba(0,0,0,0.5)';
        c.fillRect(px, py, cell, t);
        c.fillRect(px, py, t, cell);
        if (this.rnd() < 0.5) gx += this.rnd() < 0.5 ? 1 : -1;
        else gy += this.rnd() < 0.5 ? 1 : -1;
      }
    }
  }

  /** An old stain, in world units. */
  splat(kind: Splat, x: number, y: number, size: number, angle: number, color: string, alpha: number) {
    this.c.save();
    this.c.scale(2, 2);
    splat(this.c, kind, x, y, size, angle, color, alpha);
    this.c.restore();
  }

  /** Fills any shape with a material. */
  area(name: string, shape: Path2D, box: [x: number, y: number, w: number, h: number], scale = 1) {
    this.c.save();
    this.c.clip(shape);
    this.floor(name, ...box, scale);
    this.c.restore();
  }

  /** A closed outline through these points, wandering by up to `amp` units so no edge is ruler straight. */
  wobbly(pts: [number, number][], amp: number, step = 16): Path2D {
    const out: [number, number][] = [];
    pts.forEach(([ax, ay], i) => {
      const [bx, by] = pts[(i + 1) % pts.length];
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
      for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n + this.rand(-amp, amp), ay + ((by - ay) * k) / n + this.rand(-amp, amp)]);
    });
    const p = new Path2D();
    out.forEach(([x, y], i) => {
      const [nx, ny] = out[(i + 1) % out.length];
      if (!i) p.moveTo((x + nx) / 2, (y + ny) / 2);
      else p.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    });
    p.closePath();
    return p;
  }

  /** Soft edge along an outline: a few wide, faint strokes on top of each other. */
  rim(shape: Path2D, rgb: string, alpha: number, width: number) {
    const { c } = this;
    c.lineJoin = 'round';
    for (let i = 1; i <= 4; i++) {
      c.strokeStyle = `rgba(${rgb},${alpha / 3})`;
      c.lineWidth = (width * i) / 4;
      c.stroke(shape);
    }
  }

  /** A trench that was dug and closed again: newer tarmac with ragged edges and a bead of tar around it. */
  trench(pts: [x: number, y: number][]) {
    const { c } = this;
    const shape = this.wobbly(pts, 1.3, 9);
    const xs = pts.map((q) => q[0]);
    const ys = pts.map((q) => q[1]);
    const x = Math.min(...xs) - 5;
    const y = Math.min(...ys) - 5;
    this.area('asphalt', shape, [x, y, Math.max(...xs) + 5 - x, Math.max(...ys) + 5 - y], 0.8);
    c.fillStyle = 'rgba(7,9,14,0.34)';
    c.fill(shape);
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(4,5,8,0.62)';
    c.lineWidth = 2.6;
    c.stroke(shape);
    // The bead catches a little light on its upper edge.
    c.save();
    c.translate(-0.8, -0.9);
    c.strokeStyle = 'rgba(160,176,198,0.13)';
    c.lineWidth = 0.8;
    c.stroke(shape);
    c.restore();
  }

  /** Lettering in worn paint. */
  text(str: string, x: number, y: number, size: number, color: string, alpha = 0.7, angle = 0) {
    const { c } = this;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.globalAlpha = alpha;
    // Small letters get finer wear, or nothing would be left to read.
    c.fillStyle = this.worn(color, Math.min(1, Math.max(0.35, size / 46)));
    c.font = `${size}px "Black Ops One", "Arial Black", Impact, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(str, 0, 0);
    c.restore();
  }

  /** Repeats a strip across the whole map at height `y`. */
  strip(name: string, y: number, len: number) {
    for (let x = len / 2; x < WORLD_W + len / 2; x += len) this.put(name, x, y);
  }

  /** Big soft light and dark areas: nothing on a real floor is one even tone. */
  tones(n: number, rgb: string, alpha: number, r0: number, r1: number, x = 0, y = 0, w = WORLD_W, h = WORLD_H) {
    const { c } = this;
    for (let i = 0; i < n; i++) {
      const r = this.rand(r0, r1);
      c.globalAlpha = alpha * this.rand(0.4, 1);
      c.save();
      c.translate(x + this.rnd() * w, y + this.rnd() * h);
      c.rotate(this.rnd() * 6.3);
      c.drawImage(colorBlob(rgb), -r, -r * 0.62, r * 2, r * 1.24);
      c.restore();
    }
    c.globalAlpha = 1;
  }

  /** Stamps a floor detail or a flat prop. */
  put(name: string, x: number, y: number, angle = 0, scale = 1, alpha = 1, flip = false) {
    const e = entry(name);
    if (!e) return;
    const { c } = this;
    c.save();
    c.translate(x, y);
    if (angle) c.rotate(angle);
    c.scale(flip ? -scale : scale, scale);
    c.globalAlpha = alpha;
    const img = sheet(e.s);
    // Shadows are baked for a prop standing upright, so a turned one goes without.
    for (const [sx, sy, sw, sh, ox, oy, w, h] of [...(e.h && !angle ? [e.h] : []), ...(e.f ? [e.f] : (e.l ?? []).map((l) => l.r))])
      c.drawImage(img, sx, sy, sw, sh, ox - w / 2, oy - h / 2, w, h);
    c.restore();
  }

  /** True if a circle stays clear of every wall and of the areas to keep clean. */
  free(x: number, y: number, r: number) {
    for (const [kx, ky, kw, kh] of this.keep) if (x > kx - r && x < kx + kw + r && y > ky - r && y < ky + kh + r) return false;
    for (const w of this.map.walls) if (x > w.x - r && x < w.x + w.w + r && y > w.y - r && y < w.y + w.h + r) return false;
    return true;
  }

  /** Scatters details over the map, away from walls. `turn` = may be rotated freely. */
  scatter(names: readonly string[], n: number, o: { r?: number; turn?: boolean; s?: [number, number]; a?: [number, number]; near?: number } = {}) {
    const { r = 40, turn = true, s = [0.8, 1.2], a = [1, 1], near = 0 } = o;
    for (let i = 0, tries = 0; i < n && tries < n * 12; tries++) {
      const x = this.rand(BORDER + 20, WORLD_W - BORDER - 20);
      const y = this.rand(BORDER + 20, WORLD_H - BORDER - 20);
      if (!this.free(x, y, r) || (near && this.free(x, y, near))) continue;
      this.put(this.pick(names), x, y, turn ? this.rnd() * 6.3 : 0, this.rand(...s), this.rand(...a), this.rnd() < 0.5);
      i++;
    }
  }

  /** Grime (or snow) piled along the foot of a wall. */
  grime(x: number, y: number, len: number, side: 'top' | 'bottom' | 'left' | 'right', alpha = 1, depth = 1, name = 'edge_dirt') {
    const e = entry(name);
    if (!e?.f) return;
    const { c } = this;
    const [sx, sy, sw, sh, , , w, h] = e.f;
    c.save();
    c.translate(x, y);
    c.rotate({ top: 0, right: Math.PI / 2, bottom: Math.PI, left: -Math.PI / 2 }[side]);
    c.globalAlpha = alpha;
    for (let u = 0; u < len; u += w) {
      const l = Math.min(w, len - u);
      c.drawImage(sheet(e.s), sx, sy, (sw * l) / w, sh, u, 0, l + 0.5, h * depth);
    }
    c.restore();
  }

  /** Grime all around the inside of the map. */
  grimeAll(alpha = 1, name = 'edge_dirt', depth = 1) {
    const W = WORLD_W - BORDER * 2;
    const H = WORLD_H - BORDER * 2;
    this.grime(BORDER, BORDER, W, 'top', alpha, depth, name);
    this.grime(WORLD_W - BORDER, WORLD_H - BORDER, W, 'bottom', alpha, depth, name);
    this.grime(BORDER, WORLD_H - BORDER, H, 'left', alpha, depth, name);
    this.grime(WORLD_W - BORDER, BORDER, H, 'right', alpha, depth, name);
  }

  /** The dark contact shadow that sits something on the floor. */
  contact(w: Wall, spread = 16, alpha = 0.5) {
    const { c } = this;
    c.save();
    c.shadowColor = `rgba(0,0,0,${alpha})`;
    // Shadow offsets and blur ignore the transform: work in canvas pixels.
    const k = c.getTransform().a;
    c.shadowBlur = spread * k;
    c.shadowOffsetX = 10000 * k;
    c.fillStyle = '#000';
    c.fillRect(w.x - 10000 - 2, w.y - 2, w.w + 4, w.h + 4);
    c.restore();
  }
}

/** A canvas for the whole floor at `res` pixels per unit, and who paints it. */
export function groundPainter(map: MapDef, res: number): [HTMLCanvasElement, Painter] {
  const [g, c] = canvas(WORLD_W * res, WORLD_H * res);
  c.scale(res, res);
  return [g, new Painter(c, map, map.id.length * 7919 + map.id.charCodeAt(0))];
}
