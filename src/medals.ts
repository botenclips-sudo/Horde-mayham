/** The medals and plates things you earn are mounted on: badges, missions, loot. Rendered in Blender (art/results). */
import medalsUrl from './assets/medals.webp?url';
import { drawIcon } from './icons';
import { LATER, picture } from './load';

const medals = picture(medalsUrl, LATER, () => document.documentElement.style.setProperty('--medals', `url("${medalsUrl}")`));

/** The pictures on the sheet, in order. */
const MEDAL = { medal: 0, plate: 1, star: 2, noStar: 3 };
export type Medal = keyof typeof MEDAL;

/** One of them on a canvas, centred on `cx, cy`, with a symbol on it. */
export function drawMedal(c: CanvasRenderingContext2D, what: Medal, cx: number, cy: number, size: number, symbol = '') {
  const w = medals.naturalHeight;
  if (!medals.complete || !w) return;
  c.drawImage(medals, MEDAL[what] * w, 0, w, w, cx - size / 2, cy - size / 2, size, size);
  // The round part of a medal hangs below its ribbon.
  if (symbol) drawIcon(c, symbol, cx, cy + (what === 'medal' ? size * 0.1 : 0), size * 0.54);
}
