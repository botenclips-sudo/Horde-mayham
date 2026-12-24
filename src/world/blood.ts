/**
 * Blood on the floor: splats baked pale in art/world/decals.py and tinted here, so one set of
 * shapes serves every enemy. Fresh blood is glossy; the game fades the decal layer over time.
 */
import { bake, type Recipe } from '../bakery';
import { canvas, entry, need, sheet } from './assets';

export type Splat = 'drop' | 'spray' | 'guts';

const SHAPES: Record<Splat, string[]> = {
  drop: ['blood_1', 'blood_2', 'blood_3'],
  spray: ['blood_4', 'blood_5', 'blood_6'],
  guts: ['blood_7', 'blood_8'],
};

/** Blood colors by what bleeds. Kept dark: bright colors on the floor are reserved for danger. */
export const GORE = { red: '#a8130f', toxic: '#566a16', slime: '#26735a', chill: '#3f6f8a', ember: '#8a3c10', amber: '#8a5c12', violet: '#6a2a72' };

const cache = new Map<string, HTMLCanvasElement>();

function dyed(name: string, color: string): HTMLCanvasElement {
  const key = name + color;
  let c = cache.get(key);
  if (c) return c;
  const e = entry(name)!;
  const r = e.f!;
  const [cv, x] = canvas(r[2], r[3]);
  c = cv;
  const draw = () => x.drawImage(sheet(e.s), r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
  draw();
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = color;
  x.fillRect(0, 0, r[2], r[3]);
  // Wet highlights stay pale whatever the color.
  x.globalCompositeOperation = 'lighter';
  x.globalAlpha = 0.1;
  draw();
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'destination-in';
  draw();
  cache.set(key, c);
  return c;
}

function* everySplat(color: string): Recipe {
  for (const name of Object.values(SHAPES).flat()) yield dyed(name, color);
}

/** Something that bleeds this color is on its way: dyes the splats in quiet moments, not on its first death. */
export function wantBlood(color: string) {
  if (need(['blood'], () => wantBlood(color))) bake(`blood ${color}`, () => everySplat(color));
}

/**
 * Paints a splat `size` world units wide. `c` works in half world units, like the game's decal layer.
 * `angle` is where a spray flies. Returns false while the art is loading.
 */
export function splat(c: CanvasRenderingContext2D, kind: Splat, x: number, y: number, size: number, angle: number, color: string, alpha = 1): boolean {
  if (!need(['blood'])) return false;
  const names = SHAPES[kind];
  const img = dyed(names[Math.floor(Math.random() * names.length)], color);
  c.save();
  c.translate(x / 2, y / 2);
  c.rotate(kind === 'spray' ? angle : Math.random() * 6.3);
  if (Math.random() < 0.5) c.scale(1, -1);
  c.globalAlpha = alpha;
  c.drawImage(img, -size / 4, -size / 4, size / 2, size / 2);
  c.restore();
  return true;
}

const darks = new Map<string, string>();
/** The dried version of a particle's color, for the droplets it leaves where it lands. */
export function dried(color: string): string {
  let d = darks.get(color);
  if (d) return d;
  const m = /^#([0-9a-f]{6})$/i.exec(color);
  if (!m) d = 'rgb(48,8,7)';
  else {
    const n = parseInt(m[1], 16);
    const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255];
    // Reds dry to deep crimson; anything else to a dull shade of itself.
    d = r > g * 2 && r > b * 2 ? 'rgb(74,9,8)' : `rgb(${Math.round(r * 0.34)},${Math.round(g * 0.34)},${Math.round(b * 0.34)})`;
  }
  darks.set(color, d);
  return d;
}
