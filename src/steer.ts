/**
 * How a crowd walks at you. Left to a flow field alone, zombies queue up nose to tail on the same grid
 * line. Here each one goes straight when nothing is in the way, bends to its own side so the crowd opens
 * around you, and some aim for where you are going instead of where you are.
 */

/** Which side a zombie comes round (-1 to 1, 0 = straight at you) and how much it aims ahead of you (0 to 1). */
export interface Gait {
  flank: number;
  lead: number;
}

/** Quick ones circle wide, heavy ones come straight. */
const WIDE = new Set(['runner', 'dog', 'leaper', 'crawler', 'parasite', 'spitter', 'webber', 'screamer', 'necro', 'medic', 'psyker']);
const STRAIGHT = new Set(['tank', 'shield', 'bomber', 'roller', 'egg', 'mimic']);

/** `wave` sets how cunning they are: the first waves only spread out, later ones also head you off. */
export function gaitOf(kind: string, boss: boolean, wave: number): Gait {
  if (boss || STRAIGHT.has(kind)) return { flank: 0, lead: 0 };
  const cunning = Math.min(1, 0.45 + wave * 0.05);
  const side = Math.random() < 0.5 ? -1 : 1;
  const wide = WIDE.has(kind);
  // A third of the walkers come more or less straight, so there is always a front to shoot at.
  const flank = side * cunning * (wide ? 0.45 + Math.random() * 0.75 : Math.max(0, Math.random() * 1.25 - 0.3));
  const lead = Math.random() < (wide ? 0.4 : 0.2) * cunning ? 0.3 + Math.random() * 0.5 : 0;
  return { flank, lead };
}

/** 0 to 1 with a soft start and a soft end. */
export const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

/** How far a flanker turns off the straight line at this distance, in radians: most at mid range, nothing up close. */
export const bend = (d: number) => 0.95 * smooth((d - 100) / 230) * smooth((1000 - d) / 350);

/** Is a straight walk free of blocked cells? Steps through the grid cell by cell. */
export function clearWalk(blocked: Uint8Array, cell: number, w: number, h: number, x0: number, y0: number, x1: number, y1: number): boolean {
  let cx = Math.floor(x0 / cell);
  let cy = Math.floor(y0 / cell);
  const ex = Math.floor(x1 / cell);
  const ey = Math.floor(y1 / cell);
  const dx = x1 - x0;
  const dy = y1 - y0;
  const sx = dx > 0 ? 1 : -1;
  const sy = dy > 0 ? 1 : -1;
  const ix = dx ? Math.abs(cell / dx) : Infinity;
  const iy = dy ? Math.abs(cell / dy) : Infinity;
  let tx = dx ? ((dx > 0 ? (cx + 1) * cell : cx * cell) - x0) / dx : Infinity;
  let ty = dy ? ((dy > 0 ? (cy + 1) * cell : cy * cell) - y0) / dy : Infinity;
  for (let i = 0; i < 160; i++) {
    if (cx < 0 || cy < 0 || cx >= w || cy >= h || blocked[cy * w + cx]) return false;
    if (cx === ex && cy === ey) return true;
    if (tx < ty) {
      tx += ix;
      cx += sx;
    } else {
      ty += iy;
      cy += sy;
    }
  }
  return false;
}

/** How much of a straight line is free of these boxes, 0 to 1. `pad` makes them bigger on every side. */
export function freeWay(boxes: { x: number; y: number; w: number; h: number }[], x0: number, y0: number, x1: number, y1: number, pad = 0): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let free = 1;
  for (const b of boxes) {
    const left = b.x - pad - x0;
    const right = b.x + b.w + pad - x0;
    const top = b.y - pad - y0;
    const bottom = b.y + b.h + pad - y0;
    if ((!dx && (left >= 0 || right <= 0)) || (!dy && (top >= 0 || bottom <= 0))) continue;
    // Where the line goes into the box and where it comes out.
    let from = 0;
    let to = free;
    if (dx) {
      from = Math.max(from, (dx > 0 ? left : right) / dx);
      to = Math.min(to, (dx > 0 ? right : left) / dx);
    }
    if (dy) {
      from = Math.max(from, (dy > 0 ? top : bottom) / dy);
      to = Math.min(to, (dy > 0 ? bottom : top) / dy);
    }
    if (from < to) free = from;
  }
  return free;
}
