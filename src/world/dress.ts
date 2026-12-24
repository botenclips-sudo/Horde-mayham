/** What makes up a map's look, and the pieces several maps share. The maps themselves are in places/. */
import { BORDER, type Wall, WORLD_H, WORLD_W } from '../maps';
import type { Recipe } from '../bakery';
import type { Painter } from './ground';
import { fit, type Lamp, type LampLook, type Piece, type WallLook } from './scene';

export interface Dress {
  /** Atlases and ground materials this map needs. */
  art: string[];
  /** The perimeter, and any brick wall inside the map. */
  wall: WallLook;
  /** The model for wall number `i`, or null for plain masonry. */
  solid: (w: Wall, i: number) => Piece | null;
  /** Things without collision, drawn under everybody. */
  loose: Piece[];
  /** Things standing outside the walls that reach over them. */
  over?: Piece[];
  /** Small lights whose lamp is painted on the floor: burning flares, warning beacons. Names as in SPARKS (fx.ts). */
  glow?: Piece[];
  /** Paints the floor, with a pause (yield) after everything that takes long. */
  floor: (p: Painter) => Recipe;
  /** The ground past the walls, `out` units deep on every side. In steps, like the floor. */
  outside: (p: Painter, out: number) => Recipe;
  /** How pale the ground is, 0 to 1. On snow a blast would burn everything white, so light is turned down by this much. */
  pale?: number;
  /** Drifting mist: color and strength. */
  mist?: { rgb: string; a: number };
  /** Street lamps unless it says otherwise. */
  lamp?: LampLook | ((l: Lamp) => LampLook);
  /** Model of the big fuel drums. */
  drum?: string;
  /** Color of the churned up ground in the gates. */
  gate?: string;
}

export const BRICK: WallLook = { h: 'brick_h', v: 'brick_v', face: '#6b3d2f', mortar: '#2b2320', row: 8, len: 20 };
/** A cold tube hanging from the ceiling. */
export const TUBE_LAMP: LampLook = { head: 'fluo', height: 150, stand: 'hung', pool: '168,206,220', halo: '190,225,238', bulb: '232,248,255', a: 0.2 };

export const CRACKS = ['crack_a', 'crack_b', 'crack_c', 'crack_d'] as const;
export const PUDDLES = ['puddle_a', 'puddle_b', 'puddle_c'] as const;
export const LITTER = ['paper_a', 'paper_b', 'carton', 'can', 'paper_a'] as const;
export const OIL = ['oil_a', 'oil_b'] as const;

const W = WORLD_W;
const H = WORLD_H;

/** Crates and jersey barriers look the same on most maps. */
export function common(w: Wall, i: number): Piece | null {
  if (w.kind === 'crate') return i % 2 ? fit('crate_b', w, 47) : fit('crate_a', w, 53);
  if (w.kind === 'concrete') return fit(w.w > w.h ? 'barrier_h' : 'barrier_v', w, 240);
  return null;
}

/** Stands something up `d` units outside the walls, once around the map. */
export function around(p: Painter, n: number, d: [number, number], put: (x: number, y: number, side: number) => void) {
  for (let i = 0; i < n; i++) {
    const side = i % 4;
    const u = p.rnd();
    const o = p.rand(...d);
    put(side < 2 ? u * W : side === 2 ? -o : W + o, side < 2 ? (side ? H + o : -o) : u * H, side);
  }
}

/** Weeds push up along the foot of the walls. */
export function tufts(p: Painter, n: number, names: readonly string[] = ['tuft_a', 'tuft_b']) {
  for (let i = 0; i < n; i++) {
    const side = Math.floor(p.rnd() * 4);
    const d = BORDER + 4 + p.rnd() * 12;
    const along = p.rnd();
    const x = side < 2 ? along * W : side === 2 ? d : W - d;
    const y = side < 2 ? (side ? H - d : d) : along * H;
    p.put(p.pick(names), x, y, p.rnd() * 6.3, p.rand(0.6, 1.15), 0.95);
  }
}
