// How the horde finds its way: a map of steps to the nearest player, over a coarse grid. Walkers and bosses
// have one each, because a boss doesn't fit through every gap.
import { BORDER, type MapDef, WORLD_H, WORLD_W } from './maps';
import { clearWalk, freeWay } from './steer';

const CELL = 40;
const W = Math.ceil(WORLD_W / CELL);
const H = Math.ceil(WORLD_H / CELL);
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const AROUND = [...SIDES, [1, 1], [1, -1], [-1, 1], [-1, -1]];

type Spot = { x: number; y: number };
type Rect = { x: number; y: number; w: number; h: number };

/** The floor of a map for bodies of one size: the cells they can't stand in, and where they stand in the others. */
interface Floor {
  blocked: Uint8Array;
  x: Float32Array;
  y: Float32Array;
}

const floors = new Map<string, Floor>();

/** `body`: how much room it needs around it. 0 = a walker, who squeezes past anything it isn't right next to. */
function floorOf(map: MapDef, body: number): Floor {
  const key = `${map.id} ${body}`;
  const have = floors.get(key);
  if (have) return have;
  const f: Floor = { blocked: new Uint8Array(W * H), x: new Float32Array(W * H), y: new Float32Array(W * H) };
  const inside = (x: number, y: number) => x >= BORDER + body && y >= BORDER + body && x <= WORLD_W - BORDER - body && y <= WORLD_H - BORDER - body;
  const gap = (w: Rect, x: number, y: number) => Math.hypot(Math.max(w.x - x, 0, x - w.x - w.w), Math.max(w.y - y, 0, y - w.y - w.h));
  const pad = 14;
  for (let i = 0; i < W * H; i++) {
    const x0 = (i % W) * CELL;
    const y0 = ((i / W) | 0) * CELL;
    f.x[i] = x0 + CELL / 2;
    f.y[i] = y0 + CELL / 2;
    if (!body) {
      f.blocked[i] = +map.walls.some((w) => x0 + CELL > w.x - pad && x0 < w.x + w.w + pad && y0 + CELL > w.y - pad && y0 < w.y + w.h + pad);
      continue;
    }
    const [mx, my] = [f.x[i], f.y[i]];
    const walls = map.walls.filter((w) => gap(w, mx, my) < body + CELL);
    if (!walls.length && inside(mx, my)) continue;
    // The spot closest to the middle of the cell where it has the room.
    let best = Infinity;
    for (let k = 0; k < 49; k++) {
      const x = mx + ((k % 7) - 3) * 6;
      const y = my + (((k / 7) | 0) - 3) * 6;
      const d = Math.hypot(x - mx, y - my);
      if (d >= best || !inside(x, y) || walls.some((w) => gap(w, x, y) < body)) continue;
      best = d;
      f.x[i] = x;
      f.y[i] = y;
    }
    f.blocked[i] = +(best === Infinity);
  }
  floors.set(key, f);
  return f;
}

const cellAt = (x: number, y: number) => Math.min(H - 1, Math.max(0, Math.floor(y / CELL))) * W + Math.min(W - 1, Math.max(0, Math.floor(x / CELL)));

/** The cells next to one, by index. */
function* next(i: number, sides: number[][]) {
  const cx = i % W;
  const cy = (i / W) | 0;
  for (const [ox, oy] of sides) if (cx + ox >= 0 && cy + oy >= 0 && cx + ox < W && cy + oy < H) yield i + oy * W + ox;
}

export class Paths {
  private floor: Floor;
  /** Steps to the nearest player, per cell; -1 where there is no way. */
  private steps = new Int32Array(W * H).fill(-1);
  private queue = new Int32Array(W * H);

  constructor(
    private map: MapDef,
    private body = 0,
  ) {
    this.floor = floorOf(map, body);
  }

  /** Counts the steps to the closest of these players. `walkers`: how to get to one who stands where this body doesn't fit. */
  spread(to: Spot[], walkers: Paths = this) {
    const { steps, queue } = this;
    const { blocked } = this.floor;
    steps.fill(-1);
    let tail = 0;
    const start = (i: number) => {
      if (steps[i] === 0) return;
      steps[i] = 0;
      queue[tail++] = i;
    };
    for (const t of to) {
      const i = cellAt(t.x, t.y);
      if (!blocked[i] || walkers === this) start(i);
      if (blocked[i] && (walkers !== this || [...next(i, SIDES)].every((j) => blocked[j]))) for (const j of this.closest(i, walkers)) start(j);
    }
    for (let head = 0; head < tail; head++) {
      const i = queue[head];
      const cx = i % W;
      const cy = (i / W) | 0;
      for (let k = 0; k < 4; k++) {
        const nx = cx + SIDES[k][0];
        const ny = cy + SIDES[k][1];
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (steps[j] >= 0 || blocked[j]) continue;
        steps[j] = steps[i] + 1;
        queue[tail++] = j;
      }
    }
  }

  /** The cells this body fits in that a walker reaches first from here. Out of a tight corner even walkers have to squeeze. */
  private closest(i: number, walkers: Paths): number[] {
    for (const squeeze of [false, true]) {
      const seen = new Set([i]);
      let ring = [i];
      while (ring.length) {
        const open = ring.filter((j) => !this.floor.blocked[j]);
        if (open.length) return open;
        ring = ring.flatMap((j) => [...next(j, SIDES)]).filter((j) => (squeeze || !walkers.floor.blocked[j]) && !seen.has(j) && seen.add(j));
      }
    }
    return [];
  }

  /** Is this spot free floor? */
  open(x: number, y: number) {
    return x >= 0 && y >= 0 && x < W * CELL && y < H * CELL && !this.floor.blocked[cellAt(x, y)];
  }

  /** Is the straight way from one spot to another free? */
  clear(x0: number, y0: number, x1: number, y1: number) {
    if (!this.body) return clearWalk(this.floor.blocked, CELL, W, H, x0, y0, x1, y1);
    // Something this wide can run into a wall in a cell it has room in, so it looks at the walls themselves.
    return freeWay(this.map.walls, x0, y0, x1, y1, this.body - 2) === 1;
  }

  /** How long the walk to the nearest player is from here, -1 if there is none. */
  far(x: number, y: number) {
    const n = this.steps[cellAt(x, y)];
    return n < 0 ? -1 : n * CELL;
  }

  /** Which way to walk from here, null if it is the last step. */
  way(x: number, y: number): Spot | null {
    const { steps, floor } = this;
    const i = cellAt(x, y);
    const here = steps[i];
    // Shoved into a wall's padding (or off the map) there is no path from here, and walking straight at the player
    // can pin a zombie against cover forever, so the wave never ends. Step back to the closest open cell instead.
    if (here < 0) return this.escape(x, y, i);
    if (here <= 1) return null;
    if (this.body) return this.stride(x, y, i);
    // Every cell that is closer pulls a little, the closest ones most: smoother than hopping from cell to cell.
    let gx = 0;
    let gy = 0;
    for (const j of next(i, AROUND)) {
      const v = steps[j];
      if (v < 0 || v >= here) continue;
      if (!this.joined(i, j)) continue;
      const w = (here - v) ** 2;
      const tx = floor.x[j] - x;
      const ty = floor.y[j] - y;
      const l = Math.hypot(tx, ty) || 1;
      gx += (tx / l) * w;
      gy += (ty / l) * w;
    }
    const d = Math.hypot(gx, gy);
    return d < 0.01 ? null : { x: gx / d, y: gy / d };
  }

  /** Diagonals only when both side cells are open, so nobody cuts a corner into a wall. */
  private joined(i: number, j: number) {
    const ox = (j % W) - (i % W);
    const oy = j - ox - i;
    return !ox || !oy || (this.steps[i + ox] >= 0 && this.steps[i + oy] >= 0);
  }

  /** The way for something big: it picks one side of an obstacle, and goes straight for the farthest cell of its path that it can reach that way. */
  private stride(x: number, y: number, i: number): Spot {
    const { steps, floor } = this;
    let to = i;
    for (let k = 0; k < 14; k++) {
      let on = to;
      for (const j of next(to, AROUND)) if (steps[j] >= 0 && steps[j] < steps[on] && this.joined(to, j)) on = j;
      if (on === to || (k && !this.clear(x, y, floor.x[on], floor.y[on]))) break;
      to = on;
    }
    const tx = floor.x[to] - x;
    const ty = floor.y[to] - y;
    const d = Math.hypot(tx, ty) || 1;
    return { x: tx / d, y: ty / d };
  }

  /** Way out of a spot with no path from it: toward the closest cell that has one. */
  private escape(x: number, y: number, i: number): Spot | null {
    const cx = i % W;
    const cy = (i / W) | 0;
    for (let r = 1; r <= 3; r++) {
      let best = Infinity;
      let to = -1;
      for (let oy = -r; oy <= r; oy++)
        for (let ox = -r; ox <= r; ox++) {
          if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue;
          if (cx + ox < 0 || cy + oy < 0 || cx + ox >= W || cy + oy >= H) continue;
          const j = i + oy * W + ox;
          const v = this.steps[j];
          if (v < 0) continue;
          // Prefer close cells, then cells nearer the player.
          const score = v + Math.hypot(ox, oy) * 2;
          if (score < best) {
            best = score;
            to = j;
          }
        }
      if (to >= 0) {
        const tx = this.floor.x[to] - x;
        const ty = this.floor.y[to] - y;
        const d = Math.hypot(tx, ty) || 1;
        return { x: tx / d, y: ty / d };
      }
    }
    return null;
  }
}
