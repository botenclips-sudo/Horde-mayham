/**
 * Taps like somebody who has seen what is there. The game takes no taps on what has only just come up (src/taps.ts,
 * checked by tests/taps.mjs), and a fast machine is quicker than eyes are.
 */
export async function tap(page, button) {
  await page.waitForSelector(button);
  await page.waitForTimeout(450);
  await page.click(button);
}

/**
 * Stops the game's own clock, so that time only moves when a test steps it: on a slow machine whole seconds of fighting
 * go by between two lines of a test. `false` lets it run again.
 */
export const hold = (page, on = true) =>
  page.evaluate((on) => {
    if (on && !window.heldFrames) {
      const raf = window.requestAnimationFrame;
      const held = (window.heldFrames = { raf, wait: [] });
      window.requestAnimationFrame = (f) => held.wait.push(f);
    } else if (!on && window.heldFrames) {
      const { raf, wait } = window.heldFrames;
      window.heldFrames = null;
      window.requestAnimationFrame = raf;
      for (const f of wait) raf(f);
    }
  }, on);
