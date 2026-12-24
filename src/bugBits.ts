/**
 * The loose parts of the normal enemies (art/swarm/bits.py): the Bastion's bone shield, the Guard's
 * strapped-on plates, the Pillbug rolled up, the earth the Digger pushes up, eggs, ice, and the marks that
 * show what state one is in. Bone always means armor: shoot it off first.
 */
import glowUrl from './assets/bits-glow.webp?url';
import bitsUrl from './assets/bits.webp?url';
import { BITS } from './bitsAtlas';
import { picture, RUN } from './load';
import { Tint, TINTS } from './zombieArt';

export type Bit = keyof typeof BITS;
type Lit = { [K in Bit]: (typeof BITS)[K] extends { g: unknown } ? K : never }[Bit];
type Ctx = CanvasRenderingContext2D;

let ready = false;
let lit = false;
const things = picture(bitsUrl, RUN, () => (ready = true));
const lights = picture(glowUrl, RUN, () => (lit = true));
export const bitsReady = () => ready;

/** Every picture on a canvas of its own, tinted if it has to be: quicker to draw than a piece of a big sheet. */
const cuts = new Map<string, HTMLCanvasElement>();
function cut(name: Bit, tint: string, strength: number): HTMLCanvasElement {
  const key = tint ? `${name} ${tint}` : name;
  let cv = cuts.get(key);
  if (cv) return cv;
  const [x, y, w, h] = BITS[name].s;
  cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  c.drawImage(things, x, y, w, h, 0, 0, w, h);
  if (tint) {
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = strength;
    c.fillStyle = tint;
    c.fillRect(0, 0, w, h);
  }
  cuts.set(key, cv);
  return cv;
}

/** A part as it was rendered. */
export const cutBit = (name: Bit) => cut(name, '', 0);

/** Draws a part around the canvas origin, on an enemy with radius `r` that looks right. */
export function drawBit(c: Ctx, name: Bit, r: number, tint: Tint = Tint.None) {
  if (!ready) return;
  const [x, y, w, h] = BITS[name].at;
  const [color, strength] = tint === Tint.None ? ['', 0] : TINTS[tint];
  c.drawImage(cut(name, color, strength), x * r, y * r, w * r, h * r);
}

/** What shines on that part, for the glow pass (which adds it to the screen). */
export function drawBitGlow(c: Ctx, name: Lit, r: number) {
  if (!lit) return;
  const [x, y, w, h] = BITS[name].at;
  const [sx, sy, sw, sh] = BITS[name].g;
  c.drawImage(lights, sx, sy, sw, sh, x * r, y * r, w * r, h * r);
}

// ------------------------------------------------------------------ which picture when

/** The Bastion's shield: `left` = how much of it is left, 1 to 0. */
export const shieldBit = (left: number): Bit => (left > 0.66 ? 'shield0' : left > 0.33 ? 'shield1' : 'shield2');

/** The Guard's plates lie over its soft back, the sides under the middle one. The last one on the list goes first. */
export const SCUTES: { bit: Bit; x: number; y: number; a: number }[] = [
  { bit: 'scute1', x: -0.42, y: -0.36, a: 0.12 },
  { bit: 'scute1', x: -0.42, y: 0.36, a: -0.12 },
  { bit: 'scute0', x: -0.5, y: 0, a: 0 },
];

/** Hoops of the rolled-up Pillbug that pass by per second. Physically it is three times that, which only flickers. */
const ROLL = 7;
export const ballBit = (clock: number) => `ball${Math.floor(clock * ROLL * 6) % 6}` as 'ball0';

export const moundBit = (clock: number) => `mound${Math.floor(clock * 11) % 5}` as Bit;

/** An egg opens its lips while it ripens, 0 to 1. */
export const eggBit = (ripe: number) => (ripe < 0.5 ? 'egg0' : ripe < 0.85 ? 'egg1' : 'egg2') as 'egg0';

// ------------------------------------------------------------------ marks

/** The turning mark under an elite, in its color. */
export function drawEliteRing(c: Ctx, x: number, y: number, r: number, color: string, clock: number, alpha: number) {
  if (!ready) return;
  c.save();
  c.translate(x, y);
  c.rotate(clock * 0.9);
  c.globalAlpha = alpha;
  c.drawImage(cut('ring', color, 1), -r, -r, r * 2, r * 2);
  c.restore();
}

/** Stars around a head that got hit too hard: the ones behind it are smaller. */
export function drawStars(c: Ctx, x: number, y: number, r: number, clock: number) {
  for (let i = 0; i < 3; i++) {
    const a = clock * 5 + (i / 3) * Math.PI * 2;
    const near = 0.8 + 0.25 * Math.sin(a);
    c.save();
    c.translate(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.34);
    c.rotate(clock * 2 + i);
    drawBit(c, 'star', 4.6 * near);
    c.restore();
  }
}

/** A mind that is not its own any more. */
export function drawSwayed(c: Ctx, x: number, y: number, r: number, clock: number) {
  c.save();
  c.translate(x, y);
  c.scale(1, 0.62);
  c.rotate(-clock * 5);
  drawBit(c, 'swirl', r);
  c.restore();
}
