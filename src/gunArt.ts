/**
 * Gun pictures rendered in Blender (art/guns): side views for the menus and the HUD, top views
 * for the player's hands. Until they are loaded, menus show an empty display case and the game
 * draws a plain dark gun.
 */
import { bake, type Recipe } from './bakery';
import { SIDE, SIDE_CELL, SIDE_COLS, TOP } from './gunAtlas';
import sideUrl from './assets/guns.webp?url';
import topUrl from './assets/guns_top.webp?url';
import { FIGHT, picture, RUN, type Stage, TITLE } from './load';
import { outline } from './readability';

const rows = Math.ceil(SIDE.length / SIDE_COLS);

function sheet(url: string, stage: Stage) {
  const s = { img: picture(url, stage, () => (s.ready = true)), ready: false };
  return s;
}

/** The guns as you carry them, for the loading screen. */
export const gunSheet = topUrl;
const top = sheet(topUrl, RUN);
const side = sheet(sideUrl, FIGHT);
// One copy of the address for every picture in the menus (see .gunpic in art.css), once it can be shown: the
// title has a gun on it too, and would fetch the whole sheet ahead of what the first run needs.
picture(sideUrl, FIGHT, () => document.documentElement.style.setProperty('--guns', `url("${sideUrl}")`));

/** Calls `then` once the menus have pictures of the guns. */
export const gunsIn = (then: () => void) => void picture(sideUrl, FIGHT, then);

/** A page full of guns is open: their pictures can't wait any longer. */
export const wantGuns = () => void picture(sideUrl, TITLE);

/** A gun's picture for the menus. It takes its height from CSS and keeps its shape. */
export function gunPic(id: string): string {
  const i = SIDE.indexOf(id);
  if (i < 0) return '';
  const x = ((i % SIDE_COLS) / (SIDE_COLS - 1)) * 100;
  const y = (Math.floor(i / SIDE_COLS) / (rows - 1)) * 100;
  return `<i class="gunpic" style="background-position:${x.toFixed(3)}% ${y.toFixed(3)}%"></i>`;
}

/** Draws a gun's side view on a canvas, `w` wide, centred on `cx, cy`. */
export function drawGunSide(c: CanvasRenderingContext2D, id: string, cx: number, cy: number, w: number) {
  const i = SIDE.indexOf(id);
  if (i < 0 || !side.ready) return;
  const [cw, ch] = SIDE_CELL;
  const h = (w * ch) / cw;
  c.drawImage(side.img, (i % SIDE_COLS) * cw, Math.floor(i / SIDE_COLS) * ch, cw, ch, cx - w / 2, cy - h / 2, w, h);
}

/** Draws the gun as seen from above: origin at the player, x toward the muzzle, world units. */
export function drawGunTop(c: CanvasRenderingContext2D, id: string, length: number) {
  const g = TOP[id];
  if (g && top.ready) {
    c.drawImage(top.img, ...g.s, ...g.d);
    return;
  }
  c.fillStyle = '#1c1c1c';
  c.fillRect(6, -3.5, length, 7);
}

const rims = new Map<string, HTMLCanvasElement>();
/** Room around a gun for its line of light, in world units. */
const RIM = 5;

function rim(id: string, rgb: string): HTMLCanvasElement {
  const key = `${id} ${rgb}`;
  let pic = rims.get(key);
  if (!pic) {
    const { s, d } = TOP[id];
    const px = s[2] / d[2];
    const body = document.createElement('canvas');
    body.width = Math.ceil((d[2] + RIM * 2) * px);
    body.height = Math.ceil((d[3] + RIM * 2) * px);
    body.getContext('2d', { willReadFrequently: true })!.drawImage(top.img, ...s, RIM * px, RIM * px, s[2], s[3]);
    rims.set(key, (pic = outline(body, rgb, px * 0.62, 0.95)));
  }
  return pic;
}

/** Somebody is about to carry this gun: paints its line of light in a quiet moment. */
export function wantGunRim(id: string, rgb: string) {
  if (!TOP[id]) return;
  bake(`rim ${id} ${rgb}`, function* (): Recipe {
    yield rim(id, rgb);
  }, false, () => top.ready);
}

/** The line of light around a gun in somebody's hands ("r,g,b"), in the same place as drawGunTop. */
export function drawGunRim(c: CanvasRenderingContext2D, id: string, rgb: string) {
  if (!TOP[id] || !top.ready) return;
  const [x, y, w, h] = TOP[id].d;
  c.drawImage(rim(id, rgb), x - RIM, y - RIM, w + RIM * 2, h + RIM * 2);
}
