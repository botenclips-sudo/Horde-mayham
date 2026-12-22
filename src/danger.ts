/**
 * Danger levels: the ladder to climb once Endless feels safe. Beat the wave 10 boss on your highest level to
 * open the next one. Each level keeps the twists of the ones below it and pays more brains.
 *
 * A level travels with the run as a set of mutator ids, so a saved run keeps it without a change to the save
 * format. Which levels are open is kept in its own key, next to the other device settings.
 */
export interface DangerDef {
  id: string;
  name: string;
  desc: string;
}

export const DANGERS: DangerDef[] = [
  { id: 'd-speed', name: 'Fast Feet', desc: 'Zombies move 12% faster' },
  { id: 'd-elite', name: 'Early Elites', desc: 'Elite zombies from wave 6' },
  { id: 'd-crowd', name: 'Bigger Horde', desc: '30% more zombies' },
  { id: 'd-special', name: 'Bad Company', desc: 'Special zombies show up 50% more often' },
  { id: 'd-heal', name: 'Bad Blood', desc: 'Medkits on the floor, perks and rest heal half as much' },
];
export const MAX_DANGER = DANGERS.length;
/** Beating this wave opens the next level. */
export const DANGER_GATE = 10;
/** Extra brains per level. */
export const DANGER_PAY = 0.2;

const KEY = 'horde-danger';

function read(): { open: number; pick: number } {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { open?: unknown; pick?: unknown };
    const lv = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(MAX_DANGER, Math.floor(v))) : 0);
    const open = lv(o.open);
    return { open, pick: Math.min(open, lv(o.pick)) };
  } catch {
    return { open: 0, pick: 0 };
  }
}

const state = read();

function write() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private mode: the ladder just lasts for this visit.
  }
}

export const danger = {
  /** Highest level you may pick. */
  get open() {
    return state.open;
  },
  /** The level the next Endless run starts on. */
  get pick() {
    return state.pick;
  },
  set pick(v: number) {
    state.pick = Math.max(0, Math.min(state.open, v));
    write();
  },
  /** Mutators for a level: its own twist and all the ones below. */
  muts: (level: number) => DANGERS.slice(0, level).map((d) => d.id),
  /** The level a run is on, from its mutators. */
  of: (muts: Iterable<string>) => [...muts].filter((m) => m.startsWith('d-')).length,
  /** A wave was beaten on `level`. Returns the level that just opened, or 0. */
  cleared(level: number, wave: number) {
    if (wave < DANGER_GATE || level < state.open || state.open >= MAX_DANGER) return 0;
    state.open = level + 1;
    write();
    return state.open;
  },
};
