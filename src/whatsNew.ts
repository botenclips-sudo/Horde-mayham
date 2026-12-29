/**
 * What has come since you last played: a card for each thing, and a tap on it goes there. The title brings the page up
 * to whoever has played before, until it has been opened once. After that it waits in Settings.
 */
import './whatsNew.css';
import { warnCircle } from './bossShow';
import { esc } from './html';
import { kept } from './kept';
import { LOOKS } from './readability';

/** Another one whenever the cards change (newThings in main.ts): then the title offers the page again. */
const ISSUE = '2026-12-29';

let read = '';
const write = kept('horde-new', (v) => (read = String(v)));

export function readNew() {
  if (read === ISSUE) return;
  read = ISSUE;
  write(read);
}

/** Has the title something to tell? Not to somebody who has never played: everything is new to them. */
export function isNew(played: boolean): boolean {
  if (!played) readNew();
  return read !== ISSUE;
}

export interface NewThing {
  id: string;
  name: string;
  text: string;
  /** What stands on the left of the card. */
  pic: (HTMLElement | null)[];
  go: () => void;
}

export function renderNew(box: HTMLElement, things: NewThing[]) {
  box.replaceChildren(
    ...things.map((t) => {
      const b = document.createElement('button');
      b.className = `wn-card ${t.id}`;
      b.dataset.id = t.id;
      b.innerHTML = `<span class="wn-pic"></span><span class="wn-text"><b>${esc(t.name)}</b><small>${esc(t.text)}</small></span><i class="wn-go" aria-hidden="true"></i>`;
      b.firstElementChild!.append(...t.pic.filter((p) => p !== null));
      b.addEventListener('click', t.go);
      return b;
    }),
  );
}

/** A place to get out of and one to go to, in the colors of the color-blind mode. */
export function safeAndNot(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.className = 'wn-zones';
  c.width = c.height = 240;
  const x = c.getContext('2d')!;
  const { impact, goal } = LOOKS.colorBlind;
  x.translate(150, 158);
  x.fillStyle = `rgba(${goal},0.16)`;
  x.strokeStyle = `rgb(${goal})`;
  x.lineWidth = 7;
  x.setLineDash([19, 13]);
  x.beginPath();
  x.arc(0, 0, 66, 0, Math.PI * 2);
  x.fill();
  x.stroke();
  x.setLineDash([]);
  x.translate(-68, -76);
  x.scale(1.3, 1.3);
  warnCircle(x, 0, 0, 56, { rgb: impact, q: 0.62, inside: true });
  return c;
}
