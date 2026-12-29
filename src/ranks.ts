/** Leaderboards on screen: HQ > Ranks (yours, the world's, today's), and the top five after posting a score. */
import './ranks.css';
import { esc } from './html';
import { lbClosed, lbHint, leaderboardsOn, samePlayer, type Score, topScores } from './leaderboard';
import { mapNick, mapPic } from './mapPics';
import { dailySetup, meta, MODES, MUTATORS, today } from './meta';

/** The first `places` rows of a board, best first. When you stand further down, the last of them is yours. */
export function scoreRows(rows: Score[], me: string, places: number): string {
  const mine = rows.findIndex((r) => samePlayer(r, me));
  const shown = rows.slice(0, places).map((r, i) => ({ r, i }));
  if (mine >= places) shown[places - 1] = { r: rows[mine], i: mine };
  return shown
    .map(
      ({ r, i }) =>
        `<li${i === mine ? ' class="me"' : ''}><i${i > 98 ? ' class="far"' : ''}>${i + 1}</i><b translate="no">${esc(r.name)}</b><em>${r.kills.toLocaleString('en-US')} 💀</em><strong>${r.wave}</strong></li>`,
    )
    .join('');
}

const waiting = '<li class="wait"></li>'.repeat(5);
/** A board always shows its ten places, so there is something to fill. */
const PLACES = 10;
const free = (taken: number, first = '') =>
  Array.from({ length: Math.max(0, PLACES - taken) }, (_, i) => `<li class="rk-free"><i>${taken + i + 1}</i><b>${i ? '' : first}</b></li>`).join('');

/** Fills the tab. `open` = whether the player is still looking at it when the answer comes. */
export function renderRanks(body: HTMLElement, open: () => boolean) {
  const ds = dailySetup();
  const twists = ds.mutators.map((id) => MUTATORS.find((m) => m.id === id)?.name).join(' + ');
  const wrap = document.createElement('div');
  wrap.className = 'ranks';
  body.append(wrap);
  ownRuns(wrap);
  if (!leaderboardsOn()) return;
  board(wrap, 'endless', '♾️', 'World', 'Endless, all time', open);
  board(wrap, `daily-${today()}`, mapPic(ds.map), 'Today', `${mapNick(ds.map)}: ${twists}`, open);
}

function frame(wrap: HTMLElement, pic: string, title: string, sub: string): HTMLOListElement {
  const el = document.createElement('section');
  el.className = 'rk-board';
  el.innerHTML = `<header${sub.length > 24 ? ' class="long"' : ''}><span class="rk-pic">${pic}</span><b>${esc(title)}</b><small>${esc(sub)}</small><i>Wave</i></header><ol class="rk-list"></ol>`;
  wrap.append(el);
  return el.querySelector('ol')!;
}

/** Your best runs on this phone: they are there without a connection too. */
function ownRuns(wrap: HTMLElement) {
  const { records } = meta.data;
  const list = frame(wrap, '🏆', 'Your best', 'On this phone');
  list.innerHTML =
    records
      .map((r, i) => `<li><i>${i + 1}</i><b>${MODES.find((m) => m.id === r.mode)?.icon ?? '♾️'} ${esc(mapNick(r.map))}</b><em>${r.kills.toLocaleString('en-US')} 💀</em><strong>${r.wave}</strong></li>`)
      .join('') + free(records.length, records.length ? '' : 'Your first run goes here');
}

/** No table for players yet: one plain word about it in place of both boards, and what there is to do instead. */
function shut(wrap: HTMLElement, why: string) {
  wrap.querySelectorAll('.rk-world').forEach((b) => b.remove());
  if (wrap.querySelector('.rk-shut')) return;
  const el = document.createElement('section');
  el.className = 'rk-board rk-shut';
  el.innerHTML = `<span>🏆</span><b>World ranks are not open yet</b><p>Your own bests are safe on this phone. Until then, beat a friend: after a run, "Challenge a friend" sends them your map, your rules and the wave to beat.</p><small>${esc(why)}</small>`;
  wrap.append(el);
}

function board(wrap: HTMLElement, id: string, pic: string, title: string, sub: string, open: () => boolean) {
  const list = frame(wrap, pic, title, sub);
  list.parentElement!.classList.add('rk-world');
  const say = (head: string, line: string, again: boolean) => {
    list.innerHTML = `<li class="rk-none"><b>${head}</b><span>${esc(line)}</span></li>`;
    if (!again) return;
    const b = document.createElement('button');
    b.className = 'buy';
    b.textContent = 'Try again';
    b.addEventListener('click', () => void load());
    list.firstElementChild!.append(b);
  };
  const load = async () => {
    list.innerHTML = waiting;
    try {
      const rows = await topScores(id);
      if (!open()) return;
      if (rows.length) list.innerHTML = scoreRows(rows, meta.data.player, PLACES) + free(rows.length);
      else say('Nobody yet', 'Post a score after a run and this board is yours.', false);
    } catch (e) {
      if (!open()) return;
      if (lbClosed(e)) shut(wrap, lbHint(e));
      else say("Can't reach the leaderboard", `Your own bests are safe on this phone (${lbHint(e)}).`, true);
    }
  };
  void load();
}
