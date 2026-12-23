/**
 * The game's own icons, rendered in Blender (art/icons). Text in the code keeps using plain
 * symbols such as 🧠; on screen each known one becomes its picture, in the menus and on the canvas,
 * so the game looks the same on every phone.
 */
import { ICON_CELL, ICON_COLS, ICON_ROWS, ICONS } from './iconAtlas';
import url from './assets/icons.webp?url';
import { picture, TITLE } from './load';

export const iconSheet = url;
let ready = false;
const img = picture(url, TITLE, () => (ready = true));
document.documentElement.style.setProperty('--icons', `url("${url}")`);

const index = new Map(ICONS.map((e, i) => [e, i]));
/** One known symbol, with or without the "show as emoji" mark behind it. */
const known = new RegExp(`(${ICONS.join('|')})\\uFE0F?`, 'u');

/** Text cut at its icons: every odd piece is a symbol. One piece = no icons. */
export function iconParts(text: string): string[] {
  return known.test(text) ? text.split(known) : [text];
}

/** Draws one icon on a canvas, centred on `cx, cy`. False = no picture for it (yet). */
export function drawIcon(c: CanvasRenderingContext2D, symbol: string, cx: number, cy: number, size: number): boolean {
  const i = index.get(symbol.replace('\uFE0F', ''));
  if (i === undefined || !ready) return false;
  c.drawImage(img, (i % ICON_COLS) * ICON_CELL, Math.floor(i / ICON_COLS) * ICON_CELL, ICON_CELL, ICON_CELL, cx - size / 2, cy - size / 2, size, size);
  return true;
}

function iconEl(symbol: string): HTMLElement {
  const i = index.get(symbol)!;
  const el = document.createElement('x-icon');
  el.style.backgroundPosition = `${((i % ICON_COLS) / (ICON_COLS - 1)) * 100}% ${(Math.floor(i / ICON_COLS) / (ICON_ROWS - 1)) * 100}%`;
  return el;
}

/** Swaps the symbols in a piece of the page for pictures. */
function swap(n: Node) {
  if (n.nodeType === Node.ELEMENT_NODE) {
    const walk = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
    const texts: Node[] = [];
    while (walk.nextNode()) texts.push(walk.currentNode);
    texts.forEach(swap);
    return;
  }
  if (n.nodeType !== Node.TEXT_NODE || !n.parentNode) return;
  const parts = iconParts(n.nodeValue ?? '');
  if (parts.length === 1) return;
  // One box around text and icons, so a flex button still sees a single label.
  const box = document.createElement('x-label');
  box.append(...parts.map((p, i) => (i % 2 ? iconEl(p) : p)));
  (n as Text).replaceWith(box);
}

/** Keeps every screen on icons, whatever text the menus put in later. */
export function watchIcons(root: HTMLElement) {
  swap(root);
  new MutationObserver((changes) => {
    for (const m of changes) m.addedNodes.forEach(swap);
  }).observe(root, { childList: true, subtree: true });
}
