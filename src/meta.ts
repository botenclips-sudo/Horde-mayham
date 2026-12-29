// Everything that survives between runs: brains (the meta currency), XP and levels,
// unlocked guns and their mastery, permanent training, and daily missions.

import { FIRST_WAVE } from './casts';
import { DANGER_PAY } from './danger';
import { FOES, guide, type Hunt, payOf, ROMAN } from './guide';
import { kept } from './kept';
import { KILL_XP } from './pacing';
import { WEAPONS, ZombieKind } from './data';
import { GunUpgrades, noUpgrades, SPECIAL_DIAMONDS, SPECIAL_REQ, SPECIALS, specialCost, TRACK_MAX, trackCost } from './upgrades';
import { MAPS } from './maps';
import { BADGES, BadgeDef, badgesInReach, inWaves } from './achievements';
import { waveName } from './rush';
import { thisWeek, weekly, weekNo } from './weekly';
import { OPS } from './campaign';
import { emptyBonus, GearBonus, gearDef, GearItem, gearOdds, gearValue, RARITIES, rollGear, SCRAP_VALUE } from './gear';
import { AD_DIAMONDS, AD_DIAMONDS_PER_DAY, BADGE_DIAMONDS, BRAIN_BUNDLE, DIAMOND_PRICE, LEVEL_DIAMONDS, missionDiamonds, REVIVE_TOKEN_MAX, skinById, STASH_BONUS, XP_BOOST_RUNS } from './diamonds';

export const GEAR_MAX = 24;
export const CRATE_COST = 150;
const CRATE_LUCK = 0.3;

const SAVE_KEY = 'horde-save';
const SAVE_VERSION = 1;

export interface MissionState {
  id: string;
  progress: number;
  done: boolean;
}

export interface SaveData {
  v: number;
  tutorial: boolean; // finished the first-run coach tips
  brains: number;
  xp: number; // XP into the current level
  level: number;
  best: number;
  unlocked: string[]; // weapon ids you can start a run with
  mastery: Record<string, number>; // legacy (replaced by upgrades); refunded and emptied on load
  upgrades: Record<string, GunUpgrades>; // weapon id -> Armory upgrade tree levels
  refund: number; // brains refunded from old mastery, shown once in the Armory
  training: Record<string, number>;
  loadout: string[];
  missionDay: string;
  missions: MissionState[];
  totals: { runs: number; kills: number; bosses: number };
  map: string;
  mode: string;
  daily: { day: string; best: number; runs: number };
  bests: Record<string, number>; // best wave per mode
  badges: string[];
  records: RunRecord[]; // your top runs, best first
  gear: GearItem[];
  equipped: { armor: string; trinket: string }; // gear uids ('' = empty)
  player: string; // name on the leaderboards
  diamonds: number;
  skins: string[]; // owned skin ids
  skin: string; // equipped skin id ('' = default look)
  stash: boolean; // bought the stash expansion
  reviveTokens: number;
  xpBoost: number; // runs left with double XP
  adDay: string;
  adDiamonds: number; // how often free diamonds were taken on adDay
  buyer: string; // random id that ties real-money purchases to this save
  campaign: Record<string, number>; // story op id -> best stars (1..3)
}

export interface RunRecord {
  wave: number;
  kills: number;
  mode: string;
  map: string;
  day: string;
}

// ------------------------------------------------------------------ training

export interface TrainingDef {
  id: string;
  name: string;
  icon: string;
  desc: (lv: number) => string;
  max: number;
  base: number; // cost of level 1
}

export const TRAINING: TrainingDef[] = [
  { id: 'hp', name: 'Toughness', icon: '❤️', desc: (l) => `+${l * 10} max HP`, max: 10, base: 30 },
  { id: 'dmg', name: 'Firepower', icon: '💥', desc: (l) => `+${l * 5}% damage`, max: 10, base: 40 },
  { id: 'speed', name: 'Cardio', icon: '👟', desc: (l) => `+${l * 3}% move speed`, max: 5, base: 35 },
  { id: 'crit', name: 'Sharpshooter', icon: '🎯', desc: (l) => `+${l * 2}% crit chance`, max: 5, base: 45 },
  { id: 'greed', name: 'Scavenger', icon: '💰', desc: (l) => `+${l * 8}% cash from kills`, max: 5, base: 35 },
  { id: 'cash', name: 'Savings', icon: '💵', desc: (l) => `Start runs with ${l * 75} 🪙`, max: 5, base: 30 },
  { id: 'armor', name: 'Kevlar', icon: '🛡️', desc: (l) => `Take ${l * 3}% less damage`, max: 5, base: 50 },
  { id: 'nades', name: 'Demolitions', icon: '💣', desc: (l) => `+${l} grenade${l === 1 ? '' : 's'} per wave`, max: 3, base: 60 },
  { id: 'revive', name: 'Second Wind', icon: '👼', desc: () => 'Get back up once per run', max: 1, base: 400 },
];

export const trainingCost = (t: TrainingDef, lv: number) => Math.round(t.base * Math.pow(1.5, lv));

/** The title screen's "next goal" (see Meta.nextGoal). */
export interface NextGoal {
  icon: string;
  /** Gun, perk or enemy to show instead of the icon. */
  gun?: string;
  perk?: string;
  foe?: ZombieKind;
  text: string;
  sub: string;
  /** HQ tab that gets you there, when there is one. */
  tab?: string;
  /** Progress, 0..1. */
  frac: number;
}

/** Level the extra title-screen tiles appear at, so a first-time player sees only the basics. */
export const ADVANCED_TILES_LEVEL = 3;

// ------------------------------------------------------------------ guns

export const GUN_UNLOCK: Record<string, number> = { pistol: 0, smg: 120, shotgun: 200, rifle: 380, flamer: 600, rocket: 850, launcher: 950, sniper: 1050, freeze: 1150, minigun: 1200, tesla: 1400, crossbow: 700, autoshotgun: 1000, ripper: 1300, acid: 900, swarm: 1350, singularity: 1500, glaive: 1100, harpoon: 1250, cluster: 1450, railgun: 1450, plasma: 1100, mindray: 1250 };
export const MASTERY_MAX = 10;
export const masteryCost = (lv: number) => Math.round(40 * Math.pow(1.45, lv));

// ------------------------------------------------------------------ modes

export interface ModeDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  unlock: number;
  brains: number; // multiplier on brains earned
  hidden?: boolean; // no card of its own on the mode picker (co-op has its own lobby, the weekly run shares one with the daily)
}

export const MODES: ModeDef[] = [
  { id: 'endless', name: 'Endless', icon: '♾️', desc: 'Survive. A boss every 10 waves.', unlock: 1, brains: 1 },
  { id: 'campaign', name: 'Story', icon: '🎖️', desc: '8 missions with their own gear and goals.', unlock: 1, brains: 1 },
  { id: 'daily', name: 'Daily Run', icon: '📅', desc: 'Same run for everyone. New every day.', unlock: 1, brains: 1 },
  { id: 'weekly', name: 'Weekly Run', icon: '📅', desc: 'One rule changes everything. New every Monday.', unlock: 1, brains: 1, hidden: true },
  { id: 'bossrush', name: 'Boss Rush', icon: '💀', desc: 'Seven bosses, back to back. Brains x1.5.', unlock: 3, brains: 1.5 },
  { id: 'hardcore', name: 'Hardcore', icon: '☠️', desc: 'No medkits, no second chance. Brains x2.', unlock: 5, brains: 2 },
  { id: 'coop', name: 'Co-op', icon: '👥', desc: 'Online with up to 3 friends.', unlock: 1, brains: 1, hidden: true },
];

export interface MutatorDef {
  id: string;
  name: string;
  desc: string;
}

export const MUTATORS: MutatorDef[] = [
  { id: 'horde', name: 'Double Horde', desc: '50% more zombies every wave' },
  { id: 'glass', name: 'Glass Cannon', desc: 'Double damage, half health' },
  { id: 'boom', name: 'Everything Explodes', desc: 'Every zombie blows up when it dies' },
  { id: 'fast', name: 'Fast Zombies', desc: 'Zombies move 25% faster' },
  { id: 'rich', name: 'Gold Rush', desc: 'Double cash from kills' },
  { id: 'dark', name: 'Blackout', desc: 'Your flashlight is much shorter' },
  { id: 'elites', name: 'Elite Squad', desc: 'Elite zombies from wave 1' },
];

function hashDay(day: string, salt: number) {
  let h = 2166136261 ^ salt;
  for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

/** Today's challenge: a map and two mutators, the same for everyone on this date. */
export function dailySetup(day = today()) {
  const map = MAPS[hashDay(day, 1) % MAPS.length].id;
  const a = hashDay(day, 2) % MUTATORS.length;
  let b = hashDay(day, 3) % MUTATORS.length;
  if (b === a) b = (b + 1) % MUTATORS.length;
  return { map, mutators: [MUTATORS[a].id, MUTATORS[b].id] };
}

// ------------------------------------------------------------------ levels

/** XP needed to go from `level` to `level + 1`. */
export const xpToNext = (level: number) => 120 + 110 * (level - 1);

export interface LevelReward {
  level: number;
  text: string;
  perk?: string;
  slot?: boolean;
}

/** What each level unlocks. Levels not listed give bonus brains. */
export const LEVEL_REWARDS: LevelReward[] = [
  { level: 2, text: 'Ricochet perk unlocked', perk: 'ricochet' },
  { level: 3, text: 'Second gun slot', slot: true },
  { level: 4, text: 'Shockwave perk unlocked', perk: 'nova' },
  { level: 5, text: 'Explosive Rounds perk unlocked', perk: 'explode' },
  { level: 6, text: 'Gun Drone perk unlocked', perk: 'drone' },
  { level: 8, text: 'Saw Blades perk unlocked', perk: 'blades' },
  { level: 10, text: 'Multishot perk unlocked', perk: 'multi' },
];
export const LOCKED_PERKS = new Map(LEVEL_REWARDS.filter((r) => r.perk).map((r) => [r.perk!, r.level]));

// ------------------------------------------------------------------ missions

export interface RunReport {
  wave: number;
  kills: number;
  killsByKind: Partial<Record<ZombieKind, number>>;
  killsByWeapon: Record<string, number>;
  /** How many of those were made with a gun on loan. */
  loanKills?: number;
  bosses: number;
  elites: number;
  bestCombo: number;
  grenadeKills: number;
  brains: number; // collected during the run
  trainKills: number;
  ventKills: number;
  pinKills: number;
  barrelKills: number;
  laserKills: number; // Hive Lab laser sweeps
  turned: number; // zombies turned with the Mind Ray
  shaken: number; // parasites shaken off with a dash
  hitsTaken: number;
  revives: number;
  bestBurst: number; // most zombies killed in one burst
  flawlessWaves: number;
  time: number;
  teamRevives: number; // co-op: teammates you picked up
  coop: boolean;
  /** Extraction: left on the chopper (true), or died with the haul and lost this many brains. */
  extracted?: boolean;
  haulLost?: number;
}

export interface MissionDef {
  id: string;
  text: string;
  goal: number;
  reward: number;
  /** How much a run adds. `max` missions keep the best single run instead of summing. */
  measure: Measure;
  max?: boolean;
}

type Measure = ((r: RunReport) => number) & { kind?: ZombieKind; gun?: string };
const kindKills = (k: ZombieKind): Measure => Object.assign((r: RunReport) => r.killsByKind[k] ?? 0, { kind: k });
const gunKills = (g: string): Measure => Object.assign((r: RunReport) => r.killsByWeapon[g] ?? 0, { gun: g });

// Ids are saved with a player's progress, so they stay the same even where the goal has moved.
export const MISSIONS: MissionDef[] = [
  { id: 'crawlers', text: 'Kill 40 crawlers', goal: 40, reward: 50, measure: kindKills('crawler') },
  { id: 'dogs', text: 'Kill 60 dogs', goal: 60, reward: 50, measure: kindKills('dog') },
  { id: 'soldiers', text: 'Kill 15 armored soldiers', goal: 15, reward: 60, measure: kindKills('soldier') },
  { id: 'tesla', text: 'Kill 250 zombies holding the Tesla Gun', goal: 250, reward: 60, measure: gunKills('tesla') },
  { id: 'sniper', text: 'Kill 150 zombies holding the Sniper Rifle', goal: 150, reward: 55, measure: gunKills('sniper') },
  { id: 'kill500', text: 'Kill 1,000 zombies', goal: 1000, reward: 40, measure: (r) => r.kills },
  { id: 'kill1500', text: 'Kill 3,000 zombies', goal: 3000, reward: 90, measure: (r) => r.kills },
  { id: 'runners', text: 'Kill 250 runners', goal: 250, reward: 40, measure: kindKills('runner') },
  { id: 'tanks', text: 'Kill 15 tanks', goal: 15, reward: 50, measure: kindKills('tank') },
  { id: 'bloaters', text: 'Pop 30 bloaters', goal: 30, reward: 45, measure: kindKills('bloater') },
  { id: 'shields', text: 'Kill 12 shield brutes', goal: 12, reward: 60, measure: kindKills('shield') },
  { id: 'leapers', text: 'Kill 25 leapers', goal: 25, reward: 55, measure: kindKills('leaper') },
  { id: 'screamers', text: 'Kill 15 screamers', goal: 15, reward: 55, measure: kindKills('screamer') },
  { id: 'necros', text: 'Kill 6 necromancers', goal: 6, reward: 70, measure: kindKills('necro') },
  { id: 'elites', text: 'Kill 10 elite zombies', goal: 10, reward: 80, measure: (r) => r.elites },
  { id: 'boss', text: 'Kill a boss', goal: 1, reward: 70, measure: (r) => r.bosses },
  { id: 'wave12', text: 'Reach wave 12 in one run', goal: 12, reward: 60, measure: (r) => r.wave, max: true },
  { id: 'wave20', text: 'Reach wave 20 in one run', goal: 20, reward: 120, measure: (r) => r.wave, max: true },
  { id: 'combo50', text: 'Chain a x80 combo', goal: 80, reward: 50, measure: (r) => r.bestCombo, max: true },
  { id: 'combo100', text: 'Chain a x150 combo', goal: 150, reward: 90, measure: (r) => r.bestCombo, max: true },
  { id: 'nades', text: 'Kill 60 zombies with grenades', goal: 60, reward: 45, measure: (r) => r.grenadeKills },
  { id: 'pistol', text: 'Kill 250 zombies holding the Pistol', goal: 250, reward: 45, measure: gunKills('pistol') },
  { id: 'shotgun', text: 'Kill 300 zombies holding the Shotgun', goal: 300, reward: 50, measure: gunKills('shotgun') },
  { id: 'flamer', text: 'Kill 300 zombies holding the Flamethrower', goal: 300, reward: 60, measure: gunKills('flamer') },
  { id: 'minigun', text: 'Kill 400 zombies holding the Minigun', goal: 400, reward: 60, measure: gunKills('minigun') },
  { id: 'crossbow', text: 'Kill 200 zombies holding the Crossbow', goal: 200, reward: 50, measure: gunKills('crossbow') },
  { id: 'ripper', text: 'Kill 250 zombies holding the Ripper', goal: 250, reward: 60, measure: gunKills('ripper') },
  { id: 'bombers', text: 'Kill 25 bombers', goal: 25, reward: 45, measure: kindKills('bomber') },
  { id: 'wraiths', text: 'Kill 20 wraiths', goal: 20, reward: 60, measure: kindKills('wraith') },
  { id: 'burrowers', text: 'Kill 12 burrowers', goal: 12, reward: 60, measure: kindKills('burrower') },
  { id: 'acid', text: 'Kill 250 zombies holding the Acid Cannon', goal: 250, reward: 55, measure: gunKills('acid') },
  { id: 'swarm', text: 'Kill 300 zombies holding the Swarm Launcher', goal: 300, reward: 60, measure: gunKills('swarm') },
  { id: 'singularity', text: 'Kill 200 zombies holding the Singularity', goal: 200, reward: 60, measure: gunKills('singularity') },
  { id: 'webbers', text: 'Kill 25 webbers', goal: 25, reward: 45, measure: kindKills('webber') },
  { id: 'medics', text: 'Kill 12 medics', goal: 12, reward: 60, measure: kindKills('medic') },
  { id: 'sludgers', text: 'Kill 20 sludgers', goal: 20, reward: 55, measure: kindKills('sludger') },
  { id: 'glaive', text: 'Kill 250 zombies holding the Glaive', goal: 250, reward: 55, measure: gunKills('glaive') },
  { id: 'harpoon', text: 'Kill 200 zombies holding the Harpoon Gun', goal: 200, reward: 55, measure: gunKills('harpoon') },
  { id: 'cluster', text: 'Kill 300 zombies holding the Cluster Bomb', goal: 300, reward: 60, measure: gunKills('cluster') },
  { id: 'icers', text: 'Kill 25 icers', goal: 25, reward: 50, measure: kindKills('icer') },
  { id: 'rollers', text: 'Kill 20 rollers', goal: 20, reward: 50, measure: kindKills('roller') },
  { id: 'mimics', text: 'Kill 6 mimics', goal: 6, reward: 50, measure: kindKills('mimic') },
  { id: 'parasites', text: 'Kill 60 parasites', goal: 60, reward: 45, measure: kindKills('parasite') },
  { id: 'mutants', text: 'Kill 15 mutants', goal: 15, reward: 60, measure: kindKills('mutant') },
  { id: 'psykers', text: 'Kill 10 psykers', goal: 10, reward: 65, measure: kindKills('psyker') },
  { id: 'blobs', text: 'Pop 50 Mitosis blobs', goal: 50, reward: 50, measure: kindKills('blob') },
  { id: 'lasers', text: 'Kill 25 zombies with lab lasers', goal: 25, reward: 55, measure: (r) => r.laserKills },
  { id: 'railgun', text: 'Kill 200 zombies holding the Railgun', goal: 200, reward: 60, measure: gunKills('railgun') },
  { id: 'plasma', text: 'Kill 250 zombies holding the Plasma Cutter', goal: 250, reward: 60, measure: gunKills('plasma') },
  { id: 'mindray', text: 'Turn 30 zombies with the Mind Ray', goal: 30, reward: 60, measure: (r) => r.turned },
];

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

/** Kinds that are locals on a map you unlock early: reaching that map's level is enough. */
const KIND_MAP: Partial<Record<ZombieKind, string>> = { icer: 'outpost', parasite: 'lab', mutant: 'lab', blob: 'lab', psyker: 'lab' };
const mapLevel = (id: string) => MAPS.find((m) => m.id === id)?.unlock ?? 99;

/** Can this player actually do the mission today? Never hand out "kill 15 mutants" to someone who has never
 * seen one, or a kill count for a gun they don't own. */
export function missionFits(m: MissionDef, d: Pick<SaveData, 'best' | 'level' | 'unlocked'>): boolean {
  const { gun, kind } = m.measure;
  // A cheap gun you can grab in the mid-run shop counts; a 2,000-cash one you'd never afford early doesn't.
  if (gun) return d.unlocked.includes(gun) || (WEAPONS.find((w) => w.id === gun)?.price ?? 1e9) <= 500;
  if (m.id === 'mindray') return d.unlocked.includes('mindray');
  if (kind && FIRST_WAVE[kind]) {
    const map = KIND_MAP[kind];
    return d.best >= FIRST_WAVE[kind]! + 1 || (!!map && d.level >= mapLevel(map));
  }
  const need: Record<string, number> = { elites: 16, boss: 8, wave12: 6, wave20: 12, combo100: 8, kill1500: 6 };
  if (m.id in need) return d.best >= need[m.id];
  if (m.id === 'lasers') return d.level >= mapLevel('lab');
  return true;
}

/**
 * Which set of missions today is on: clearing all three brings the next set. Kept outside the save, like the
 * danger levels. Only the first set of a day pays diamonds.
 */
const SET_KEY = 'horde-mission-set';
const missionSet = {
  get(day: string): number {
    try {
      const o = JSON.parse(localStorage.getItem(SET_KEY) ?? '{}') as { day?: unknown; n?: unknown };
      return o.day === day && typeof o.n === 'number' && o.n >= 1 ? Math.floor(o.n) : 1;
    } catch {
      return 1;
    }
  },
  put(day: string, n: number) {
    try {
      localStorage.setItem(SET_KEY, JSON.stringify({ day, n }));
    } catch {
      /* storage unavailable */
    }
  },
};

/** Deterministic pick of 3 missions per calendar day (and set), from the ones this player can do. */
function rollMissions(day: string, d: Pick<SaveData, 'best' | 'level' | 'unlocked'>, not: string[] = []): MissionState[] {
  let h = 2166136261;
  for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const fits = MISSIONS.filter((m) => missionFits(m, d));
  // The set just cleared stays out, unless that leaves too few to pick from.
  const other = fits.filter((m) => !not.includes(m.id));
  const pool = other.length >= 4 ? other : fits.length >= 4 ? fits : [...MISSIONS];
  const out: MissionState[] = [];
  while (out.length < 3) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    const m = pool.splice(h % pool.length, 1)[0];
    // Never two "kill N zombies" missions on the same day.
    if (out.some((o) => o.id.startsWith('kill')) && m.id.startsWith('kill')) continue;
    out.push({ id: m.id, progress: 0, done: false });
  }
  return out;
}

function fresh(): SaveData {
  let best = 0;
  try {
    best = Number(localStorage.getItem('horde-best') ?? 0) || 0;
  } catch {
    /* storage unavailable */
  }
  return {
    v: SAVE_VERSION,
    brains: 0,
    xp: 0,
    level: 1,
    best,
    unlocked: ['pistol'],
    mastery: {},
    upgrades: {},
    refund: 0,
    training: {},
    loadout: ['pistol'],
    missionDay: '',
    missions: [],
    totals: { runs: 0, kills: 0, bosses: 0 },
    map: 'lot',
    mode: 'endless',
    daily: { day: '', best: 0, runs: 0 },
    bests: {},
    badges: [],
    records: [],
    gear: [],
    equipped: { armor: '', trinket: '' },
    player: '',
    diamonds: 0,
    skins: [],
    skin: '',
    stash: false,
    reviveTokens: 0,
    xpBoost: 0,
    adDay: '',
    adDiamonds: 0,
    buyer: newBuyerId(),
    campaign: {},
    tutorial: false,
  };
}

function newBuyerId() {
  try {
    return crypto.randomUUID();
  } catch {
    // randomUUID needs a secure context; fall back to a v4-shaped id.
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 3) | 8).toString(16);
    });
  }
}

function sanitize(raw: unknown): SaveData {
  const d = fresh();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Partial<SaveData>;
  const num = (v: unknown, f: number) => (typeof v === 'number' && isFinite(v) ? v : f);
  d.brains = Math.max(0, num(r.brains, 0));
  d.xp = Math.max(0, num(r.xp, 0));
  d.level = Math.max(1, Math.floor(num(r.level, 1)));
  d.best = Math.max(d.best, num(r.best, 0));
  const ids = new Set(WEAPONS.map((w) => w.id));
  if (Array.isArray(r.unlocked)) d.unlocked = Array.from(new Set(['pistol', ...r.unlocked.filter((x) => ids.has(x))]));
  if (r.upgrades && typeof r.upgrades === 'object')
    for (const [k, v] of Object.entries(r.upgrades)) {
      if (!ids.has(k) || !Array.isArray(v)) continue;
      const u = noUpgrades();
      for (let i = 0; i < 4; i++) u[i] = Math.min(TRACK_MAX, Math.max(0, Math.floor(num(v[i], 0))));
      u[4] = v[4] && SPECIALS[k] ? 1 : 0;
      d.upgrades[k] = u;
    }
  d.refund = Math.max(0, num(r.refund, 0));
  // The old 10-level mastery became the upgrade tree: pay back every brain spent on it, once
  // (d.mastery stays empty, so the next load finds nothing left to refund).
  if (r.mastery && typeof r.mastery === 'object')
    for (const [k, v] of Object.entries(r.mastery)) {
      const lv = ids.has(k) ? Math.min(MASTERY_MAX, Math.max(0, Math.floor(num(v, 0)))) : 0;
      for (let i = 0; i < lv; i++) {
        d.brains += masteryCost(i);
        d.refund += masteryCost(i);
      }
    }
  if (r.training && typeof r.training === 'object')
    for (const t of TRAINING) d.training[t.id] = Math.min(t.max, Math.max(0, num((r.training as Record<string, unknown>)[t.id], 0)));
  if (Array.isArray(r.loadout)) d.loadout = r.loadout.filter((x) => d.unlocked.includes(x)).slice(0, 2);
  if (!d.loadout.length) d.loadout = ['pistol'];
  if (typeof r.missionDay === 'string') d.missionDay = r.missionDay;
  if (Array.isArray(r.missions)) d.missions = r.missions.filter((m) => m && MISSIONS.some((x) => x.id === m.id)).map((m) => ({ id: m.id, progress: num(m.progress, 0), done: !!m.done }));
  if (r.totals) d.totals = { runs: num(r.totals.runs, 0), kills: num(r.totals.kills, 0), bosses: num(r.totals.bosses, 0) };
  if (typeof r.map === 'string' && MAPS.some((m) => m.id === r.map)) d.map = r.map;
  if (typeof r.mode === 'string' && MODES.some((m) => m.id === r.mode)) d.mode = r.mode;
  if (r.daily && typeof r.daily.day === 'string') d.daily = { day: r.daily.day, best: num(r.daily.best, 0), runs: num(r.daily.runs, 0) };
  if (r.bests && typeof r.bests === 'object') for (const [k, v] of Object.entries(r.bests)) if (MODES.some((m) => m.id === k)) d.bests[k] = num(v, 0);
  d.bests.endless = Math.max(d.bests.endless ?? 0, d.best);
  if (Array.isArray(r.badges)) d.badges = r.badges.filter((b) => BADGES.some((x) => x.id === b));
  if (Array.isArray(r.records))
    d.records = r.records
      .filter((x) => x && typeof x === 'object')
      .map((x) => ({ wave: num(x.wave, 0), kills: num(x.kills, 0), mode: String(x.mode ?? 'endless'), map: String(x.map ?? 'lot'), day: String(x.day ?? '') }))
      .slice(0, 10);
  if (typeof r.player === 'string') d.player = r.player.slice(0, 16);
  // Anyone who already played skips the first-run tips.
  d.tutorial = r.tutorial === true || num(r.totals?.runs, 0) > 0;
  if (r.campaign && typeof r.campaign === 'object')
    for (const op of OPS) {
      const s = num((r.campaign as Record<string, unknown>)[op.id], 0);
      if (s > 0) d.campaign[op.id] = Math.min(3, Math.floor(s));
    }
  if (Array.isArray(r.gear))
    d.gear = r.gear
      .filter((g) => g && typeof g.uid === 'string' && gearDef(g.id) && RARITIES.includes(g.rarity))
      .map((g) => ({ uid: g.uid, id: g.id, rarity: g.rarity }))
      .slice(0, GEAR_MAX + STASH_BONUS);
  d.diamonds = Math.max(0, Math.floor(num(r.diamonds, 0)));
  if (Array.isArray(r.skins)) d.skins = r.skins.filter((x) => typeof x === 'string' && !!skinById(x));
  if (typeof r.skin === 'string' && d.skins.includes(r.skin)) d.skin = r.skin;
  d.stash = !!r.stash;
  d.reviveTokens = Math.min(REVIVE_TOKEN_MAX, Math.max(0, Math.floor(num(r.reviveTokens, 0))));
  d.xpBoost = Math.max(0, Math.floor(num(r.xpBoost, 0)));
  if (typeof r.adDay === 'string') d.adDay = r.adDay;
  d.adDiamonds = Math.max(0, num(r.adDiamonds, 0));
  if (typeof r.buyer === 'string' && /^[0-9a-f-]{36}$/i.test(r.buyer)) d.buyer = r.buyer;
  if (!d.stash) d.gear = d.gear.slice(0, GEAR_MAX);
  if (r.equipped && typeof r.equipped === 'object')
    for (const slot of ['armor', 'trinket'] as const) {
      const uid = r.equipped[slot];
      const it = d.gear.find((g) => g.uid === uid);
      if (it && gearDef(it.id)!.slot === slot) d.equipped[slot] = uid;
    }
  return d;
}

export interface RunResult {
  xpGained: number;
  brainsGained: number;
  levelsGained: number[];
  rewards: string[];
  missionsDone: { text: string; reward: number; diamonds: number }[];
  diamondsGained: number;
  xpBoosted: boolean;
  newBest: boolean;
  badges: BadgeDef[]; // unlocked at the end of this run (live unlocks are tracked by the caller)
  /** The field guide: who was new, and the ranks this run brought. */
  met: ZombieKind[];
  hunts: Hunt[];
  challengeBeaten: boolean;
  /** Gear for a goal of the week. */
  prize?: GearItem;
}

export interface Challenge {
  mode: string;
  map: string;
  muts: string[];
  wave: number;
  kills: number;
}

class Meta {
  data = sanitize(null);
  private write = kept(SAVE_KEY, (raw) => Object.assign(this.data, sanitize(raw)));

  constructor() {
    this.refreshMissions();
    this.nextMissions();
  }

  save() {
    this.write(this.data);
    try {
      localStorage.setItem('horde-best', String(this.data.best));
    } catch {
      /* storage unavailable: progress lasts this session only */
    }
  }

  refreshMissions() {
    const day = today();
    if (this.data.missionDay !== day || this.data.missions.length !== 3) {
      this.data.missionDay = day;
      this.data.missions = rollMissions(day, this.data);
      this.save();
    }
  }

  get missionSet() {
    return missionSet.get(this.data.missionDay);
  }

  /** What a mission pays in diamonds right now. */
  missionDiamonds(reward: number) {
    return this.missionSet === 1 ? missionDiamonds(reward) : 0;
  }

  /** All three done: deal the next set, so there is always something to work on. */
  private nextMissions() {
    const d = this.data;
    if (!d.missions.every((m) => m.done)) return false;
    const n = this.missionSet + 1;
    missionSet.put(d.missionDay, n);
    d.missions = rollMissions(`${d.missionDay}#${n}`, d, d.missions.map((m) => m.id));
    this.save();
    return true;
  }

  train(id: string) {
    return this.data.training[id] ?? 0;
  }

  slots() {
    return this.data.level >= 3 ? 2 : 1;
  }

  perkUnlocked(id: string) {
    const lv = LOCKED_PERKS.get(id);
    return lv === undefined || this.data.level >= lv;
  }

  spend(cost: number) {
    if (this.data.brains < cost) return false;
    this.data.brains -= cost;
    return true;
  }

  buyTraining(id: string) {
    const t = TRAINING.find((x) => x.id === id);
    if (!t) return false;
    const lv = this.train(id);
    if (lv >= t.max || !this.spend(trainingCost(t, lv))) return false;
    this.data.training[id] = lv + 1;
    this.save();
    return true;
  }

  unlockGun(id: string) {
    if (this.data.unlocked.includes(id) || !(id in GUN_UNLOCK) || !this.spend(GUN_UNLOCK[id])) return false;
    this.data.unlocked.push(id);
    if (this.data.loadout.length < this.slots()) this.data.loadout.push(id);
    this.save();
    return true;
  }

  /** Armory upgrade levels for a gun: [dmg, rate, mag, reload, special]. */
  upgrades(id: string): GunUpgrades {
    return this.data.upgrades[id] ?? noUpgrades();
  }

  /** Total upgrade points on a gun (tracks + special), out of 4*TRACK_MAX+1. */
  upgradePoints(id: string) {
    return this.upgrades(id).reduce((a, b) => a + b, 0);
  }

  trackCost(id: string, track: number) {
    return trackCost(GUN_UNLOCK[id] ?? 2000, this.upgrades(id)[track]);
  }

  specialCost(id: string) {
    return specialCost(GUN_UNLOCK[id] ?? 2000);
  }

  /** Every track is high enough to buy the special. */
  specialReady(id: string) {
    return this.upgrades(id).slice(0, 4).every((l) => l >= SPECIAL_REQ);
  }

  buyTrack(id: string, track: number) {
    const u = [...this.upgrades(id)] as GunUpgrades;
    if (!this.data.unlocked.includes(id) || track < 0 || track > 3 || u[track] >= TRACK_MAX || !this.spend(this.trackCost(id, track))) return false;
    u[track]++;
    this.data.upgrades[id] = u;
    this.save();
    return true;
  }

  /** Buys the gun's special with brains, or with diamonds when `dia` is set. */
  buySpecial(id: string, dia = false) {
    const u = [...this.upgrades(id)] as GunUpgrades;
    if (!this.data.unlocked.includes(id) || !SPECIALS[id] || u[4] || !this.specialReady(id)) return false;
    if (dia ? !this.spendDiamonds(SPECIAL_DIAMONDS) : !this.spend(this.specialCost(id))) return false;
    u[4] = 1;
    this.data.upgrades[id] = u;
    this.save();
    return true;
  }

  /** Puts a gun in the loadout; with two slots full, it replaces the second one. */
  equip(id: string) {
    const lo = this.data.loadout;
    if (!this.data.unlocked.includes(id)) return;
    const i = lo.indexOf(id);
    if (i >= 0) {
      if (lo.length > 1) lo.splice(i, 1);
    } else if (lo.length < this.slots()) lo.push(id);
    else lo[lo.length - 1] = id;
    this.save();
  }

  /** Combined bonus of the equipped armor and trinket. */
  gearBonus(): GearBonus {
    const b = emptyBonus();
    for (const uid of Object.values(this.data.equipped)) {
      const it = this.data.gear.find((g) => g.uid === uid);
      if (it) b[gearDef(it.id)!.stat] += gearValue(it);
    }
    return b;
  }

  /** Adds loot to the stash; when it's full the item is scrapped for brains. Returns brains given instead. */
  addGear(it: GearItem): number {
    if (this.data.gear.length >= this.gearMax()) {
      this.data.brains += SCRAP_VALUE[it.rarity];
      this.save();
      return SCRAP_VALUE[it.rarity];
    }
    this.data.gear.push(it);
    const slot = gearDef(it.id)!.slot;
    if (!this.data.equipped[slot]) this.data.equipped[slot] = it.uid;
    this.save();
    return 0;
  }

  equipGear(uid: string) {
    const it = this.data.gear.find((g) => g.uid === uid);
    if (!it) return;
    const slot = gearDef(it.id)!.slot;
    this.data.equipped[slot] = this.data.equipped[slot] === uid ? '' : uid;
    this.save();
  }

  scrapGear(uid: string) {
    const i = this.data.gear.findIndex((g) => g.uid === uid);
    if (i < 0) return;
    const it = this.data.gear[i];
    this.data.gear.splice(i, 1);
    for (const slot of ['armor', 'trinket'] as const) if (this.data.equipped[slot] === uid) this.data.equipped[slot] = '';
    this.data.brains += SCRAP_VALUE[it.rarity];
    this.save();
  }

  /** Scraps every common piece you don't wear. */
  scrapCommons() {
    for (const it of this.spareCommons()) this.scrapGear(it.uid);
  }

  spareCommons() {
    const worn = Object.values(this.data.equipped);
    return this.data.gear.filter((g) => g.rarity === 'common' && !worn.includes(g.uid));
  }

  /** What is in a supply crate, by your best wave. */
  crateOdds() {
    return gearOdds(Math.min(30, this.data.best), CRATE_LUCK);
  }

  /** Buys a supply crate with brains: one random piece of gear. */
  buyCrate(): GearItem | null {
    if (this.data.gear.length >= this.gearMax() || !this.spend(CRATE_COST)) return null;
    const it = rollGear(Math.min(30, this.data.best), CRATE_LUCK);
    this.addGear(it);
    return it;
  }

  gearMax() {
    return GEAR_MAX + (this.data.stash ? STASH_BONUS : 0);
  }

  // -------------------------------------------------------------- diamonds

  spendDiamonds(cost: number) {
    if (this.data.diamonds < cost) return false;
    this.data.diamonds -= cost;
    this.save();
    return true;
  }

  addDiamonds(n: number) {
    this.data.diamonds += Math.max(0, Math.floor(n));
    this.save();
  }

  addBrains(n: number) {
    this.data.brains += Math.max(0, Math.floor(n));
    this.save();
  }

  /** How often there are free diamonds today (for an ad each, once there is a network). */
  adDiamondsLeft() {
    if (this.data.adDay !== today()) return AD_DIAMONDS_PER_DAY;
    return Math.max(0, AD_DIAMONDS_PER_DAY - this.data.adDiamonds);
  }

  rewardDiamondAd() {
    const d = this.data;
    if (d.adDay !== today()) {
      d.adDay = today();
      d.adDiamonds = 0;
    }
    if (d.adDiamonds >= AD_DIAMONDS_PER_DAY) return 0;
    d.adDiamonds++;
    d.diamonds += AD_DIAMONDS;
    this.save();
    return AD_DIAMONDS;
  }

  buySkin(id: string) {
    const s = skinById(id);
    if (!s || this.data.skins.includes(id) || !this.spendDiamonds(s.price)) return false;
    this.data.skins.push(id);
    this.data.skin = id;
    this.save();
    return true;
  }

  wearSkin(id: string) {
    this.data.skin = id === '' || this.data.skins.includes(id) ? id : this.data.skin;
    this.save();
  }

  skinColors(): [string, string, string] | null {
    return skinById(this.data.skin)?.colors ?? null;
  }

  buyPrism() {
    if (this.data.unlocked.includes('prism') || !this.spendDiamonds(DIAMOND_PRICE.prism)) return false;
    this.data.unlocked.push('prism');
    if (this.data.loadout.length < this.slots()) this.data.loadout.push('prism');
    this.save();
    return true;
  }

  buyStash() {
    if (this.data.stash || !this.spendDiamonds(DIAMOND_PRICE.stash)) return false;
    this.data.stash = true;
    this.save();
    return true;
  }

  /** Elite crate: always epic, sometimes legendary. */
  buyEliteCrate(): GearItem | null {
    if (this.data.gear.length >= this.gearMax() || !this.spendDiamonds(DIAMOND_PRICE.eliteCrate)) return null;
    const it = rollGear(Math.min(30, this.data.best), 1);
    it.rarity = Math.random() < 0.2 ? 'legendary' : 'epic';
    this.addGear(it);
    return it;
  }

  buyBrains() {
    if (!this.spendDiamonds(DIAMOND_PRICE.brains)) return false;
    this.addBrains(BRAIN_BUNDLE);
    return true;
  }

  buyReviveToken() {
    if (this.data.reviveTokens >= REVIVE_TOKEN_MAX || !this.spendDiamonds(DIAMOND_PRICE.reviveToken)) return false;
    this.data.reviveTokens++;
    this.save();
    return true;
  }

  useReviveToken() {
    if (this.data.reviveTokens <= 0) return false;
    this.data.reviveTokens--;
    this.save();
    return true;
  }

  buyXpBoost() {
    if (!this.spendDiamonds(DIAMOND_PRICE.xpBoost)) return false;
    this.data.xpBoost += XP_BOOST_RUNS;
    this.save();
    return true;
  }

  /** Swaps one unfinished daily mission for a different one. */
  rerollMission(id: string) {
    const d = this.data;
    const i = d.missions.findIndex((m) => m.id === id && !m.done);
    if (i < 0) return false;
    const taken = new Set(d.missions.map((m) => m.id));
    const killDup = d.missions.some((m, j) => j !== i && m.id.startsWith('kill'));
    const open = MISSIONS.filter((m) => !taken.has(m.id) && !(killDup && m.id.startsWith('kill')));
    const fit = open.filter((m) => missionFits(m, d));
    const pool = fit.length ? fit : open;
    if (!pool.length || !this.spendDiamonds(DIAMOND_PRICE.reroll)) return false;
    d.missions[i] = { id: pool[Math.floor(Math.random() * pool.length)].id, progress: 0, done: false };
    this.save();
    return true;
  }

  /** Unlocks any badges this run has earned so far; pays their brains right away. */
  unlockBadges(r: RunReport, mode: string, challengeBeaten = false): BadgeDef[] {
    const d = this.data;
    const ctx = { r: inWaves(r, mode), mode, totals: d.totals, challengeBeaten };
    const got = BADGES.filter((b) => !d.badges.includes(b.id) && b.check(ctx));
    if (!got.length) return got;
    for (const b of got) {
      d.badges.push(b.id);
      d.brains += b.reward;
      d.diamonds += BADGE_DIAMONDS;
    }
    this.save();
    return got;
  }

  /** `day`: the one the run was started on. */
  finishRun(r: RunReport, mode = 'endless', map = 'lot', challenge: Challenge | null = null, danger = 0, day = today()): RunResult {
    const d = this.data;
    this.refreshMissions();
    const mdef = MODES.find((m) => m.id === mode) ?? MODES[0];
    const challengeBeaten = !!challenge && r.wave > challenge.wave;
    const res: RunResult = { xpGained: 0, brainsGained: Math.round(r.brains * mdef.brains * (1 + this.gearBonus().brains) * (1 + DANGER_PAY * danger)), levelsGained: [], rewards: [], missionsDone: [], newBest: false, badges: [], challengeBeaten, diamondsGained: 0, xpBoosted: false, ...guide.add(r.killsByKind, d) };
    for (const h of res.hunts) res.brainsGained += h.pay;
    if (danger) res.rewards.push(`Danger ${danger}: +${Math.round(DANGER_PAY * danger * 100)}% 🧠`);
    if (challengeBeaten) {
      res.brainsGained += 40;
      res.rewards.push(`Challenge beaten: +40 🧠`);
    }
    // Boss Rush counts its bosses in tens, and a weekly run has a rule of its own: they keep their best to themselves.
    if (r.wave > 0 && !['campaign', 'bossrush', 'weekly'].includes(mode)) {
      d.records.push({ wave: r.wave, kills: r.kills, mode, map, day });
      d.records.sort((a, b) => b.wave - a.wave || b.kills - a.kills);
      d.records = d.records.slice(0, 10);
    }
    d.totals.runs++;
    d.totals.kills += r.kills;
    d.totals.bosses += r.bosses;
    // The headline "best wave" is for normal runs; every mode also keeps its own best.
    if ((mode === 'endless' || mode === 'hardcore') && r.wave > d.best) d.best = r.wave;
    if (mode === 'weekly') this.finishWeekly(r.wave, day, res);
    else if (mode !== 'campaign' && r.wave > (d.bests[mode] ?? 0)) {
      d.bests[mode] = r.wave;
      res.newBest = true;
    }
    // A run from before midnight leaves the new day's alone if that has been played already.
    if (mode === 'daily' && (day === today() || d.daily.day !== today())) {
      if (d.daily.day !== day) d.daily = { day, best: 0, runs: 0 };
      if (d.daily.runs === 0) {
        res.brainsGained += 50;
        res.rewards.push('First daily run of the day: +50 🧠');
      }
      d.daily.runs++;
      d.daily.best = Math.max(d.daily.best, r.wave);
    }
    for (const m of d.missions) {
      if (m.done) continue;
      const def = MISSIONS.find((x) => x.id === m.id)!;
      const v = def.measure(inWaves(r, mode));
      m.progress = def.max ? Math.max(m.progress, v) : m.progress + v;
      if (m.progress >= def.goal) {
        m.progress = def.goal;
        m.done = true;
        res.brainsGained += def.reward;
        const dia = this.missionDiamonds(def.reward);
        res.diamondsGained += dia;
        res.missionsDone.push({ text: def.text, reward: def.reward, diamonds: dia });
      }
    }
    // A Boss Parade has one in every wave. Only as many as other runs have are worth it.
    const bosses = mode === 'weekly' ? Math.min(r.bosses, Math.ceil(r.wave / 5)) : r.bosses;
    res.xpGained = Math.round(r.kills * KILL_XP + r.wave * (mode === 'bossrush' ? 5 : 15) + bosses * 120 + r.elites * 10);
    if (d.xpBoost > 0 && r.wave > 0) {
      d.xpBoost--;
      res.xpGained *= 2;
      res.xpBoosted = true;
    }
    d.xp += res.xpGained;
    while (d.xp >= xpToNext(d.level)) {
      d.xp -= xpToNext(d.level);
      d.level++;
      res.levelsGained.push(d.level);
      res.diamondsGained += LEVEL_DIAMONDS;
      const rw = LEVEL_REWARDS.find((x) => x.level === d.level);
      if (rw) res.rewards.push(`Level ${d.level}: ${rw.text}`);
      else {
        const bonus = 25 + d.level * 5;
        res.brainsGained += bonus;
        res.rewards.push(`Level ${d.level}: +${bonus} 🧠`);
      }
    }
    d.brains += res.brainsGained;
    d.diamonds += res.diamondsGained;
    res.badges = this.unlockBadges(r, mode, challengeBeaten);
    if (this.nextMissions()) res.rewards.push('Missions cleared: 3 new ones are waiting');
    this.save();
    return res;
  }

  /** The week pays for how far you got, once for each goal. */
  private finishWeekly(wave: number, day: string, res: RunResult) {
    const [y, m, d] = day.split('-').map(Number);
    const week = weekNo(new Date(y, m - 1, d));
    res.newBest = wave > (week === weekNo() ? weekly.now.best : 0);
    for (const goal of weekly.played(week, wave)) {
      if (goal.brains) {
        res.brainsGained += goal.brains;
        res.rewards.push(`Weekly goal, wave ${goal.wave}: +${goal.brains} 🧠`);
      } else {
        const it = rollGear(wave, 1);
        const scrap = this.addGear(it);
        if (!scrap) res.prize = it;
        res.rewards.push(`Weekly goal, wave ${goal.wave}: ${scrap ? `stash full, +${scrap} 🧠` : 'free gear'}`);
      }
    }
  }

  /**
   * What the last run left almost done, closest first: the end screen shows these so the next run has a point.
   * `wave` is how far that run got, in `mode`.
   */
  closeGoals(wave: number, mode: string, r: RunReport | null = null, n = 3): NextGoal[] {
    const d = this.data;
    const out: NextGoal[] = [];
    for (const m of d.missions) {
      const def = MISSIONS.find((x) => x.id === m.id);
      if (!def || m.done || m.progress <= 0) continue;
      const left = def.max ? `Best ${m.progress} of ${def.goal}` : `${def.goal - m.progress} to go`;
      out.push({ icon: '📋', text: def.text, sub: `${left} · +${def.reward} 🧠`, tab: 'missions', frac: m.progress / def.goal });
    }
    const reward = LEVEL_REWARDS.find((r) => r.level === d.level + 1);
    const next = reward?.text.replace(' unlocked', '') ?? MAPS.find((m) => m.unlock === d.level + 1)?.name;
    out.push({ icon: '⭐', perk: reward?.perk, text: `Level ${d.level + 1}${next ? `: ${next}` : ''}`, sub: `${xpToNext(d.level) - d.xp} XP to go`, frac: d.xp / xpToNext(d.level) });
    const gun = WEAPONS.filter((w) => w.id in GUN_UNLOCK && !d.unlocked.includes(w.id)).sort((a, b) => GUN_UNLOCK[a.id] - GUN_UNLOCK[b.id])[0];
    if (gun && d.brains < GUN_UNLOCK[gun.id]) out.push({ icon: '🔫', gun: gun.id, text: `Unlock the ${gun.name}`, sub: `${GUN_UNLOCK[gun.id] - d.brains} 🧠 to go`, tab: 'armory', frac: d.brains / GUN_UNLOCK[gun.id] });
    // Only a near miss: "nine more waves" is no reason to try again.
    const best = mode === 'weekly' ? weekly.now.best : (d.bests[mode] ?? 0);
    const goal = mode === 'weekly' ? weekly.next : undefined;
    if (goal && goal.wave - wave <= 3) out.push({ icon: thisWeek().rule.icon, text: `Weekly goal: wave ${goal.wave}`, sub: `${goal.wave - wave} more wave${goal.wave - wave > 1 ? 's' : ''} · ${goal.brains ? `+${goal.brains} 🧠` : 'free gear'}`, frac: wave / goal.wave });
    if (mode === 'bossrush') {
      if (best - wave === 10) out.push({ icon: '🏆', text: `Beat your best: ${waveName(mode, best)}`, sub: 'One boss short', frac: wave / best });
    } else if (wave < best && best - wave <= 3) out.push({ icon: '🏆', text: `Beat your best: wave ${best}`, sub: `${best - wave + 1} more waves`, frac: wave / (best + 1) });
    // One badge at most, and only a near miss: it starts from zero again next run.
    const badge = r && badgesInReach(d.badges, { r: inWaves(r, mode), mode, totals: d.totals, challengeBeaten: false })[0];
    if (badge && badge.frac >= 0.6) out.push({ icon: badge.def.icon, text: badge.def.desc, sub: `Badge: ${badge.n.toLocaleString()} of ${badge.def.goal!.toLocaleString()} · +${badge.def.reward} 🧠`, tab: 'badges', frac: badge.frac });
    // The same for the hunt: only when the next run is sure to bring it.
    const hunt = r && guide.closest(Object.keys(r.killsByKind) as ZombieKind[]);
    if (hunt && hunt.frac >= 0.75) out.push({ icon: '🧟', foe: hunt.kind, text: `${FOES[hunt.kind]![0]}: rank ${ROMAN[hunt.rank]}`, sub: `${hunt.left.toLocaleString('en-US')} to go · +${payOf(hunt.kind, hunt.rank)} 🧠`, tab: 'guide', frac: hunt.frac });
    out.sort((a, b) => b.frac - a.frac);
    // Something you can buy right now goes first.
    const now = this.nextGoal();
    return (now.frac >= 1 ? [now, ...out] : out).slice(0, n);
  }

  /**
   * The one thing to aim for next, shown under PLAY: spend brains you can already afford first,
   * otherwise the next level that unlocks something, otherwise a new best wave.
   */
  nextGoal(): NextGoal {
    const d = this.data;
    const lockedGuns = WEAPONS.filter((w) => w.id in GUN_UNLOCK && !d.unlocked.includes(w.id)).sort((a, b) => GUN_UNLOCK[a.id] - GUN_UNLOCK[b.id]);
    const gun = lockedGuns[0];
    if (gun && d.brains >= GUN_UNLOCK[gun.id]) return { icon: '🔫', gun: gun.id, text: `Unlock the ${gun.name}`, sub: `🧠 ${GUN_UNLOCK[gun.id]} · you can afford it`, tab: 'armory', frac: 1 };
    const train = TRAINING.filter((t) => this.train(t.id) < t.max).sort((a, b) => trainingCost(a, this.train(a.id)) - trainingCost(b, this.train(b.id)))[0];
    if (train && d.brains >= trainingCost(train, this.train(train.id))) return { icon: train.icon, text: `Train ${train.name}`, sub: `🧠 ${trainingCost(train, this.train(train.id))} · you can afford it`, tab: 'training', frac: 1 };
    // Next level that unlocks something: a perk, a loadout slot or a map.
    const unlocks: { level: number; what: string }[] = [
      ...LEVEL_REWARDS.map((r) => ({ level: r.level, what: r.text })),
      ...MAPS.filter((m) => m.unlock > 1).map((m) => ({ level: m.unlock, what: `${m.name} map unlocked` })),
    ].filter((u) => u.level > d.level);
    unlocks.sort((a, b) => a.level - b.level);
    const next = unlocks[0];
    if (next) {
      let total = 0;
      for (let l = d.level; l < next.level; l++) total += xpToNext(l);
      const left = total - d.xp;
      const what = unlocks.filter((u) => u.level === next.level).map((u) => u.what.replace(' unlocked', '')).join(' + ');
      return { icon: '⭐', perk: LEVEL_REWARDS.find((r) => r.level === next.level)?.perk, text: `LV ${next.level}: ${what}`, sub: `${left} XP to go · every run counts`, frac: Math.max(0, Math.min(1, 1 - left / total)) };
    }
    if (gun) return { icon: '🔫', gun: gun.id, text: `Save up for the ${gun.name}`, sub: `🧠 ${GUN_UNLOCK[gun.id] - d.brains} more`, tab: 'armory', frac: d.brains / GUN_UNLOCK[gun.id] };
    return { icon: '🏆', text: `Beat wave ${d.best + 1}`, sub: `Your best is wave ${d.best}`, frac: 0 };
  }

  /** Story mode: an op is open once the one before it is cleared. */
  opUnlocked(i: number) {
    return i === 0 || (this.data.campaign[OPS[i - 1]?.id] ?? 0) > 0;
  }

  /** Records a cleared op. Pays the op's reward on the first clear and 15 brains per new star after that. */
  clearOp(id: string, stars: number) {
    const op = OPS.find((o) => o.id === id);
    if (!op) return { brains: 0, first: false, newStars: 0 };
    const had = this.data.campaign[id] ?? 0;
    const first = had === 0;
    const newStars = Math.max(0, stars - had);
    const brains = (first ? op.reward : 0) + (first ? Math.max(0, newStars - 1) : newStars) * 15;
    if (stars > had) this.data.campaign[id] = stars;
    this.data.brains += brains;
    this.save();
    return { brains, first, newStars };
  }

  campaignStars() {
    return Object.values(this.data.campaign).reduce((a, b) => a + b, 0);
  }

  exportCode() {
    return btoa(unescape(encodeURIComponent(JSON.stringify(this.data))));
  }

  /** What a code holds, without loading it. Null: it is not one of ours, or a piece is missing. */
  readCode(code: string): SaveData | null {
    try {
      // Messengers break long lines.
      const raw = JSON.parse(decodeURIComponent(escape(atob(code.replace(/\s/g, '')))));
      return raw && typeof raw === 'object' && (raw as SaveData).v === SAVE_VERSION ? sanitize(raw) : null;
    } catch {
      return null;
    }
  }

  importCode(code: string) {
    const d = this.readCode(code);
    if (!d) return false;
    this.data = d;
    this.refreshMissions();
    this.save();
    return true;
  }
}

export const meta = new Meta();
