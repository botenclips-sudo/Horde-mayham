/**
 * The back button of the phone, or a swipe from the edge of the screen, does what the game's own back button does.
 * Without this it leaves the game, also in the middle of a fight. On the title it still does, if you press it twice.
 *
 * There is no event for that button. What there is, is the page's history: a few steps are put on it ahead of time,
 * every press takes one off, and that can be seen. Browsers skip steps that nobody touched the screen for (or a page
 * could keep you there forever), so it is touches that fill them up again.
 */
const STEPS = 5;

/** How the address of a link into the game ends: a friend's challenge, a co-op room, a shortcut of the icon. */
export const LINK = /^#(c|join|go)=/;

const at = () => Number(history.state?.back) || 0;

/** `back` goes one step back, and says if there was one. `leaving`: there was none, and the next press leaves. */
export function phoneBack(back: () => boolean, leaving: () => void) {
  // On somebody else's page the history is theirs.
  if (window.top !== window) return;
  let was = at();
  const fill = () => {
    try {
      for (let i = at() + 1; i <= STEPS; i++) history.pushState({ back: i }, '');
      was = at();
    } catch {
      /* not allowed here: the button does what it always did */
    }
  };
  for (const e of ['pointerup', 'touchend', 'keydown']) window.addEventListener(e, fill, { capture: true, passive: true });
  window.addEventListener('popstate', () => {
    // Nobody went back: a link has come in while the game is open.
    if (LINK.test(location.hash)) return;
    const now = at();
    const pressed = now < was;
    was = now;
    if (!pressed || back()) return;
    leaving();
    was = 0;
    if (now) history.go(-now);
  });
}
