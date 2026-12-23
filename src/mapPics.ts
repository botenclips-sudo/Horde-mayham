/** Pictures of the maps, taken in the game itself (art/maps). The small ones share a sheet, the big ones load on demand. */
import sheetUrl from './assets/maps.webp?url';

/** In the order of the sheet, with a name short enough for a thumbnail. */
const NAMES: Record<string, string> = { lot: 'Lot', gas: 'Gas station', subway: 'Subway', graveyard: 'Graveyard', refinery: 'Refinery', outpost: 'Outpost', lab: 'Hive lab' };
const ORDER = Object.keys(NAMES);
const COLS = 4;
const BIG = import.meta.glob<string>('./assets/map-*.webp', { eager: true, query: '?url', import: 'default' });

document.documentElement.style.setProperty('--maps', `url("${sheetUrl}")`);

/** A thumbnail as HTML. The parent decides its size. */
export function mapPic(id: string) {
  const i = Math.max(0, ORDER.indexOf(id));
  return `<i class="map-pic" style="background-position:${((i % COLS) / (COLS - 1)) * 100}% ${Math.floor(i / COLS) * 100}%"></i>`;
}

export const mapNick = (id: string) => NAMES[id] ?? id;
export const mapPicture = (id: string) => BIG[`./assets/map-${id}.webp`] ?? BIG['./assets/map-lot.webp'];
