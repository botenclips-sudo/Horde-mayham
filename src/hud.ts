// Text and gauges of the in-run HUD (buttons and badges: hudArt.ts). The rules: no boxes behind text unless you can
// tap it, one big message on screen at a time, and every line is shrunk to fit the room it has.

import { drawIcon, iconParts } from './icons';

export const FONT = "'Black Ops One', 'Arial Black', system-ui, sans-serif";
export const MONO = "'Share Tech Mono', ui-monospace, 'Roboto Mono', monospace";
/** For sentences, names and damage numbers: the menus' font. Comes in 600 and 700; label() takes the weight in front: `600 ${TEXT}`. */
export const TEXT = "'Chakra Petch', system-ui, sans-serif";
export const HUD_AMBER = '#f0b429';
/** Width of an icon inside a line of text, in font sizes. */
const ICON = 1.3;

type Ctx = CanvasRenderingContext2D;

/** A font for the canvas. `family` may start with a weight. */
const font = (size: string, family: string) => (/^\d/.test(family) ? `${family.slice(0, 3)} ${size}px ${family.slice(4)}` : `${size}px ${family}`);

const known = new Map<string, number>();
/** Remembers what was measured: measuring is slow and most HUD text never changes. */
function remember(key: string, measure: () => number): number {
  let w = known.get(key);
  if (w === undefined) {
    if (known.size > 500) known.clear();
    w = measure();
    // Not a width from before the web font arrived.
    if (document.fonts.status === 'loaded') known.set(key, w);
  }
  return w;
}

/** How wide `text` is in the current font. */
export const widthOf = (ctx: Ctx, text: string) => remember(`${ctx.font}|${text}`, () => ctx.measureText(text).width);

let cutLast = { key: '', lines: [''] };
/** A sentence over as few lines of at most `max` as it needs, all about as long: never one word alone on the last. */
export function evenLines(ctx: Ctx, text: string, max: number): string[] {
  const key = `${ctx.font}|${max.toFixed()}|${text}`;
  if (cutLast.key === key) return cutLast.lines;
  const cut = (room: number) => {
    const lines: string[] = [];
    for (const word of text.split(' ')) {
      const longer = `${lines[lines.length - 1]} ${word}`;
      if (lines.length && ctx.measureText(longer).width <= room) lines[lines.length - 1] = longer;
      else lines.push(word);
    }
    return lines;
  };
  let lines = cut(max);
  // The narrowest that needs no more lines than that.
  for (let [lo, hi] = [max / 2, max]; hi - lo > 2; ) {
    const room = (lo + hi) / 2;
    const tried = cut(room);
    if (tried.length > lines.length) lo = room;
    else (hi = room), (lines = tried);
  }
  if (document.fonts.status === 'loaded') cutLast = { key, lines };
  return lines;
}

/** Text width at 20px. */
const width20 = (ctx: Ctx, text: string, family: string) =>
  remember(family + text, () => {
    ctx.font = font('20', family);
    return iconParts(text).reduce((sum, t, i) => sum + (i % 2 ? ICON * 20 : ctx.measureText(t).width), 0);
  });

/** How wide label() would draw this. */
export const labelWidth = (ctx: Ctx, text: string, size: number, family = MONO) => (width20(ctx, text, family) * size) / 20;

/** Text with a dark drop edge, shrunk until it fits `maxW`. Known symbols become icons. Returns the width it took. */
export function label(ctx: Ctx, text: string, x: number, y: number, size: number, color: string, family = MONO, maxW = Infinity): number {
  const w20 = width20(ctx, text, family);
  const s = Math.min(size, (maxW / w20) * 20);
  ctx.font = font(s.toFixed(1), family);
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
  const widths = parts.map((t, i) => (i % 2 ? ICON * size : widthOf(ctx, t)));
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

let patch: HTMLCanvasElement | undefined;

/** A soft patch of dark, so words can be read over a burning car. It has no edge, so it isn't a box. */
export function dim(ctx: Ctx, x: number, y: number, w: number, h: number) {
  if (!patch) {
    patch = document.createElement('canvas');
    patch.width = 128;
    patch.height = 32;
    const c = patch.getContext('2d')!;
    c.scale(4, 1);
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    for (const [at, a] of [[0, 0.72], [0.45, 0.6], [0.75, 0.25], [1, 0]]) g.addColorStop(at, `rgba(4,8,14,${a})`);
    c.fillStyle = g;
    c.fillRect(0, 0, 32, 32);
  }
  ctx.drawImage(patch, x - w / 2, y - h / 2, w, h);
}

/** A slice of a leaning bar: `a` to `b` along it, `top` to `end` down it (all 0 to 1). */
function slab(ctx: Ctx, x: number, y: number, w: number, h: number, a: number, b: number, top = 0, end = 1) {
  const lean = Math.min(6, h * 0.6);
  const run = w - lean;
  const x0 = x + lean * (1 - top);
  const x1 = x + lean * (1 - end);
  ctx.beginPath();
  ctx.moveTo(x0 + run * a, y + h * top);
  ctx.lineTo(x0 + run * b, y + h * top);
  ctx.lineTo(x1 + run * b, y + h * end);
  ctx.lineTo(x1 + run * a, y + h * end);
  ctx.closePath();
}

/** A gauge. `was` shows in pale what it just lost, `marks` cuts it into that many pieces. */
export function bar(ctx: Ctx, x: number, y: number, w: number, h: number, frac: number, color: string, was = 0, marks = 0) {
  const f = Math.max(0, Math.min(1, frac));
  const edge = h >= 6 ? 2 : 1;
  ctx.fillStyle = 'rgba(4,7,11,0.78)';
  slab(ctx, x - edge - 0.5, y - edge, w + edge * 2 + 1, h + edge * 2, 0, 1);
  ctx.fill();
  if (h >= 6) {
    ctx.strokeStyle = 'rgba(140,164,178,0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(150,180,200,0.13)';
    slab(ctx, x, y, w, h, 0, 1);
    ctx.fill();
  }
  if (was > f) {
    ctx.fillStyle = '#fff0d0';
    slab(ctx, x, y, w, h, f, Math.min(1, was));
    ctx.fill();
  }
  if (f > 0) {
    ctx.fillStyle = color;
    slab(ctx, x, y, w, h, 0, f);
    ctx.fill();
    if (h >= 4) {
      // Light on its upper half, shade along the bottom, and a bright end.
      ctx.fillStyle = 'rgba(255,255,255,0.30)';
      slab(ctx, x, y, w, h, 0, f, 0, 0.42);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      slab(ctx, x, y, w, h, 0, f, 0.72, 1);
      ctx.fill();
      const tip = 1.5 / w;
      if (f > tip * 2) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        slab(ctx, x, y, w, h, f - tip, f);
        ctx.fill();
      }
    }
  }
  if (marks > 1) {
    ctx.fillStyle = 'rgba(4,7,11,0.62)';
    const half = 0.5 / w;
    for (let i = 1; i < marks; i++) {
      slab(ctx, x, y, w, h, i / marks - half, i / marks + half);
      ctx.fill();
    }
  }
}

/** The small bar over an enemy, `x` its middle, in world units. `was` shows in pale what the last hits took. */
export function lifeBar(ctx: Ctx, x: number, y: number, w: number, frac: number, was: number, color: string, alpha = 1) {
  const h = 4;
  x -= w / 2;
  ctx.globalAlpha = alpha * 0.8;
  ctx.fillStyle = '#05080c';
  ctx.fillRect(x - 1.2, y - 1.2, w + 2.4, h + 2.4);
  ctx.globalAlpha = alpha;
  if (was > frac) {
    ctx.fillStyle = '#ffe6bd';
    ctx.fillRect(x + w * frac, y, w * (was - frac), h);
  }
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * frac, h);
  ctx.globalAlpha = alpha * 0.35;
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, w * frac, h * 0.4);
  ctx.globalAlpha = 1;
}

const lost = new Map<string, { v: number; low: number; hold: number; clock: number }>();
/** For the pale part of a bar: follows `now` up at once, but down only after a short wait. One `key` per bar. */
export function trailing(key: string, now: number, clock: number): number {
  let t = lost.get(key);
  if (!t || now >= t.v || clock < t.clock) lost.set(key, (t = { v: now, low: now, hold: 0, clock }));
  const dt = clock - t.clock;
  t.clock = clock;
  if (now < t.low - 0.002) t.hold = 0.35; // hit again: wait again
  t.low = now;
  if (t.hold > 0) t.hold -= dt;
  else t.v = Math.max(now, t.v - dt * Math.max(0.35, (t.v - now) * 4));
  return t.v;
}

let shade: HTMLCanvasElement | null = null;
/** A soft dark fade along the top edge. It replaces the boxes that used to sit behind each readout. */
export function topShade(ctx: Ctx, w: number, h: number) {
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
  ctx.drawImage(shade, 0, 0, w, h);
}

/** A warning you must act on: a dark strip with stripes in the danger color at both ends, never over the soldier. */
export function warningStrip(ctx: Ctx, text: string, cx: number, y: number, color: string, maxW: number) {
  const ends = 72;
  const size = Math.min(19, ((maxW - ends) / width20(ctx, text, FONT)) * 20);
  const w = (width20(ctx, text, FONT) * size) / 20 + ends;
  const h = 30;
  const [x0, x1, top, lean] = [cx - w / 2, cx + w / 2, y - h / 2, 9];
  ctx.fillStyle = 'rgba(7,9,13,0.86)';
  leaning(ctx, x0, top, w, h, lean);
  ctx.fill();
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha *= i ? 0.55 : 1;
    leaning(ctx, x0 + i * 8, top, lean + 4.5, h, lean);
    ctx.fill();
    leaning(ctx, x1 - lean - 4.5 - i * 8, top, lean + 4.5, h, lean);
    ctx.fill();
  }
  ctx.globalAlpha /= 0.55 * 0.55;
  ctx.fillRect(x0 + lean, top, w - lean, 1.5);
  ctx.fillRect(x0, top + h - 1.5, w - lean, 1.5);
  ctx.textAlign = 'center';
  label(ctx, text, cx, y + 1, size, color, FONT);
}

function leaning(ctx: Ctx, x: number, y: number, w: number, h: number, lean: number) {
  ctx.beginPath();
  ctx.moveTo(x + lean, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - lean, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}
