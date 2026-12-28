/** HQ > Badges: your medals on a shelf, then the goals, the closest first, and what each medal was for. */
import './badgePage.css';
import { type BadgeDef, BADGES } from './achievements';
import { BADGE_DIAMONDS } from './diamonds';
import { esc } from './html';
import { meta } from './meta';

/** How far along a badge is: the number so far, and its share of the goal. */
export interface Reach {
  def: BadgeDef;
  n: number;
  frac: number;
}

const disc = (b: BadgeDef) => `<span class="rs-disc">${b.icon}</span>`;

/** Fills the tab. `near` = the badges you got somewhere on, closest first. */
export function renderBadges(body: HTMLElement, near: Reach[]) {
  const have = new Set(meta.data.badges);
  // The newest medal stands first.
  const mine = [...meta.data.badges].reverse().flatMap((id) => BADGES.filter((b) => b.id === id));
  const close = new Set(near.map((x) => x.def));
  const rest = BADGES.filter((b) => !have.has(b.id) && !close.has(b));

  const shelf = document.createElement('section');
  shelf.className = 'bg-shelf';
  shelf.innerHTML =
    `<div class="bg-count"><b>${mine.length}</b><span>of ${BADGES.length} badges</span><i><i style="width:${(mine.length / BADGES.length) * 100}%"></i></i></div>` +
    (mine.length
      ? `<div class="bg-medals">${mine.map((b) => `<span class="medal" title="${esc(b.name)}">${disc(b)}</span>`).join('')}</div>`
      : `<p>Your medals go up here. Each one pays 🧠 brains and ${BADGE_DIAMONDS} 💎.</p>`);
  body.append(shelf);

  const group = (title: string, cards: string[]) => {
    if (cards.length) body.insertAdjacentHTML('beforeend', `<h3 class="bg-h">${title}</h3><div class="badge-grid">${cards.join('')}</div>`);
  };
  group('To earn', [...near.map((x) => card(x.def, 'near', progress(x))), ...rest.map((b) => card(b, ''))]);
  group('Yours', mine.map((b) => card(b, 'got')));
}

function card(b: BadgeDef, state: 'near' | 'got' | '', more = ''): string {
  const got = state === 'got';
  return (
    `<div class="badge ${state}"><div class="${got ? 'medal' : 'plate'}">${disc(b)}${got ? '' : `<em>+${b.reward} 🧠</em>`}</div>` +
    `<div class="bt"><b>${esc(b.name)}</b><p>${esc(b.desc)}</p>${more}</div></div>`
  );
}

function progress({ def, n, frac }: Reach): string {
  const from = /^w\d/.test(def.id) ? 'Best' : def.id === 'runs25' || def.id === 'k10k' ? 'So far' : 'Last run';
  return `<i class="bg-bar"><i style="width:${Math.round(frac * 100)}%"></i></i><p>${from}: <b>${n.toLocaleString('en-US')}</b> of ${def.goal!.toLocaleString('en-US')}</p>`;
}
