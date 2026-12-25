/** What the Settings screen is made of: cards with rows, and in each row a switch, a few choices, a slider or a link. What they change is up to main.ts. */
import './settingsPage.css';

const label = (title: string, hint: string) => `<span class="sg-name"><b>${title}</b><i>${hint}</i></span>`;

/** On or off. The whole row is the switch. */
export function switchRow(title: string, hint: string, on: boolean, set: (on: boolean) => void): HTMLElement {
  const b = document.createElement('button');
  b.className = 'sg-row sg-switch';
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-checked', String(on));
  b.innerHTML = `${label(title, hint)}<u></u>`;
  b.addEventListener('click', () => {
    on = !on;
    b.setAttribute('aria-checked', String(on));
    set(on);
  });
  return b;
}

export interface Choice {
  label: string;
  /** What it means, next to the name of the setting while this one is chosen. */
  hint: string;
  on: boolean;
  pick: () => void;
}

/** Two or three choices next to each other. */
export function choiceRow(title: string, choices: Choice[]): HTMLElement {
  const row = document.createElement('div');
  row.className = 'sg-row';
  row.innerHTML = `${label(title, choices.find((c) => c.on)?.hint ?? '')}<div class="sg-pick" role="group" aria-label="${title}"></div>`;
  const all = choices.map((c) => {
    const b = document.createElement('button');
    b.textContent = c.label;
    b.setAttribute('aria-pressed', String(c.on));
    b.addEventListener('click', () => {
      for (const o of all) o.setAttribute('aria-pressed', String(o === b));
      row.querySelector('i')!.textContent = c.hint;
      c.pick();
    });
    return b;
  });
  row.lastElementChild!.append(...all);
  return row;
}

/** A volume. `test` lets you hear it when you let go. */
export function sliderRow(title: string, value: number, set: (v: number) => void, test: () => void): HTMLElement {
  const row = document.createElement('div');
  row.className = 'sg-row sg-slide';
  row.innerHTML = `<span class="sg-name"><b>${title}</b></span><input type="range" class="set-range" min="0" max="100" step="5" aria-label="${title}" /><b class="sg-val"></b>`;
  const r = row.querySelector('input')!;
  const paint = () => {
    r.style.setProperty('--fill', `${r.value}%`);
    row.querySelector('.sg-val')!.textContent = `${r.value}%`;
  };
  r.value = String(value);
  paint();
  r.addEventListener('input', () => {
    paint();
    set(Number(r.value));
  });
  r.addEventListener('change', test);
  return row;
}

/** Something to open: `el` is the button or the link. */
export function linkRow(title: string, hint: string, el: HTMLElement): HTMLElement {
  const row = document.createElement('div');
  row.className = 'sg-row';
  row.innerHTML = label(title, hint);
  el.classList.add('sg-link');
  row.append(el);
  return row;
}

/** Something to know, with nothing to press. */
export function noteRow(title: string, hint: string): HTMLElement {
  const row = document.createElement('div');
  row.className = 'sg-row sg-note';
  row.innerHTML = label(title, hint);
  return row;
}

export function card(title: string, rows: HTMLElement[], cls = ''): HTMLElement {
  const s = document.createElement('section');
  s.className = `sg-card ${cls}`;
  s.innerHTML = `<h3>${title}</h3>`;
  s.append(...rows);
  return s;
}
