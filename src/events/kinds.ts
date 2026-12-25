/** The surprises there are. */
import { Bounty } from './bounty';
import { Blackout } from './dark';
import type { EventKind, Field, WaveEvent } from './event';
import { GoldRush } from './gold';
import { Nest } from './nest';
import { Stampede } from './stampede';
import { SupplyDrop } from './supply';

export const MAKE: Record<EventKind, new (f: Field) => WaveEvent> = {
  gold: GoldRush,
  supply: SupplyDrop,
  nest: Nest,
  dark: Blackout,
  stampede: Stampede,
  bounty: Bounty,
};
