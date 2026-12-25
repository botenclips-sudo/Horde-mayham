/**
 * Putting the game on the home screen: there it starts full screen, without the browser around it, and without internet
 * too. Android offers it through an event, on an iPhone the player has to do it by hand.
 */
interface Offer extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const KEY = 'horde-install';
let offer: Offer | null = null;
let changed = () => {};

// Asked right at the start: later the game may be full screen in a browser too.
const installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true;
/** iPads say they are a Mac, but a Mac has no touch screen. */
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // No bar over the game: it asks at a better moment.
  offer = e as Offer;
  changed();
});
window.addEventListener('appinstalled', () => {
  offer = null;
  changed();
});

/** 'ask' = askToInstall() works; 'hand' = only through the browser's own menu; null = there already, or not possible. */
export const canInstall = (): 'ask' | 'hand' | null => (offer ? 'ask' : apple && !installed && window === window.top ? 'hand' : null);

/** Whether the title may bring it up: not again after a no. */
export function mayOffer(): boolean {
  try {
    return !!offer && !localStorage.getItem(KEY);
  } catch {
    return false;
  }
}

export function onInstallChange(f: () => void) {
  changed = f;
}

/** The phone asks. True = it is on the home screen now. */
export async function askToInstall(): Promise<boolean> {
  const o = offer;
  if (!o) return false;
  offer = null; // It can only be used once; the browser sends a new one when it feels like it.
  await o.prompt();
  const yes = (await o.userChoice).outcome === 'accepted';
  try {
    if (!yes) localStorage.setItem(KEY, 'no');
  } catch {
    /* storage blocked */
  }
  changed();
  return yes;
}
