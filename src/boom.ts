/**
 * Explosions: a rolling fireball that cools into smoke, seen from above, as two flipbooks (art/boom): fire
 * and poison. Every blast turns and mirrors its pictures, so no two look alike, and fades from one picture
 * to the next, so 16 of them move like a film.
 */
import fireUrl from './assets/boom-fire.webp?url';
import poisonUrl from './assets/boom-poison.webp?url';
import { mul, place, under } from './affine';
import { entry, need, sheet } from './world/assets';
import { FIGHT, picture, RUN } from './load';

const FRAMES = 16;
const COLS = 4;
/** The first moments are the fastest and have the most pictures. Must match PACE in art/boom/boom.py. */
const PACE = 0.62;
/** Half a picture, measured in blast radii: the ball fills about three quarters of it. */
const HALF = 1.22;

/** Seconds from the flash to the last of the smoke. */
export const BOOM_LIFE = 0.85;

/** For the loading screen. Poison is rare in the first waves and comes a little later. */
export const fireball = fireUrl;
const ready = [false, false];
const imgs = [fireUrl, poisonUrl].map((url, i) => picture(url, i ? FIGHT : RUN, () => (ready[i] = true)));

export const boomReady = (poison: boolean) => ready[+poison];

/** One moment of a blast with radius `r`: `t` runs from 0 to 1, `turn` and `flip` make it its own, `fade` thins it. */
export function drawBoom(c: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, poison: boolean, turn: number, flip: boolean, lite: boolean, fade = 1) {
  const img = imgs[+poison];
  const px = img.naturalWidth / COLS;
  const h = r * HALF;
  const f = (FRAMES - 1) * t ** PACE;
  const i = Math.floor(f);
  const k = f - i;
  const put = (n: number, a: number) => {
    if (a <= 0.01 || n >= FRAMES) return;
    c.globalAlpha = a * fade;
    c.drawImage(img, (n % COLS) * px + 0.5, Math.floor(n / COLS) * px + 0.5, px - 1, px - 1, -h, -h, h * 2, h * 2);
  };
  under(c, mul(place(x, y, turn), [flip ? -1 : 1, 0, 0, 1, 0, 0]), () => {
    if (lite) return put(Math.round(f), 1);
    // While it grows the next picture covers this one; once it is thin smoke, this one has to leave as the next arrives.
    const thin = Math.min(1, Math.max(0, (f - 8) / 3));
    put(i, 1 - k * thin);
    put(i + 1, k);
  });
  c.globalAlpha = 1;
}

/** Soot burnt into the floor. `c` works in half world units, like the game's decal layer. */
export function drawBurn(c: CanvasRenderingContext2D, x: number, y: number, r: number): boolean {
  const e = entry('burn');
  if (!e?.f || !need([e.s])) return false;
  const [sx, sy, sw, sh] = e.f;
  const h = r / 2;
  c.save();
  c.translate(x / 2, y / 2);
  c.rotate(Math.random() * 6.3);
  c.globalAlpha = 0.85;
  c.drawImage(sheet(e.s), sx, sy, sw, sh, -h, -h, h * 2, h * 2);
  c.restore();
  return true;
}
