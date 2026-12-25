/**
 * Co-op: the host runs a surprise, its friends only show it. Many times a second they get what it remembers about
 * itself, with the enemies it is about by their number, and draw it with the same code.
 */
import type { Beast, EventKind, Field, WaveEvent } from './event';
import { MAKE } from './kinds';

/** Somebody who is gone already. */
const NOBODY: Beast = { id: 0, x: 0, y: 0, def: { kind: 'walker' }, r: 0, hp: 0, maxHp: 1, dead: true, face: 0, abilityCd: 0 };

/** Host: everything about it that fits into a message. Lists of who did what are for the host alone. */
export function packEvent(E: WaveEvent): object {
  const pack = (v: unknown): unknown => {
    if (typeof v === 'number') return Math.round(v * 100) / 100;
    if (typeof v !== 'object' || v === null) return v;
    if (Array.isArray(v)) return v.map(pack);
    if (v instanceof Map || v instanceof Set) return undefined;
    if ('def' in v) return { beast: (v as Beast).id };
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, pack(x)]));
  };
  return Object.fromEntries(Object.entries(E).filter(([k]) => k !== 'f').map(([k, v]) => [k, pack(v)]));
}

/** Friend: the same event as a picture of it. `find`: who has this number. */
export function mirrorEvent(told: { kind: EventKind }, f: Field, was: WaveEvent | null, find: (id: number) => Beast | undefined): WaveEvent {
  const open = (v: unknown): unknown => {
    if (typeof v !== 'object' || v === null) return v;
    if (Array.isArray(v)) return v.map(open);
    if ('beast' in v) {
      const z = find(v.beast as number);
      if (z) z.role = told.kind;
      return z ?? NOBODY;
    }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, open(x)]));
  };
  // It never began here, so its constructor, which calls everybody in, must not run.
  const E = was?.kind === told.kind ? was : (Object.assign(Object.create(MAKE[told.kind].prototype), { f }) as WaveEvent);
  return Object.assign(E, open(told));
}
