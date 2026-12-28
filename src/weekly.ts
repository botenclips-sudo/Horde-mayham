/**
 * A different kind of run every week: from Monday to Sunday one rule turns the game on its head, on a map that comes
 * with it. The date says what is on, so everybody has the same week without a server.
 */
import { GUN_LEVELS, gunPower, type WeaponDef, WEAPONS } from './data';
import { kept } from './kept';

export type RuleId = 'roulette' | 'parade' | 'giants' | 'double' | 'saws' | 'tiny' | 'blood' | 'pinball';

export interface Rule {
  id: RuleId;
  name: string;
  icon: string;
  /** What is different, in one line. */
  desc: string;
  /** The same at a glance. `true`: you go without it. */
  signs: [icon: string, text: string, without?: boolean][];
  /** The horde next to a normal one: how many, how big, how tough, how fast, how hard they hit. Bosses stay as they are. */
  many?: number;
  size?: number;
  hp?: number;
  speed?: number;
  dmg?: number;
  /** The only gun there is, and the perks you start with. */
  gun?: string;
  perks?: string[];
}

export const RULES: Rule[] = [
  {
    id: 'roulette',
    name: 'Gun Roulette',
    icon: '🎲',
    desc: 'A random gun every wave. Whatever comes, you fight with it.',
    signs: [['🎲', 'New gun every wave'], ['🔫', 'No guns to buy', true], ['🍀', 'Buy luck instead']],
  },
  {
    id: 'parade',
    name: 'Boss Parade',
    icon: '👑',
    desc: 'A small boss in every single wave.',
    signs: [['💀', 'A boss every wave'], ['🧟', 'Fewer zombies']],
    many: 0.85,
  },
  {
    id: 'giants',
    name: 'Giants',
    icon: '🧟',
    desc: 'Half as many zombies. Each one is huge, tough and hits hard.',
    signs: [['🧟', 'Half as many'], ['❤', 'Twice as tough'], ['💵', 'Double pay']],
    many: 0.5,
    size: 1.9,
    hp: 2.2,
    speed: 0.9,
    dmg: 1.4,
  },
  {
    id: 'double',
    name: 'Double Dose',
    icon: '💊',
    desc: 'Every perk you pick counts twice.',
    signs: [['⭐', 'Perks count twice'], ['🧟', 'A bigger horde']],
    many: 1.55,
  },
  {
    id: 'saws',
    name: 'Buzzsaw',
    icon: '🪚',
    desc: 'Three saw blades and a pistol. Get close.',
    signs: [['🪚', 'Three blades from the start'], ['🔫', 'Only the pistol', true]],
    gun: 'pistol',
    perks: ['blades', 'blades', 'blades'],
  },
  {
    id: 'tiny',
    name: 'Tiny Terror',
    icon: '🪳',
    desc: 'Small, weak, fast, and nearly twice as many.',
    signs: [['🧟', 'Nearly twice as many'], ['👟', 'Faster'], ['❤', 'Half as tough']],
    many: 1.7,
    size: 0.62,
    hp: 0.5,
    speed: 1.2,
    dmg: 0.6,
  },
  {
    id: 'blood',
    name: 'Bloodthirst',
    icon: '🩸',
    desc: 'Your health runs out all the time. Kills fill it up.',
    signs: [['🩸', 'Kills heal you'], ['❤', 'Your health runs out'], ['🩹', 'No medkits', true]],
  },
  {
    id: 'pinball',
    name: 'Pinball',
    icon: '🎳',
    desc: 'Whoever you hit goes flying. Walls hurt, and so do the others.',
    signs: [['💥', 'Hits send them flying'], ['🧱', 'Walls hurt them'], ['🧟', 'A bigger horde']],
    many: 1.3,
  },
];

/** One after the other, each with a rule of its own: seven maps and eight rules only meet again after a year. */
const PLACES = ['subway', 'outpost', 'gas', 'refinery', 'graveyard', 'lab', 'lot'];

/** Weeks since 1970, from Monday to Sunday by your own clock. */
export function weekNo(d = new Date()) {
  const days = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5;
  return Math.floor((days + 3) / 7);
}
/** The first one there was: 28 December 2026. */
const FIRST = 2974;
const turn = (n: number, of: number) => (((n - FIRST) % of) + of) % of;

export interface Week {
  no: number;
  rule: Rule;
  map: string;
}
/** To try one before its time, in development only: ?rule=giants, or on another map: ?rule=giants&on=gas. */
let trying: { rule?: Rule; map?: string } = {};
export function tryRule(id: string | null, map?: string | null) {
  if (import.meta.env.DEV) trying = { rule: RULES.find((r) => r.id === id), map: map ?? undefined };
}
const q = new URLSearchParams(location.search);
tryRule(q.get('rule'), q.get('on'));
export const weekOf = (no: number): Week => ({ no, rule: trying.rule ?? RULES[turn(no, RULES.length)], map: trying.map ?? PLACES[turn(no, PLACES.length)] });
export const thisWeek = () => weekOf(weekNo());

/** How long it is on for: "3 days left", and on Sunday the hours. */
export function timeLeft(now = new Date()) {
  const day = (now.getDay() + 6) % 7;
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7 - day);
  const hours = Math.max(1, Math.round((end.getTime() - now.getTime()) / 3.6e6));
  return day < 6 ? `${7 - day} days left` : `${hours} hour${hours > 1 ? 's' : ''} left`;
}

/** What a week pays, once each: for how far you got. */
export interface Goal {
  wave: number;
  /** Brains, or else a piece of gear. */
  brains: number;
}
export const GOALS: Goal[] = [
  { wave: 5, brains: 40 },
  { wave: 10, brains: 80 },
  { wave: 15, brains: 0 },
];

class Weekly {
  /** The week you played last: how often, how far you got, and how many of its goals have paid. Not part of the save. */
  private s = { week: 0, runs: 0, best: 0, paid: 0 };
  private write = kept('horde-week', (raw) => {
    const o = (raw ?? {}) as Record<string, unknown>;
    const n = (k: string) => Math.max(0, Math.floor(Number(o[k]) || 0));
    this.s = { week: n('week'), runs: n('runs'), best: n('best'), paid: Math.min(GOALS.length, n('paid')) };
  });

  /** How this week went so far. */
  get now() {
    const week = weekNo();
    return this.s.week === week ? this.s : { week, runs: 0, best: 0, paid: 0 };
  }
  /** What you can still get this week. */
  get next(): Goal | undefined {
    return GOALS[this.now.paid];
  }

  /** Counts a run of that week. Returns the goals it was the first to reach. */
  played(week: number, wave: number): Goal[] {
    // One from before midnight on Sunday counts, unless the new week has begun already.
    if (this.s.week > week) return [];
    if (this.s.week < week) this.s = { week, runs: 0, best: 0, paid: 0 };
    const { s } = this;
    const got = GOALS.slice(s.paid).filter((g) => wave >= g.wave);
    s.runs++;
    s.best = Math.max(s.best, wave);
    s.paid += got.length;
    this.write(s);
    return got;
  }
}
export const weekly = new Weekly();

// ---------------------------------------------------------------- Gun Roulette

const WHEEL = WEAPONS.filter((w) => w.price > 0 && !w.exclusive);

/**
 * How good the gun of a wave is for a crowd and for a boss, next to an Assault Rifle at level 1: less than what people
 * carry in a normal run, because nobody pays for these. Luck brings the rest.
 */
export const usual = (wave: number): [crowd: number, boss: number] => [0.9 + 0.27 * (wave - 1), 0.7 + 0.13 * (wave - 1)];

/** The gun for a wave, none of `not`, at the level that makes it as good as the others. `luck`: levels on top. */
export function spinGun(wave: number, luck = 0, not: string[] = []): { def: WeaponDef; level: number } {
  const open = WHEEL.filter((w) => !not.includes(w.id));
  const def = open[Math.floor(Math.random() * open.length)];
  const against = wave % 5 ? 0 : 1;
  let level = 1;
  while (level < GUN_LEVELS && gunPower(def, level + 1)[against] <= usual(wave)[against]) level++;
  return { def, level: Math.min(GUN_LEVELS, level + luck) };
}

/** Guns that go by on the wheel before it stops at `def`. */
export function othersThan(def: WeaponDef, n: number): WeaponDef[] {
  const deck = WHEEL.filter((w) => w !== def);
  return Array.from({ length: n }, () => deck.splice(Math.floor(Math.random() * deck.length), 1)[0]);
}
