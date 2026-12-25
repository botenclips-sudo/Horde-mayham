/** HQ > Gear: what you wear, the supply crate, your stash and all there is to find. And what happens when a crate opens. */
import './gear.css';
import url from './assets/gear.webp?url';
import { GEAR, gearDef, type GearDef, type GearItem, gearValue, RARITIES, RARITY_COLOR, SCRAP_VALUE, type Slot } from './gear';
import { GEAR_COLS, GEAR_LIGHT, GEAR_ROWS } from './gearAtlas';
import { esc } from './html';
import { LATER, picture, TITLE } from './load';
import { CRATE_COST, meta } from './meta';

const ids = Object.keys(GEAR_LIGHT);
picture(url, LATER, () => document.documentElement.style.setProperty('--gear', `url("${url}")`));

/** The picture of a piece of gear, or of the crate and its parts. */
export function gearPic(id: string, cls = ''): string {
  const i = ids.indexOf(id);
  const at = (n: number, of: number) => `${(n / (of - 1)) * 100}%`;
  return `<span class="gr-pic ${cls}" style="background-position:${at(i % GEAR_COLS, GEAR_COLS)} ${at(Math.floor(i / GEAR_COLS), GEAR_ROWS)}"></span>`;
}

const SLOTS: Slot[] = ['armor', 'trinket'];
/** The shape that waits in an empty slot. */
const SHAPE: Record<Slot, string> = { armor: 'vest', trinket: 'tooth' };
const gain = (it: GearItem) => gearDef(it.id)!.desc(gearValue(it));
const worn = (slot: Slot) => meta.data.gear.find((g) => g.uid === meta.data.equipped[slot]);

/** What it gives from its most common to its rarest, such as "Take 4 to 15% less damage". */
function range(g: GearDef): string {
  const low = /\d+/.exec(g.desc(g.values[0]))![0];
  return g.desc(g.values[3]).replace(/\d+/, `${low} to $&`);
}

type Button = (label: string, cost: number | null, act: () => void, cls?: string) => HTMLElement;

/** Fills the tab. `button` makes one that does something and then draws the page again. */
export function renderGear(body: HTMLElement, soldier: HTMLElement, button: Button, openCrate: () => void) {
  picture(url, TITLE);
  const page = document.createElement('div');
  page.className = 'gr-page';
  body.append(page);
  page.append(outfit(soldier, button), stash(button, openCrate));
}

function outfit(soldier: HTMLElement, button: Button): HTMLElement {
  const me = document.createElement('section');
  me.className = 'gr-me';
  me.append(soldier);
  for (const slot of SLOTS) {
    const it = worn(slot);
    const el = document.createElement('div');
    el.className = `gr-slot${it ? '' : ' none'}`;
    if (it) el.style.setProperty('--c', RARITY_COLOR[it.rarity]);
    el.innerHTML = it
      ? `${gearPic(it.id)}<div><i>${slot}</i><b>${esc(gearDef(it.id)!.name)}</b><span>${esc(gain(it))}</span></div>`
      : `${gearPic(SHAPE[slot])}<div><i>${slot}</i><b>Empty</b><span>Bosses and crates drop it</span></div>`;
    if (it) {
      const off = button('✕', null, () => meta.equipGear(it.uid), 'gr-off');
      off.setAttribute('aria-label', `Take off ${gearDef(it.id)!.name}`);
      el.append(off);
    }
    me.append(el);
  }
  return me;
}

function stash(button: Button, openCrate: () => void): HTMLElement {
  const d = meta.data;
  const el = document.createElement('section');
  el.className = 'gr-rest';
  const odds = meta.crateOdds();
  const full = d.gear.length >= meta.gearMax();
  const crate = document.createElement('div');
  crate.className = 'gr-crate';
  crate.innerHTML =
    `${gearPic('crate')}<div class="gr-odds"><b>Supply crate</b><span>${full ? 'Your stash is full. Scrap something first.' : 'One piece of gear. A higher best wave means better odds.'}</span>` +
    `<p>${RARITIES.map((r) => `<i style="--c:${RARITY_COLOR[r]};--n:${odds[r]}"><b>${Math.round(odds[r] * 100)}%</b> ${r}</i>`).join('')}</p></div>`;
  const open = button('Open', CRATE_COST, openCrate, 'gr-open');
  open.id = 'crate-open';
  if (full) (open as HTMLButtonElement).disabled = true;
  crate.append(open);
  el.append(crate);

  const spare = d.gear.filter((g) => !Object.values(d.equipped).includes(g.uid)).sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity));
  if (spare.length) {
    const head = title('Stash', `${d.gear.length} of ${meta.gearMax()} places`);
    const commons = meta.spareCommons();
    if (commons.length > 2) head.append(button(`Scrap ${commons.length} commons +${commons.length * SCRAP_VALUE.common} 🧠`, null, () => meta.scrapCommons()));
    el.append(head);
    const grid = document.createElement('div');
    grid.className = 'gr-stash';
    for (const it of spare) {
      const g = gearDef(it.id)!;
      const card = document.createElement('div');
      card.className = 'gr-item';
      card.style.setProperty('--c', RARITY_COLOR[it.rarity]);
      card.innerHTML = `${gearPic(it.id)}<div><i>${it.rarity} ${g.slot}</i><b>${esc(g.name)}</b><span>${esc(gain(it))}</span></div>`;
      const acts = document.createElement('p');
      acts.append(button('Wear', null, () => meta.equipGear(it.uid)), button(`Scrap +${SCRAP_VALUE[it.rarity]} 🧠`, null, () => meta.scrapGear(it.uid)));
      card.append(acts);
      grid.append(card);
    }
    el.append(grid);
  }

  el.append(title('What you can find', 'Common to legendary'));
  const all = document.createElement('div');
  all.className = 'gr-all';
  const have = new Set(d.gear.map((g) => g.id));
  all.innerHTML = GEAR.map((g) => `<div class="${have.has(g.id) ? 'got' : ''}">${gearPic(g.id)}<b>${esc(g.name)}</b><span>${esc(range(g))}</span></div>`).join('');
  el.append(all);
  return el;
}

function title(text: string, note: string): HTMLElement {
  const h = document.createElement('header');
  h.className = 'gr-title';
  h.innerHTML = `<b>${text}</b><span>${note}</span>`;
  return h;
}

// ------------------------------------------------------------------ a crate opens

export interface CrateShow {
  /** What the soldier wore in that slot before; undefined = nothing, so the new piece is on already. */
  before?: GearItem;
  elite?: boolean;
  /** Opens one more, if there is money and room for it. */
  again?: { label: string; open: () => void };
  /** Its moments: it lands, it shakes, the lid flies off. */
  on: (what: 'land' | 'shake' | 'open', it: GearItem) => void;
  done: () => void;
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
let timers: number[] = [];
export const stopCrate = () => timers.splice(0).forEach(clearTimeout);

/** Plays it into `el`: the crate lands and shakes, the lid flies off, and what was in it rises in its own light. A tap skips ahead. */
export function playCrate(el: HTMLElement, it: GearItem, o: CrateShow) {
  stopCrate();
  const g = gearDef(it.id)!;
  const sparks = Array.from({ length: 16 }, (_, i) => `<i style="--a:${i * 22.5 + Math.random() * 16}deg;--d:${(0.55 + Math.random() * 0.6).toFixed(2)};--w:${(Math.random() * 0.12).toFixed(2)}s"></i>`).join('');
  el.className = `cr ${it.rarity}${o.elite ? ' elite' : ''}`;
  el.style.setProperty('--c', RARITY_COLOR[it.rarity]);
  el.innerHTML =
    `<div class="cr-stage"><div class="cr-rays"></div><div class="cr-beam"></div>${gearPic('crate', 'cr-shut')}${gearPic('crate_base', 'cr-base')}` +
    `<div class="cr-sparks">${sparks}</div>${gearPic(it.id, 'cr-item')}${gearPic('crate_lid', 'cr-lid')}</div>` +
    `<div class="cr-info"><i>${it.rarity} ${g.slot}</i><h2>${esc(g.name)}</h2><p>${esc(gain(it))}</p>` +
    `<span>${o.before ? `You wear: <b style="color:${RARITY_COLOR[o.before.rarity]}">${o.before.rarity} ${esc(gearDef(o.before.id)!.name)}</b>, ${esc(gain(o.before))}` : 'You wear it already: the place was empty.'}</span><div class="cr-acts"></div></div>`;
  const acts = el.querySelector('.cr-acts')!;
  const act = (label: string, cls: string, run: () => void) => {
    const b = document.createElement('button');
    b.className = cls;
    b.innerHTML = label;
    b.addEventListener('click', run);
    acts.append(b);
  };
  if (o.before) {
    act('Wear it', 'big', () => (meta.equipGear(it.uid), o.done()));
    act('Keep it', 'buy', o.done);
    act(`Scrap +${SCRAP_VALUE[it.rarity]} 🧠`, 'buy', () => (meta.scrapGear(it.uid), o.done()));
  } else act('Got it', 'big', o.done);
  if (o.again) act(o.again.label, 'buy pay cr-again', o.again.open);

  // The rarer it is, the longer it holds you off.
  const hold = { common: 420, rare: 560, epic: 760, legendary: 1050 }[it.rarity];
  const steps: [number, string, () => void][] = [
    [260, 'land', () => o.on('land', it)],
    [420, 'shake', () => o.on('shake', it)],
    [420 + hold, 'open', () => o.on('open', it)],
    [420 + hold + 620, 'show', () => {}],
  ];
  let at = 0;
  const step = () => {
    const [, cls, run] = steps[at++];
    el.classList.add(cls);
    run();
  };
  const born = performance.now();
  el.onpointerdown = () => {
    if (performance.now() - born < 300 || at >= steps.length) return;
    stopCrate();
    // Straight to the lid; after that, to the end.
    if (at < 3) {
      while (at < 3) step();
      timers.push(setTimeout(step, 420));
    } else step();
  };
  if (calm.matches) {
    at = 2;
    el.classList.add('land');
    step();
    step();
  } else steps.forEach(([ms]) => timers.push(setTimeout(step, ms)));
}
