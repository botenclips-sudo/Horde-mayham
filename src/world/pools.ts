/**
 * Spilled liquids: poison, sludge and your own acid. Every pool has its own ragged edge with a few drops
 * around it, pools that touch flow into one, and the liquid drifts and bubbles.
 */
import { need, sheet, tinted } from './assets';

type Ctx = CanvasRenderingContext2D;

export interface Pool {
  x: number;
  y: number;
  /** What it hurts within. The edge you see wobbles around this. */
  r: number;
  life: number;
  max: number;
}

export interface Liquid {
  rim: string;
  /** Under everything, and a thin dark line inside the rim. */
  deep: string;
  /** Light caught on the edge that faces the moon. */
  shine: string;
  bubble: string;
  /** Recolors the green liquid. */
  tint?: string;
  alpha: number;
}

const TAU = Math.PI * 2;
const POINTS = 18;
const SPREAD = 0.24;
const SOAK = 0.35;

/** It runs out from the middle when it lands, and soaks away at the end. */
function reach(p: Pool) {
  const out = 1 - Math.max(0, 1 - (p.max - p.life) / SPREAD) ** 3;
  return p.r * (0.3 + 0.7 * out) * Math.sqrt(Math.min(1, Math.max(0, p.life) / SOAK));
}

/** Adds a pool's outline to a path, `inset` units inside its edge. The shape comes from where it lies, so it never changes. */
function outline(path: Path2D, p: Pool, r: number, inset: number) {
  const a = p.x * 0.37 + p.y * 0.11;
  const b = p.x * 0.13 - p.y * 0.29;
  const d = p.x * 0.07 + p.y * 0.23;
  const at = (i: number): [number, number] => {
    const t = (i / POINTS) * TAU;
    const q = Math.max(0, r * (1.03 + 0.055 * Math.sin(2 * t + a) + 0.06 * Math.sin(3 * t + b) + 0.035 * Math.sin(5 * t + d)) - inset);
    return [p.x + Math.cos(t) * q, p.y + Math.sin(t) * q];
  };
  let [x, y] = at(0);
  for (let i = 0; i <= POINTS; i++) {
    const [nx, ny] = at((i + 1) % POINTS);
    if (i) path.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    else path.moveTo((x + nx) / 2, (y + ny) / 2);
    x = nx;
    y = ny;
  }
  if (inset > 0) return;
  // Splashes around it: too small for a rim, they are all rim.
  for (let k = 0; k < 4; k++) {
    const t = a * 3 + k * 1.9;
    const far = r * (1.2 + 0.1 * Math.sin(b * 7 + k * 5));
    const size = Math.min(3.6, r * 0.06 * (1 + 0.6 * Math.sin(d * 9 + k * 3)));
    const cx = p.x + Math.cos(t) * far;
    const cy = p.y + Math.sin(t) * far;
    path.moveTo(cx + size, cy);
    path.arc(cx, cy, size, 0, TAU);
  }
}

/** Asks for the liquid's pictures ahead of the first spill. */
export const wantPools = () => need(['mat-acid', 'mat-foam']);

const patterns = new Map<string, CanvasPattern>();
/** A tiling picture pinned to the world that drifts slowly. */
function drifting(c: Ctx, name: string, tint: string | undefined, scale: number, vx: number, vy: number) {
  let p = patterns.get(name + tint);
  if (!p) patterns.set(name + tint, (p = c.createPattern(tint ? tinted(name, [0, 0, 256, 256, 0, 0, 256, 256], tint, 0.42) : sheet(name), 'repeat')!));
  p.setTransform({ a: scale, d: scale, e: vx % (256 * scale), f: vy % (256 * scale) });
  return p;
}

/** Draws all pools of one liquid and returns their joined outline. */
export function drawPools(c: Ctx, pools: Pool[], look: Liquid, t: number, lite = false): Path2D | null {
  if (!pools.length) return null;
  const [rim, edge, body] = [-1.6, 1.4, 2.8].map((inset) => {
    const path = new Path2D();
    for (const p of pools) outline(path, p, reach(p), inset);
    return path;
  });
  const ready = wantPools();
  c.globalAlpha = look.alpha;
  c.fillStyle = look.rim;
  c.fill(rim);
  c.fillStyle = look.deep;
  c.fill(edge);
  c.fillStyle = look.shine;
  c.fill(body);
  // The liquid itself sits a touch lower right, so the light stays on its upper left edge.
  c.translate(1.2, 1.6);
  c.fillStyle = ready ? drifting(c, 'mat-acid', look.tint, 0.62, t * 6, t * 3.5) : look.deep;
  c.fill(body);
  if (ready && !lite) {
    c.fillStyle = drifting(c, 'mat-foam', look.tint, 0.55, t * -5, t * 5);
    c.fill(body);
  }
  c.translate(-1.2, -1.6);
  if (!lite) bubbles(c, pools, look, t);
  c.globalAlpha = 1;
  return rim;
}

/** Bubbles that swell up here and there and pop. */
function bubbles(c: Ctx, pools: Pool[], look: Liquid, t: number) {
  const skins = new Path2D();
  const glints = new Path2D();
  const pops = new Path2D();
  for (const p of pools) {
    const R = reach(p);
    for (let k = 0; k < Math.min(5, 1 + R / 16); k++) {
      const clock = t * 0.8 + p.x * 0.013 + p.y * 0.029 + k * 0.37;
      const turn = Math.floor(clock);
      const q = clock - turn;
      const a = turn * 2.4 + k * 1.7 + p.x;
      const d = R * 0.72 * Math.sqrt(Math.abs(Math.sin(turn * 5.3 + k * 9.1 + p.y)));
      const x = p.x + Math.cos(a) * d;
      const y = p.y + Math.sin(a) * d;
      const size = 1.6 + 2.6 * Math.abs(Math.sin(turn * 3.1 + k));
      if (q < 0.8) {
        const s = size * Math.sqrt(q / 0.8);
        skins.moveTo(x + s, y);
        skins.arc(x, y, s, 0, TAU);
        glints.rect(x - s * 0.55, y - s * 0.6, s * 0.45, s * 0.45);
      } else {
        const s = size * (1 + (q - 0.8) * 4);
        pops.moveTo(x + s, y);
        pops.arc(x, y, s, 0, TAU);
      }
    }
  }
  c.strokeStyle = look.bubble;
  c.lineWidth = 0.9;
  c.stroke(skins);
  c.globalAlpha = look.alpha * 0.4;
  c.stroke(pops);
  c.globalAlpha = look.alpha;
  c.fillStyle = '#ffffff';
  c.fill(glints);
}
