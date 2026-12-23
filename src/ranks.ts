/** Leaderboards on screen: HQ > Ranks, and the top five after posting a score. */
import './ranks.css';
import { esc } from './html';
import { lbHint, type Score, topScores } from './leaderboard';
import { mapPic } from './mapPics';
import { mapById } from './maps';
import { dailySetup, meta, MUTATORS, today } from './meta';

/** The rows of a list, best first. `me` = the player's own name, to find yourself. */
export function scoreRows(rows: Score[], me = ''): string {
  return rows
    .map(
      (r, i) =>
        `<li${me && r.name.toLowerCase() === me.toLowerCase() ? ' class="me"' : ''}><i>${i + 1}</i><b>${esc(r.name)}</b><span>${esc(mapById(r.map).name)}</span><em>${r.kills.toLocaleString('en-US')} 💀</em><strong>${r.wave}</strong></li>`,
    )
    .join('');
}

const waiting = '<li class="wait"></li>'.repeat(5);

/** Fills the tab. `open` = whether the player is still looking at it when the answer comes. */
export function renderRanks(body: HTMLElement, open: () => boolean) {
  const ds = dailySetup();
  const twists = ds.mutators.map((id) => MUTATORS.find((m) => m.id === id)?.name).join(' + ');
  const wrap = document.createElement('div');
  wrap.className = 'ranks';
  body.append(wrap);
  board(wrap, 'endless', '♾️', 'Endless', 'Best of all time', open);
  board(wrap, `daily-${today()}`, mapPic(ds.map), "Today's daily", `${mapById(ds.map).name}: ${twists}`, open);
}

function board(wrap: HTMLElement, id: string, pic: string, title: string, sub: string, open: () => boolean) {
  const el = document.createElement('section');
  el.className = 'rk-board';
  el.innerHTML = `<header><span class="rk-pic">${pic}</span><b>${esc(title)}</b><small>${esc(sub)}</small><i>Wave</i></header><ol class="rk-list"></ol>`;
  const list = el.querySelector('ol')!;
  wrap.append(el);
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
      if (rows.length) list.innerHTML = scoreRows(rows, meta.data.player);
      else say('Nobody yet', 'Post a score after a run and this board is yours.', false);
    } catch (e) {
      if (open()) say("Can't reach the leaderboard", `Your own bests are safe on this phone (${lbHint(e)}).`, true);
    }
  };
  void load();
}
