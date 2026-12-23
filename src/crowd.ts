/**
 * Keeps a scene readable when a lot of light comes together. Light adds up: forty glowing zombies or a dozen
 * blasts on one spot would end in a white hole. So whoever stands close to others shines a little less, and
 * the light on one spot stays about as strong as that of a few.
 */
import { WORLD_H, WORLD_W } from './maps';

interface Spot {
  x: number;
  y: number;
}

/** Zombies closer than this share their light. */
const REACH = 64;
const COLS = Math.ceil(WORLD_W / REACH);
const ROWS = Math.ceil(WORLD_H / REACH);
/** Zombies per cell as linked lists: the first one in a cell, then the next one after each zombie. */
const first = new Int16Array(COLS * ROWS);
let next = new Int16Array(256);
let share = new Float32Array(256);

const col = (x: number) => Math.min(COLS - 1, Math.max(0, Math.floor(x / REACH)));
const row = (y: number) => Math.min(ROWS - 1, Math.max(0, Math.floor(y / REACH)));

/**
 * How much of its own light each zombie keeps: 1 when it is alone, about 0.2 in the thick of a horde. In the
 * order of `all`, and only good until the next call.
 */
export function crowdShare(all: readonly Spot[]): Float32Array {
  const n = all.length;
  if (n > next.length) {
    next = new Int16Array(n * 2);
    share = new Float32Array(n * 2);
  }
  first.fill(-1);
  for (let i = 0; i < n; i++) {
    const c = row(all[i].y) * COLS + col(all[i].x);
    next[i] = first[c];
    first[c] = i;
  }
  for (let i = 0; i < n; i++) {
    const { x, y } = all[i];
    let near = 0;
    for (let r = row(y - REACH); r <= row(y + REACH); r++)
      for (let c = col(x - REACH); c <= col(x + REACH); c++)
        for (let j = first[r * COLS + c]; j >= 0; j = next[j]) {
          const d = Math.hypot(all[j].x - x, all[j].y - y);
          if (j !== i && d < REACH) near += 1 - d / REACH;
        }
    share[i] = 1 / (1 + 0.4 * near);
  }
  return share;
}

/**
 * How strongly to draw each light so that together they stay under `most` wherever they overlap. `power` is
 * what each one would have alone.
 */
export function shareLight(all: readonly (Spot & { r: number })[], power: readonly number[], most: number): number[] {
  return all.map((a, i) => {
    let sum = 0;
    for (let j = 0; j < all.length; j++) {
      const b = all[j];
      const reach = Math.max(a.r, b.r) * 0.7;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < reach) sum += power[j] * (1 - d / reach);
    }
    return sum > most ? (power[i] * most) / sum : power[i];
  });
}
