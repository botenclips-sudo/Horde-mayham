// Weapon visual effects: a look for every gun (muzzle flash, tracer, impact sparks, brass) and the
// cached sprites those effects are drawn with. Sprites are painted once per color and reused, so the
// glow pass stays a handful of drawImage calls even with a minigun going.
import { bake, type Recipe } from './bakery';
import type { WeaponDef } from './data';

import type { Death } from './gore';

export type FlashStyle = 'star' | 'cross' | 'cone' | 'long' | 'energy' | 'blast' | 'puff' | 'snap' | 'jet' | 'none';
export type TrailStyle = 'tracer' | 'slug' | 'pellet' | 'bolt' | 'none';

export interface WeaponFx {
  /** Muzzle flash shape. */
  flash: FlashStyle;
  /** Muzzle flash scale (1 = rifle-ish). */
  size: number;
  /** Flash and muzzle light color. */
  glow: string;
  /** Impact spark color. */
  spark: string;
  /** How the shot itself is drawn (bullets only; special shots draw themselves). */
  trail: TrailStyle;
  /** Spent brass or shotgun shells kicked out to the side. */
  casing?: 'brass' | 'shell';
  /** Seconds after the shot before the casing comes out (pump and bolt actions). */
  ejectT?: number;
  /** What a hit looks like. */
  hit: HitStyle;
  /** How a kill with this gun looks. Explosions and burning decide for themselves. */
  death?: Death;
  recoil: Recoil;
}

/**
 * tick: a pinprick. punch: a flare and sparks thrown back. shred: a wide spray of gore.
 * pierce: goes clean through and out the back. cut: sparks off both sides of a blade. zap: a colored glint.
 */
export type HitStyle = 'tick' | 'punch' | 'shred' | 'pierce' | 'cut' | 'zap';

/** How the gun moves in your hands. Looks only: it never moves you or your aim. */
export interface Recoil {
  /** How far the gun jumps back. */
  back: number;
  /** Muzzle jerk to a random side, in radians. */
  twist: number;
  /** Recovery per second: high = snappy, low = heavy. */
  rec: number;
  /** How far the whole view is knocked back. */
  cam: number;
}
const R = (back: number, twist: number, rec: number, cam: number): Recoil => ({ back, twist, rec, cam });

const BRASS = 'brass' as const;
const SHELL = 'shell' as const;

export const WEAPON_FX: Record<string, WeaponFx> = {
  pistol: { flash: 'star', size: 0.85, glow: '#ffc060', spark: '#ffe08a', trail: 'tracer', casing: BRASS, hit: 'punch', recoil: R(4, 0.1, 9, 1.5) },
  smg: { flash: 'star', size: 0.62, glow: '#ffb050', spark: '#ffd166', trail: 'tracer', casing: BRASS, hit: 'tick', recoil: R(2.4, 0.09, 16, 0.7) },
  shotgun: { flash: 'cone', size: 1.75, glow: '#ff9a40', spark: '#ffb36b', trail: 'pellet', casing: SHELL, ejectT: 0.3, hit: 'shred', death: 'shred', recoil: R(12, 0.16, 3, 11) },
  rifle: { flash: 'cross', size: 1.1, glow: '#ffb050', spark: '#c8f6ff', trail: 'tracer', casing: BRASS, hit: 'pierce', recoil: R(4.5, 0.04, 12, 1.8) },
  flamer: { flash: 'jet', size: 1.2, glow: '#ff7a20', spark: '#ffb347', trail: 'none', hit: 'zap', death: 'burn', recoil: R(1, 0.03, 20, 0) },
  rocket: { flash: 'blast', size: 1.5, glow: '#ffb347', spark: '#ffcf5a', trail: 'none', hit: 'punch', recoil: R(10, 0.08, 2.5, 9) },
  launcher: { flash: 'puff', size: 1.1, glow: '#b0ff7a', spark: '#d0ff9a', trail: 'none', hit: 'punch', recoil: R(8, 0.06, 4, 5) },
  sniper: { flash: 'long', size: 1.6, glow: '#fff0c0', spark: '#ffffff', trail: 'slug', casing: BRASS, ejectT: 0.38, hit: 'pierce', death: 'throw', recoil: R(13, 0.05, 2.2, 13) },
  freeze: { flash: 'jet', size: 1, glow: '#7fd8ff', spark: '#dff6ff', trail: 'none', hit: 'zap', death: 'freeze', recoil: R(0.8, 0.02, 20, 0) },
  tesla: { flash: 'energy', size: 1.1, glow: '#8ad8ff', spark: '#d8f4ff', trail: 'none', hit: 'zap', death: 'shock', recoil: R(3, 0.08, 9, 1.5) },
  minigun: { flash: 'star', size: 1.05, glow: '#ffb050', spark: '#ffe9a0', trail: 'tracer', casing: BRASS, hit: 'tick', recoil: R(2, 0.025, 26, 0.9) },
  crossbow: { flash: 'snap', size: 0.55, glow: '#e8f4d0', spark: '#e8ffc0', trail: 'bolt', hit: 'pierce', death: 'throw', recoil: R(5, 0.02, 5, 2.5) },
  autoshotgun: { flash: 'cone', size: 1.2, glow: '#ff9a40', spark: '#ffb36b', trail: 'pellet', casing: SHELL, hit: 'shred', death: 'shred', recoil: R(8, 0.12, 6, 5) },
  ripper: { flash: 'snap', size: 0.7, glow: '#dfe6ee', spark: '#fff2b0', trail: 'none', hit: 'cut', death: 'slice', recoil: R(5, 0.05, 6, 2) },
  acid: { flash: 'energy', size: 0.9, glow: '#9aff3a', spark: '#c8ff6a', trail: 'none', hit: 'zap', death: 'acid', recoil: R(4, 0.05, 7, 1) },
  swarm: { flash: 'blast', size: 1, glow: '#ff9a5a', spark: '#ffcf5a', trail: 'none', hit: 'punch', recoil: R(5, 0.06, 5, 3) },
  glaive: { flash: 'none', size: 1, glow: '#bfe8ff', spark: '#e0f4ff', trail: 'none', hit: 'cut', death: 'slice', recoil: R(3, 0.2, 5, 0) },
  harpoon: { flash: 'snap', size: 0.8, glow: '#e0e8f0', spark: '#ffffff', trail: 'none', hit: 'pierce', death: 'throw', recoil: R(9, 0.04, 3, 7) },
  cluster: { flash: 'puff', size: 1.2, glow: '#ffcf5a', spark: '#ffe08a', trail: 'none', hit: 'punch', recoil: R(9, 0.07, 3, 6) },
  railgun: { flash: 'energy', size: 1.9, glow: '#7ae8ff', spark: '#bff6ff', trail: 'none', hit: 'pierce', death: 'melt', recoil: R(14, 0.03, 1.8, 14) },
  plasma: { flash: 'energy', size: 0.6, glow: '#ff5adc', spark: '#ff9aee', trail: 'none', hit: 'zap', death: 'melt', recoil: R(0.8, 0.015, 20, 0) },
  mindray: { flash: 'energy', size: 0.9, glow: '#c77dff', spark: '#e0b0ff', trail: 'none', hit: 'zap', recoil: R(2, 0.05, 9, 0.5) },
  singularity: { flash: 'puff', size: 1.2, glow: '#c08aff', spark: '#e0c8ff', trail: 'none', hit: 'zap', death: 'void', recoil: R(10, 0.05, 2.5, 7) },
  prism: { flash: 'energy', size: 0.95, glow: '#7af0ff', spark: '#ffffff', trail: 'tracer', hit: 'zap', death: 'melt', recoil: R(2, 0.02, 12, 0.6) },
};

export const fxFor = (id?: string): WeaponFx => WEAPON_FX[id ?? ''] ?? WEAPON_FX.pistol;

/** Prism Laser: each shot takes the next color of the rainbow. */
export const PRISM = ['#ff5a5a', '#ff9a3a', '#ffe03a', '#9aff3a', '#3aff9a', '#3affff', '#5ab0ff', '#8a7aff', '#c85aff', '#ff5ad8'];

/** Shared sprite size: flashes are painted pointing right, the muzzle at FLASH_OX, with room for their glow behind it. */
export const FLASH_W = 152;
export const FLASH_H = 88;
export const FLASH_OX = 34;
/** Pixels per step of the numbers above: a flash fills a third of a phone's screen. */
const FLASH_PX = 2;

const cache = new Map<string, HTMLCanvasElement>();
const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
const withAlpha = (hex: string, a: number) => {
  if (!hex.startsWith('#')) return hex;
  return hex.slice(0, 7) + Math.round(a * 255).toString(16).padStart(2, '0');
};

/** A flame-shaped spike from (x, y) along angle a, white-hot at the base and fading to the tip. */
function spike(x: CanvasRenderingContext2D, ox: number, oy: number, a: number, len: number, half: number, color: string) {
  x.save();
  x.translate(ox, oy);
  x.rotate(a);
  const g = x.createLinearGradient(0, 0, len, 0);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, '#fff4d0');
  g.addColorStop(0.55, color);
  g.addColorStop(1, withAlpha(color, 0));
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(0, -half);
  x.quadraticCurveTo(len * 0.45, -half * 0.9, len, 0);
  x.quadraticCurveTo(len * 0.45, half * 0.9, 0, half);
  x.closePath();
  x.fill();
  x.restore();
}

function blob(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, inner: string, color: string, sx = 1) {
  x.save();
  x.translate(cx, cy);
  x.scale(sx, 1);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, color);
  g.addColorStop(1, withAlpha(color, 0));
  x.fillStyle = g;
  x.beginPath();
  x.arc(0, 0, r, 0, Math.PI * 2);
  x.fill();
  x.restore();
}

/** A gun is about to be fired: paints its flash and tracer in quiet moments, not on the first shot. */
export function wantFlash(def: WeaponDef) {
  bake(`flash ${def.id}`, function* (): Recipe {
    const fx = fxFor(def.id);
    for (let i = 0; i < 3; i++) yield flashSprite(fx.flash, fx.glow, i);
    yield lightSprite(fx.glow);
    yield tracerSprite(def.color);
  });
}

/** Muzzle flash sprite for a style and color. Variant 0-2 gives each shot a slightly different shape. */
export function flashSprite(style: FlashStyle, color: string, variant = 0): HTMLCanvasElement {
  const key = `f|${style}|${color}|${variant}`;
  let c = cache.get(key);
  if (c) return c;
  c = canvas(FLASH_W * FLASH_PX, FLASH_H * FLASH_PX);
  const x = c.getContext('2d')!;
  x.scale(FLASH_PX, FLASH_PX);
  x.globalCompositeOperation = 'lighter';
  const ox = FLASH_OX;
  const oy = FLASH_H / 2;
  // Seeded wobble so the three variants differ but stay the same every time.
  let seed = variant * 9301 + style.length * 49297 + 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const j = (v: number, k = 0.2) => v * (1 - k + rnd() * k * 2);
  switch (style) {
    case 'star':
      blob(x, ox + 10, oy, 20, '#ffffff', color, 1.3);
      spike(x, ox, oy, 0, j(92), j(9), color);
      spike(x, ox + 4, oy, -0.62 + j(0.1), j(44), j(6), color);
      spike(x, ox + 4, oy, 0.62 - j(0.1), j(44), j(6), color);
      spike(x, ox, oy, j(-0.18, 0.5), j(60), 4, color);
      break;
    case 'cross':
      blob(x, ox + 12, oy, 22, '#ffffff', color, 1.4);
      spike(x, ox, oy, 0, j(100), j(8), color);
      // Muzzle brake: flares straight out to both sides.
      spike(x, ox + 6, oy, -Math.PI / 2, j(28), 6, color);
      spike(x, ox + 6, oy, Math.PI / 2, j(28), 6, color);
      spike(x, ox + 4, oy, -0.42, j(48), 5, color);
      spike(x, ox + 4, oy, 0.42, j(48), 5, color);
      break;
    case 'cone':
      blob(x, ox + 16, oy, 28, '#ffffff', color, 1.5);
      for (let i = 0; i < 9; i++) {
        const a = -0.5 + (i / 8) * 1.0 + j(0.06, 1);
        spike(x, ox, oy, a, j(78 - Math.abs(a) * 50, 0.3), j(7), color);
      }
      break;
    case 'long':
      blob(x, ox + 6, oy, 15, '#ffffff', color, 1.6);
      spike(x, ox, oy, 0, 112, 7, color);
      spike(x, ox + 8, oy, -Math.PI / 2, 30, 4, color);
      spike(x, ox + 8, oy, Math.PI / 2, 30, 4, color);
      spike(x, ox + 2, oy, -0.3, 56, 4, color);
      spike(x, ox + 2, oy, 0.3, 56, 4, color);
      break;
    case 'energy':
      blob(x, ox + 18, oy, 30, '#ffffff', color);
      x.strokeStyle = withAlpha(color, 0.9);
      x.lineWidth = 3;
      x.beginPath();
      x.ellipse(ox + 18, oy, 9, 20, 0, 0, Math.PI * 2);
      x.stroke();
      for (let i = 0; i < 4; i++) spike(x, ox + 18, oy, (i / 4) * Math.PI * 2 + Math.PI / 4 + j(0.3, 1), j(30), 3, color);
      spike(x, ox + 10, oy, 0, j(80), 6, color);
      break;
    case 'blast':
      blob(x, ox + 18, oy, 30, '#ffffff', color, 1.4);
      for (let i = 0; i < 7; i++) {
        const a = -0.6 + (i / 6) * 1.2 + j(0.08, 1);
        spike(x, ox + 4, oy, a, j(90 - Math.abs(a) * 40, 0.3), j(11), color);
      }
      break;
    case 'puff':
      // A launcher's thump: a stubby hot tongue inside a wide, soft pressure cone.
      blob(x, ox + 6, oy, 12, '#ffffff', color, 1.4);
      for (let i = 0; i < 5; i++) {
        const a = -0.75 + (i / 4) * 1.5 + j(0.08, 1);
        spike(x, ox, oy, a, j(40), j(8), color);
      }
      for (const [d, half, al] of [[34, 0.7, 0.7], [52, 0.6, 0.35]]) {
        x.strokeStyle = withAlpha(color, al);
        x.lineWidth = 4;
        x.beginPath();
        x.arc(ox - 6, oy, d, -half, half);
        x.stroke();
      }
      break;
    case 'snap':
      // Strings, springs and compressed air: no fire, only a thin crescent of pushed air.
      x.lineCap = 'round';
      for (const [d, half, al, lw] of [[26, 0.75, 0.9, 3], [42, 0.5, 0.45, 2]]) {
        x.strokeStyle = withAlpha(color, al);
        x.lineWidth = lw;
        x.beginPath();
        x.arc(ox - 8, oy, d, -half, half);
        x.stroke();
      }
      for (const s of [-1, 1]) spike(x, ox, oy, s * j(0.5), j(46), 2, color);
      break;
    case 'jet':
      // A pressurized nozzle: a narrow, steady cone.
      blob(x, ox + 4, oy, 10, '#ffffff', color, 1.6);
      for (let i = 0; i < 4; i++) spike(x, ox, oy, (i / 3 - 0.5) * 0.4, j(84), j(8), color);
      break;
    case 'none':
      break;
  }
  cache.set(key, c);
  return c;
}

/** Tracer sprites: the round flies to the right, its head at TRACER_HEAD of the width. */
const TRACER_W = 192;
const TRACER_H = 48;
export const TRACER_HEAD = 0.9;

/**
 * A round in flight: a white-hot bead in a glow of its own color, and a tail that gets thinner, deeper in
 * color and fainter until it is gone. Painted pixel by pixel, so nothing on it has an edge.
 */
export function tracerSprite(color: string): HTMLCanvasElement {
  const key = `t|${color}`;
  let c = cache.get(key);
  if (c) return c;
  c = canvas(TRACER_W, TRACER_H);
  const x = c.getContext('2d')!;
  const pic = x.createImageData(TRACER_W, TRACER_H);
  const d = pic.data;
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  // The tail cools down: what is weak in the color goes first.
  const cool = rgb.map((v) => v ** 2.4);
  const head = TRACER_W * TRACER_HEAD;
  const px = [0, 0, 0];
  // The lower half is the upper half, mirrored.
  for (let j = 0; j < TRACER_H / 2; j++) {
    const v = 1 - (j + 0.5) / (TRACER_H / 2);
    for (let i = 0; i < TRACER_W; i++) {
      const u = (i + 0.5) / head;
      const t = Math.min(1, u);
      // The tail, ending round in the bead.
      const end = u > 1 ? Math.max(0, 1 - ((u - 1) * head) / 7) : 1;
      const core = Math.exp(-((v / (0.035 + 0.085 * t)) ** 2)) * t ** 2.2 * end;
      const wrap = Math.exp(-((v / (0.10 + 0.24 * t * t)) ** 2)) * t ** 2.6 * end * 0.75;
      const dx = ((i + 0.5 - head + 5) / (TRACER_H / 2)) * 0.72;
      const r = Math.sqrt(dx * dx + v * v);
      const bead = Math.exp(-((r / 0.17) ** 2)) * 1.2;
      const halo = Math.exp(-((r / 0.40) ** 2)) * 0.5;
      // The outermost pixels are always empty.
      const edge = Math.min(1, (1 - v) * 6, (TRACER_W - i) / 6);
      const white = Math.min(1, bead + core * (0.35 + 0.5 * t));
      let top = 0;
      for (let n = 0; n < 3; n++) {
        const own = cool[n] + (rgb[n] - cool[n]) * t;
        px[n] = Math.min(1, (white + (wrap + core * 0.5) * own + halo * rgb[n]) * edge);
        top = Math.max(top, px[n]);
      }
      if (top <= 0) continue;
      for (const row of [j, TRACER_H - 1 - j]) {
        const o = (row * TRACER_W + i) * 4;
        for (let n = 0; n < 3; n++) d[o + n] = (px[n] / top) * 255;
        d[o + 3] = top * 255;
      }
    }
  }
  x.putImageData(pic, 0, 0);
  cache.set(key, c);
  return c;
}

/** Four-point glint: crits, ice crystals, prism hits. */
export function glintSprite(color: string): HTMLCanvasElement {
  const key = `g|${color}`;
  let c = cache.get(key);
  if (c) return c;
  c = canvas(64, 64);
  const x = c.getContext('2d')!;
  x.globalCompositeOperation = 'lighter';
  blob(x, 32, 32, 14, '#ffffff', color);
  for (let i = 0; i < 4; i++) spike(x, 32, 32, (i * Math.PI) / 2, 31, 3.2, color);
  for (let i = 0; i < 4; i++) spike(x, 32, 32, (i * Math.PI) / 2 + Math.PI / 4, 15, 2, color);
  cache.set(key, c);
  return c;
}

/** Light thrown on the ground: brightest at the source with a long, soft falloff (no visible edge). */
export function lightSprite(color: string): HTMLCanvasElement {
  const key = `l|${color}`;
  let c = cache.get(key);
  if (c) return c;
  c = canvas(96, 96);
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [at, a] of [[0, 1], [0.2, 0.55], [0.45, 0.22], [0.7, 0.07], [1, 0]]) g.addColorStop(at, withAlpha(color, a));
  x.fillStyle = g;
  x.fillRect(0, 0, 96, 96);
  cache.set(key, c);
  return c;
}

/** How far the ring around you reaches, and the canvas around it, in world units. */
export const RING_R = 31;
export const RING_BOX = 42;

/** The ring you find yourself by, "r,g,b": a soft pool of shade under the soldier inside a thin line of light. */
export function ringSprite(rgb: string): HTMLCanvasElement {
  const key = `r|${rgb}`;
  let c = cache.get(key);
  if (c) return c;
  const n = 256;
  c = canvas(n, n);
  const x = c.getContext('2d')!;
  const pic = x.createImageData(n, n);
  const d = pic.data;
  const light = rgb.split(',').map(Number);
  const night = [4, 8, 16];
  // One quarter of it; the other three are the same, mirrored.
  for (let j = 0; j < n / 2; j++) {
    for (let i = 0; i < n / 2; i++) {
      const r = (Math.sqrt((n / 2 - i - 0.5) ** 2 + (n / 2 - j - 0.5) ** 2) / (n / 2)) * RING_BOX;
      const t = Math.min(1, Math.max(0, (RING_BOX - 2 - r) / 20));
      const shade = 0.52 * t * t * (3 - 2 * t);
      const line = Math.exp(-(((r - RING_R) / 0.95) ** 2));
      const glow = 0.42 * Math.exp(-(((r - RING_R) / (r > RING_R ? 3.4 : 2.6)) ** 2));
      const l = Math.min(1, line * 0.95 + glow);
      const a = l + shade * (1 - l);
      if (!a) continue;
      for (let q = 0; q < 4; q++) {
        const o = ((q & 1 ? n - 1 - j : j) * n + (q & 2 ? n - 1 - i : i)) * 4;
        for (let k = 0; k < 3; k++) d[o + k] = (light[k] * l + night[k] * shade * (1 - l)) / a;
        d[o + 3] = a * 255;
      }
    }
  }
  x.putImageData(pic, 0, 0);
  cache.set(key, c);
  return c;
}
