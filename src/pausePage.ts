/**
 * The pause screen: what this run is made of so far. Numbers, the mission or the bosses, perks, guns and gear, all
 * readable without a tap. The buttons next to it are in index.html, what they do is in main.ts.
 */
import './pausePage.css';
import { goalText, star3Text } from './campaign';
import { evolutionFor, type PerkDef, PERKS, perkText, type WeaponDef } from './data';
import { foeTile } from './foes';
import type { Game } from './game';
import { gearDef, gearValue, RARITY_COLOR } from './gear';
import { gearPic } from './gearPage';
import { gunPic } from './gunArt';
import { esc, numTiles } from './html';
import { meta } from './meta';
import { PERK_SLOTS } from './pacing';
import { PERK_LIGHT } from './perkAtlas';
import { perkPic } from './perkCards';
import { bossesOn, ROUND } from './rush';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Fills the right side of the pause screen. */
export function renderPause(el: HTMLElement, game: Game) {
  const { kills, bestCombo, time, report } = game.summary();
  const own = (id: string) => game.perkCounts.get(id) ?? 0;
  const perks = [...PERKS.filter((p) => p.recipe && own(p.id)), ...game.build()];
  el.innerHTML =
    numTiles([
      ['💀', kills, 'Kills'],
      ['⏱', mmss(time), 'Time'],
      game.op ? ['💢', report.hitsTaken, report.hitsTaken === 1 ? 'Hit taken' : 'Hits taken'] : ['⛓', `x${bestCombo}`, 'Combo'],
      ...(game.op ? [] : [['🪙', Math.floor(game.cash), 'Cash'] as [string, number, string]]),
      ['🛡️', `${Math.round(game.armor * 100)}%`, 'Armor'],
    ]) +
    (game.op ? mission(game) : '') +
    (game.rule ? `<div class="ps-goal"><b>${game.rule.icon} ${esc(game.rule.desc)}</b></div>` : '') +
    (game.mode === 'bossrush' ? '<div class="ps-bosses"></div>' : '') +
    part('Perks', game.levels ? `${game.build().length} of ${PERK_SLOTS}` : '', perks.length ? `<div class="ps-perks">${perks.map((p) => perk(p, own(p.id), own, game.weapons[game.wi]?.def)).join('')}</div>` : '<p class="ps-none">None yet. Blue gems fill the bar for the first one.</p>') +
    part('Guns', '', `<div class="ps-guns">${game.weapons.map((w, i) => gun(w, i === game.wi)).join('')}</div>`) +
    worn();
  if (game.mode === 'bossrush') bosses(el.querySelector('.ps-bosses')!, game);
  el.scrollTop = 0;
  // The lower edge fades while there is more to scroll to.
  const more = () => el.classList.toggle('more', el.scrollHeight - el.scrollTop - el.clientHeight > 6);
  el.onscroll = more;
  more();
}

const part = (title: string, note: string, body: string) => `<h3>${title}${note ? `<span>${note}</span>` : ''}</h3>${body}`;

/** The job, how far it is, and what the third star wants. */
function mission(game: Game): string {
  const op = game.op!;
  return `<div class="ps-goal"><b>🎯 ${esc(goalText(op.goal))}</b><i><i style="width:${Math.round(game.goalShare() * 100)}%"></i></i><span>⭐ ${esc(star3Text(op.star3))}</span></div>`;
}

/** The seven of this round: who is down, and who is next or in front of you. */
function bosses(el: HTMLElement, game: Game) {
  const at = Math.max(0, game.wave / 10 - (game.state === 'between' ? 0 : 1));
  el.append(
    ...bossesOn(game.map.boss).map((kind, i) => {
      const tile = foeTile(kind);
      const down = i < at % ROUND || (at > 0 && at % ROUND === 0 && game.state === 'between');
      tile.classList.toggle('done', down);
      tile.classList.toggle('next', !down && i === at % ROUND);
      tile.insertAdjacentHTML('beforeend', `<b>${down ? '✓' : i + 1}</b>`);
      return tile;
    }),
  );
}

function perk(p: PerkDef, n: number, own: (id: string) => number, held?: WeaponDef): string {
  const evo = !!p.recipe;
  const pips = Array.from({ length: p.max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
  const e = evolutionFor(p.id);
  // Maxed and with its partner, the evolution is only a level-up away.
  const ready = !evo && !!e && !own(e.evo.id) && (e.maxed ? n >= p.max && own(e.other.id) > 0 : own(e.other.id) >= e.other.max);
  return (
    `<div class="ps-perk${evo ? ' evo' : ''}" style="--c:${PERK_LIGHT[p.id]}">${perkPic(p.id)}` +
    `<b>${esc(p.name)}</b>${evo ? '<em>Evolved</em>' : ready ? `<em>${esc(e!.evo.name)} is next</em>` : `<span class="ps-pips">${pips}</span>`}` +
    `<p>${esc(perkText(p, held, n))}</p></div>`
  );
}

function gun(w: Game['weapons'][number], held: boolean): string {
  const tag = w.loaner ? 'On loan' : `Level ${w.level}`;
  return `<div class="ps-gun${held ? ' held' : ''}">${gunPic(w.def.id)}<b>${esc(w.def.name)}</b><span>${tag}</span></div>`;
}

/** The two pieces of gear you went out with. */
function worn(): string {
  const { gear, equipped } = meta.data;
  const on = Object.values(equipped).flatMap((uid) => gear.filter((g) => g.uid === uid));
  if (!on.length) return '';
  const card = (it: (typeof on)[number]) => {
    const def = gearDef(it.id)!;
    return `<div class="ps-perk" style="--c:${RARITY_COLOR[it.rarity]}">${gearPic(it.id)}<b>${esc(def.name)}</b><p>${esc(def.desc(gearValue(it)))}</p></div>`;
  };
  return part('Gear', '', `<div class="ps-perks">${on.map(card).join('')}</div>`);
}
