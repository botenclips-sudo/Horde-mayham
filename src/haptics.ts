// What the phone does in your hand. Each kind of event has its own pattern you can tell apart without looking:
// hits are a light tick, kills one firm knock, damage a heavy double thud that cuts through everything else.
import { settings } from './settings';

export type Buzz = 'hit' | 'kill' | 'bigKill' | 'blast' | 'burn' | 'hurt' | 'hurtBad' | 'grab' | 'down' | 'pickup' | 'reward' | 'streak' | 'boss';

interface Feel {
  /** Milliseconds on, off, on... */
  pattern: number[];
  /** A stronger event cuts off a weaker one; a weaker one waits. */
  rank: number;
  /** Quiet seconds before the same event can play again. */
  gap: number;
}

export const FEEL: Record<Buzz, Feel> = {
  hit: { pattern: [8], rank: 1, gap: 0.16 },
  kill: { pattern: [24], rank: 2, gap: 0.14 },
  bigKill: { pattern: [32, 30, 60], rank: 3, gap: 0.3 },
  pickup: { pattern: [15, 40, 15], rank: 3, gap: 0.3 },
  blast: { pattern: [75], rank: 4, gap: 0.35 },
  burn: { pattern: [18, 30, 18], rank: 4, gap: 0.3 },
  hurt: { pattern: [50, 35, 50], rank: 5, gap: 0.4 },
  hurtBad: { pattern: [90, 40, 90], rank: 6, gap: 0.4 },
  grab: { pattern: [25, 20, 25, 20, 80], rank: 6, gap: 0.5 },
  reward: { pattern: [25, 45, 25, 45, 60], rank: 7, gap: 0.3 },
  streak: { pattern: [35, 30, 35, 30, 90], rank: 7, gap: 0.3 },
  down: { pattern: [120, 60, 220], rank: 8, gap: 0.5 },
  boss: { pattern: [80, 50, 80, 50, 260], rank: 9, gap: 1 },
};

export class Haptics {
  /** Shakes the controller instead of the phone, while you play with one. */
  rumble: ((ms: number, power: number) => void) | null = null;
  private now = 0;
  private busyUntil = 0;
  private rank = 0;
  private last: Partial<Record<Buzz, number>> = {};
  /** Grows while you hold the trigger into a crowd, so the ticks thin out instead of numbing your hand. */
  private stream = 0;

  tick(dt: number) {
    this.now += dt;
    this.stream = Math.max(0, this.stream - dt * 1.5);
  }

  reset() {
    this.busyUntil = this.stream = 0;
    this.last = {};
  }

  play(kind: Buzz) {
    if (!settings.haptics) return;
    const f = FEEL[kind];
    const gap = f.gap + (f.rank <= 2 ? Math.min(0.3, this.stream * 0.05) : 0);
    if (this.now - (this.last[kind] ?? -9) < gap) return;
    if (this.now < this.busyUntil && f.rank <= this.rank) return;
    this.last[kind] = this.now;
    this.rank = f.rank;
    // A breath of silence after the strong ones, so ticks don't smear them.
    this.busyUntil = this.now + f.pattern.reduce((a, b) => a + b, 0) / 1000 + (f.rank >= 5 ? 0.12 : 0.03);
    if (f.rank <= 2) this.stream += 1;
    if (this.rumble) return this.rumble(f.pattern.reduce((a, b) => a + b, 0) * 1.4, f.rank / 9);
    try {
      navigator.vibrate?.(f.pattern);
    } catch {
      /* not supported */
    }
  }
}
