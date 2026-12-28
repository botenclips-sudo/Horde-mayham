/**
 * How far the notch, the round corners and the home bar of this phone reach into the page. The page is allowed to
 * draw there (viewport-fit=cover in index.html), but nothing you have to read or tap belongs there. In page pixels,
 * and always up to date: turning the phone around moves the notch to the other side without a "resize".
 */
export const safeArea = { left: 0, top: 0, right: 0, bottom: 0 };

/**
 * The widths up to which some menus are laid out for a narrow phone, as classes on the page: `upto-720` and so on.
 * A media query would count what the notch takes, and an iPhone 15 has only 734 of its 852 pixels to give.
 */
const NARROW = [620, 700, 720, 759, 780, 800];

function measure() {
  const room = innerWidth - safeArea.left - safeArea.right;
  for (const w of NARROW) document.documentElement.classList.toggle(`upto-${w}`, room <= w);
}

function watch(x: 'left' | 'right', y: 'top' | 'bottom') {
  const el = document.createElement('i');
  el.style.cssText = `position:fixed;left:0;top:0;width:env(safe-area-inset-${x},0px);height:env(safe-area-inset-${y},0px);visibility:hidden;pointer-events:none`;
  document.documentElement.append(el);
  const read = () => {
    safeArea[x] = el.offsetWidth;
    safeArea[y] = el.offsetHeight;
    measure();
  };
  read();
  new ResizeObserver(read).observe(el);
}
watch('left', 'top');
watch('right', 'bottom');
addEventListener('resize', measure);
