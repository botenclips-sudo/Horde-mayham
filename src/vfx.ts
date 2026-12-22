// Weapon visual effects: a look for every gun (muzzle flash, tracer, impact sparks, brass) and the
// cached sprites those effects are drawn with. Sprites are painted once per color and reused, so the
// glow pass stays a handful of drawImage calls even with a minigun going.

export type FlashStyle = 'star' | 'cross' | 'cone' | 'long' | 'energy' | 'blast' | 'puff' | 'none';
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
}

const BRASS = 'brass' as const;
const SHELL = 'shell' as const;

export const WEAPON_FX: Record<string, WeaponFx> = {
  pistol: { flash: 'star', size: 0.85, glow: '#ffc060', spark: '#ffe08a', trail: 'tracer', casing: BRASS },
  smg: { flash: 'star', size: 0.8, glow: '#ffb050', spark: '#ffd166', trail: 'tracer', casing: BRASS },
  shotgun: { flash: 'cone', size: 1.45, glow: '#ff9a40', spark: '#ffb36b', trail: 'pellet', casing: SHELL },
  rifle: { flash: 'cross', size: 1.1, glow: '#ffb050', spark: '#c8f6ff', trail: 'tracer', casing: BRASS },
  flamer: { flash: 'none', size: 1, glow: '#ff7a20', spark: '#ffb347', trail: 'none' },
  rocket: { flash: 'blast', size: 1.5, glow: '#ffb347', spark: '#ffcf5a', trail: 'none' },
  launcher: { flash: 'puff', size: 1.1, glow: '#b0ff7a', spark: '#d0ff9a', trail: 'none' },
  sniper: { flash: 'long', size: 1.6, glow: '#fff0c0', spark: '#ffffff', trail: 'slug', casing: BRASS },
  freeze: { flash: 'none', size: 1, glow: '#7fd8ff', spark: '#dff6ff', trail: 'none' },
  tesla: { flash: 'energy', size: 1.1, glow: '#8ad8ff', spark: '#d8f4ff', trail: 'none' },
  minigun: { flash: 'star', size: 1.05, glow: '#ffb050', spark: '#ffe9a0', trail: 'tracer', casing: BRASS },
  crossbow: { flash: 'puff', size: 0.55, glow: '#e8f4d0', spark: '#e8ffc0', trail: 'bolt' },
  autoshotgun: { flash: 'cone', size: 1.2, glow: '#ff9a40', spark: '#ffb36b', trail: 'pellet', casing: SHELL },
  ripper: { flash: 'puff', size: 0.7, glow: '#dfe6ee', spark: '#fff2b0', trail: 'none' },
  acid: { flash: 'energy', size: 0.9, glow: '#9aff3a', spark: '#c8ff6a', trail: 'none' },
  swarm: { flash: 'blast', size: 1, glow: '#ff9a5a', spark: '#ffcf5a', trail: 'none' },
  glaive: { flash: 'none', size: 1, glow: '#bfe8ff', spark: '#e0f4ff', trail: 'none' },
  harpoon: { flash: 'puff', size: 0.8, glow: '#e0e8f0', spark: '#ffffff', trail: 'none' },
  cluster: { flash: 'puff', size: 1.2, glow: '#ffcf5a', spark: '#ffe08a', trail: 'none' },
  railgun: { flash: 'energy', size: 1.9, glow: '#7ae8ff', spark: '#bff6ff', trail: 'none' },
  plasma: { flash: 'energy', size: 0.6, glow: '#ff5adc', spark: '#ff9aee', trail: 'none' },
  mindray: { flash: 'energy', size: 0.9, glow: '#c77dff', spark: '#e0b0ff', trail: 'none' },
  singularity: { flash: 'puff', size: 1.2, glow: '#c08aff', spark: '#e0c8ff', trail: 'none' },
  prism: { flash: 'energy', size: 0.95, glow: '#7af0ff', spark: '#ffffff', trail: 'tracer' },
};

export const fxFor = (id?: string): WeaponFx => WEAPON_FX[id ?? ''] ?? WEAPON_FX.pistol;

/** Prism Laser: each shot takes the next color of the rainbow. */
export const PRISM = ['#ff5a5a', '#ff9a3a', '#ffe03a', '#9aff3a', '#3aff9a', '#3affff', '#5ab0ff', '#8a7aff', '#c85aff', '#ff5ad8'];

/** Shared sprite size: flashes are painted pointing right, the muzzle at FLASH_OX. */
export const FLASH_W = 128;
export const FLASH_H = 64;
export const FLASH_OX = 14;

const cache = new Map<string, HTMLCanvasElement>();
const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
const withAlpha = (hex: string, a: number) => {
  if (!hex.startsWith('#') || hex.length !== 7) return hex;
  return hex + Math.round(a * 255).toString(16).padStart(2, '0');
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

/** Muzzle flash sprite for a style and color. Variant 0-2 gives each shot a slightly different shape. */
export function flashSprite(style: FlashStyle, color: string, variant = 0): HTMLCanvasElement {
  const key = `f|${style}|${color}|${variant}`;
  let c = cache.get(key);
  if (c) return c;
  c = canvas(FLASH_W, FLASH_H);
  const x = c.getContext('2d')!;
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
      blob(x, ox + 14, oy, 24, '#ffffff', color, 1.6);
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
      blob(x, ox + 18, oy, 26, '#ffffff', color, 1.5);
      blob(x, ox + 40, oy, 18, color, color, 1.4);
      break;
    case 'none':
      break;
  }
  cache.set(key, c);
  return c;
}

/** Tapered tracer streak, tail on the left, hot white head on the right. */
export function tracerSprite(color: string): HTMLCanvasElement {
  const key = `t|${color}`;
  let c = cache.get(key);
  if (c) return c;
  c = canvas(128, 24);
  const x = c.getContext('2d')!;
  x.globalCompositeOperation = 'lighter';
  const streak = (half: number, a: number, white: boolean) => {
    const g = x.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, withAlpha(color, 0));
    g.addColorStop(0.55, withAlpha(color, 0.45 * a));
    g.addColorStop(0.9, withAlpha(color, a));
    g.addColorStop(1, white ? '#ffffff' : withAlpha(color, a));
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, 12);
    x.lineTo(120, 12 - half);
    x.quadraticCurveTo(128, 12, 120, 12 + half);
    x.closePath();
    x.fill();
  };
  streak(11, 0.28, false);
  streak(5, 0.8, false);
  streak(2, 1, true);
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
