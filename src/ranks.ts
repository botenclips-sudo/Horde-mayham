/** Leaderboards on screen: HQ > Ranks (yours, the world's, today's), and the top five after posting a score. */
import './ranks.css';
import { esc } from './html';
import { lbHint, leaderboardsOn, type Score, topScores } from './leaderboard';
import { mapNick, mapPic } from './mapPics';
import { dailySetup, meta, MODES, MUTATORS, today } from './meta';

/** The rows of a list, best first. `me` = the player's own name, to find yourself. */
export function scoreRows(rows: Score[], me = ''): string {
  return rows
    .map(
      (r, i) =>
        `<li${me && r.name.toLowerCase() === me.toLowerCase() ? ' class="me"' : ''}><i>${i + 1}</i><b translate="no">${esc(r.name)}</b><em>${r.kills.toLocaleString('en-US')} 💀</em><strong>${r.wave}</strong></li>`,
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
      .map((r, i) => `<li><i>${i + 1}</i><b>${esc(mapNick(r.map))}${r.mode === 'endless' ? '' : ` ${MODES.find((m) => m.id === r.mode)?.icon ?? ''}`}</b><em>${r.kills.toLocaleString('en-US')} 💀</em><strong>${r.wave}</strong></li>`)
      .join('') + free(records.length, records.length ? '' : 'Your first run goes here');
}

function board(wrap: HTMLElement, id: string, pic: string, title: string, sub: string, open: () => boolean) {
  const list = frame(wrap, pic, title, sub);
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
      const rows = await topScores(id, 10);
      if (!open()) return;
      if (rows.length) list.innerHTML = scoreRows(rows, meta.data.player) + free(rows.length);
      else say('Nobody yet', 'Post a score after a run and this board is yours.', false);
    } catch (e) {
      if (open()) say("Can't reach the leaderboard", `Your own bests are safe on this phone (${lbHint(e)}).`, true);
    }
  };
  void load();
}
