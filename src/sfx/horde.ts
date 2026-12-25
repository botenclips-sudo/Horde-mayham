// How the enemies sound: deeper the bigger they are, every boss with a throat of its own, and a horde that is heard
// before it is there.
import type { ZombieKind } from '../data';

/** How high something of this size sounds, next to a walker. */
export const bySize = (r: number) => Math.min(1.2, Math.max(0.62, (15 / r) ** 0.45));

const THROAT: Partial<Record<ZombieKind, number>> = { boss: 0.95, brood: 1.14, juggernaut: 0.88, reaper: 1.2, sludge: 0.82, titan: 0.76, zero: 1.05 };
export const throatOf = (boss: ZombieKind) => THROAT[boss] ?? 1;

/** Nobody further away than this is heard. */
const EARSHOT = 640;

/** Between their attacks the enemies growl: one of those around you now and then, more often the more there are. */
export class Murmur {
  private wait = 1.5;

  /** Who growls now, if anyone. */
  tick<Z extends { x: number; y: number }>(dt: number, crowd: readonly Z[], from: { x: number; y: number }, awake: (z: Z) => boolean): Z | undefined {
    this.wait -= dt;
    if (this.wait > 0) return undefined;
    const near = crowd.filter((z) => Math.hypot(z.x - from.x, z.y - from.y) < EARSHOT && awake(z));
    this.wait = near.length ? (0.7 + Math.random() * 0.6) * Math.max(0.3, 2.4 / Math.sqrt(near.length)) : 0.4;
    return near[Math.floor(Math.random() * near.length)];
  }
}
