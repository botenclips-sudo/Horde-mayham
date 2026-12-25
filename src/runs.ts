/**
 * Runs that are not over yet. Phones close a game that is out of sight, batteries run out and browsers crash, and none
 * of that may cost you more than the wave you are in.
 *
 * SAVE is the run you can continue. It is written when a wave starts, all through the break after it, and when the game
 * goes out of sight. DUE is what a run is worth that nobody can continue, because it is a daily run or a mission, or
 * because you were down: it is paid the next time the game opens.
 */
import type { RunSave } from './game';
import type { Challenge, RunReport } from './meta';

export interface DueRun {
  mode: string;
  map: string;
  challenge: Challenge | null;
  danger: number;
  /** The day of a daily run. */
  day: string;
  report: RunReport;
}

const SAVE_KEY = 'horde-run-save';
const DUE_KEY = 'horde-run-due';

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}
/** False: the browser keeps nothing for us. */
function write(key: string, value: unknown) {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function savedRun(): RunSave | null {
  const s = read<RunSave>(SAVE_KEY);
  return s?.v === 1 && s.wave > 0 ? s : null;
}
export const keepSaved = (s: RunSave | null) => write(SAVE_KEY, s);

export function dueRun(): DueRun | null {
  const d = read<DueRun>(DUE_KEY);
  return d?.report && d.report.wave > 0 ? d : null;
}
export const keepDue = (d: DueRun | null) => write(DUE_KEY, d);

// ---- The game can be open twice (see kept.ts), and there is only one run to keep: it belongs to the copy that plays it.

const LOCK = 'horde-run';
let held: { let: () => void } | null = null;

/** This copy of the game is in a run from now on. `gone`: another copy went on with it, or began its own. */
export function takeRun(gone: () => void) {
  leaveRun();
  if (!navigator.locks) return;
  const mine = { let: () => {} };
  held = mine;
  navigator.locks
    .request(LOCK, { steal: true }, () => new Promise<void>((done) => (mine.let = done)))
    .catch((e: Error) => {
      if (held !== mine || e.name !== 'AbortError') return;
      held = null;
      gone();
    });
}
export function leaveRun() {
  held?.let();
  held = null;
}
/** Waits until no copy of the game is in a run. */
export function whenNobodyPlays(then: () => void) {
  if (navigator.locks) navigator.locks.request(LOCK, then).catch(() => {});
  else then();
}
