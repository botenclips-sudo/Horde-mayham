/**
 * What the swarm drops: coins, XP crystals, medkits, supply crates (modelled in art/loot), and how all that gets to you.
 * Coins and crystals spin. Everything is drawn around the spot on the floor it belongs to; `h` = how high above it.
 */
import lootUrl from './assets/loot.webp?url';
import { picture, RUN } from './load';
import { LOOT } from './lootAtlas';

type Ctx = CanvasRenderingContext2D;
export type Loot = keyof typeof LOOT;

let ready = false;
const sheet = picture(lootUrl, RUN, () => (ready = true));

// ------------------------------------------------------------------ on its way to you

/** What lies on the floor or flies to somebody. */
export interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'cash' | 'health' | 'crate' | 'xp';
  value: number; // for crates: loot luck; for XP crystals: run XP
  pulled: boolean;
  /** Seconds it has been lying there, and seconds it has been flying to somebody. */
  age?: number;
  air?: number;
  /** How many drops this heap is made of. */
  n?: number;
  /** Slides into this heap, which has its value already: only for show. */
  into?: Drop;
  /** It is in somebody's pocket. */
  gone?: boolean;
}

/** How fast a drop sets off, and what it gains every second. */
const OFF = 240;
const GAIN = 2400;
/** The little hop away from you before it comes. */
const HOP = 150;

/**
 * Straight at (dx, dy), `d` away, and faster every moment. Whatever way it was going before is forgotten within a
 * blink, so nothing ever circles you. Returns how much closer it gets in this step.
 */
export function chase(k: Drop, dx: number, dy: number, d: number, dt: number): number {
  if (!k.air) {
    k.air = 0;
    k.vx -= (dx / d) * HOP;
    k.vy -= (dy / d) * HOP;
  }
  k.air += dt;
  const v = OFF + GAIN * k.air;
  const turn = 1 - Math.exp(-dt * 14);
  k.vx += ((dx / d) * v - k.vx) * turn;
  k.vy += ((dy / d) * v - k.vy) * turn;
  return ((k.vx * dx + k.vy * dy) / d) * dt;
}

/** Coins or crystals that have come to rest this close to each other slide into one heap, until it is full. */
const NEAR = 50;
const FULL = 10;
/** How long they lie there first. */
const SETTLED = 1;

/** A floor with twenty heaps on it reads better than one with two hundred crumbs. */
export function heapUp(drops: readonly Drop[]) {
  const size = (k: Drop) => k.n ?? 1;
  const lying = drops.filter((k) => (k.kind === 'cash' || k.kind === 'xp') && !k.pulled && !k.into && (k.age ?? 0) > SETTLED);
  // The biggest stay where they are.
  lying.sort((a, b) => size(b) - size(a));
  const cells = new Map<number, Drop[]>();
  for (const k of lying) {
    const cx = Math.floor(k.x / NEAR);
    const cy = Math.floor(k.y / NEAR);
    let best: Drop | undefined;
    let bd = NEAR;
    for (let i = cx - 1; i <= cx + 1; i++)
      for (let j = cy - 1; j <= cy + 1; j++)
        for (const o of cells.get(i * 4096 + j) ?? []) {
          const d = Math.hypot(o.x - k.x, o.y - k.y);
          if (o.kind === k.kind && d < bd && size(o) + size(k) <= FULL) (bd = d), (best = o);
        }
    if (best) {
      best.value += k.value;
      best.n = size(best) + size(k);
      k.value = 0;
      k.into = best;
    } else {
      const at = cx * 4096 + cy;
      const cell = cells.get(at);
      if (cell) cell.push(k);
      else cells.set(at, [k]);
    }
  }
}

// ------------------------------------------------------------------ pictures

/** Pictures per second. Two rounds of the coin's pictures are one turn. */
const SPEED: Record<Loot, number> = { coin: 17, gem: 13, gem_big: 11, medkit: 0, crate: 0 };
/** Seconds until a spinning coin shows its first picture again: its face, straight at you. */
export const COIN_ROUND = LOOT.coin.n / SPEED.coin;
const PLAIN: Record<Loot, string> = { coin: '#e8a81c', gem: '#1fa8f0', gem_big: '#1fa8f0', medkit: '#e8ecee', crate: '#5a6b3a' };

/** Every picture on a canvas of its own: quicker to draw than a piece of a sheet. */
const cuts = new Map<string, HTMLCanvasElement>();
function cut(key: string, x: number, y: number, w: number, h: number): HTMLCanvasElement {
  let c = cuts.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.drawImage(sheet, x, y, w, h, 0, 0, w, h);
    cuts.set(key, c);
  }
  return c;
}

/** Which picture of its spin a thing shows. `seed` 0 to 1 = where it started. */
const frame = (name: Loot, clock: number, seed: number) => Math.floor(clock * SPEED[name] + seed * 60) % LOOT[name].n;

export function drawLoot(c: Ctx, name: Loot, x: number, y: number, h: number, clock: number, seed: number, scale = 1) {
  const { s, step, at } = LOOT[name];
  if (!ready) {
    // Not in yet: a plain dot, so nothing worth having is ever invisible.
    c.fillStyle = PLAIN[name];
    c.beginPath();
    c.arc(x, y - h, (at[2] / 2.6) * scale, 0, Math.PI * 2);
    c.fill();
    return;
  }
  const f = frame(name, clock, seed);
  c.drawImage(cut(`${name}${f}`, s[0] + step * f, s[1], s[2], s[3]), x + at[0] * scale, y - h + at[1] * scale, at[2] * scale, at[3] * scale);
}

/** Smaller and fainter the higher the thing is. */
export function drawLootShadow(c: Ctx, name: Loot, x: number, y: number, h: number, scale = 1) {
  if (!ready) return;
  const [sx, sy, sw, sh, size] = LOOT[name].h;
  const k = size * scale * (1 - Math.min(0.4, h * 0.012));
  c.globalAlpha = 0.62 - Math.min(0.3, h * 0.012);
  c.drawImage(cut(`${name} shadow`, sx, sy, sw, sh), x + 1.5 + h * 0.45 - k / 2, y + 2.5 + h * 0.4 - k / 2, k, k);
  c.globalAlpha = 1;
}

/** Where the coins of a heap lie around its middle, back to front: two, three, four, or five from there on. */
const PILES: [number, number][][] = [
  [[0, 0]],
  [[5, -3], [-5, 3]],
  [[1, -6], [-7, 2], [7, 4]],
  [[2, -7], [-8, -1], [9, 1], [0, 6]],
  [[0, -8], [-9, -3], [9, -2], [-5, 6], [6, 7]],
];

/** Every coin of a heap, up to five. */
export function eachCoin(n: number, draw: (dx: number, dy: number, i: number) => void) {
  PILES[Math.min(n, PILES.length) - 1].forEach(([dx, dy], i) => draw(dx, dy, i));
}

/** It pops out of the dead, bounces twice and then hovers. `age` in seconds, `seed` as above. */
export function lootHeight(age: number, seed: number): number {
  const hop = (t: number, dur: number, top: number) => (t < 0 || t > dur ? 0 : top * 4 * (t / dur) * (1 - t / dur));
  const high = 20 + seed * 16;
  if (age < 0.72) return 1.5 + hop(age, 0.44, high) + hop(age - 0.44, 0.28, high * 0.3);
  return 3 + Math.min(1, (age - 0.72) * 3) * (1 + Math.sin(age * 3.6 + seed * 6)) * 1.3 - 1.5 * Math.max(0, 1 - (age - 0.72) * 3);
}

/** Now and then the light catches it: 0 most of the time, up to 1. */
export function lootGlint(clock: number, seed: number): number {
  const t = (clock * 0.55 + seed * 7.3) % 1;
  return t < 0.12 ? Math.sin((t / 0.12) * Math.PI) : 0;
}

let shaft: HTMLCanvasElement | null = null;
/** The light that rises from a supply crate, so you see from afar what is waiting there. */
export function lootBeam(): HTMLCanvasElement {
  if (shaft) return shaft;
  shaft = document.createElement('canvas');
  shaft.width = 48;
  shaft.height = 128;
  const c = shaft.getContext('2d')!;
  const across = c.createLinearGradient(0, 0, 48, 0);
  for (const [at, a] of [[0, 0], [0.3, 0.22], [0.5, 0.85], [0.7, 0.22], [1, 0]]) across.addColorStop(at, `rgba(255,190,70,${a})`);
  c.fillStyle = across;
  c.fillRect(0, 0, 48, 128);
  c.globalCompositeOperation = 'destination-in';
  const up = c.createLinearGradient(0, 0, 0, 128);
  up.addColorStop(0, 'rgba(0,0,0,0)');
  up.addColorStop(0.75, 'rgba(0,0,0,0.75)');
  up.addColorStop(0.92, 'rgba(0,0,0,1)');
  up.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = up;
  c.fillRect(0, 0, 48, 128);
  return shaft;
}
