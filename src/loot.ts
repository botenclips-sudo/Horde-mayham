/**
 * What the swarm drops: coins, XP crystals, medkits, supply crates (modelled in art/loot). Coins and crystals spin.
 * Everything is drawn around the spot on the floor it belongs to; `h` = how high above it.
 */
import lootUrl from './assets/loot.webp?url';
import { picture, RUN } from './load';
import { LOOT } from './lootAtlas';

type Ctx = CanvasRenderingContext2D;
export type Loot = keyof typeof LOOT;

let ready = false;
const sheet = picture(lootUrl, RUN, () => (ready = true));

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

export function drawLoot(c: Ctx, name: Loot, x: number, y: number, h: number, clock: number, seed: number) {
  const { s, step, at } = LOOT[name];
  if (!ready) {
    // Not in yet: a plain dot, so nothing worth having is ever invisible.
    c.fillStyle = PLAIN[name];
    c.beginPath();
    c.arc(x, y - h, at[2] / 2.6, 0, Math.PI * 2);
    c.fill();
    return;
  }
  const f = frame(name, clock, seed);
  c.drawImage(cut(`${name}${f}`, s[0] + step * f, s[1], s[2], s[3]), x + at[0], y - h + at[1], at[2], at[3]);
}

/** Smaller and fainter the higher the thing is. */
export function drawLootShadow(c: Ctx, name: Loot, x: number, y: number, h: number) {
  if (!ready) return;
  const [sx, sy, sw, sh, size] = LOOT[name].h;
  const k = size * (1 - Math.min(0.4, h * 0.012));
  c.globalAlpha = 0.62 - Math.min(0.3, h * 0.012);
  c.drawImage(cut(`${name} shadow`, sx, sy, sw, sh), x + 1.5 + h * 0.45 - k / 2, y + 2.5 + h * 0.4 - k / 2, k, k);
  c.globalAlpha = 1;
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
