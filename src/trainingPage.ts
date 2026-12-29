/** HQ > Training: what you keep forever. All nine on one screen, and a card is the button that buys its next step. */
import './training.css';
import url from './assets/training.webp?url';
import { gearPic } from './gearPage';
import { hudPicEl } from './hudArt';
import { esc } from './html';
import { LATER, picture, TITLE } from './load';
import { meta, TRAINING, trainingCost, type TrainingDef } from './meta';
import { PERK_LIGHT } from './perkAtlas';
import { perkPic, wantPerks } from './perkCards';
import { TRAINING_COLS, TRAINING_LIGHT } from './trainingAtlas';

const own = Object.keys(TRAINING_LIGHT);
picture(url, LATER, () => document.documentElement.style.setProperty('--training', `url("${url}")`));
const ownPic = (id: string) => `<span class="tr-own" style="background-position:${(own.indexOf(id) / (TRAINING_COLS - 1)) * 100}% 0"></span>`;

/** The picture of each training and the light it sits in. */
const LOOK: Record<string, () => [string, string]> = {
  hp: () => [perkPic('tough'), PERK_LIGHT.tough],
  dmg: () => [perkPic('hollow'), PERK_LIGHT.hollow],
  speed: () => [perkPic('sprint'), PERK_LIGHT.sprint],
  crit: () => [ownPic('target'), TRAINING_LIGHT.target],
  greed: () => [perkPic('greed'), PERK_LIGHT.greed],
  cash: () => [ownPic('piggy'), TRAINING_LIGHT.piggy],
  armor: () => [gearPic('vest'), '#8fb4c9'],
  nades: () => [hudPicEl('nade'), '#a3c46a'],
  revive: () => [ownPic('stim'), TRAINING_LIGHT.stim],
};

/** What the next step gives, such as "+30 → +40 max HP". */
function gain(t: TrainingDef, lv: number): string {
  const amount = /\+?\d+%?/;
  const next = esc(t.desc(lv + 1));
  const now = lv ? amount.exec(t.desc(lv))?.[0] : '';
  // The coin stays with its number.
  return next.replace(/\+?\d+%?( 🪙)?/, `${now ? `${now} → ` : ''}<em>$&</em>`);
}

/** The one that was just paid for: its new step lights up once. */
let bought = '';

/** Fills the tab. `paid` draws HQ again after a purchase. */
export function renderTraining(body: HTMLElement, paid: () => void) {
  picture(url, TITLE);
  wantPerks();
  const page = document.createElement('div');
  page.className = 'tr-page';
  for (const t of TRAINING) {
    const lv = meta.train(t.id);
    const max = lv >= t.max;
    const cost = trainingCost(t, lv);
    const [pic, light] = LOOK[t.id]();
    const el = document.createElement('button');
    el.className = `tr-card${max ? ' max' : ''}${bought === t.id ? ' new' : ''}`;
    el.style.setProperty('--c', light);
    el.dataset.again = t.id;
    el.disabled = max || meta.data.brains < cost;
    const pips = Array.from({ length: t.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}${bought === t.id && i === lv - 1 ? ' new' : ''}"></i>`).join('');
    el.innerHTML =
      `<span class="tr-pic">${pic}</span><span class="tr-what"><b>${esc(t.name)}</b><span class="tr-pips" role="img" aria-label="Level ${lv} of ${t.max}">${pips}</span>` +
      `<span class="tr-gain">${max ? esc(t.desc(lv)) : gain(t, lv)}</span></span><span class="tr-cost">${max ? 'MAX' : `🧠 ${cost}`}</span>`;
    el.addEventListener('click', () => {
      if (!meta.buyTraining(t.id)) return;
      bought = t.id;
      paid();
    });
    page.append(el);
  }
  bought = '';
  body.append(page);
}
