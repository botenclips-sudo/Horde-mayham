/**
 * Shot-up shell: craters with splintered plates and something wet inside, painted onto enemies as they get
 * hurt (art/swarm/wounds.py). The broken shell fits any color; the wet part is dyed in what that enemy bleeds.
 */
import woundsUrl from './assets/wounds.webp?url';
import { FIGHT, picture } from './load';

const CELL = 128;
const SHAPES = 8;

let ready = false;
const sheet = picture(woundsUrl, FIGHT, () => (ready = true));

/** What each kind bleeds. The rest bleeds red. */
const RED = '#d0141c';
const INSIDE: Record<string, string> = {
  juggernaut: '#ff8a1e',
  brood: '#ffb428',
  reaper: '#46e0c8',
  sludge: '#a4e01e',
  titan: '#4cc8ff',
  zero: '#ff2f9c',
  bloater: '#9ab81e',
  spitter: '#8fc424',
  sludger: '#8ab41e',
  bomber: '#ff7a1e',
  electric: '#ffd22e',
  wraith: '#58d8d0',
  icer: '#62ccff',
  roller: '#62ccff',
  psyker: '#c05aff',
  blob: '#4ac8a0',
  goldback: '#ffc02a',
};

export const insideOf = (kind: string) => INSIDE[kind] ?? RED;

/** What is inside these is hot enough to shine through the hole. */
const HOT = new Set(['juggernaut', 'brood', 'titan', 'zero', 'electric', 'psyker', 'goldback']);

const dyed = new Map<string, HTMLCanvasElement>();

/** The wet row in one color, with its shine left white. */
function wet(color: string): HTMLCanvasElement {
  let c = dyed.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = CELL * SHAPES;
  c.height = CELL;
  const x = c.getContext('2d')!;
  const row = (n: number) => x.drawImage(sheet, 0, CELL * n, c!.width, CELL, 0, 0, c!.width, CELL);
  row(1);
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, CELL);
  x.globalCompositeOperation = 'destination-in';
  row(1);
  x.globalCompositeOperation = 'source-over';
  row(2);
  dyed.set(color, c);
  return c;
}

/** False while the picture is still on its way: don't keep anything painted before that. */
export const woundsReady = () => ready;

/**
 * Breaks open whatever is drawn on `c`, only where it is solid. `spots` = [x, y, size] in pixels of `c`, the
 * best place first. Level 1 has a few; level 2 has the same ones, bigger, and all the others.
 */
export function paintWounds(c: HTMLCanvasElement, kind: string, seed: number, spots: number[][], level: number) {
  const x = c.getContext('2d')!;
  const inside = wet(insideOf(kind));
  const few = Math.max(1, Math.round(spots.length * 0.4));
  x.save();
  x.globalCompositeOperation = 'source-atop';
  spots.slice(0, level === 1 ? few : spots.length).forEach(([px, py, size], i) => {
    // Neighbours in the sheet differ most, so parts of one enemy never show the same hole twice in a row.
    const shape = (seed * 5 + i * 3) % SHAPES;
    const s = size * (level === 1 ? 0.85 : i < few ? 1.15 : 0.9);
    x.save();
    x.translate(px, py);
    x.rotate(seed * 1.7 + i * 2.4);
    x.drawImage(sheet, shape * CELL, 0, CELL, CELL, -s / 2, -s / 2, s, s);
    x.drawImage(inside, shape * CELL, 0, CELL, CELL, -s / 2, -s / 2, s, s);
    if (HOT.has(kind)) {
      x.globalCompositeOperation = 'lighter';
      x.globalAlpha = 0.8;
      x.drawImage(inside, shape * CELL, 0, CELL, CELL, -s / 2, -s / 2, s, s);
    }
    x.restore();
  });
  x.restore();
}
