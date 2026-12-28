/**
 * Taps like somebody who has seen what is there. The game takes no taps on what has only just come up (src/taps.ts,
 * checked by tests/taps.mjs), and a fast machine is quicker than eyes are.
 */
export async function tap(page, button) {
  await page.waitForSelector(button);
  await page.waitForTimeout(450);
  await page.click(button);
}
