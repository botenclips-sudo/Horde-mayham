/**
 * What enemies throw at you: globs of acid, spears of ice, knots of silk and the Reaper's burning skulls (modelled in
 * art/shots). Your own shots are thin, bright streaks (vfx.ts), so the two never read alike.
 */
import shotsUrl from './assets/shots.webp?url';
import { FIGHT, picture } from './load';
import { SHOTS } from './shotsAtlas';

export type Shot = keyof typeof SHOTS;

let ready = false;
const sheet = picture(shotsUrl, FIGHT, () => (ready = true));

/** Pictures per second. */
const SPEED: Record<Shot, number> = { acid: 13, shard: 22, web: 15, soul: 14 };
const PLAIN: Record<Shot, string> = { acid: '#96ff32', shard: '#78d7ff', web: '#e15fff', soul: '#e15fff' };

/** Every picture on a canvas of its own: quicker to draw than a piece of a sheet. */
const cuts = new Map<string, HTMLCanvasElement>();
function cut(name: Shot, i: number): HTMLCanvasElement {
  const key = name + i;
  let c = cuts.get(key);
  if (!c) {
    const [x, y, w, h] = SHOTS[name].s;
    c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.drawImage(sheet, x + i * (w + 2), y, w, h, 0, 0, w, h);
    cuts.set(key, c);
  }
  return c;
}

/** Draws a shot around the canvas origin, flying to the right. `seed` 0 to 1 = where in its loop it started. */
export function drawShot(c: CanvasRenderingContext2D, name: Shot, clock: number, seed: number) {
  const { n, at } = SHOTS[name];
  if (ready) return c.drawImage(cut(name, Math.floor(clock * SPEED[name] + seed * n) % n), at[0], at[1], at[2], at[3]);
  // Not in yet: a plain ball, so nothing that hurts is ever invisible.
  c.fillStyle = PLAIN[name];
  c.beginPath();
  c.arc(0, 0, 8, 0, Math.PI * 2);
  c.fill();
}
