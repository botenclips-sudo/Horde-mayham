// How zombies die. A dead zombie's own sprite becomes one or more flying pieces, and what killed it decides
// what they do: burn to ash, shatter, blow apart, get cut in two, melt, or simply drop. Looks only.
import { place, under } from './affine';

export type Death = 'drop' | 'throw' | 'burn' | 'freeze' | 'blast' | 'shred' | 'slice' | 'shock' | 'acid' | 'melt' | 'void';

interface Piece {
  /** Part of the sprite, 0..1. */
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  /** Ice shards: the wedge of the body this piece keeps, as two corner points around the middle. */
  cut?: [number, number, number, number];
}

export interface Wreck {
  how: Death;
  img: HTMLCanvasElement;
  /** Only the body, when `img` has some of the floor around it as well: that stays where it is. */
  body: HTMLCanvasElement | null;
  /** Sprite bounds around the zombie's center, in world units. */
  bx: number;
  by: number;
  bw: number;
  bh: number;
  x: number;
  y: number;
  r: number;
  face: number;
  life: number;
  max: number;
  parts: Piece[];
  seed: number;
  /** What color it bleeds. */
  blood: string;
}

/** Seconds each death takes. */
const TIME: Record<Death, number> = { drop: 0.6, throw: 0.7, burn: 1.15, freeze: 0.75, blast: 0.8, shred: 0.75, slice: 0.8, shock: 0.7, acid: 0.95, melt: 0.55, void: 0.4 };

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export function makeWreck(how: Death, img: HTMLCanvasElement, bounds: [number, number, number, number], x: number, y: number, r: number, face: number, angle: number, lite: boolean, blood: string, body: HTMLCanvasElement | null = null): Wreck {
  const [bx, by, bw, bh] = bounds;
  const life = TIME[how] * rand(0.9, 1.15) * (lite ? 0.75 : 1);
  const w: Wreck = { how, img, body, bx, by, bw, bh, x, y, r, face, life, max: life, parts: [], seed: Math.random() * 100, blood };
  const c = Math.cos(face);
  const s = Math.sin(face);
  /** Cuts one rectangle out of the body and throws it: `push` along the shot, `burst` away from the middle. */
  const piece = (sx: number, sy: number, sw: number, sh: number, push: number, burst: number, spin: number) => {
    const lx = bx + (sx + sw / 2) * bw;
    const ly = by + (sy + sh / 2) * bh;
    const x0 = lx * c - ly * s;
    const y0 = lx * s + ly * c;
    const d = Math.hypot(x0, y0) || 1;
    const p = push * rand(0.7, 1.2);
    const b = burst * rand(0.6, 1.3);
    w.parts.push({ sx, sy, sw, sh, x: x0, y: y0, vx: Math.cos(angle) * p + (x0 / d) * b, vy: Math.sin(angle) * p + (y0 / d) * b, a: 0, va: rand(-spin, spin) });
  };
  const grid = (nx: number, ny: number, push: number, burst: number, spin: number) => {
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) piece(i / nx, j / ny, 1 / nx, 1 / ny, push, burst, spin);
  };
  switch (how) {
    case 'freeze':
    {
      // Cracks run out from the middle, so the shards are uneven wedges, not tiles.
      const n = lite ? 4 : 7;
      const far = Math.max(bw, bh);
      const edge = Array.from({ length: n }, (_, i) => ((i + rand(-0.3, 0.3)) / n) * Math.PI * 2);
      for (let i = 0; i < n; i++) {
        const a0 = edge[i];
        const a1 = i + 1 < n ? edge[i + 1] : edge[0] + Math.PI * 2;
        const mid = (a0 + a1) / 2 + face;
        const v = rand(110, 330);
        w.parts.push({ sx: 0, sy: 0, sw: 1, sh: 1, x: 0, y: 0, vx: Math.cos(mid) * v + Math.cos(angle) * 60, vy: Math.sin(mid) * v + Math.sin(angle) * 60, a: 0, va: rand(-2.5, 2.5), cut: [Math.cos(a0) * far, Math.sin(a0) * far, Math.cos(a1) * far, Math.sin(a1) * far] });
      }
    }
      break;
    case 'blast':
      grid(2, lite ? 1 : 2, 260, 330, 14);
      break;
    case 'shred':
      grid(2, lite ? 1 : 2, 430, 120, 10);
      break;
    case 'slice': {
      // Cut along the blade's path: whichever way the body faces, the halves part sideways from it.
      const along = Math.abs(Math.cos(angle - face)) > 0.7;
      if (along) grid(1, 2, 70, 130, 3);
      else grid(2, 1, 70, 130, 3);
      break;
    }
    case 'throw':
      piece(0, 0, 1, 1, 520, 0, 5);
      break;
    case 'drop':
      piece(0, 0, 1, 1, 210, 0, 4);
      break;
    default:
      piece(0, 0, 1, 1, how === 'burn' ? 60 : 20, 0, how === 'burn' ? 2 : 0.5);
  }
  return w;
}

export function updateWreck(w: Wreck, dt: number): boolean {
  w.life -= dt;
  const age = w.max - w.life;
  // Ice holds for a beat before it goes.
  if (w.how === 'freeze' && age < 0.09) return true;
  const k = Math.exp(-dt * (w.how === 'throw' || w.how === 'shred' ? 5 : 5.5));
  for (const p of w.parts) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.a += p.va * dt;
    p.vx *= k;
    p.vy *= k;
    p.va *= k;
  }
  return w.life > 0;
}

/** The last bodies shown, newest last: more than can lie around at once. */
const shades: { img: HTMLCanvasElement; wash: string; c: HTMLCanvasElement }[] = [];
const SHADES = 32;

/** The same sprite under a flat wash of color (charred, dead-gray, glowing). Every kill brings another one, so old canvases are painted over. */
function shaded(img: HTMLCanvasElement, body: HTMLCanvasElement | null, wash: string): HTMLCanvasElement {
  const known = shades.findIndex((s) => s.img === img && s.wash === wash);
  if (known >= 0) {
    const [s] = shades.splice(known, 1);
    shades.push(s);
    return s.c;
  }
  const c = shades.length < SHADES ? document.createElement('canvas') : shades.shift()!.c;
  c.width = img.width;
  c.height = img.height;
  const x = c.getContext('2d')!;
  x.drawImage(img, 0, 0);
  if (body) {
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(body, 0, 0);
  }
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = wash;
  x.fillRect(0, 0, c.width, c.height);
  shades.push({ img, wash, c });
  return c;
}

/** Dead bodies are always darker than live ones, so a corpse never reads as a threat. */
const WASH: Record<Death, string> = {
  drop: 'rgba(16,12,14,0.7)',
  throw: 'rgba(16,12,14,0.7)',
  shred: 'rgba(46,8,8,0.7)',
  slice: 'rgba(34,8,10,0.62)',
  blast: 'rgba(20,14,10,0.7)',
  burn: 'rgba(14,9,6,0.88)',
  freeze: 'rgba(170,225,255,0.6)',
  shock: 'rgba(20,28,44,0.75)',
  acid: 'rgba(70,130,20,0.75)',
  melt: 'rgba(255,190,245,0.85)',
  void: 'rgba(40,10,70,0.8)',
};

export function drawWreck(ctx: CanvasRenderingContext2D, w: Wreck) {
  const t = 1 - w.life / w.max;
  const img = shaded(w.img, w.body, WASH[w.how]);
  let sx = 1;
  let sy = 1;
  let alpha = Math.min(1, (1 - t) * 2.6);
  if (w.how === 'burn') {
    // Curls up as it burns.
    sx = sy = 1 - t * 0.35;
  } else if (w.how === 'acid') {
    sx = 1 + t * 0.35;
    sy = 1 + t * 0.35;
    alpha = (1 - t) ** 1.3;
  } else if (w.how === 'melt') {
    sx = 1 - t * 0.5;
    sy = 1 - t * 0.5;
    alpha = 1 - t;
  } else if (w.how === 'void') sx = sy = 1 - t;
  const jerk = w.how === 'shock' && t < 0.6 ? 3 : 0;
  ctx.globalAlpha = alpha;
  for (const p of w.parts) {
    const pw = p.sw * w.bw * sx;
    const ph = p.sh * w.bh * sy;
    const at = place(w.x + p.x + (jerk && rand(-jerk, jerk)), w.y + p.y + (jerk && rand(-jerk, jerk)), w.face + p.a + (w.how === 'void' ? t * 7 : 0));
    under(ctx, at, () => {
      if (p.cut) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(p.cut[0], p.cut[1]);
        ctx.lineTo(p.cut[2], p.cut[3]);
        ctx.clip();
      }
      ctx.drawImage(img, p.sx * img.width, p.sy * img.height, p.sw * img.width, p.sh * img.height, -pw / 2, -ph / 2, pw, ph);
      if (p.cut) ctx.restore();
    });
  }
}
