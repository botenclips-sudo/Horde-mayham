/**
 * The two loading screens: the one before the title, and the deploy card before a run on a map whose
 * pictures aren't in yet or whose floor still has to be painted.
 */
import { bakeNow, openBakery } from './bakery';
import { chopperSheet } from './chopper';
import { loadingTip } from './deaths';
import { gunSheet } from './gunArt';
import { iconSheet } from './icons';
import { fetchAll, picture, RUN, share } from './load';
import { mapPicture } from './mapPics';
import { mapById } from './maps';
import { radioSheet } from './radio';
import { soldierSheets } from './soldier';
import { swarmOn, swarmPictures, wantSwarm } from './swarmArt';
import { titlePictures } from './title';
import { fireball } from './boom';
import { fireSheet } from './fire';
import { lightSheet } from './fx';
import { pictures } from './world/assets';
import { dressFor } from './world/places';

const FONTS = ['400 16px "Black Ops One"', '500 16px "Chakra Petch"', '600 16px "Chakra Petch"', '700 16px "Chakra Petch"', '400 16px "Share Tech Mono"'];
/** Who the first waves are made of. Everybody else arrives while you fight them. */
const FIRST = ['walker', 'runner', 'crawler', 'bloater'];
/** Nobody waits longer than this: whatever is missing pops in later, as plain art until then. */
const PATIENCE = 15000;

const $ = (id: string) => document.getElementById(id)!;
const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
/** After the page has really been drawn. (Hidden tabs draw nothing, so it doesn't wait forever.) */
const painted = () => Promise.race([new Promise<void>((ok) => requestAnimationFrame(() => setTimeout(ok))), wait(150)]);

const runPictures = (map: string) => [
  ...pictures(dressFor(mapById(map))?.art ?? []),
  ...soldierSheets,
  gunSheet,
  fireball,
  fireSheet,
  lightSheet,
  chopperSheet,
  ...(swarmOn() ? swarmPictures(FIRST) : []),
];

/**
 * Fills the bar while the title's pictures and the fonts come in, then uncovers the title. `sound` builds one more
 * piece of the sound, and says if there is more.
 */
export async function openTitle(sound: () => boolean) {
  const box = $('boot');
  const urls = [...titlePictures, iconSheet];
  // The page moved the bar to a third by itself while the code was loading.
  const bar = box.querySelector<HTMLElement>('.bt-bar i')!;
  await Promise.all([
    fetchAll(urls, PATIENCE, (s) => (bar.style.transform = `scaleX(${0.35 + s * 0.65})`)),
    Promise.race([Promise.all(FONTS.map((f) => document.fonts.load(f))), wait(4000)]),
  ]);
  await painted();
  uncover(box);
  void warmUp(sound);
}

/** The title stands still and nobody has tapped yet: gets ready what the tap on START needs. */
async function warmUp(sound: () => boolean) {
  await wait(700);
  while (sound()) await wait(50);
  openBakery();
}

/** The loading screen's logo moves to its place on the title, and the title puts itself together around it. */
function uncover(box: HTMLElement) {
  const logo = box.querySelector<HTMLElement>('.bt-logo')!;
  const home = document.querySelector<HTMLElement>('.tt-logo')!;
  const title = $('menu');
  const a = logo.getBoundingClientRect();
  const b = home.getBoundingClientRect();
  // Opened from an invite link, there is no title under it: the logo just fades.
  const end = b.width ? { transform: `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${b.width / a.width})` } : { opacity: 0 };
  box.classList.add('done');
  title.classList.add('arrive');
  home.style.visibility = 'hidden';
  logo.animate(end, { duration: 620, easing: 'cubic-bezier(0.6, 0, 0.15, 1)', fill: 'forwards' });
  setTimeout(() => {
    home.style.visibility = '';
    box.remove();
  }, 640);
  setTimeout(() => title.classList.remove('arrive'), 1500);
}

/** Starts loading what a run on this map needs, so the deploy card is short or not needed at all. */
export function prepare(map: string) {
  for (const u of runPictures(map)) picture(u, RUN);
  if (swarmOn()) FIRST.forEach(wantSwarm);
}

export interface Deployment {
  map: string;
  /** Small line above the map's name. */
  mode: string;
  /** A story mission: no tips about coins and waves. */
  mission?: boolean;
  /** Is this map's floor painted already? */
  built: boolean;
  /** Has it painted, behind the card (see bakery.ts). */
  build: () => void;
  /** Is there nothing left to paint? */
  done: () => boolean;
  /** Co-op: nobody starts before the others are here. `ready` says that this phone is, `missing` who isn't yet. */
  squad?: { ready: () => void; missing: () => string };
  /** Starts the run. */
  go: () => void;
}

let busy = false;

/** Is the first loading screen still up? */
export const booting = () => !!document.getElementById('boot');

/** Starts a run: at once if its map is ready, otherwise behind a card with the map's picture. */
export async function deploy(d: Deployment) {
  if (busy) return;
  const urls = [...runPictures(d.map), ...(d.mission ? [radioSheet] : [])];
  if (d.built && share(urls) === 1 && !d.squad) return d.go();
  busy = true;
  const card = $('deploy');
  const bar = card.querySelector<HTMLElement>('.dp-bar i')!;
  const fill = (s: number) => (bar.style.transform = `scaleX(${s})`);
  card.querySelector<HTMLElement>('.dp-pic')!.style.backgroundImage = `url("${mapPicture(d.map)}")`;
  $('dp-mode').textContent = d.mode;
  $('dp-map').textContent = mapById(d.map).name;
  $('dp-tip').textContent = loadingTip(d.map, d.mission);
  fill(0);
  card.classList.remove('hidden', 'done');
  const since = performance.now();
  try {
    await fetchAll(urls, PATIENCE, (s) => fill(s * 0.8));
    await painted();
    d.build();
    fill(0.9);
    // Time well spent behind the card: whatever is made now can't stutter in the first fight. The floor has to be done.
    await bakeNow(1500, { done: d.done, limit: 9000 });
    fill(1);
    // Long enough to read the name, and for the bar to be seen full.
    await wait(Math.max(200, 1100 - (performance.now() - since)));
    d.squad?.ready();
    for (let who; (who = d.squad?.missing()); await wait(100)) $('dp-tip').textContent = who;
    d.go();
  } finally {
    busy = false;
    card.classList.add('done');
    setTimeout(() => busy || card.classList.add('hidden'), 450);
  }
}
