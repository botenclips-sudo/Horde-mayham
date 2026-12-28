/**
 * Which boss comes in which wave of a normal run. Every map is the home of one of the seven, and that one waits
 * at wave 10: a place has a face, and you can learn its fight. The others take turns in an order that is new in
 * every run: small ones at 5, 15 and 25, full-size ones from wave 20 on.
 */
import { BOSS_ORDER, type ZombieKind } from './data';
import { FIRST_BOSS } from './pacing';

/** Patient Zero is by far the hardest of them: small not before wave 15, full size not before 30 (except at home). */
const HARDEST: ZombieKind = 'zero';
const hardestFrom = (wave: number) => (wave % 10 ? 15 : 30);

export class BossPlan {
  private bag: ZombieKind[];
  private last: ZombieKind;

  /** `met`: whoever you already had, in a run that goes on. */
  constructor(
    private home: ZombieKind,
    private dice: () => number = Math.random,
    met: string[] = [],
  ) {
    this.last = home;
    this.bag = BOSS_ORDER.filter((k) => k !== home && !met.includes(k));
  }

  next(wave: number): ZombieKind {
    if (wave === FIRST_BOSS.wave) return (this.last = this.home);
    const fits = (k: ZombieKind) => k !== this.last && !(k === HARDEST && wave < hardestFrom(wave)) && !(k === this.home && wave < FIRST_BOSS.wave);
    // Everyone gets their turn before anyone comes back.
    if (!this.bag.some(fits)) this.bag = [...BOSS_ORDER];
    const open = this.bag.filter(fits);
    const kind = open[Math.floor(this.dice() * open.length)];
    this.bag.splice(this.bag.indexOf(kind), 1);
    return (this.last = kind);
  }
}
