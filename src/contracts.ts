/** HQ > Missions: every mission is a contract with its target on it, and below them the road of levels ahead. */
import './contracts.css';
import { foePic } from './foes';
import { gunPic } from './gunArt';
import { mapPic } from './mapPics';
import { MAPS } from './maps';
import { LEVEL_REWARDS, meta, MISSIONS, type MissionDef, xpToNext } from './meta';
import { perkPic } from './perkCards';

/** Who or what stands for a mission that is not about one enemy or one gun. */
const SUBJECT: Record<string, string> = { kill500: 'walker', kill1500: 'runner', elites: 'juggernaut', boss: 'titan', nades: 'nade', lasers: 'mutant' };
/** These are about how well you do, so they get a medal with their symbol. */
const FEAT: Record<string, string> = { wave12: '🥈', wave20: '🥇', combo50: '⛓', combo100: '⛓' };

/** The picture of a mission, as an element that fills the box it is put in. */
export function missionPic(def: MissionDef): HTMLElement {
  const { kind, gun } = def.measure;
  const foe = foePic(kind ?? SUBJECT[def.id] ?? '');
  if (foe) return foe;
  const t = document.createElement('template');
  const gunId = gun ?? (def.id === 'mindray' ? 'mindray' : '');
  t.innerHTML = gunId ? gunPic(gunId) : `<span class="rs-card medal"><span class="rs-disc">${FEAT[def.id] ?? '📋'}</span></span>`;
  return t.content.firstElementChild as HTMLElement;
}

/** `swap` makes the button that trades one mission for another. */
export function renderContracts(body: HTMLElement, swap: (id: string) => HTMLElement) {
  const d = meta.data;
  const set = document.createElement('p');
  set.className = 'ct-set';
  set.textContent = meta.missionSet > 1 ? `Set ${meta.missionSet} today: pays brains. Diamonds are back tomorrow.` : 'Clear all three for a new set. Every run counts.';
  const list = document.createElement('div');
  list.className = 'missions';
  for (const m of d.missions) {
    const def = MISSIONS.find((x) => x.id === m.id)!;
    const dia = meta.missionDiamonds(def.reward);
    const card = document.createElement('div');
    card.className = `mission${m.done ? ' done' : ''}`;
    const pic = document.createElement('div');
    pic.className = 'ct-pic';
    pic.append(missionPic(def));
    const text = document.createElement('div');
    text.className = 'ct-text';
    const n = Math.min(Math.floor(m.progress), def.goal);
    text.innerHTML = `<div class="mtext">${def.text}</div><div class="ct-pay"><span class="pink">+${def.reward} 🧠</span>${dia ? ` <span class="cyan">+${dia} 💎</span>` : ''}</div>`;
    const foot = document.createElement('div');
    foot.className = 'ct-foot';
    foot.innerHTML = `<div class="ct-count"><b>${n.toLocaleString('en-US')}</b> / ${def.goal.toLocaleString('en-US')}</div>`;
    if (m.done) foot.insertAdjacentHTML('beforeend', '<em class="rs-stamp">Done</em>');
    else foot.append(swap(m.id));
    const bar = document.createElement('div');
    bar.className = 'xpbar';
    bar.innerHTML = `<div style="width:${(n / def.goal) * 100}%"></div>`;
    card.append(pic, text, foot, bar);
    list.append(card);
  }
  body.append(list, set, road(d.level, d.xp));
}

/** What the next levels bring, nearest first. */
function road(level: number, xp: number): HTMLElement {
  const stops = [
    ...LEVEL_REWARDS.map((r) => ({ at: r.level, name: r.text.replace(/ unlocked$/, ''), pic: r.perk ? perkPic(r.perk) : gunPic('smg') })),
    ...MAPS.filter((m) => m.unlock > 1).map((m) => ({ at: m.unlock, name: m.name, pic: mapPic(m.id) })),
  ]
    .filter((s) => s.at > level)
    .sort((a, b) => a.at - b.at)
    .slice(0, 4);
  const el = document.createElement('div');
  el.className = 'road';
  const need = xpToNext(level);
  el.innerHTML = `<div class="road-now"><span class="rs-lv">LV <b>${level}</b></span><div class="xpbar"><div style="width:${(xp / need) * 100}%"></div></div><span>${need - xp} XP to level ${level + 1}</span></div>${
    stops.length ? `<div class="road-stops">${stops.map((s) => `<span class="stop"><span class="stop-pic">${s.pic}</span><i>LV ${s.at}</i><b>${s.name}</b></span>`).join('')}</div>` : '<p class="ct-set">Everything is unlocked. Each new level pays bonus brains.</p>'
  }`;
  return el;
}
