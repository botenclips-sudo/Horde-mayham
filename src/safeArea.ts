/**
 * How much room there is.
 *
 * How far the notch, the round corners and the home bar of this phone reach into the page. The page is allowed to
 * draw there (viewport-fit=cover in index.html), but nothing you have to read or tap belongs there. In page pixels,
 * and always up to date: turning the phone around moves the notch to the other side without a "resize".
 */
export const safeArea = { left: 0, top: 0, right: 0, bottom: 0 };

/**
 * The widths up to which some menus are laid out for a narrow phone, as classes on the page: `upto-720` and so on.
 * A media query would count what the notch takes, and an iPhone 15 has only 734 of its 852 pixels to give.
 */
const NARROW = [700, 720, 759, 780, 800];

/**
 * The least room that menus and readouts are laid out for. Many phones have less: Chrome on Android zooms the page by
 * the phone's font size, so with large letters 800 x 360 are only 615 x 277, and until the game is in full screen the
 * browser's own bar takes a slice. There everything shrinks as one instead of running into each other.
 */
const LEAST = { w: 640, h: 360 };
/** 1, or less on a screen with less room than that. */
export let shrink = 1;

function measure() {
  const room = innerWidth - safeArea.left - safeArea.right;
  // The phone's keyboard may take half of the page. What is behind it stays as it is.
  if (!document.activeElement?.matches('input:not([type=range]), textarea')) shrink = Math.min(1, room / LEAST.w, innerHeight / LEAST.h);
  const { style, classList } = document.documentElement;
  if (shrink < 1) style.setProperty('--grow', String(shrink));
  else style.removeProperty('--grow');
  for (const w of NARROW) classList.toggle(`upto-${w}`, room / shrink <= w);
}

function watch(x: 'left' | 'right', y: 'top' | 'bottom') {
  const el = document.createElement('i');
  el.style.cssText = `position:fixed;left:0;top:0;width:env(safe-area-inset-${x},0px);height:env(safe-area-inset-${y},0px);visibility:hidden;pointer-events:none`;
  document.documentElement.append(el);
  const read = () => {
    safeArea[x] = el.offsetWidth;
    safeArea[y] = el.offsetHeight;
    const was = shrink;
    measure();
    if (shrink !== was) dispatchEvent(new Event('resize'));
  };
  read();
  new ResizeObserver(read).observe(el);
}
watch('left', 'top');
watch('right', 'bottom');
addEventListener('resize', measure);
// The size may have changed for good while the keyboard was open. By then it is gone.
addEventListener('focusout', () => setTimeout(() => dispatchEvent(new Event('resize')), 500));
