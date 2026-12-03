// Permanent per-gun upgrade tree, bought in the Armory with brains.
// Four tracks of five levels each, plus one special per gun that opens once every track is level 3.
// Upgrades are baked into a tuned copy of the gun's WeaponDef when the gun is handed out for a run,
// so every system that reads w.def (fire, reload, HUD, co-op hits) sees the upgraded numbers.

import { WeaponDef } from './data';

export const TRACK_MAX = 5;
/** Every track must reach this level before the special can be bought. */
export const SPECIAL_REQ = 3;
export const SPECIAL_DIAMONDS = 60;

export interface TrackDef {
  id: 'dmg' | 'rate' | 'mag' | 'reload';
  name: string;
  icon: string;
  /** Effect at a level, as shown to the player. */
  desc: (lv: number) => string;
}

// Per level: +6% damage, +4% fire rate, +10% magazine, -6% reload time.
// Maxed out that's about +56% DPS before reloads, close to the old 10-level mastery (+60% damage),
// but split so players choose. Early levels are small on purpose: one or two levels must not
// trivialize waves 5-10 (see tests/balance notes in the PR).
export const TRACKS: TrackDef[] = [
  { id: 'dmg', name: 'Damage', icon: '💥', desc: (l) => `+${l * 6}% damage` },
  { id: 'rate', name: 'Fire rate', icon: '⚡', desc: (l) => `+${l * 4}% fire rate` },
  { id: 'mag', name: 'Magazine', icon: '📦', desc: (l) => `+${l * 10}% magazine` },
  { id: 'reload', name: 'Reload', icon: '🔄', desc: (l) => `-${l * 6}% reload time` },
];

export interface SpecialDef {
  name: string;
  desc: string;
  apply: (d: WeaponDef) => void;
}

const pierce = (n: number, name: string): SpecialDef => ({ name, desc: `Shots pass through ${n} more zombie${n > 1 ? 's' : ''}`, apply: (d) => (d.pierce = (d.pierce ?? 0) + n) });
const pellets = (n: number, name: string, what = 'pellet'): SpecialDef => ({ name, desc: `+${n} ${what}${n > 1 ? 's' : ''} per shot`, apply: (d) => (d.pellets += n) });
const blast = (name: string, base: number): SpecialDef => ({ name, desc: '+35% blast radius', apply: (d) => (d.blast = Math.round((d.blast ?? base) * 1.35)) });
const reach = (name: string): SpecialDef => ({ name, desc: '+30% range', apply: (d) => (d.life *= 1.3) });

/** One special per gun. Each one tweaks a field the game already understands. */
export const SPECIALS: Record<string, SpecialDef> = {
  pistol: pierce(1, 'Hollow Points'),
  smg: pierce(1, 'FMJ Rounds'),
  shotgun: pellets(3, 'Buckshot'),
  rifle: pierce(2, 'AP Rounds'),
  flamer: reach('Napalm Jet'),
  rocket: blast('Thermobaric', 115),
  launcher: blast('Big Boom', 110),
  sniper: pierce(4, 'Overpenetration'),
  freeze: reach('Deep Freeze'),
  tesla: { name: 'Chain Storm', desc: 'Lightning jumps to 2 more zombies', apply: (d) => (d.ricochet = (d.ricochet ?? 0) + 2) },
  minigun: { name: 'Quick Spin', desc: 'Spins up 60% faster', apply: (d) => (d.spinup = (d.spinup ?? 0) * 0.4) },
  crossbow: pierce(2, 'Barbed Bolts'),
  autoshotgun: pellets(2, 'Slug Drum'),
  ripper: { name: 'Razor Discs', desc: 'Discs bounce off walls 2 more times', apply: (d) => (d.bounce = (d.bounce ?? 0) + 2) },
  acid: { name: 'Corrosive', desc: 'Globs splash 30% wider', apply: (d) => (d.blast = Math.round((d.blast ?? 1) * 1.3)) },
  swarm: pellets(1, 'Hive Pods', 'rocket'),
  singularity: blast('Event Horizon', 150),
  glaive: reach('Long Throw'),
  harpoon: pierce(2, 'Long Line'),
  cluster: blast('Carpet Bomb', 95),
  railgun: { name: 'Capacitor', desc: 'Charges 40% faster', apply: (d) => (d.charge = (d.charge ?? 0) * 0.6) },
  plasma: { name: 'Long Torch', desc: '+35% beam length', apply: (d) => (d.beam = Math.round((d.beam ?? 0) * 1.35)) },
  mindray: pierce(2, 'Wide Wave'),
  prism: pierce(5, 'Refractor'),
};

/** Brains for the next level of a track: pricier guns cost more to upgrade. */
export function trackCost(unlockPrice: number, lv: number) {
  return Math.round((25 + unlockPrice * 0.03) * Math.pow(1.6, lv));
}

export function specialCost(unlockPrice: number) {
  return Math.round(500 + unlockPrice * 0.4);
}

/** Levels per gun: [dmg, rate, mag, reload, special 0/1]. */
export type GunUpgrades = [number, number, number, number, number];

export const noUpgrades = (): GunUpgrades => [0, 0, 0, 0, 0];

/** A copy of the gun with its permanent upgrades applied. Returns the original when there are none. */
export function tuneWeapon(def: WeaponDef, u: GunUpgrades | undefined): WeaponDef {
  if (!u || !u.some((x) => x > 0)) return def;
  const d: WeaponDef = { ...def };
  d.damage = def.damage * (1 + 0.06 * u[0]);
  d.fireRate = def.fireRate * (1 + 0.04 * u[1]);
  d.mag = Math.max(1, Math.round(def.mag * (1 + 0.1 * u[2])));
  d.reload = def.reload * (1 - 0.06 * u[3]);
  if (u[4]) SPECIALS[def.id]?.apply(d);
  return d;
}
