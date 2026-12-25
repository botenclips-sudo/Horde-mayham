/**
 * Fingers are faster than eyes. A button can come up under one that is already on its way: because a screen opens over
 * the fight, or because the first half of a double tap has changed what is there. Such a tap must not do what nobody
 * has read yet, like scrapping the next piece of gear, buying the next gun or spending diamonds on a revive.
 */

/** In ms. The second half of a double tap comes within 300, and it takes about as long to see that something is new. */
export const TOO_SOON = 400;
/** Two taps this close to each other were meant for the same thing. In page pixels: about one button. */
const SAME_PLACE = 48;

let opened = -1e9;
/** Something with buttons comes up over the fight, on its own. */
export const opens = () => void (opened = performance.now());
export const justOpened = () => performance.now() - opened < TOO_SOON;

let last = { at: -1e9, x: 0, y: 0, on: null as Element | null, again: '' as string | undefined };

/**
 * Was this press meant for the button that is there now? What you may tap as fast as you like, although it is drawn
 * again each time, has the same `data-again` before and after: the next step of an upgrade, one more grenade.
 */
export function meant(on: HTMLElement, at: number, x: number, y: number) {
  if (at - opened < TOO_SOON) return false;
  const { again } = on.dataset;
  const quick = at - last.at < TOO_SOON && Math.hypot(x - last.x, y - last.y) < SAME_PLACE;
  if (quick && on !== last.on && !(again && again === last.again)) return false;
  last = { at, x, y, on, again };
  return true;
}

/** Keeps taps that were not meant for them from all buttons. A click from a key or from the game itself has no `detail`. */
export function guardTaps() {
  document.addEventListener(
    'click',
    (e) => {
      const on = e.detail ? (e.target as Element).closest('button') : null;
      if (!on || meant(on, e.timeStamp, e.clientX, e.clientY)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
}
