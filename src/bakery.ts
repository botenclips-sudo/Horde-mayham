/**
 * Makes pictures before they are needed.
 *
 * Zombies, boss parts and soldiers are cut from their sheets, outlined and tinted in the browser. One
 * picture takes a few milliseconds on a phone and a new kind of zombie needs dozens: made when it walks in,
 * that is a stutter in the middle of a fight. So they are made ahead: behind loading screens, in menus and
 * pauses, and in the idle moments between frames.
 */

/** Makes one picture per step. */
export type Recipe = Generator<unknown, void>;

/** First what is seen all the time, then the rest: hit flashes and wounds. */
const lines: [Recipe[], Recipe[]] = [[], []];
const started = new Set<string>();
/** Closed until the title is on screen: nothing may hold that up. */
let open = false;
let asked = false;
/** How long one picture takes on this phone, in ms: jumps up at once, comes down slowly. */
let cost = 4;
/** The share of that time that has to be free. Drops while nothing fits, so a busy phone still gets on with it. */
let picky = 1.3;

const todo = () => lines[0].length + lines[1].length > 0;

function step() {
  const t = performance.now();
  const line = lines[0].length ? lines[0] : lines[1];
  if (line[0].next().done) line.shift();
  const took = performance.now() - t;
  cost = took > cost ? took : cost * 0.95 + took * 0.05;
}

/** Works through the lines only while the browser has time to spare. A phone that has none makes them when they are drawn. */
function idle(left: () => number) {
  asked = false;
  picky = Math.max(0.35, picky * 0.985);
  while (todo() && left() > Math.min(30, cost * picky)) {
    step();
    picky = 1.3;
  }
  ask();
}

function ask() {
  if (asked || !open || !todo()) return;
  asked = true;
  if ('requestIdleCallback' in window) requestIdleCallback((d) => idle(() => d.timeRemaining()));
  else setTimeout(() => idle(() => 8), 80);
}

/** Puts a set of pictures in line, once per `key`. With `second` it waits until every first set is done. */
export function bake(key: string, recipe: () => Recipe, second = false) {
  if (started.has(key)) return;
  started.add(key);
  lines[second ? 1 : 0].push(recipe());
  ask();
}

/** Forgets that a set was made, because its pictures were thrown away. */
export function unbake(key: string) {
  started.delete(key);
}

/** The title is up: work may start. */
export function openBakery() {
  open = true;
  ask();
}

/** Nobody is fighting (a menu, a pause, the breather): takes `ms` out of this frame. */
export function spare(ms: number) {
  if (!open) return;
  const end = performance.now() + ms;
  while (todo() && performance.now() < end) step();
}

/** Behind a loading screen: works at full speed, but never longer than `limit` ms. */
export async function bakeNow(limit: number) {
  const end = performance.now() + limit;
  while (todo() && performance.now() < end) {
    // In slices, so the loading bar keeps moving.
    spare(12);
    await new Promise((ok) => setTimeout(ok));
  }
}
