/**
 * The solid parts of the screen during a run: glass thumb buttons with pictures rendered in Blender (art/hud),
 * steel badges, the bosses' faces, the sticks. Each is painted once, at exactly the pixels it gets, and then copied.
 */
import hudUrl from './assets/hud.webp?url';
import { foeFace } from './foes';
import { TEXT } from './hud';
import { drawIcon } from './icons';
import { picture, RUN } from './load';

type Ctx = CanvasRenderingContext2D;

// prettier-ignore
export const HUD_PICS = ['dash', 'nade', 'turret', 'mine', 'barricade', 'medic', 'medkit', 'armor'] as const;
export type HudPic = (typeof HUD_PICS)[number];
const CELL = 148;

let ready = false;
const sheet = picture(hudUrl, RUN, () => (ready = true));

/** One of the pictures for a page: a plain box, sized by its class. */
export function hudPicEl(name: HudPic): string {
  const at = (HUD_PICS.indexOf(name) / (HUD_PICS.length - 1)) * 100;
  return `<span class="kit-pic" style="background:url(${hudUrl}) ${at}% 0 / ${HUD_PICS.length * 100}% 100%"></span>`;
}

let px = 2;
const made = new Map<string, HTMLCanvasElement>();
/** How many canvas pixels one unit on the screen is. */
export function hudPixels(ratio: number) {
  if (ratio === px) return;
  px = ratio;
  made.clear();
}

/** Something painted once around 0,0, on a canvas `size` units across. */
function once(key: string, size: number, paint: (c: Ctx) => void): HTMLCanvasElement {
  let c = made.get(key);
  if (!c) {
    if (made.size > 120) made.clear(); // sizes that changed with the window
    c = document.createElement('canvas');
    c.width = c.height = Math.ceil(size * px);
    const x = c.getContext('2d')!;
    x.translate(c.width / 2, c.width / 2);
    x.scale(px, px);
    x.imageSmoothingQuality = 'high';
    paint(x);
    made.set(key, c);
  }
  return c;
}

function put(ctx: Ctx, c: HTMLCanvasElement, x: number, y: number) {
  const s = c.width / px;
  ctx.drawImage(c, Math.round((x - s / 2) * px) / px, Math.round((y - s / 2) * px) / px, s, s);
}

const STEEL: [string, string, string] = ['#c3d0d7', '#5d7380', '#22313c'];
const RIMS = { steel: STEEL, amber: ['#ffe2a0', '#f0b429', '#7a4c08'], red: ['#ffc2b0', '#ff5a4a', '#7a1410'], cyan: ['#e2fbff', '#5ae6ff', '#0f6d8a'] } as const;
export type Rim = keyof typeof RIMS;

/** Metal, lit from the upper left. */
function metal(c: Ctx, r: number, [hi, mid, lo]: readonly [string, string, string]): CanvasGradient {
  const g = c.createLinearGradient(-r * 0.7, -r, r * 0.7, r);
  g.addColorStop(0, hi);
  g.addColorStop(0.42, mid);
  g.addColorStop(1, lo);
  return g;
}

function softShadow(c: Ctx, r: number, dark = 0.5) {
  const g = c.createRadialGradient(0, 1.5, r - 2, 0, 1.5, r + 6);
  g.addColorStop(0, `rgba(0,0,0,${dark})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 1.5, r + 6, 0, 7);
  c.arc(0, 0, r - 1, 0, 7, true);
  c.fill('evenodd');
}

export type Mood = 'idle' | 'held' | 'urge' | 'empty';
const GLASS: Record<Mood, [string, string, Rim]> = {
  idle: ['rgba(52,72,86,0.42)', 'rgba(8,13,19,0.70)', 'steel'],
  empty: ['rgba(30,42,50,0.30)', 'rgba(8,13,19,0.55)', 'steel'],
  held: ['rgba(255,196,70,0.62)', 'rgba(104,62,8,0.72)', 'amber'],
  urge: ['rgba(255,110,120,0.80)', 'rgba(140,8,26,0.78)', 'red'],
};

/** A round button of dark glass in a steel ring. */
export function disc(ctx: Ctx, x: number, y: number, r: number, mood: Mood = 'idle') {
  put(
    ctx,
    once(`disc ${r.toFixed(1)} ${mood}`, r * 2 + 14, (c) => {
      const [mid, edge, rim] = GLASS[mood];
      softShadow(c, r);
      const g = c.createRadialGradient(0, -r * 0.35, r * 0.1, 0, 0, r);
      g.addColorStop(0, mid);
      g.addColorStop(1, edge);
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, r - 1, 0, 7);
      c.fill();
      if (mood === 'empty') c.globalAlpha = 0.5;
      const w = Math.max(1.8, r * 0.075);
      c.lineWidth = w;
      c.strokeStyle = metal(c, r, RIMS[rim]);
      c.beginPath();
      c.arc(0, 0, r - w / 2, 0, 7);
      c.stroke();
      // Four seams in the ring, a dark line inside it, and the light on the glass.
      c.strokeStyle = 'rgba(4,7,11,0.85)';
      c.lineWidth = 1.6;
      c.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        c.moveTo(Math.cos(a) * (r - w), Math.sin(a) * (r - w));
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.stroke();
      c.strokeStyle = 'rgba(0,0,0,0.5)';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(0, 0, r - w - 0.5, 0, 7);
      c.stroke();
      if (r > 20) {
        c.strokeStyle = 'rgba(255,255,255,0.20)';
        c.lineWidth = 1.4;
        c.lineCap = 'round';
        c.beginPath();
        c.arc(0, 0, r - w - 3, -2.5, -0.9);
        c.stroke();
      }
    }),
    x,
    y,
  );
}

/** The picture on a button. False while it is still loading. */
export function hudPic(ctx: Ctx, name: HudPic, x: number, y: number, size: number): boolean {
  if (!ready) return false;
  const s = Math.round(size);
  put(
    ctx,
    once(`${name} ${s}`, s, (c) => c.drawImage(sheet, HUD_PICS.indexOf(name) * CELL, 0, CELL, CELL, -s / 2, -s / 2, s, s)),
    x,
    y,
  );
  return true;
}

/** What to press for it: a key of the keyboard, or a round button of a controller. */
export function keyCap(ctx: Ctx, name: string, x: number, y: number) {
  put(
    ctx,
    once(`key ${name}`, 64, (c) => {
      c.font = `700 11px ${TEXT}`;
      const w = Math.max(17, c.measureText(name).width + 11);
      const box = (d: number) => {
        c.beginPath();
        c.roundRect(-w / 2 + d, -8.5 + d, w - 2 * d, 17 - 2 * d, 5 - d);
      };
      softShadow(c, 8, 0.4);
      c.fillStyle = metal(c, 8, RIMS.steel);
      box(0);
      c.fill();
      c.fillStyle = '#101a22';
      box(1.4);
      c.fill();
      c.fillStyle = '#ffffff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(name, 0, 0.8);
    }),
    x,
    y,
  );
}

/** How much is left, as a ring that runs out clockwise. */
export function timeRing(ctx: Ctx, x: number, y: number, r: number, frac: number, color: string, w = 3) {
  ctx.lineWidth = w;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, frac)));
  ctx.stroke();
}

function hexagon(c: Ctx, r: number) {
  c.beginPath();
  for (let i = 0; i < 6; i++) c.lineTo(Math.sin((i * Math.PI) / 3) * r, -Math.cos((i * Math.PI) / 3) * r);
  c.closePath();
}

function plateHex(c: Ctx, r: number, rim: readonly [string, string, string], inside?: (c: Ctx) => void) {
  c.shadowColor = 'rgba(0,0,0,0.6)';
  c.shadowBlur = 5 * px;
  c.shadowOffsetY = 1.5 * px;
  c.fillStyle = metal(c, r, rim);
  hexagon(c, r);
  c.fill();
  c.shadowColor = 'transparent';
  c.fillStyle = '#05080c';
  hexagon(c, r - 2.2);
  c.fill();
  const g = c.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, '#24343f');
  g.addColorStop(1, '#0a1118');
  c.fillStyle = g;
  hexagon(c, r - 3.2);
  c.fill();
  if (!inside) return;
  c.save();
  hexagon(c, r - 3.2);
  c.clip();
  inside(c);
  c.restore();
}

/** A six-sided steel badge. */
export function badge(ctx: Ctx, x: number, y: number, r: number, rim: Rim = 'steel') {
  put(ctx, once(`hex ${r} ${rim}`, r * 2 + 16, (c) => plateHex(c, r, RIMS[rim])), x, y);
}

/** A teammate's badge, filled with the color of their jacket. */
export function mateBadge(ctx: Ctx, x: number, y: number, r: number, color: string) {
  put(
    ctx,
    once(`mate ${r} ${color}`, r * 2 + 16, (c) =>
      plateHex(c, r, ['#ffffff', '#9fb0ba', '#33444f'], () => {
        c.fillStyle = color;
        c.fillRect(-r, -r, r * 2, r * 2);
        c.fillStyle = 'rgba(255,255,255,0.28)';
        c.fillRect(-r, -r, r * 2, r * 0.8);
      }),
    ),
    x,
    y,
  );
}

/** Points to something off the screen: a steel-edged arrowhead, its tip toward `angle`. */
export function pointer(ctx: Ctx, x: number, y: number, angle: number, color: string, size = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  const c = once(`pointer ${color}`, 48, (c) => {
    const head = (k: number) => {
      c.beginPath();
      c.moveTo(16 * k, 0);
      c.lineTo(-9 * k, -12 * k);
      c.lineTo(-3 * k, 0);
      c.lineTo(-9 * k, 12 * k);
      c.closePath();
    };
    c.lineJoin = 'round';
    c.shadowColor = 'rgba(0,0,0,0.7)';
    c.shadowBlur = 5 * px;
    c.strokeStyle = '#0a1118';
    c.lineWidth = 5;
    head(1);
    c.stroke();
    c.shadowColor = 'transparent';
    c.strokeStyle = '#e6eef2';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = color;
    c.fill();
    c.fillStyle = 'rgba(0,0,0,0.24)';
    c.beginPath();
    c.moveTo(16, 0);
    c.lineTo(-3, 0);
    c.lineTo(-9, 12);
    c.closePath();
    c.fill();
  });
  ctx.drawImage(c, -24, -24, 48, 48);
  ctx.restore();
}

/** The boss's face on a badge in its color. A skull with the classic zombies, or until its picture is in. */
export function faceBadge(ctx: Ctx, kind: string, x: number, y: number, r: number, color: string) {
  const face = foeFace(kind);
  if (!face) {
    put(ctx, once(`hex ${r} ${color}`, r * 2 + 16, (c) => plateHex(c, r, ['#eef4f7', color, '#1a232b'])), x, y);
    drawIcon(ctx, '💀', x, y, r * 1.25);
    return;
  }
  put(
    ctx,
    once(`face ${kind} ${r}`, r * 2 + 16, (c) =>
      plateHex(c, r, ['#eef4f7', color, '#1a232b'], () => {
        const g = c.createRadialGradient(0, -r * 0.2, 0, 0, 0, r);
        g.addColorStop(0, color);
        g.addColorStop(1, '#0a1118');
        c.globalAlpha = 0.55;
        c.fillStyle = g;
        c.fillRect(-r, -r, r * 2, r * 2);
        c.globalAlpha = 1;
        c.drawImage(face.img, face.x, face.y, face.s, face.s, -r * 0.92, -r * 0.92, r * 1.84, r * 1.84);
      }),
    ),
    x,
    y,
  );
}

/** Two corners cut off, like the panels in the menus. `color` marks what it is about, on the left. */
export function plate(ctx: Ctx, x: number, y: number, w: number, h: number, color = '', fill = 'rgba(8,13,19,0.74)', cut = 7) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(130,155,170,0.38)';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (!color) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + cut);
  ctx.lineTo(x + 3.5, y + cut - 3.5);
  ctx.lineTo(x + 3.5, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
}

/** The gun in your hands: a steel frame you can tap to swap, and a light behind the gun. */
export function gunPlate(ctx: Ctx, x: number, y: number, w: number, h: number, framed: boolean) {
  const key = `gun ${w.toFixed(0)} ${framed}`;
  const c = once(key, w + 16, (c) => {
    c.translate(-w / 2, -h / 2);
    if (framed) {
      const cut = 9;
      const path = (d: number) => {
        c.beginPath();
        c.moveTo(cut + d * 0.41, d);
        c.lineTo(w - d, d);
        c.lineTo(w - d, h - cut - d * 0.41);
        c.lineTo(w - cut - d * 0.41, h - d);
        c.lineTo(d, h - d);
        c.lineTo(d, cut + d * 0.41);
        c.closePath();
      };
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(38,54,66,0.56)');
      g.addColorStop(1, 'rgba(8,13,19,0.72)');
      c.fillStyle = g;
      path(1);
      c.fill();
      c.shadowColor = 'rgba(0,0,0,0.6)';
      c.shadowBlur = 4 * px;
      c.lineWidth = 1.8;
      const rim = c.createLinearGradient(0, 0, w * 0.6, h * 1.6);
      rim.addColorStop(0, STEEL[0]);
      rim.addColorStop(0.35, STEEL[1]);
      rim.addColorStop(1, STEEL[2]);
      c.strokeStyle = rim;
      path(0.9);
      c.stroke();
      c.shadowColor = 'transparent';
      c.strokeStyle = 'rgba(255,255,255,0.10)';
      c.lineWidth = 1;
      path(2.6);
      c.stroke();
    }
    c.translate(48, h / 2 + 2);
    c.scale(1, 0.42);
    const spot = c.createRadialGradient(0, 0, 0, 0, 0, 46);
    spot.addColorStop(0, 'rgba(196,220,236,0.42)');
    spot.addColorStop(1, 'rgba(196,220,236,0)');
    c.fillStyle = spot;
    c.fillRect(-46, -46, 92, 92);
  });
  put(ctx, c, x + w / 2, y + h / 2);
}

const part = (t: number, from: number, to: number) => {
  const k = Math.max(0, Math.min(1, (t - from) / (to - from)));
  return k * k * (3 - 2 * k);
};

/**
 * For the first run: a stick that shows by itself how a thumb works it. `t` goes from 0 to 1: the thumb lands,
 * pulls the knob out, swings it around and lets go. It comes in from the side `from` (-1 left, 1 right).
 */
export function guideStick(ctx: Ctx, x: number, y: number, r: number, t: number, from: number, aims: boolean) {
  const out = r * 0.9 * part(t, 0.14, 0.32) * (1 - part(t, 0.84, 0.92));
  const a = -0.35 - 2.5 * part(t, 0.36, 0.8);
  const kx = x + Math.cos(a) * out;
  const ky = y + Math.sin(a) * out;
  stick(ctx, x, y, r, kx, ky, aims);
  const was = ctx.globalAlpha;
  const down = part(t, 0, 0.12) * (1 - part(t, 0.88, 1));
  const ping = (t - 0.1) / 0.16;
  if (ping > 0 && ping < 1) {
    ctx.globalAlpha = was * (1 - ping);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(kx, ky, 20 + 22 * ping, 0, 7);
    ctx.stroke();
  }
  ctx.globalAlpha = was * down;
  ctx.save();
  ctx.translate(kx, ky);
  ctx.rotate(from < 0 ? 0.62 : -0.62);
  ctx.scale(1.25 - 0.25 * down, 1.25 - 0.25 * down);
  put(
    ctx,
    once('thumb', 200, (c) => {
      // Seen from above, like your own over the screen: the tip with its nail, fading out toward the hand.
      const shape = () => {
        c.beginPath();
        c.moveTo(-19, 96);
        c.bezierCurveTo(-22, 50, -20, 22, -17, 4);
        c.bezierCurveTo(-14, -20, 14, -20, 17, 4);
        c.bezierCurveTo(20, 22, 22, 50, 19, 96);
      };
      const skin = (a: number) => {
        const g = c.createLinearGradient(0, -16, 0, 96);
        g.addColorStop(0, `rgba(238,246,250,${a})`);
        g.addColorStop(0.45, `rgba(214,230,240,${a * 0.75})`);
        g.addColorStop(1, 'rgba(200,220,232,0)');
        return g;
      };
      c.shadowColor = 'rgba(0,0,0,0.5)';
      c.shadowBlur = 12;
      shape();
      c.fillStyle = skin(0.42);
      c.fill();
      c.shadowColor = 'transparent';
      c.lineWidth = 2;
      c.strokeStyle = skin(0.95);
      c.stroke();
      c.beginPath();
      c.ellipse(0, -1, 9.5, 11, 0, 0, 7);
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fill();
      c.lineWidth = 1.2;
      c.strokeStyle = 'rgba(255,255,255,0.7)';
      c.stroke();
    }),
    0,
    0,
  );
  ctx.restore();
  ctx.globalAlpha = was;
}

/** Where a thumb is: the ring it moves in, and the knob under it. */
export function stick(ctx: Ctx, x: number, y: number, r: number, kx: number, ky: number, aims: boolean) {
  const line = (a: number) => (aims ? `rgba(255,214,110,${a})` : `rgba(214,230,240,${a})`);
  put(
    ctx,
    once(`ring ${r} ${aims}`, r * 2 + 4, (c) => {
      const g = c.createRadialGradient(0, 0, r * 0.3, 0, 0, r);
      g.addColorStop(0, 'rgba(8,13,19,0.05)');
      g.addColorStop(1, 'rgba(8,13,19,0.34)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, r, 0, 7);
      c.fill();
      c.lineWidth = 1.6;
      c.strokeStyle = line(0.4);
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.arc(0, 0, r - 1, (i * Math.PI) / 2 + 0.14, ((i + 1) * Math.PI) / 2 - 0.14);
        c.stroke();
      }
      c.fillStyle = line(0.55);
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2);
        c.beginPath();
        c.moveTo(r - 1, 0);
        c.lineTo(r - 8, -4.5);
        c.lineTo(r - 8, 4.5);
        c.closePath();
        c.fill();
      }
    }),
    x,
    y,
  );
  const k = 21;
  put(
    ctx,
    once(`knob ${aims}`, k * 2 + 14, (c) => {
      softShadow(c, k, 0.45);
      const g = c.createRadialGradient(-k * 0.3, -k * 0.45, 1, 0, 0, k);
      g.addColorStop(0, line(0.72));
      g.addColorStop(1, aims ? 'rgba(130,86,16,0.62)' : 'rgba(58,78,92,0.62)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, k - 1, 0, 7);
      c.fill();
      c.lineWidth = 1.8;
      c.strokeStyle = metal(c, k, aims ? RIMS.amber : STEEL);
      c.beginPath();
      c.arc(0, 0, k - 1, 0, 7);
      c.stroke();
      // What it is for: a crosshair, or a dish for the thumb.
      c.strokeStyle = aims ? 'rgba(40,24,2,0.6)' : 'rgba(8,13,19,0.35)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(0, 0, aims ? 6.5 : 11, 0, 7);
      if (aims)
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          c.moveTo(dx * 4, dy * 4);
          c.lineTo(dx * 11, dy * 11);
        }
      c.stroke();
    }),
    kx,
    ky,
  );
}
