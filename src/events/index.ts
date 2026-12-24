/** Which surprise comes in which wave of a solo run. */
import { Blackout } from './dark';
import { Bounty } from './bounty';
import type { EventKind, Field, WaveEvent } from './event';
import { GoldRush } from './gold';
import { Nest } from './nest';
import { Stampede } from './stampede';
import { SupplyDrop } from './supply';

export type { Beast, EventKind, Field, Mark, Strip, WaveEvent } from './event';
export { standHere } from './ring';

const MAKE: Record<EventKind, new (f: Field) => WaveEvent> = {
  gold: GoldRush,
  supply: SupplyDrop,
  nest: Nest,
  dark: Blackout,
  stampede: Stampede,
  bounty: Bounty,
};

export const EVENTS = Object.keys(MAKE) as EventKind[];
export const makeEvent = (kind: EventKind, f: Field) => new MAKE[kind](f);

/** The first wave each can come in. */
const FROM: Record<EventKind, number> = { gold: 3, supply: 3, nest: 3, dark: 4, stampede: 6, bounty: 6 };
/** New players meet them one at a time, the friendly ones first. */
const FIRST_RUNS: Record<number, EventKind> = { 3: 'gold', 4: 'supply', 6: 'nest', 7: 'stampede', 8: 'dark', 9: 'bounty' };
/** How often a wave has one. After a wave without, there always is one. */
const OFTEN = 0.8;

export class Planner {
  private bag: EventKind[] = [];
  private last: EventKind | '' = '';
  private skipped = false;

  constructor(private dice: () => number = Math.random) {}

  /** What happens in this wave. `runs`: how many the player has behind them. */
  next(wave: number, runs: number): EventKind | '' {
    // Waves 1 and 2 are for finding your feet, and every 5th has a boss.
    if (wave < 3 || wave % 5 === 0) return '';
    if (runs < 3 && FIRST_RUNS[wave]) return (this.last = FIRST_RUNS[wave]);
    if (!this.skipped && this.dice() > OFTEN) {
      this.skipped = true;
      return '';
    }
    this.skipped = false;
    const fits = (k: EventKind) => wave >= FROM[k] && k !== this.last;
    // Every one gets its turn before any comes back.
    if (!this.bag.some(fits)) this.bag = [...this.bag, ...EVENTS];
    const open = this.bag.filter(fits);
    const kind = open[Math.floor(this.dice() * open.length)];
    this.bag.splice(this.bag.indexOf(kind), 1);
    return (this.last = kind);
  }
}
