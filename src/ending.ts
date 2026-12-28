/**
 * The end of the story: the morning after the last mission. It comes by itself once, when you have won that, and from
 * the mission list as often as you like. The picture is art/keyart/dawn.py, in two layers like the title.
 */
import './ending.css';
import airUrl from './assets/dawn-air.webp?url';
import bgUrl from './assets/dawn-bg.webp?url';
import heroUrl from './assets/dawn-hero.webp?url';
import jacketUrl from './assets/dawn-jacket.webp?url';
import smallUrl from './assets/dawn-small.webp?url';
import { HALE, OKAFOR } from './campaign';
import { esc, numTiles } from './html';
import { kept } from './kept';
import { picture, release, SOON } from './load';
import { facePic, type Speech, speech, speakerOf, type Voice } from './radio';
import { justOpened } from './taps';
import { sceneOf } from './title';

/** Where the soldier and the helicopter sit in the picture (left, top, right, bottom), from art/keyart/pack.py. */
const SOLDIER = [0.2485, 0.08, 0.5095, 1];
const HELICOPTER = [0.5265, 0.08, 0.9165, 0.40222];

const LINES: [who: string, text: string][] = [
  [OKAFOR, 'The cure works. The first vials are on their way to every city that still answers.'],
  [HALE, 'The horde out there did not get the memo, so there is work left. But not today.'],
  [HALE, 'Today you get coffee, Sweeper. I might even make it myself.'],
];
/** How long a line stays after its last word (seconds). */
const REST = 1.5;

let seen = false;
const keep = kept('horde-ending', (v) => (seen = v === 1));
/** The last mission is won and you have not seen it yet. */
export const endingDue = () => !seen;

/** The build that is a single file has no room for layers. */
const pictures = __PWA__ ? [bgUrl, heroUrl, jacketUrl, airUrl] : [smallUrl];
/** Nobody needs these pictures before the last mission. */
export const wantEnding = () => pictures.forEach((u) => picture(u, SOON));

export interface Show {
  /** The color of your jacket. */
  tint: string;
  /** What you have done, for the last picture: symbol, number, what it is. */
  facts: [string, string | number, string][];
  /** What is still open. */
  more: string;
  say(who: Voice | null, said?: Speech): void;
  /** You have seen it, or had enough. */
  done(): void;
}

const root = document.getElementById('ending')!;
const box = root.querySelector<HTMLElement>('.en-box')!;
const pic = root.querySelector<HTMLElement>('.en-pic')!;

let since = 0;
/** Whether it hides the whole game: from the moment its picture has faded in. */
export const endingCovers = () => !root.classList.contains('hidden') && performance.now() - since > 1300;

/** The helicopter hangs there with its rotor turning, and the dust in its wind catches the light. */
function air() {
  if (!__PWA__) return [];
  const sky = document.createElement('div');
  sky.className = 'en-sky';
  const [l, t, r, b] = HELICOPTER;
  sky.innerHTML = `<div class="en-air" style="left:${l * 100}%;top:${t * 100}%;width:${(r - l) * 100}%;height:${(b - t) * 100}%"><img src="${airUrl}" alt=""><i></i></div>`;
  for (let i = 0; i < 16; i++) {
    const p = document.createElement('i');
    p.className = 'en-dust';
    const size = 0.16 + Math.random() * 0.3;
    p.style.cssText = `left:${30 + Math.random() * 75}%;top:${38 + Math.random() * 50}%;width:${size}vw;height:${size}vw;--dy:${-3 - Math.random() * 9}vw;animation-duration:${7 + Math.random() * 7}s;animation-delay:${-Math.random() * 14}s`;
    sky.append(p);
  }
  return [sky];
}

let next = () => {};
let end = () => {};

/** To be called once the screen is up. */
export function playEnding(o: Show) {
  seen = true;
  keep(1);
  since = performance.now();
  pic.replaceChildren();
  box.replaceChildren();
  root.classList.remove('last');
  let gone = false;
  void sceneOf(pictures, SOLDIER, o.tint, air()).then((scene) => gone || pic.replaceChildren(scene));
  let at = -1;
  let timer = 0;
  const wait = (secs: number) => {
    clearTimeout(timer);
    timer = window.setTimeout(() => next(), secs * 1000);
  };
  next = () => {
    if (++at < LINES.length) wait(speech(LINES[at][1]).len + REST);
    else clearTimeout(timer);
    if (at < LINES.length) box.replaceChildren(told(...LINES[at], o.say));
    else if (at === LINES.length) {
      o.say(null);
      box.replaceChildren(theEnd(o));
      root.classList.add('last');
    }
  };
  end = () => {
    clearTimeout(timer);
    gone = true;
    next = end = () => {};
    o.say(null);
    o.done();
    // Nobody sees it any more: a phone has better things to do with that much memory.
    pic.replaceChildren();
    pictures.forEach(release);
  };
  wait(1.6);
}

/** Somebody talks: their face, and their words as they say them. */
function told(who: string, text: string, say: Show['say']) {
  const el = document.createElement('button');
  el.className = `en-say ${speakerOf(who)}`;
  const { words } = speech(text);
  el.innerHTML =
    `<b>${esc(who)}</b><p>${text
      .split(' ')
      .map((w, i) => `<i style="animation-delay:${words[i].toFixed(2)}s">${esc(w)}</i>`)
      .join(' ')}</p><span class="en-on" aria-hidden="true"></span>`;
  el.prepend(facePic(who, text, say, true));
  return el;
}

function theEnd({ facts, more }: Show) {
  const el = document.createElement('div');
  el.className = 'en-end';
  el.innerHTML = `<div class="en-title"><small>Operation Patient Zero</small><h2>The end</h2><p>${esc(more)}</p></div><div>${numTiles(facts)}<button class="big">CONTINUE ▶</button></div>`;
  el.querySelector('button')!.addEventListener('click', () => end());
  return el;
}

root.querySelector('.back-btn')!.addEventListener('click', () => end());
// A tap anywhere goes on to the next line. On the last picture only the button does something.
root.addEventListener('click', (e) => {
  if ((e.target as Element).closest('.topbar, .en-end') || justOpened()) return;
  next();
});
