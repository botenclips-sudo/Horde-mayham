// Small drawing helpers for the in-run HUD. The rules: no boxes behind text unless you can tap it, one big
// message on screen at a time, and every line is shrunk to fit the room it has.

import { drawIcon, iconParts } from './icons';

export const FONT = "'Black Ops One', 'Arial Black', system-ui, sans-serif";
export const MONO = "'Share Tech Mono', ui-monospace, 'Roboto Mono', monospace";
/** For sentences, names and damage numbers: the menus' font. Set the weight in front of the size (600 or 700). */
export const TEXT = "'Chakra Petch', system-ui, sans-serif";
export const HUD_AMBER = '#f0b429';
export const HUD_PLATE = 'rgba(8,10,7,0.72)';
const TRACK = 'rgba(0,0,0,0.55)';
/** Width of an icon inside a line of text, in font sizes. */
const ICON = 1.3;

type Ctx = CanvasRenderingContext2D;

const widths = new Map<string, number>();
/** Text width at 20px, remembered: measuring is slow and most HUD text never changes. */
function width20(ctx: Ctx, text: string, family: string): number {
  const key = family + text;
  let w = widths.get(key);
  if (w === undefined) {
    if (widths.size > 400) widths.clear();
    ctx.font = `20px ${family}`;
    w = iconParts(text).reduce((sum, t, i) => sum + (i % 2 ? ICON * 20 : ctx.measureText(t).width), 0);
    // Don't remember a width measured before the web font arrived.
    if (document.fonts.status === 'loaded') widths.set(key, w);
  }
  return w;
}

/** Text with a dark drop edge, shrunk until it fits `maxW`. Known symbols become icons. Returns the width it took. */
export function label(ctx: Ctx, text: string, x: number, y: number, size: number, color: string, family = MONO, maxW = Infinity): number {
  const w20 = width20(ctx, text, family);
  const s = Math.min(size, (maxW / w20) * 20);
  ctx.font = `${s.toFixed(1)}px ${family}`;
  line(ctx, text, x, y, s, color);
  return (w20 * s) / 20;
}

/** Draws text in the current font and alignment, with icons in place of known symbols. */
export function line(ctx: Ctx, text: string, x: number, y: number, size: number, color: string) {
  const parts = iconParts(text);
  if (parts.length === 1) {
    shaded(ctx, text, x, y, color);
    return;
  }
  const widths = parts.map((t, i) => (i % 2 ? ICON * size : ctx.measureText(t).width));
  const w = widths.reduce((a, b) => a + b);
  const align = ctx.textAlign;
  const cy = y - size * (ctx.textBaseline === 'middle' ? 0.06 : 0.36);
  ctx.textAlign = 'left';
  x -= align === 'center' ? w / 2 : align === 'right' ? w : 0;
  parts.forEach((t, i) => {
    if (!(i % 2 && drawIcon(ctx, t, x + widths[i] / 2, cy, widths[i]))) shaded(ctx, t, x, y, color);
    x += widths[i];
  });
  ctx.textAlign = align;
}

function shaded(ctx: Ctx, text: string, x: number, y: number, color: string) {
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  ctx.fillText(text, x + 1, y + 1);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function bar(ctx: Ctx, x: number, y: number, w: number, h: number, frac: number, color: string) {
  ctx.fillStyle = TRACK;
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
}

let shade: HTMLCanvasElement | null = null;
/** A soft dark fade along the top edge. It replaces the boxes that used to sit behind each readout. */
export function topShade(ctx: Ctx, w: number) {
  if (!shade) {
    shade = document.createElement('canvas');
    shade.width = 1;
    shade.height = 64;
    const c = shade.getContext('2d')!;
    const g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(4,6,10,0.7)');
    g.addColorStop(0.55, 'rgba(4,6,10,0.32)');
    g.addColorStop(1, 'rgba(4,6,10,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 1, 64);
  }
  ctx.drawImage(shade, 0, 0, w, 64);
}

/** A warning you must act on: a dark strip with the danger color on both ends, never over the soldier. */
export function warningStrip(ctx: Ctx, text: string, cx: number, y: number, color: string, maxW: number) {
  const size = Math.min(19, ((maxW - 44) / width20(ctx, text, FONT)) * 20);
  const w = (width20(ctx, text, FONT) * size) / 20 + 44;
  ctx.fillStyle = 'rgba(8,8,10,0.82)';
  ctx.fillRect(cx - w / 2, y - 15, w, 30);
  ctx.fillStyle = color;
  ctx.fillRect(cx - w / 2, y - 15, 5, 30);
  ctx.fillRect(cx + w / 2 - 5, y - 15, 5, 30);
  ctx.textAlign = 'center';
  label(ctx, text, cx, y + 1, size, color, FONT);
}

/** Two chevrons for DASH, centered on 0,0. */
export function dashIcon(ctx: Ctx, s: number) {
  ctx.lineWidth = s * 0.28;
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  for (const dx of [-0.55, 0.25]) {
    ctx.moveTo(s * dx, -s * 0.62);
    ctx.lineTo(s * (dx + 0.55), 0);
    ctx.lineTo(s * dx, s * 0.62);
  }
  ctx.stroke();
}

/** A frag grenade, centered on 0,0. */
export function grenadeIcon(ctx: Ctx, s: number) {
  ctx.beginPath();
  ctx.ellipse(0, s * 0.22, s * 0.55, s * 0.66, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-s * 0.24, -s * 0.72, s * 0.48, s * 0.3);
  ctx.lineWidth = s * 0.16;
  ctx.beginPath();
  ctx.moveTo(-s * 0.1, -s * 0.74);
  ctx.lineTo(s * 0.5, -s * 0.74);
  ctx.lineTo(s * 0.72, -s * 0.1);
  ctx.stroke();
}
