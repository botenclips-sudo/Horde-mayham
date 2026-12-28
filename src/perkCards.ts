/**
 * The level-up cards: a lit 3D object per perk (art/perks), what it does, and what it can turn into.
 */
import './perkCards.css';
import url from './assets/perks.webp?url';
import { type PerkDef, PERKS } from './data';
import { PERK_FLIGHT } from './game';
import { picture, SOON, TITLE } from './load';
import { PERK_COLS, PERK_LIGHT, PERK_ROWS } from './perkAtlas';
import { TOO_SOON } from './taps';

const ids = Object.keys(PERK_LIGHT);
let ready = false;
picture(url, SOON, () => {
  document.documentElement.style.setProperty('--perks', `url("${url}")`);
  ready = true;
  for (const el of document.querySelectorAll<HTMLElement>('.pk-icon')) el.outerHTML = perkPic(el.dataset.perk!);
});

/** Perks are on the screen: their pictures can't wait any longer. */
export const wantPerks = () => void picture(url, TITLE);

/** A perk's picture (its small icon until the big ones are in). */
export function perkPic(id: string): string {
  const i = ids.indexOf(id);
  if (!ready || i < 0) return `<span class="pk-icon" data-perk="${id}">${PERKS.find((p) => p.id === id)?.icon ?? ''}</span>`;
  return `<span class="pk-pic" style="background-position:${((i % PERK_COLS) / (PERK_COLS - 1)) * 100}% ${(Math.floor(i / PERK_COLS) / (PERK_ROWS - 1)) * 100}%"></span>`;
}

export interface PerkOffer {
  perk: PerkDef;
  /** How many of it you have already, and how many more this card is worth. */
  have: number;
  adds: number;
  /** What it does for the gun you hold. */
  text: string;
  /** The evolution it leads to, or what it was made of (HTML). */
  hint: string;
}

let dealt = 0;
/** Taps this soon after the cards came up were meant for the fight, or for the cards before. */
export const justDealt = () => performance.now() - dealt < TOO_SOON;

type Point = { x: number; y: number };

/**
 * Deals the cards into `wrap`. The chosen one goes to `pick` and flies to where `hero` says the soldier is,
 * or fades on the spot if that says null.
 */
export function dealPerks(wrap: HTMLElement, offers: PerkOffer[], hero: () => Point | null, pick: (p: PerkDef) => void) {
  dealt = performance.now();
  wantPerks();
  wrap.replaceChildren(
    ...offers.map(({ perk, have, adds, text, hint }, i) => {
      const evo = perk.rarity === 'evolution';
      const card = document.createElement('button');
      card.className = `card pk ${perk.rarity}`;
      card.style.setProperty('--c', PERK_LIGHT[perk.id] ?? '#c9d6de');
      card.style.setProperty('--i', String(i));
      const level = evo ? '' : have ? `LV ${have} ▸ ${have + adds}` : adds > 1 ? `NEW · LV ${adds}` : 'NEW';
      const pips = Array.from({ length: perk.max }, (_, n) => `<i class="${n < have || evo ? 'on' : n < have + adds ? 'next' : ''}"></i>`).join('');
      card.innerHTML =
        `<span class="pk-art">${perkPic(perk.id)}</span>` +
        `<span class="pk-top"><span class="rarity">${perk.rarity}</span>${level ? `<span class="pk-level${have ? '' : ' new'}">${level}</span>` : ''}</span>` +
        `<span class="name">${perk.name}</span><span class="pk-pips">${pips}</span>` +
        `<span class="desc">${text.replace(/[+-]?\d+(\.\d+)?(%|x\b)?/g, '<b>$&</b>')}</span>` +
        `<span class="evo-hint">${hint}</span><kbd>${i + 1}</kbd>`;
      card.addEventListener('click', (e) => {
        if ((e.isTrusted || e.detail) && justDealt()) return;
        flyOff(card, hero());
        pick(perk);
      });
      return card;
    }),
  );
}

/** On a keyboard, 1, 2 and 3 pick a card. */
export function perkKey(key: string) {
  if (!justDealt()) document.querySelectorAll<HTMLElement>('#perk-cards .card')[Number(key) - 1]?.click();
}

/** The chosen card flares up and shrinks into the soldier while the fight is already going again. */
function flyOff(card: HTMLElement, to: Point | null) {
  // Big screens blow the menus up (--grow), and browsers disagree on whether a box on the page counts that.
  const grow = Number(getComputedStyle(card).getPropertyValue('--grow')) || 1;
  const box = card.getBoundingClientRect();
  const k = box.width / card.offsetWidth;
  const r = { left: box.left / k, top: box.top / k, width: box.width / k, height: box.height / k };
  const rows = `${card.querySelector<HTMLElement>('.name')!.offsetTop - 3}px repeat(4, auto)`;
  const ghost = card.cloneNode(true) as HTMLElement;
  ghost.classList.add('pk-ghost');
  Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, gridTemplateRows: rows });
  document.body.append(ghost);
  const end = to
    ? { transform: `translate(${to.x / grow - r.left - r.width / 2}px, ${to.y / grow - r.top - r.height / 2}px) scale(0.1)`, opacity: 0.35 }
    : { transform: 'scale(1.2)', opacity: 0 };
  const flight = ghost.animate(
    [
      { transform: 'none', filter: 'brightness(1)' },
      { transform: 'scale(1.05)', filter: 'brightness(1.7)', opacity: 0.9, offset: 0.2 },
      { ...end, filter: 'brightness(2.4)' },
    ],
    { duration: PERK_FLIGHT * 1000, easing: 'cubic-bezier(0.35, 0, 0.8, 0.7)' },
  );
  flight.onfinish = () => ghost.remove();
}
