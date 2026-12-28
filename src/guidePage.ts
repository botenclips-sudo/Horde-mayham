/** HQ > Guide: everybody you have met, one of them up close, and what hunting that kind has brought you (guide.ts). */
import './guidePage.css';
import { FIRST_WAVE } from './casts';
import { BOSS_KINDS, ZOMBIES, type ZombieKind } from './data';
import { deathCause } from './deaths';
import { foePic, foeTile } from './foes';
import { edgeText, FOES, goalsOf, guide, KINDS, payOf, ROMAN } from './guide';
import { esc } from './html';
import { MAPS } from './maps';
import { meta } from './meta';

/** The light each of them stands in. */
// prettier-ignore
const LIGHT: Partial<Record<ZombieKind, string>> = {
  walker: '#a868d8', runner: '#e8963c', bloater: '#9ac83a', mimic: '#8fae5a', tank: '#86a0b8', shield: '#d0924a', leaper: '#f0603a', webber: '#6f8ae8',
  spitter: '#e04a90', bomber: '#f0703a', roller: '#5f92d8', screamer: '#ff5a80', crawler: '#e8582e', dog: '#d8823a', necro: '#3ad89a', soldier: '#a0b44a',
  electric: '#4aa8ff', burrower: '#e09a3a', medic: '#5ae88a', wraith: '#a8a0ff', sludger: '#9ae83a', icer: '#8fd0ff', parasite: '#ff5a50', mutant: '#ff4a3a',
  blob: '#3ad8b0', psyker: '#c05aff', boss: '#c065ff', brood: '#e8a03a', juggernaut: '#ff7a3a', reaper: '#e05a8a', sludge: '#b0e83a', titan: '#7fc4ff', zero: '#ff3ad0',
};

let picked: ZombieKind = KINDS[0];
let asked: ZombieKind | null = null;
/** The page opens on this one next time. */
export const lookUp = (kind: ZombieKind) => (asked = kind);

const most = (of: (k: ZombieKind) => number, boss: boolean) => Math.max(...KINDS.filter((k) => BOSS_KINDS.has(k) === boss).map(of));
/** What bursts does its damage that way. */
const bite = (k: ZombieKind) => ZOMBIES[k].damage || (k === 'bomber' ? 24 : 18);
/** Next to the most there is, small and big ones apart. Roots, or the weakest would have no bar at all. */
const TRAITS: [string, (k: ZombieKind) => number][] = [
  ['Health', (k) => Math.sqrt(ZOMBIES[k].hp)],
  ['Speed', (k) => ZOMBIES[k].speed],
  ['Damage', bite],
];

/** Where and when you meet them. */
function where(k: ZombieKind): string {
  if (BOSS_KINDS.has(k)) {
    const map = MAPS.find((m) => m.boss === k);
    return map ? `Boss, lives here: ${map.name}` : 'Boss';
  }
  const early = MAPS.find((m) => m.natives?.[k]);
  return `From wave ${FIRST_WAVE[k] ?? 1}${early ? ` (${early.name}: ${early.natives![k]})` : ''}`;
}

export function renderGuide(body: HTMLElement, tapped: () => void) {
  const known = (k: ZombieKind) => guide.met(k, meta.data);
  const news = guide.read();
  picked = asked ?? news[0] ?? picked;
  asked = null;
  const page = document.createElement('section');
  page.className = 'gd';
  const one = document.createElement('div');
  one.className = 'gd-one';
  const all = document.createElement('div');
  all.className = 'gd-all';
  const met = KINDS.filter(known).length;
  all.innerHTML = `<p class="gd-sum"><b>${met}</b> of ${KINDS.length} known. Hunt a kind to earn 🧠 and hit it harder.</p>`;
  const grid = document.createElement('div');
  grid.className = 'gd-grid';
  for (const k of KINDS) {
    const b = document.createElement('button');
    const rank = guide.rank(k);
    b.className = `gd-tile${known(k) ? '' : ' dark'}${rank === 3 ? ' full' : ''}`;
    b.dataset.kind = k;
    b.setAttribute('aria-label', known(k) ? FOES[k]![0] : 'Not known yet');
    b.append(known(k) ? foeTile(k) : (foePic(k) ?? ''));
    b.insertAdjacentHTML('beforeend', `${known(k) ? `<span class="gd-pips">${[1, 2, 3].map((r) => `<i class="${r <= rank ? 'on' : ''}"></i>`).join('')}</span>` : ''}${news.includes(k) ? '<em>NEW</em>' : ''}`);
    b.addEventListener('click', () => {
      tapped();
      picked = k;
      show();
    });
    grid.append(b);
  }
  all.append(grid);
  page.append(one, all);
  body.append(page);

  const show = () => {
    const k = picked;
    for (const b of grid.children as Iterable<HTMLElement> & HTMLCollection) {
      const on = b.dataset.kind === k;
      b.classList.toggle('on', on);
      if (on) b.querySelector('em')?.remove();
    }
    one.style.setProperty('--c', LIGHT[k]!);
    one.classList.toggle('dark', !known(k));
    one.replaceChildren(portrait(k), ...(known(k) ? [facts(k), foot(k)] : [unknown(k)]));
  };
  show();
  grid.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
}

function portrait(k: ZombieKind): HTMLElement {
  const el = document.createElement('div');
  el.className = 'gd-pic';
  el.append(foePic(k) ?? '');
  return el;
}

function facts(k: ZombieKind): HTMLElement {
  const el = document.createElement('div');
  el.className = 'gd-text';
  const [name, does] = FOES[k]!;
  el.innerHTML = `<small>${esc(where(k))}</small><h3>${esc(name)}</h3><p>${esc(does)}</p><p class="gd-beat">${esc(deathCause(k)?.tip ?? '')}</p>`;
  return el;
}

/** How strong they are, and how far along you are with them. */
function foot(k: ZombieKind): HTMLElement {
  const el = document.createElement('div');
  el.className = 'gd-foot';
  const boss = BOSS_KINDS.has(k);
  const goals = goalsOf(k);
  const n = guide.killed(k);
  const rank = guide.rank(k);
  const from = rank ? goals[rank - 1] : 0;
  const next = goals[rank];
  el.innerHTML =
    `<div class="gd-traits">${TRAITS.map(([label, of]) => `<span>${label}<i><i style="width:${Math.round((of(k) / most(of, boss)) * 100)}%"></i></i></span>`).join('')}</div>` +
    `<div class="gd-hunt"><div class="gd-ranks">${[1, 2, 3].map((r) => `<i class="${r <= rank ? 'on' : ''}">${ROMAN[r]}</i>`).join('')}</div>` +
    `<div class="gd-kills"><span><b>${n.toLocaleString('en-US')}</b> killed</span>${rank ? `<span class="gd-edge">${edgeText(rank)}</span>` : ''}</div>` +
    `<i class="gd-bar"><i style="width:${next ? Math.max(2, ((n - from) / (next - from)) * 100) : 100}%"></i></i>` +
    `<p>${next ? `<b>${(next - n).toLocaleString('en-US')} more</b> for rank ${ROMAN[rank + 1]}: +${payOf(k, rank + 1)} 🧠, ${edgeText(rank + 1)}` : 'You know everything there is to know about them.'}</p></div>`;
  return el;
}

function unknown(k: ZombieKind): HTMLElement {
  const el = document.createElement('div');
  el.className = 'gd-text';
  el.innerHTML = `<small>${esc(where(k))}</small><h3>???</h3><p>Nobody has told you about this one yet. Kill it, and you know more.</p>`;
  return el;
}
