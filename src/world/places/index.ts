import type { MapDef } from '../../maps';
import type { Dress } from '../dress';
import { gas } from './gas';
import { graveyard } from './graveyard';
import { lab } from './lab';
import { lot } from './lot';
import { outpost } from './outpost';
import { refinery } from './refinery';
import { subway } from './subway';

const DRESS: Record<string, Dress> = { lot, gas, subway, graveyard, refinery, outpost, lab };

/** The HD look of a map. A map without one keeps the old painted floor. */
export const dressFor = (map: MapDef): Dress | undefined => DRESS[map.id];
