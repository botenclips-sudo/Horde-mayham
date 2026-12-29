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
  boss: [0.68, 0.43, 0.46], juggernaut: [0.36, 0.68, 0.46], brood: [0.60, 0.35, 0.52], reaper: [0.64, 0.52, 0.54],
  sludge: [0.62, 0.44, 0.86], titan: [0.55, 0.60, 0.52], zero: [0.34, 0.36, 0.56],
  walker: [0.58, 0.55, 0.46], runner: [0.46, 0.24, 0.42], bloater: [0.60, 0.32, 0.62], tank: [0.60, 0.36, 0.54],
  shield: [0.66, 0.42, 0.44], leaper: [0.36, 0.44, 0.52], webber: [0.59, 0.30, 0.44], spitter: [0.42, 0.36, 0.56],
  bomber: [0.60, 0.42, 0.46], roller: [0.38, 0.24, 0.46], screamer: [0.58, 0.28, 0.52], crawler: [0.42, 0.24, 0.46],
  dog: [0.74, 0.30, 0.56], necro: [0.46, 0.42, 0.44], soldier: [0.62, 0.30, 0.56], electric: [0.55, 0.26, 0.46],
  burrower: [0.41, 0.19, 0.36], medic: [0.64, 0.30, 0.58], wraith: [0.49, 0.34, 0.46], sludger: [0.66, 0.36, 0.70],
  icer: [0.27, 0.36, 0.42], parasite: [0.60, 0.34, 0.48], mutant: [0.36, 0.70, 0.42], blob: [0.58, 0.36, 0.70],
  psyker: [0.46, 0.22, 0.48], mimic: [0.58, 0.56, 0.60],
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
