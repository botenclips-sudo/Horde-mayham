/** HQ > Save: how far you have come, and how to take it to another phone. */
import './savePage.css';
import { meta, type SaveData } from './meta';

const n = (v: number) => v.toLocaleString('en-US');

/** What was on this phone before the last code was loaded, in case it was the wrong one. */
let before: string | null = null;

/** Fills the tab. `changed` draws HQ again after other progress was loaded. */
export function renderSave(body: HTMLElement, changed: () => void) {
  const d = meta.data;
  const code = meta.exportCode();
  const tiles: [string, string, string][] = [
    ['⭐', n(d.level), 'Level'],
    ['🏆', n(d.best), 'Best wave'],
    ['💀', n(d.totals.kills), 'Kills'],
    ['👑', n(d.totals.bosses), 'Bosses'],
    ['🎖', n(d.totals.runs), 'Runs'],
  ];
  body.innerHTML =
    `<div class="sv-tiles">${tiles.map(([icon, v, label]) => `<span>${icon}<b>${v}</b><i>${label}</i></span>`).join('')}</div>` +
    `<div class="sv">
      <section>
        <h3>Take it to another phone</h3>
        <ol><li>Copy your code and send it to yourself.</li><li>On the other phone, open <b>HQ, Save</b>.</li><li>Paste it there and load it.</li></ol>
        <p class="sv-code">💾<span></span></p>
        <div class="sv-acts"><button id="save-copy" class="buy pay">Copy my code</button></div>
        <small>This phone saves by itself after every run. If you clear the browser's data, only your code can bring it back.</small>
      </section>
      <section>
        <h3>Load a code</h3>
        <div class="sv-in"><input id="load-code" type="text" placeholder="Paste a code here" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Your code" /></div>
        <div id="load-look"></div>
      </section>
    </div>`;
  const $ = <T extends HTMLElement>(sel: string) => body.querySelector<T>(sel)!;
  $('.sv-code span').textContent = code;

  const copy = $<HTMLButtonElement>('#save-copy');
  copy.addEventListener('click', async () => {
    copy.textContent = (await toClipboard(code)) ? 'Copied' : 'Could not copy';
    setTimeout(() => (copy.textContent = 'Copy my code'), 1800);
  });
  if (typeof navigator.share === 'function') {
    const send = button('Send it', 'buy', () => void navigator.share({ title: 'Horde Mayhem save', text: code }).catch(() => {}));
    copy.after(send);
  }

  const input = $<HTMLInputElement>('#load-code');
  const look = $('#load-look');
  const check = () => {
    const text = input.value.trim();
    const other = text ? meta.readCode(text) : null;
    look.replaceChildren();
    if (!text) {
      look.append(line(before ? 'The code is loaded.' : 'You see what is in it first. Loading it replaces the progress on this phone.'));
      if (before) look.append(button('Bring back what I had', 'buy', () => load(before!, null)));
      return;
    }
    if (!other) return look.append(line("That is not a whole code. Copy it again, from its first letter to its last.", 'bad'));
    const go = button('Load it', 'buy sv-load', () => load(text, code));
    look.append(versus(d, other), go);
    go.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  const load = (text: string, old: string | null) => {
    if (!meta.importCode(text)) return;
    before = old;
    changed();
  };
  input.addEventListener('input', check);
  if (navigator.clipboard?.readText)
    input.after(
      button('Paste', 'buy', () =>
        navigator.clipboard
          .readText()
          .then((t) => ((input.value = t), check()))
          .catch(() => input.focus()),
      ),
    );
  check();
}

/** Both side by side, so nobody loads the wrong one. */
function versus(mine: SaveData, other: SaveData): HTMLElement {
  const rows: [string, (d: SaveData) => number][] = [
    ['⭐ Level', (d) => d.level],
    ['🏆 Best wave', (d) => d.best],
    ['🧠 Brains', (d) => d.brains],
    ['🔫 Guns', (d) => d.unlocked.length],
  ];
  const t = document.createElement('table');
  t.innerHTML =
    '<tr><td></td><th>This phone</th><th>The code</th></tr>' +
    rows.map(([name, of]) => `<tr><td>${name}</td><td>${n(of(mine))}</td><td class="${of(other) < of(mine) ? 'less' : 'more'}">${n(of(other))}</td></tr>`).join('');
  return t;
}

function line(text: string, cls = ''): HTMLElement {
  const p = document.createElement('p');
  p.className = cls;
  p.textContent = text;
  return p;
}

function button(label: string, cls: string, act: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.className = cls;
  b.textContent = label;
  b.addEventListener('click', act);
  return b;
}

async function toClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers, and pages without https.
    const t = document.createElement('textarea');
    t.value = text;
    document.body.append(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  }
}
