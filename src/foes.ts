/**
 * The enemies as villains: one picture each, posed and lit in Blender (art/swarm/portraits.py), for the
 * screens that say who got you. With the classic zombies switched on, it is the painted zombie instead.
 */
import { ZOMBIES, type ZombieKind } from './data';
import { LATER, picture } from './load';
import { swarmOn } from './swarmArt';
import { armsSprite, bodySprite, stamp, Tint } from './zombieArt';

const urls = import.meta.glob('./assets/foes/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const urlOf = (name: string) => urls[`./assets/foes/${name}.webp`];
for (const u of Object.values(urls)) picture(u, LATER);

/** Whose work it is when what hit you was not the enemy itself (see Game.lastHitBy). */
const BEHIND: Record<string, string> = {
  pool: 'bloater',
  toxic: 'bloater',
  spit: 'spitter',
  shard: 'icer',
  web: 'webber',
  nova: 'titan',
  slam: 'zero',
  spikes: 'zero',
  blast: 'barrel',
};

/** The picture for a cause of death. `boss` = the boss that was on the field: some hazards are theirs. */
export function killerOf(cause: string, boss?: string): string | null {
  const kind = cause.replace(' mini', '');
  if ((kind === 'mortar' || kind === 'laser') && boss) return boss;
  const name = BEHIND[kind] ?? kind;
  return urlOf(name) ? name : null;
}

/** That picture as an element, or null when there is none. */
export function foePic(name: string): HTMLElement | null {
  const def = ZOMBIES[name as ZombieKind];
  if (def && !swarmOn()) return painted(name as ZombieKind);
  const url = urlOf(name);
  if (!url) return null;
  const im = document.createElement('img');
  im.src = url;
  im.alt = '';
  im.className = 'foe';
  return im;
}

/** Where the face is on a portrait: middle and size, in parts of the picture's width. */
// prettier-ignore
const FACE: Record<string, [number, number, number]> = {
  boss: [0.68, 0.43, 0.46], juggernaut: [0.68, 0.66, 0.44], brood: [0.62, 0.25, 0.36], reaper: [0.69, 0.53, 0.44],
  sludge: [0.72, 0.52, 0.60], titan: [0.47, 0.30, 0.38], zero: [0.60, 0.36, 0.50],
  walker: [0.58, 0.55, 0.46], runner: [0.67, 0.48, 0.46], bloater: [0.71, 0.40, 0.46], tank: [0.62, 0.39, 0.46],
  shield: [0.52, 0.50, 0.38], leaper: [0.58, 0.23, 0.42], webber: [0.62, 0.25, 0.46], spitter: [0.69, 0.23, 0.44],
  bomber: [0.64, 0.27, 0.48], roller: [0.61, 0.24, 0.38], screamer: [0.64, 0.37, 0.42], crawler: [0.56, 0.20, 0.40],
  dog: [0.49, 0.19, 0.38], necro: [0.42, 0.49, 0.34], soldier: [0.51, 0.69, 0.46], electric: [0.62, 0.35, 0.44],
  burrower: [0.47, 0.16, 0.34], medic: [0.60, 0.37, 0.42], wraith: [0.48, 0.34, 0.42], sludger: [0.70, 0.32, 0.58],
  icer: [0.60, 0.29, 0.46], parasite: [0.64, 0.18, 0.36], mutant: [0.41, 0.60, 0.38], blob: [0.60, 0.30, 0.58],
  psyker: [0.73, 0.26, 0.52], mimic: [0.58, 0.56, 0.60],
};

/** The face for a boss's health bar: a square of the portrait. Null with the classic zombies, or until it has loaded. */
export function foeFace(kind: string): { img: HTMLImageElement; x: number; y: number; s: number } | null {
  const at = FACE[kind];
  if (!at || !swarmOn()) return null;
  const img = picture(urlOf(kind), LATER);
  if (!img.complete || !img.naturalWidth) return null;
  const s = at[2] * img.naturalWidth;
  return { img, x: at[0] * img.naturalWidth - s / 2, y: at[1] * img.naturalWidth - s / 2, s };
}

/** A face in a frame. */
export function foeTile(kind: ZombieKind): HTMLElement {
  const el = document.createElement('span');
  el.className = 'foe-tile';
  const pic = foePic(kind);
  if (!pic) return el;
  const at = FACE[kind];
  if (at && pic instanceof HTMLImageElement) {
    // Percentages of the frame's width, for the margins too.
    const [x, y, s] = at;
    pic.style.width = `${100 / s}%`;
    pic.style.margin = `${((s / 2 - y) / s) * 100}% 0 0 ${((s / 2 - x) / s) * 100}%`;
  }
  el.appendChild(pic);
  return el;
}

/** A classic zombie, seen from above, arms out toward you. */
function painted(kind: ZombieKind): HTMLElement {
  const def = ZOMBIES[kind];
  const c = document.createElement('canvas');
  c.className = 'foe painted';
  c.width = c.height = 420;
  const x = c.getContext('2d')!;
  const R = 420 / 3.4;
  x.translate(210, 180);
  x.rotate(Math.PI / 2 - 0.35);
  const arms = armsSprite(def, 2, Tint.None);
  if (arms) stamp(x, arms, R);
  stamp(x, bodySprite(def, 0, Tint.None), R);
  return c;
}
