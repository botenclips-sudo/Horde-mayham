/**
 * Fire that keeps burning, and the stream of the flamethrower. Two films: a loop of 16 pictures of flames that
 * reach up the screen (art/boom/fire.py), and the fireball of an explosion (boom.ts), small, as a puff that swells
 * and cools on its way.
 */
import boomUrl from './assets/boom-fire.webp?url';
import fireUrl from './assets/fire.webp?url';
import { mul, place, under } from './affine';
import { bake, type Recipe } from './bakery';
import { drawFiltered } from './filter';
import { picture, RUN } from './load';

type Ctx = CanvasRenderingContext2D;

const FRAMES = 16;
/** One picture of the loop, how many are in a row, and the pixel that sits on what burns. */
const [W, H, COLS] = [112, 144, 8];
const [OX, OY] = [56, 113];
/** A picture is this many radii wide. */
const WIDE = 2.3;
const FPS = 20;

export const fireSheet = fireUrl;
let burning = false;
let rolling = false;
const loop = picture(fireUrl, RUN, () => (burning = true));
const ball = picture(boomUrl, RUN, () => (rolling = true));
export const fireReady = () => burning && rolling;

/** Every picture on a canvas of its own: quicker to draw than a piece of a sheet. */
const cuts = new Map<string, HTMLCanvasElement>();
function cut(key: string, w: number, h: number, paint: (c: Ctx) => void): HTMLCanvasElement {
  let cv = cuts.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    paint(cv.getContext('2d')!);
    cuts.set(key, cv);
  }
  return cv;
}

const tongue = (f: number, flip: boolean) =>
  cut(`fire${f}${flip}`, W, H, (c) => {
    if (flip) c.setTransform(-1, 0, 0, 1, W, 0);
    c.drawImage(loop, (f % COLS) * W, Math.floor(f / COLS) * H, W, H, 0, 0, W, H);
  });

/** One flame standing at (x, y), on something with radius `r`. */
function flame(c: Ctx, x: number, y: number, r: number, clock: number, seed: number) {
  const f = Math.floor(clock * FPS + seed * 5.3) % FRAMES;
  const k = (WIDE * r) / W;
  const flip = seed % 2 !== 0;
  c.drawImage(tongue(f, flip), x - (flip ? W - OX : OX) * k, y - OY * k, W * k, H * k);
}

/** Where the flames stand on a burning body, in radii, and how big they are: the ones at the back first. */
const ON_BODY = [[-0.42, -0.30, 0.72], [0.46, -0.12, 0.66], [0.02, 0.34, 0.86]];

/** Something with radius `r` is on fire. `few` = only one flame, for weak phones and big crowds. */
export function drawFire(c: Ctx, x: number, y: number, r: number, clock: number, seed: number, alpha = 1, few = false) {
  if (!burning) return;
  c.globalAlpha = alpha;
  if (few) return flame(c, x, y + r * 0.2, r, clock, seed);
  const side = seed % 2 ? -1 : 1;
  ON_BODY.forEach(([dx, dy, k], i) => flame(c, x + dx * r * side, y + dy * r, r * k * (1 + ((seed * 7 + i * 3) % 5) * 0.05), clock, seed + i * 3 + 1));
}

/** Pictures of the fireball that make good puffs, and how many pixels wide their small copies are. */
const PUFFS = 11;
const PUFF = 96;
const puff = (f: number, frost: boolean) =>
  cut(`${frost ? 'frost' : 'puff'}${f}`, PUFF, PUFF, (c) => {
    const px = ball.naturalWidth / 4;
    // Frost is the smoke of the fireball, blown cold.
    const n = frost ? Math.min(FRAMES - 2, f + 4) : f;
    c.imageSmoothingQuality = 'high';
    const at = [(n % 4) * px + 1, Math.floor(n / 4) * px + 1, px - 2, px - 2, 0, 0, PUFF, PUFF] as const;
    if (!frost) return c.drawImage(ball, ...at);
    drawFiltered(c, 'grayscale(1) brightness(1.5)', ball, ...at);
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = 0.62;
    c.fillStyle = f < 3 ? '#e8faff' : '#8fd4ff';
    c.fillRect(0, 0, PUFF, PUFF);
  });

/** Cuts the flames out of their sheet before anything burns. */
export const wantFire = () =>
  bake('fire', function* (): Recipe {
    for (let f = 0; f < FRAMES; f++) for (const flip of [false, true]) yield tongue(f, flip);
  }, true, () => burning);

/** The same for the puffs of the flamethrower or the freezer. */
export const wantPuffs = (frost: boolean) =>
  bake(`puffs ${frost}`, function* (): Recipe {
    for (let f = 0; f < PUFFS; f++) yield puff(f, frost);
  }, false, () => rolling);

/** A puff out of the flamethrower or the freezer: `t` = how much of its way it has behind it, 0 to 1. */
export function drawPuff(c: Ctx, x: number, y: number, a: number, t: number, clock: number, seed: number, frost: boolean) {
  if (!rolling) return;
  const f = Math.min(PUFFS - 1, Math.floor(t * PUFFS));
  const r = 11 + 32 * t ** 0.8;
  // Drawn out along its way while it is fast, round once it slows down.
  const long = mul(place(x, y, a), [2.1 - t, 0, 0, 1, 0, 0]);
  c.globalAlpha = Math.min(1, (1 - t) * 2.4) * (frost ? 0.72 : 0.95);
  under(c, mul(long, place(0, 0, seed * 2.4 + clock * (seed % 2 ? 3 : -3))), () => c.drawImage(puff(f, frost), -r, -r, r * 2, r * 2));
}
