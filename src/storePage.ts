/** HQ > Shop: the fitting room, the Prism Laser and what you can stock up on, on one screen. Prices: diamonds.ts. */
import './storePage.css';
import { AD_DIAMONDS, BADGE_DIAMONDS, BRAIN_BUNDLE, DIAMOND_PRICE, LEVEL_DIAMONDS, REVIVE_TOKEN_MAX, SKINS, STASH_BONUS, XP_BOOST_RUNS } from './diamonds';
import { gearPic } from './gearPage';
import { esc } from './html';
import { meta } from './meta';

export interface StoreKit {
  /** The soldier in this jacket, or in the white one everybody starts with. */
  soldier: (color?: string) => HTMLElement;
  /** A color as it looks on the jacket. */
  light: (color?: string) => string;
  /** A button that does something and draws the page again; `cost` in diamonds. */
  button: (label: string, cost: number | null, act: () => void) => HTMLElement;
  /** Hands out the free diamonds. */
  gift: () => void;
  /** They cost an ad each, and so does a revive: only then tokens are worth something. */
  ads: boolean;
  adNote: string;
  /** The Prism Laser on display, and what it does to crowds and bosses. */
  prism: string;
  prismPower: string;
  openCrate: () => void;
  sound: (kind: 'ui' | 'perk' | 'buy' | 'levelup') => void;
  go: (tab: string) => void;
}

const WHITE = { id: '', name: 'Classic', price: 0 };
/** The jacket on the hanger you last touched; null = the one you wear. */
let trying: string | null = null;

/** Fills the tab. */
export function renderStorePage(body: HTMLElement, kit: StoreKit) {
  const page = document.createElement('div');
  page.className = 'st-page';
  page.append(fittingRoom(kit), prism(kit), supplies(kit));
  body.append(page);
}

/** Free diamonds: nobody should feel they have to pay. */
export function freeStrip(kit: StoreKit): HTMLElement {
  const el = document.createElement('div');
  el.className = 'st-free';
  el.innerHTML = '<h3>Free diamonds</h3>';
  const left = meta.adDiamondsLeft();
  const way = (pic: string, text: string, what: string, act: () => void, off = false) => {
    const b = document.createElement('button');
    b.className = 'st-way';
    b.innerHTML = `<i>${pic}</i><span>${text}</span><b>${what}</b>`;
    b.disabled = off;
    b.addEventListener('click', act);
    el.append(b);
    return b;
  };
  const gift = left ? `+${AD_DIAMONDS} 💎` : 'Tomorrow';
  if (kit.ads) way('📺', left ? `Ad, ${left} left` : 'All watched', `${gift}${kit.adNote ? ` <span class="test-tag">${esc(kit.adNote)}</span>` : ''}`, kit.gift, !left);
  else way('📦', left ? `Gift, ${left} left` : 'All taken', gift, kit.gift, !left).dataset.again = 'gift';
  way('📋', 'Daily mission', '4 to 12 💎', () => kit.go('missions'));
  way('🏅', 'New badge', `+${BADGE_DIAMONDS} 💎`, () => kit.go('badges'));
  way('⭐', 'Level up', `+${LEVEL_DIAMONDS} 💎`, () => kit.go('training'));
  return el;
}

/** The soldier in the jacket you tapped, before you buy it. */
function fittingRoom(kit: StoreKit): HTMLElement {
  const d = meta.data;
  const el = document.createElement('section');
  el.className = 'st-fit';
  const jackets = [WHITE, ...SKINS];
  const color = (id: string) => SKINS.find((s) => s.id === id)?.colors;
  const owned = (id: string) => !id || d.skins.includes(id);
  const draw = () => {
    const on = jackets.find((j) => j.id === (trying ?? d.skin)) ?? WHITE;
    const worn = on.id === d.skin;
    el.style.setProperty('--c', color(on.id)?.[2] ?? '#9fc4d8');
    el.innerHTML = `<div class="st-who"><i>Jacket</i><b>${esc(on.name)}</b></div><div class="st-rack"></div>`;
    el.prepend(kit.soldier(color(on.id)?.[0]));
    const rack = el.querySelector('.st-rack')!;
    for (const j of jackets) {
      const b = document.createElement('button');
      b.className = `${j.id === on.id ? 'on' : ''}`;
      b.setAttribute('aria-label', j.name);
      b.setAttribute('aria-pressed', String(j.id === on.id));
      b.style.setProperty('--j', kit.light(color(j.id)?.[0]) || '#dfe8ec');
      b.innerHTML = `<i></i><span>${j.id === d.skin ? 'WORN' : owned(j.id) ? 'YOURS' : `💎 ${j.price}`}</span>`;
      b.addEventListener('click', () => {
        trying = j.id;
        draw();
      });
      rack.append(b);
    }
    if (worn) el.insertAdjacentHTML('beforeend', '<p class="st-worn">You wear it</p>');
    else if (owned(on.id)) el.append(kit.button('Wear it', null, () => (meta.wearSkin(on.id), (trying = null))));
    else
      el.append(
        kit.button('Buy', on.price, () => {
          if (!meta.buySkin(on.id)) return;
          kit.sound('perk');
          trying = null;
        }),
      );
  };
  draw();
  return el;
}

function prism(kit: StoreKit): HTMLElement {
  const el = document.createElement('section');
  el.className = 'st-prism';
  el.innerHTML = `<i>Only here</i>${kit.prism}<b>Prism Laser</b><span>Cuts through 10 in a line</span>${kit.prismPower}`;
  if (meta.data.unlocked.includes('prism')) el.append(kit.button('Yours: equip it', null, () => kit.go('armory')));
  else el.append(kit.button('Unlock', DIAMOND_PRICE.prism, () => meta.buyPrism() && kit.sound('levelup')));
  return el;
}

function supplies(kit: StoreKit): HTMLElement {
  const d = meta.data;
  const el = document.createElement('section');
  el.className = 'st-stock';
  const row = (pic: string, light: string, name: string, sub: string, cost: number | null, act: () => void, done = '') => {
    const r = document.createElement('div');
    r.className = 'st-row';
    r.style.setProperty('--c', light);
    r.innerHTML = `<div class="st-pic">${pic}</div><p><b>${name}</b><span>${sub}</span></p>`;
    if (cost === null) r.insertAdjacentHTML('beforeend', `<em>${done}</em>`);
    else r.append(kit.button('', cost, act));
    el.append(r);
  };
  row(gearPic('crate', 'elite'), '#8a5cff', 'Elite crate', 'Epic, 1 in 5 legendary', DIAMOND_PRICE.eliteCrate, kit.openCrate);
  row('🧠', '#ff5fa8', `${BRAIN_BUNDLE} brains`, 'For guns and training', DIAMOND_PRICE.brains, () => meta.buyBrains() && kit.sound('buy'));
  const full = d.reviveTokens >= REVIVE_TOKEN_MAX;
  if (kit.ads) row('👼', '#f0b429', 'Revive token', d.reviveTokens ? `You carry ${d.reviveTokens} of ${REVIVE_TOKEN_MAX}` : 'Gets you back up', full ? null : DIAMOND_PRICE.reviveToken, () => meta.buyReviveToken() && kit.sound('buy'), `${REVIVE_TOKEN_MAX} of ${REVIVE_TOKEN_MAX}`);
  row('⭐', '#ffcf3a', 'Double XP', d.xpBoost ? `${d.xpBoost} runs left` : `For your next ${XP_BOOST_RUNS} runs`, DIAMOND_PRICE.xpBoost, () => meta.buyXpBoost() && kit.sound('buy'));
  row('🎒', '#86a05a', 'Bigger stash', d.stash ? `It holds ${meta.gearMax()} pieces` : `+${STASH_BONUS} places, forever`, d.stash ? null : DIAMOND_PRICE.stash, () => meta.buyStash() && kit.sound('buy'), 'Yours');
  return el;
}
