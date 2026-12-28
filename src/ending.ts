/**
 * The end of the story: the morning after the last mission. It comes by itself once, when you have won that, and from
 * the mission list as often as you like. The picture is art/keyart/dawn.py, in two layers like the title.
 */
import './ending.css';
import bgUrl from './assets/dawn-bg.webp?url';
import heroUrl from './assets/dawn-hero.webp?url';
import jacketUrl from './assets/dawn-jacket.webp?url';
import { HALE, OKAFOR } from './campaign';
import { esc, numTiles } from './html';
import { kept } from './kept';
import { picture, SOON } from './load';
import { facePic, type Speech, speech, speakerOf, type Voice } from './radio';
import { justOpened } from './taps';
import { sceneOf } from './title';

/** Where the soldier's layer sits in the picture, from art/keyart/pack.py. */
const SOLDIER = [0.25, 0.08, 0.5, 1];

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

const pictures = [bgUrl, heroUrl, jacketUrl];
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
  void sceneOf(pictures, SOLDIER, o.tint).then((scene) => pic.replaceChildren(scene));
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
    next = end = () => {};
    o.say(null);
    o.done();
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
