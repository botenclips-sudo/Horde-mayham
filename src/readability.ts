// Readability rules shared by the renderer: one color per danger type, how bright each map is,
// and the outline that keeps enemies apart from the floor.
import type { ZombieKind } from './data';

export type Danger = 'impact' | 'blast' | 'poison' | 'ice' | 'shock' | 'mind';

/**
 * What a color means when it comes from an enemy. "r,g,b" so callers can pick their own alpha.
 * Warnings, projectiles, hazard pools and enemy outlines all read from here.
 */
export const DANGER: Record<Danger, string> = {
  impact: '255,59,48', // a body, claw or beam is about to hit you: get out of the way
  blast: '255,140,26', // it explodes
  poison: '150,255,50', // it stays on the floor and burns
  ice: '120,215,255', // it slows or freezes you
  shock: '255,232,60', // it zaps
  mind: '225,95,255', // it grabs, summons, heals or buffs: kill it first
};

/** Specials wear the color of what they do. Anything not listed is plain fodder. */
const THREAT: Partial<Record<ZombieKind, Danger>> = {
  tank: 'impact', shield: 'impact', soldier: 'impact', leaper: 'impact', mutant: 'impact', burrower: 'impact', mimic: 'impact',
  bomber: 'blast',
  bloater: 'poison', spitter: 'poison', sludger: 'poison', blob: 'poison',
  icer: 'ice', roller: 'ice',
  electric: 'shock',
  screamer: 'mind', necro: 'mind', webber: 'mind', wraith: 'mind', medic: 'mind', psyker: 'mind',
  boss: 'impact', juggernaut: 'impact', brood: 'poison', reaper: 'mind', sludge: 'poison', titan: 'ice', zero: 'mind',
};

export const threatOf = (kind: string): Danger | undefined => THREAT[kind as ZombieKind];

/** Outline color for an enemy: pale moonlight on fodder, the danger color on specials. */
export const rimOf = (kind: string) => {
  const t = threatOf(kind);
  return t ? DANGER[t] : '190,208,235';
};

export interface MapLight {
  /** How much of the light the night takes away (0 = day, 1 = black). */
  dark: number;
  /** Night color, "r,g,b". */
  night: string;
  /** Regrade of the painted floor: lift the near-black maps, calm the snow. */
  floor: { op: GlobalCompositeOperation; color: string };
}

const lift = (color: string): MapLight['floor'] => ({ op: 'screen', color });

export const MAP_LIGHT: Record<string, MapLight> = {
  lot: { dark: 0.5, night: '10,16,34', floor: lift('#12161e') },
  gas: { dark: 0.5, night: '16,14,30', floor: lift('#161419') },
  subway: { dark: 0.5, night: '20,16,22', floor: lift('#15120f') },
  graveyard: { dark: 0.5, night: '8,22,30', floor: lift('#101813') },
  refinery: { dark: 0.5, night: '10,20,24', floor: lift('#121818') },
  outpost: { dark: 0.5, night: '10,24,52', floor: { op: 'multiply', color: '#7f93ad' } },
  lab: { dark: 0.5, night: '8,20,28', floor: lift('#0f181c') },
};

export const mapLight = (id: string) => MAP_LIGHT[id] ?? MAP_LIGHT.lot;

/**
 * A line of light just outside a sprite's solid body (soft baked shadows are ignored), with a glow that
 * falls off behind it: a hard line alone makes a rendered creature look like a sticker.
 * `width` is in sprite pixels.
 */
export function outline(src: HTMLCanvasElement, rgb: string, width: number, alpha: number): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const make = () => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const out = make();
  try {
    const d = src.getContext('2d')!.getImageData(0, 0, w, h);
    const px = d.data;
    const [r, g, b] = rgb.split(',').map(Number);
    for (let i = 0; i < px.length; i += 4) {
      px[i + 3] = px[i + 3] > 175 ? 255 : 0;
      px[i] = r;
      px[i + 1] = g;
      px[i + 2] = b;
    }
    const mask = make();
    mask.getContext('2d')!.putImageData(d, 0, 0);
    const o = out.getContext('2d')!;
    if ('filter' in o) {
      o.globalAlpha = alpha * 0.8;
      o.filter = `blur(${width * 1.3}px)`;
      o.drawImage(mask, 0, 0);
      o.drawImage(mask, 0, 0);
      o.filter = 'none';
    }
    const line = make();
    const l = line.getContext('2d')!;
    const thin = 'filter' in o ? width * 0.62 : width;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      l.drawImage(mask, Math.cos(a) * thin, Math.sin(a) * thin);
    }
    o.globalAlpha = alpha * 0.85;
    o.drawImage(line, 0, 0);
    o.globalAlpha = 1;
    o.globalCompositeOperation = 'destination-out';
    o.drawImage(mask, 0, 0);
  } catch {
    /* no pixel access: no outline */
  }
  return out;
}
