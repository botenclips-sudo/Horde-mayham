// Readability rules shared by the renderer: one color per danger type, how bright each map is,
// and the outline that keeps enemies apart from the floor.
import type { ZombieKind } from './data';
import { glow } from './filter';
import { settings } from './settings';

export type Danger = 'impact' | 'blast' | 'poison' | 'ice' | 'shock' | 'mind';

/**
 * Danger is red and goals are green. One man in twelve can't tell those two apart, and sees red on a dark floor as
 * nearly black. With Settings > Color-blind mode danger is yellow and goals are blue: no two colors are further apart
 * for them.
 */
export const LOOKS = {
  usual: { impact: '255,59,48', goal: '93,255,122', help: '255,70,60' },
  colorBlind: { impact: '255,222,30', goal: '95,185,255', help: '95,185,255' },
};
const look = () => LOOKS[settings.colorBlind ? 'colorBlind' : 'usual'];
/** Where to go: a ring to stand in, an arrow to a goal, a lane that is safe. */
export const goalRgb = () => look().goal;
/** A friend who is down and needs you. */
export const helpRgb = () => look().help;

/**
 * What a color means when it comes from an enemy. "r,g,b" so callers can pick their own alpha.
 * Warnings, projectiles, hazard pools and enemy outlines all read from here.
 */
export const DANGER: Record<Danger, string> = {
  /** A body, claw or beam is about to hit you: get out of the way. */
  get impact() {
    return look().impact;
  },
  blast: '255,140,26', // it explodes
  poison: '150,255,50', // it stays on the floor and burns
  ice: '120,215,255', // it slows or freezes you
  shock: '255,232,60', // it zaps
  mind: '225,95,255', // it grabs, summons, heals or buffs: kill it first
};

/**
 * A place on the floor to get out of. Where blue means "go there", frost can't warn in its pale blue, and purple is the
 * same blue to eyes without green cones: with color-blind mode both warn in yellow like everything else.
 */
export const floorRgb = (d: Danger) => (settings.colorBlind && (d === 'ice' || d === 'mind') ? DANGER.impact : DANGER[d]);

/** "r,g,b" as "#rrggbb", for what paints with hex colors only. */
export const hexOf = (rgb: string) => `#${rgb.split(',').map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`;

/** The same color mixed with white, 0..1. */
export const paler = (rgb: string, k: number) => rgb.split(',').map((v) => Math.round(Number(v) + (255 - Number(v)) * k)).join();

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
    o.globalAlpha = alpha * 0.8;
    for (let i = 0; i < 2; i++) glow(o, mask, rgb, width * 1.3);
    const line = make();
    const l = line.getContext('2d')!;
    const thin = width * 0.62;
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
