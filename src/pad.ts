/**
 * Playing with a controller. In a fight the sticks move and aim, and the buttons press what the thumb buttons
 * do. In the menus the left stick or the D-pad moves a frame from button to button (the arrow keys do too), and
 * the right stick scrolls.
 */
import type { Input, Vec } from './input';
import { justOpened, meant } from './taps';

/** The buttons of a standard controller by number, and what is printed on them. */
const NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT'],
  sony: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2'],
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR'],
};
const [A, B, X, Y, LB, RB, , RT] = [0, 1, 2, 3, 4, 5, 6, 7];
const [UP, DOWN, LEFT, RIGHT] = [12, 13, 14, 15];

/** What a button does in a fight: the names Input.consume knows. */
const FIGHT: Record<number, string> = { 0: 'dash', 1: 'nade', 2: 'reload', 3: 'swap', 4: 'swap', 5: 'nade', 6: 'dash', 8: 'pause', 9: 'pause', 12: 'deploy', 13: 'deploy', 14: 'wheelup', 15: 'swap' };
/** The button that says how to do it. */
const KEY_FOR: Record<string, number> = { dash: A, nade: B, deploy: DOWN };

/** Sticks rest a little off the middle, and never quite reach the edge. */
const DEAD = 0.18;
const FULL = 0.94;
/** Holding a direction in a menu steps on after this long, then this often. */
const HOLD = 0.36;
const AGAIN = 0.1;

const still = { x: 0, y: 0 };
function tilt(x = 0, y = 0): Vec {
  const m = Math.hypot(x, y);
  if (m < DEAD) return still;
  const k = Math.min(1, (m - DEAD) / (FULL - DEAD)) / m;
  return { x: x * k, y: y * k };
}

function plugged(): Gamepad[] {
  try {
    return (navigator.getGamepads?.() ?? []).filter((g): g is Gamepad => !!g?.connected && g.axes.length >= 2 && g.buttons.length >= 8);
  } catch {
    return []; // some pages that embed the game don't allow it
  }
}

const busy = (g: Gamepad) => g.buttons.some((b) => b.pressed) || g.axes.slice(0, 4).some((v) => Math.abs(v) > 0.5);

export interface PadWorld {
  input: Input;
  /** The open menu, or null in a fight. */
  menu(): HTMLElement | null;
  /** The bar between two waves, while it shows. */
  bar(): HTMLElement | null;
  /** The controller was picked up or put away. */
  changed(on: boolean): void;
}

export class Pad {
  private used: Gamepad | null = null;
  private was: boolean[] = [];
  private held = '';
  private wait = 0;
  private tag = 0;
  readonly frame: MenuFrame;

  constructor(private world: PadWorld) {
    this.frame = new MenuFrame(world.menu);
    // Anything else you touch puts it away again.
    for (const kind of ['pointerdown', 'keydown'] as const) window.addEventListener(kind, () => this.putAway(), true);
    window.addEventListener('mousemove', (e) => Math.hypot(e.movementX, e.movementY) > 6 && this.putAway(), true);
  }

  get on() {
    return !!this.used;
  }

  /** What is printed on the button for this. */
  private readonly key = (what: string): string => {
    const i = KEY_FOR[what];
    return i === DOWN ? '▼' : this.names[i] ?? '';
  };

  private get names() {
    const id = this.used?.id ?? '';
    return /054c|sony|dualshock|dualsense|playstation/i.test(id) ? NAMES.sony : /057e|nintendo|pro controller|joy-con/i.test(id) ? NAMES.nintendo : NAMES.xbox;
  }

  /** Shakes it, as strong as the moment is (0 to 1). */
  rumble(ms: number, power: number) {
    const v = this.used?.vibrationActuator;
    void v?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: power * power, weakMagnitude: Math.min(1, power * 1.2) })?.catch(() => {});
  }

  private putAway() {
    if (!this.used) return;
    this.used = null;
    this.world.input.pad = null;
    this.frame.hide();
    this.world.changed(false);
  }

  /** Every frame, before the game moves. */
  poll(dt: number) {
    const all = plugged();
    this.frame.follow();
    // The one you hold: the last that did something.
    const gp = all.find((g) => g.index !== this.used?.index && busy(g)) ?? all.find((g) => g.index === this.used?.index);
    if (!gp) return this.putAway();
    const down = gp.buttons.map((b) => b.pressed || b.value > 0.4);
    const first = !this.used || this.used.index !== gp.index;
    const hit = (i: number) => !first && down[i] && !this.was[i];
    // What you press in the moment something comes up over the fight was meant for the fight.
    const soon = justOpened();
    const was = this.used;
    this.used = gp;
    if (!was || first) this.world.changed(true);
    this.tag -= dt;
    if (first || this.tag <= 0) this.label();
    const { input } = this.world;
    const left = tilt(gp.axes[0], gp.axes[1]);
    const right = tilt(gp.axes[2], gp.axes[3]);
    const menu = this.world.menu();
    input.touchMode = false;
    input.pad = { move: menu ? still : left, aim: menu ? still : right, fire: !menu && !!down[RT], key: this.key };
    if (menu) this.steer(menu, dt, left, right, down, soon ? () => false : hit);
    else {
      this.held = '';
      const bar = soon ? null : this.world.bar();
      if (bar && hit(A)) bar.querySelector<HTMLElement>('.go')?.click();
      else if (bar && hit(X)) bar.querySelector<HTMLElement>('button:not(.go)')?.click();
      else for (const i of Object.keys(FIGHT)) if (hit(Number(i))) input.press(FIGHT[Number(i)]);
    }
    this.was = down;
  }

  private steer(menu: HTMLElement, dt: number, left: Vec, right: Vec, down: boolean[], hit: (i: number) => boolean) {
    const { frame } = this;
    // The press that wakes it up does nothing else.
    if (!frame.show()) return;
    const flat = Math.abs(left.x) > Math.abs(left.y);
    const way = down[UP] || (!flat && left.y < -0.5) ? 'up' : down[DOWN] || (!flat && left.y > 0.5) ? 'down' : down[LEFT] || (flat && left.x < -0.5) ? 'left' : down[RIGHT] || (flat && left.x > 0.5) ? 'right' : '';
    this.wait -= dt;
    if (way !== this.held || (way && this.wait <= 0)) {
      this.wait = way === this.held ? AGAIN : HOLD;
      if (way) frame.go(way);
    }
    this.held = way;
    if (right.y) frame.scroll(right.y * dt * 900);
    if (hit(A)) frame.press();
    else if (hit(B)) menu.querySelector<HTMLElement>('.topbar .back-btn')?.click();
    else if (hit(Y)) mainButton(menu)?.click();
    else if (hit(LB) || hit(RB)) tab(menu, hit(RB) ? 1 : -1);
    else if (hit(9)) (menu.id === 'pause' ? menu.querySelector<HTMLElement>('#resume') : mainButton(menu))?.click();
  }

  /** Writes the name of its button on everything that has one (see pad.css). */
  private label() {
    this.tag = 0.15;
    const { names } = this;
    const put = (el: Element | null | undefined, name: string) => el && el.getAttribute('data-pad') !== name && el.setAttribute('data-pad', name);
    const menu = this.world.menu();
    if (menu) {
      put(menu.querySelector('.topbar .back-btn'), names[B]);
      put(mainButton(menu), names[Y]);
    }
    const bar = this.world.bar();
    put(bar?.querySelector('.go'), names[A]);
    put(bar?.querySelector('button:not(.go)'), names[X]);
  }
}

const seen = (el: HTMLElement) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
/** The one big button of a screen: START, NEXT WAVE, PLAY AGAIN, REROLL. */
const mainButton = (menu: HTMLElement) => [...menu.querySelectorAll<HTMLButtonElement>('.topbar-right button')].reverse().find((b) => !b.disabled && seen(b));

/** One tab to the left or right, where a screen has them. */
function tab(menu: HTMLElement, by: number) {
  const tabs = [...menu.querySelectorAll<HTMLElement>('.tabs button')].filter(seen);
  const at = tabs.findIndex((t) => t.classList.contains('on') || t.classList.contains('active') || t.getAttribute('aria-selected') === 'true');
  if (tabs.length) tabs[(at + by + tabs.length) % tabs.length].click();
}

type Way = 'up' | 'down' | 'left' | 'right';
const PICK = 'button:not(:disabled), a[href], input, select, summary, [role="button"]';
/** Where the frame starts on each screen. Elsewhere: on the biggest button. */
const FIRST: Record<string, string> = {
  menu: '#continue, #play',
  modes: '#mode-cards .on, #mode-cards button',
  perks: '#perk-cards button',
  shop: '#shop-items .shop-item:not(:disabled)',
  base: '#base-body button:not(:disabled)',
  crate: '.cr-acts .big',
  settings: '.set-row button',
  extract: '#extract-go',
};

/** The frame around the button you are on. */
export class MenuFrame {
  private readonly el = document.createElement('div');
  private at: HTMLElement | null = null;
  private on = false;
  private menu = '';
  /** Where it was last, for when a screen is drawn again under it. */
  private spot: DOMRect | null = null;

  constructor(private readonly root: () => HTMLElement | null) {
    this.el.id = 'nav-frame';
    this.el.hidden = true;
    document.body.append(this.el);
    window.addEventListener('pointerdown', () => this.hide(), true);
    // The Tab key moves it too.
    window.addEventListener('focusin', (e) => {
      const to = e.target as HTMLElement;
      if (this.on && to !== this.at && to.matches(PICK) && this.root()?.contains(to)) this.at = to;
    });
  }

  /** Brings it up. False the first time: that press only shows you where you are. */
  show(): boolean {
    const was = this.on;
    this.on = true;
    this.follow();
    return was;
  }

  hide() {
    this.on = false;
    this.el.hidden = true;
    this.at = null;
    this.menu = '';
  }

  /** Every frame: stays on its button while the screen scrolls, moves or is drawn again. */
  follow() {
    if (!this.on) return;
    const root = this.root();
    this.el.hidden = !root;
    if (!root) return void (this.menu = '');
    if (root.id !== this.menu) {
      this.menu = root.id;
      this.at = this.spot = null;
    }
    if (!this.at || !root.contains(this.at) || !seen(this.at) || (this.at as HTMLButtonElement).disabled) {
      const was = this.spot;
      const all = this.all(root);
      // Never on the way back by itself: B does that, and A may be meant for something that is about to come up.
      this.at = was ? closest(all, was) : all.find((e) => e.matches(FIRST[root.id] ?? '.big')) ?? all.find((e) => e.matches('.big')) ?? all.find((e) => !e.matches('.back-btn')) ?? null;
      this.at?.focus({ preventScroll: true });
      if (was) this.reveal();
    }
    const r = this.at?.getBoundingClientRect();
    if (!r) return void (this.el.hidden = true);
    this.spot = r;
    const s = this.el.style;
    s.transform = `translate(${r.x}px, ${r.y}px)`;
    s.width = `${r.width}px`;
    s.height = `${r.height}px`;
  }

  private all(root: HTMLElement) {
    return [...root.querySelectorAll<HTMLElement>(PICK)].filter(seen);
  }

  go(way: Way) {
    const root = this.root();
    if (!root) return;
    this.follow();
    if (!this.at) return;
    const range = this.at as HTMLInputElement;
    if (range.type === 'range' && (way === 'left' || way === 'right')) {
      range[way === 'left' ? 'stepDown' : 'stepUp']();
      for (const kind of ['input', 'change']) range.dispatchEvent(new Event(kind, { bubbles: true }));
      return;
    }
    const next = this.next(this.at, way);
    if (!next) return;
    this.at = next;
    next.focus({ preventScroll: true });
    this.reveal();
  }

  /** Where it goes from here. */
  next(from: HTMLElement, way: Way): HTMLElement | null {
    const root = this.root();
    return root && beside(this.all(root).filter((e) => e !== from), from.getBoundingClientRect(), way);
  }

  private reveal() {
    this.at?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }

  press() {
    if (!this.at) return;
    if (this.at.matches('input:not([type=range])')) return this.at.focus();
    const { x, y } = this.at.getBoundingClientRect();
    if (meant(this.at, performance.now(), x, y)) this.at.click();
  }

  scroll(by: number) {
    for (let e = this.at as HTMLElement | null; e; e = e.parentElement) {
      if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) {
        e.scrollTop += by;
        return;
      }
    }
  }
}

const mid = (r: DOMRect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });

function closest(all: HTMLElement[], to: DOMRect): HTMLElement | null {
  const c = mid(to);
  const far = (e: HTMLElement) => {
    const m = mid(e.getBoundingClientRect());
    return Math.hypot(m.x - c.x, m.y - c.y);
  };
  return all.reduce<HTMLElement | null>((a, b) => (!a || far(b) < far(a) ? b : a), null);
}

/** The next one in that direction: close by, and in line rather than off to the side. */
function beside(all: HTMLElement[], from: DOMRect, way: Way): HTMLElement | null {
  const flat = way === 'left' || way === 'right';
  const sign = way === 'left' || way === 'up' ? -1 : 1;
  const c = mid(from);
  let best: HTMLElement | null = null;
  let least = Infinity;
  for (const e of all) {
    const r = e.getBoundingClientRect();
    const m = mid(r);
    const ahead = (flat ? m.x - c.x : m.y - c.y) * sign;
    if (ahead < 6) continue;
    const gap = flat ? (sign > 0 ? r.left - from.right : from.left - r.right) : sign > 0 ? r.top - from.bottom : from.top - r.bottom;
    const aside = flat ? Math.max(0, r.top - from.bottom, from.top - r.bottom) : Math.max(0, r.left - from.right, from.left - r.right);
    const off = Math.abs(flat ? m.y - c.y : m.x - c.x);
    const cost = Math.max(0, gap) + aside * 2.5 + off * 0.25 + (gap < -10 ? 60 : 0);
    if (cost < least) (least = cost), (best = e);
  }
  return best;
}
