/**
 * The results screen: the last moment of the run behind everything, who got you (or you, when you made it
 * out), and what the run earned, counted up in front of you. What a run pays is decided in meta.ts;
 * this only shows it.
 */
import './results.css';
import './revive.css';
import medalsUrl from './assets/medals.webp?url';
import type { BadgeDef } from './achievements';
import { drawIcon } from './icons';
import { LATER, picture } from './load';
import { LEVEL_REWARDS, xpToNext } from './meta';
import { perkPic } from './perkCards';

/** How the run ended: it sets the light. */
export type Mood = 'death' | 'lost' | 'out' | 'won';

const root = document.getElementById('over')!;
const mark = root.querySelector('.rs-mark') as HTMLElement;

const medals = picture(medalsUrl, LATER, () => document.documentElement.style.setProperty('--medals', `url("${medalsUrl}")`));

const esc = (t: string) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

// ------------------------------------------------------------------ the picture

/** How the last moment is graded: canvas filter, then the light that washes over it from the side of the portrait. */
const GRADE: Record<Mood, [string, string]> = {
  death: ['grayscale(0.7) contrast(1.2) brightness(1.5)', '150,14,8'],
  lost: ['grayscale(0.7) contrast(1.2) brightness(1.5)', '150,14,8'],
  out: ['saturate(0.8) contrast(1.05) brightness(1.7)', '14,120,70'],
  won: ['saturate(0.8) contrast(1.05) brightness(1.7)', '150,92,10'],
};

/** Paints the last moment, small and soft: stretched over the screen it reads as out of focus. `tall` = height over width; `lit` = how far across the light stands. */
export function backdrop(back: HTMLCanvasElement, scene: HTMLCanvasElement, mood: Mood, tall = innerHeight / Math.max(1, innerWidth), lit = 0.17) {
  const W = (back.width = 560);
  const H = (back.height = Math.max(200, Math.round(W * tall)));
  const c = back.getContext('2d')!;
  c.fillStyle = '#05080c';
  c.fillRect(0, 0, W, H);
  const [filter, wash] = GRADE[mood];
  if (scene.width && scene.height) {
    const k = Math.max(W / scene.width, H / scene.height);
    c.filter = `${filter} blur(1.4px)`;
    c.drawImage(scene, (W - scene.width * k) / 2, (H - scene.height * k) / 2, scene.width * k, scene.height * k);
    c.filter = 'none';
  }
  const fill = (g: CanvasGradient, mode: GlobalCompositeOperation, ...stops: [number, string][]) => {
    for (const [at, color] of stops) g.addColorStop(at, color);
    c.globalCompositeOperation = mode;
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  };
  fill(c.createRadialGradient(W * lit, H * 0.62, 0, W * lit, H * 0.62, W * 0.6), 'screen', [0, `rgba(${wash},0.6)`], [0.5, `rgba(${wash},0.2)`], [1, `rgba(${wash},0)`]);
  // The other half carries the numbers, so it goes dark.
  fill(lit < 0.5 ? c.createLinearGradient(0, 0, W, 0) : c.createLinearGradient(W, 0, 0, 0), 'source-over', [0, 'rgba(4,7,11,0.3)'], [0.36, 'rgba(4,8,12,0.62)'], [0.6, 'rgba(5,9,14,0.86)'], [1, 'rgba(5,9,14,0.9)']);
  fill(c.createLinearGradient(0, 0, 0, H), 'source-over', [0, 'rgba(4,7,11,0.55)'], [0.3, 'rgba(4,7,11,0)'], [0.68, 'rgba(4,7,11,0)'], [1, 'rgba(4,7,11,0.72)']);
  c.globalCompositeOperation = 'source-over';
}

export interface Scene {
  mood: Mood;
  /** The last moment, without the HUD. */
  scene: HTMLCanvasElement;
  /** Who stands in the light: the killer, or the player's soldier. */
  portrait: HTMLElement | null;
  /** The headline, with an optional small line over it. */
  over?: string;
  title: string;
}

export interface Ending extends Scene {
  /** The code word in the top bar and what stands next to it. */
  code: string;
  where: string;
}

let stage = root;
let opened = 0;

/** Whether such a scene hides the whole game: from the moment its picture has faded in. */
export const sceneCovers = () => !stage.classList.contains('hidden') && performance.now() - opened > 700;

/** Sets the scene on a screen that has the places for it (.rs-back, .rs-face, h2). */
export function setScene(screen: HTMLElement, e: Scene) {
  stage = screen;
  opened = performance.now();
  screen.dataset.mood = e.mood;
  backdrop(screen.querySelector('.rs-back')!, e.scene, e.mood);
  screen.querySelector('.rs-face')!.replaceChildren(...(e.portrait ? [e.portrait] : []));
  const head = screen.querySelector('h2')!;
  head.className = e.mood === 'death' || e.mood === 'lost' ? 'red' : 'green';
  head.innerHTML = `${e.over ? `<small>${esc(e.over)} </small>` : ''}${esc(e.title)}`;
  // Long names (and there are some) still get one line each.
  const n = e.title.length;
  head.style.setProperty('--fit', String(Math.min(1, 13.5 / Math.max(1, n > 19 ? n * 0.62 : n))));
}

/** Sets the scene of the results. The numbers go in with the functions below; `playResults` then runs it. */
export function setResults(e: Ending) {
  setScene(root, e);
  root.querySelector('.topbar-title')!.innerHTML = `<b>${esc(e.code)}</b> // ${esc(e.where)}`;
  mark.innerHTML = '';
}

// ------------------------------------------------------------------ the numbers

/** The pictures on the medal sheet, in order. */
const MEDAL = { medal: 0, plate: 1, star: 2, noStar: 3 };

/** One of them on a canvas, centred on `cx, cy`, with a symbol on it. */
export function drawMedal(c: CanvasRenderingContext2D, what: keyof typeof MEDAL, cx: number, cy: number, size: number, symbol = '') {
  const w = medals.naturalHeight;
  if (!medals.complete || !w) return;
  c.drawImage(medals, MEDAL[what] * w, 0, w, w, cx - size / 2, cy - size / 2, size, size);
  // The round part of a medal hangs below its ribbon.
  if (symbol) drawIcon(c, symbol, cx, cy + (what === 'medal' ? size * 0.1 : 0), size * 0.54);
}

/** A number that counts up when the screen plays. */
export const count = (n: number, pre = '', post = '') => `<span class="cnt" data-n="${n}" data-pre="${pre}" data-post="${post}">${pre}${n}${post}</span>`;
/** The same for a time in seconds. */
export const clock = (s: number) => `<span class="cnt" data-n="${Math.floor(s)}" data-time="1">${mmss(s)}</span>`;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The one big number: how far you got. `best` = your best so far, `isNew` when this run is it. */
export function markWave(wave: number, best: number, isNew: boolean) {
  mark.innerHTML = `<i>Wave</i><b class="rs-num">${count(wave)}</b>${isNew ? '<em class="rs-stamp">New best</em>' : best > wave ? `<span class="rs-best">Best ${best}</span>` : ''}`;
}

/** Up to three stars, big. `best` = the most this mission ever paid. */
export function markStars(got: number, best: number) {
  mark.innerHTML = `<span class="rs-stars">${[0, 1, 2].map((i) => `<i class="${i < got ? 'on' : ''}" style="--i:${i}"></i>`).join('')}</span>${best > got ? `<span class="rs-best">Best ${best} of 3</span>` : ''}`;
}

/** The small tiles under the big number: symbol, number, what it is. */
export const tiles = (list: [string, string, string][]) => `<div class="rs-tiles">${list.map(([icon, n, label]) => `<span>${icon}<b>${n}</b><i>${label}</i></span>`).join('')}</div>`;

export interface Gain {
  symbol: string;
  cls: string;
  label: string;
  n: number;
}
export const gains = (list: Gain[]) => `<div class="gain">${list.map((g) => `<span class="${g.cls}">${g.symbol}<b>${count(g.n, '+')}</b><i>${g.label}</i></span>`).join('')}</div>`;

/** The level bar, filled as far as it is now. It plays from where it was before the run. */
export const levelBar = (level: number, xp: number) =>
  `<div class="xpline"><span class="rs-lv">LV <b>${level}</b></span><div class="xpbar"><div style="width:${Math.round((xp / xpToNext(level)) * 100)}%"></div></div><span class="rs-togo">${xpToNext(level) - xp} XP to go</span></div>`;

/** A thing you got: on a medal, or mounted on a plate. */
const card = (kind: 'medal' | 'plate', pic: string, name: string, sub: string, i: number, color = '') =>
  `<div class="rs-card ${kind}" style="--i:${i}${color ? `;--c:${color}` : ''}"><span class="rs-disc">${pic}</span><b>${esc(name)}</b><i>${sub}</i></div>`;

/** Lines like "Level 7: +60 🧠" from meta.finishRun, as a picture, a name and what it paid. */
function rewardCard(line: string): [string, string, string] {
  const lv = /^Level (\d+): (.*)$/.exec(line);
  if (lv) {
    const r = LEVEL_REWARDS.find((x) => x.level === +lv[1]);
    if (!r) return ['⭐', `Level ${lv[1]}`, lv[2]];
    return [r.perk ? perkPic(r.perk) : '🔫', r.text.replace(/ unlocked$/, ''), `New at level ${lv[1]}`];
  }
  const clean = line.replace(/^☠️? ?/, '');
  const cut = clean.indexOf(': ');
  const name = cut < 0 ? clean : clean.slice(0, cut);
  const rest = cut < 0 ? '' : clean.slice(cut + 2);
  const symbol = /^Danger/.test(name) ? '☠️' : /^Challenge/.test(name) ? '⚔' : /daily/.test(name) ? '📅' : /^Missions/.test(name) ? '📋' : '⭐';
  return [symbol, name, rest];
}

export interface Loot {
  icon: string;
  name: string;
  rarity: string;
  color: string;
}

/** Everything you got besides the numbers: unlocks first, then medals, missions and gear. */
export function cards(rewards: string[], badges: BadgeDef[], missions: { text: string; reward: number; diamonds: number }[], loot: Loot[]): string {
  const out: string[] = [];
  const add = (kind: 'medal' | 'plate', pic: string, name: string, sub: string, color?: string) => out.push(card(kind, pic, name, sub, out.length, color));
  for (const [pic, name, sub] of rewards.map(rewardCard).sort((a, b) => +b[0].startsWith('<') - +a[0].startsWith('<'))) add('plate', pic, name, sub);
  for (const b of badges) add('medal', b.icon, b.name, `+${b.reward} 🧠`);
  for (const m of missions) add('plate', '📋', m.text, `+${m.reward} 🧠${m.diamonds ? ` +${m.diamonds} 💎` : ''}`);
  for (const l of loot) add('plate', l.icon, l.name, l.rarity, l.color);
  return out.length ? `<div class="rs-cards">${out.join('')}</div>` : '';
}

// ------------------------------------------------------------------ the show

const calm = matchMedia('(prefers-reduced-motion: reduce)');
let run = 0;

/** When the count of each part starts, ms after the screen opens. */
const AT = { wave: 350, tiles: 750, gains: 1150, bar: 1300 };

interface Play {
  /** Level and XP before the run; the bar fills up from there. */
  from: { level: number; xp: number };
  gained: number;
  tick: () => void;
  levelUp: () => void;
}

/** Shows the finished screen being built. A tap anywhere shows the end of it at once. */
export function playResults(p: Play) {
  const me = ++run;
  root.scrollTop = 0;
  root.classList.remove('play');
  if (calm.matches) {
    if (p.from.xp + p.gained >= xpToNext(p.from.level)) p.levelUp();
    return;
  }
  void root.offsetWidth; // so the same animations start over
  root.classList.add('play');

  const steps: { at: number; dur: number; to: (k: number) => void }[] = [];
  const numbers = (where: string, at: number, dur: number) => {
    root.querySelectorAll<HTMLElement>(`${where} .cnt`).forEach((el, i) => {
      const n = +el.dataset.n!;
      const text = document.createTextNode('');
      el.replaceChildren(text);
      const show = (v: number) => (text.nodeValue = el.dataset.time ? mmss(v) : `${el.dataset.pre}${Math.round(v)}${el.dataset.post}`);
      steps.push({ at: at + i * 90, dur: Math.min(dur, 180 + n * 40), to: (k) => show(n * (1 - (1 - k) ** 3)) });
    });
  };
  numbers('.rs-mark', AT.wave, 650);
  numbers('#over-stats', AT.tiles, 600);
  numbers('.gain', AT.gains, 800);
  const bar = root.querySelector<HTMLElement>('.xpline');
  if (bar && p.gained > 0) {
    const [lv, fill, togo] = [bar.querySelector('.rs-lv b')!, bar.querySelector<HTMLElement>('.xpbar > div')!, bar.querySelector('.rs-togo')!];
    let shown = p.from.level;
    lv.textContent = String(shown);
    steps.push({
      at: AT.bar,
      dur: 1100,
      to: (k) => {
        let level = p.from.level;
        let xp = p.from.xp + p.gained * (1 - (1 - k) ** 2);
        while (xp >= xpToNext(level)) xp -= xpToNext(level++);
        fill.style.width = `${(xp / xpToNext(level)) * 100}%`;
        togo.textContent = `${Math.ceil(xpToNext(level) - xp)} XP to go`;
        if (level === shown) return;
        shown = level;
        lv.textContent = String(level);
        bar.classList.remove('up');
        void bar.offsetWidth;
        bar.classList.add('up');
        p.levelUp();
      },
    });
  }

  let start = 0;
  let lastTick = 0;
  let skip = false;
  const hurry = () => (skip = true);
  root.addEventListener('pointerdown', hurry, { once: true });
  const frame = (now: number) => {
    if (me !== run) return;
    start ||= now;
    const t = skip ? 1e9 : now - start;
    let busy = false;
    for (const s of steps) {
      const k = Math.max(0, Math.min(1, (t - s.at) / s.dur));
      s.to(k);
      if (k < 1) busy = true;
      if (k > 0 && k < 1 && now - lastTick > 70) {
        lastTick = now;
        p.tick();
      }
    }
    if (busy && !root.classList.contains('hidden')) requestAnimationFrame(frame);
    else {
      root.removeEventListener('pointerdown', hurry);
      if (skip) root.classList.remove('play');
    }
  };
  requestAnimationFrame(frame);
}
