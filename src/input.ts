import { settings } from './settings';

// Keyboard + mouse on desktop, twin floating joysticks + buttons on touch screens, and controllers (see pad.ts).

export interface Vec {
  x: number;
  y: number;
}

export interface Stick {
  id: number;
  ox: number;
  oy: number;
  x: number;
  y: number;
}

export interface TouchButton {
  id: string;
  x: number;
  y: number;
  r: number;
  label: string;
  /** A tap zone over part of the HUD (the weapon plate): not drawn as a round button. */
  hidden?: boolean;
  /** Not for tapping: it shows how that thing is doing, and the key or controller button for it. */
  key?: string;
}

export const STICK_RADIUS = 60;

export class Input {
  keys = new Set<string>();
  mouse = { x: 0, y: 0, down: false };
  touchMode = false;
  move: Stick | null = null;
  aim: Stick | null = null;
  buttons: TouchButton[] = [];
  heldButtons = new Set<string>();
  /** The controller in your hands: its sticks, the trigger, and what is printed on the button for something. */
  pad: { move: Vec; aim: Vec; fire: boolean; key: (what: string) => string } | null = null;
  /** Page pixels per pixel of the game (see Game.resize). */
  unit = 1;
  private pressed = new Set<string>();
  private buttonPointers = new Map<number, string>();
  /** Thumbs on the glass with the stick each one holds, and keys held down. A reset doesn't lift them: see regrip. */
  private thumbs = new Map<number, { stick: Stick; side: 'move' | 'aim' }>();
  private downKeys = new Set<string>();
  private loose = false;

  constructor(private el: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (!this.downKeys.has(k)) this.pressed.add(k);
      this.keys.add(k);
      this.downKeys.add(k);
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
      this.downKeys.delete(e.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.reset();
      this.thumbs.clear();
      this.downKeys.clear();
    });

    el.addEventListener('pointerdown', (e) => this.down(e));
    el.addEventListener('pointermove', (e) => this.moveP(e));
    // On the window: a thumb may leave the glass over a menu that opened under it.
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    // An iPhone takes a thumb that comes in from the edge of the screen for "back to the last page".
    el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    el.addEventListener(
      'wheel',
      (e) => {
        this.pressed.add(e.deltaY > 0 ? 'wheeldown' : 'wheelup');
      },
      { passive: true },
    );
  }

  /** Lets go of everything: the fight stops here. */
  reset() {
    this.keys.clear();
    this.mouse.down = false;
    this.move = null;
    this.aim = null;
    this.heldButtons.clear();
    this.buttonPointers.clear();
    this.loose = true;
  }

  /**
   * The fight goes on: thumbs and keys that were down all the time count again. Without this the soldier
   * stands still after every perk, until you lift your thumb and press once more.
   */
  regrip() {
    if (!this.loose) return;
    this.loose = false;
    for (const { stick, side } of this.thumbs.values()) this[side] = stick;
    for (const k of this.downKeys) this.keys.add(k);
  }

  /** True once per press of `key` (keyboard key or touch button id). */
  consume(key: string): boolean {
    if (this.pressed.has(key)) {
      this.pressed.delete(key);
      return true;
    }
    return false;
  }

  /** Presses a key or button for you (controllers do). */
  press(key: string) {
    this.pressed.add(key);
  }

  /** True if any key or button went down since the last frame. */
  anyPressed() {
    return this.pressed.size > 0;
  }

  /** True while you do anything at all. */
  anything() {
    const { pad } = this;
    return !!(this.move || this.aim || this.mouse.down || this.keys.size || this.pressed.size || (pad && (pad.fire || pad.move.x || pad.move.y || pad.aim.x || pad.aim.y)));
  }

  clearPressed() {
    this.pressed.clear();
  }

  private down(e: PointerEvent) {
    e.preventDefault();
    const x = e.clientX / this.unit;
    const y = e.clientY / this.unit;
    if (e.pointerType === 'mouse') {
      this.touchMode = false;
      this.mouse.x = x;
      this.mouse.y = y;
      // Buttons (like pause) are clickable with the mouse too.
      const b = this.hitButton(x, y);
      if (b) {
        this.pressed.add(b);
        return;
      }
      if (e.button === 0) this.mouse.down = true;
      if (e.button === 2) this.pressed.add('dash');
      return;
    }
    this.touchMode = true;
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const b = this.hitButton(x, y);
    if (b) {
      this.pressed.add(b);
      this.heldButtons.add(b);
      this.buttonPointers.set(e.pointerId, b);
      return;
    }
    // Move with the left thumb, aim with the right (swapped for left-handed players).
    const side = e.clientX < window.innerWidth / 2 !== settings.leftHanded ? 'move' : 'aim';
    if (this[side]) return;
    const stick: Stick = { id: e.pointerId, ox: x, oy: y, x, y };
    this[side] = stick;
    this.thumbs.set(e.pointerId, { stick, side });
  }

  private moveP(e: PointerEvent) {
    const x = e.clientX / this.unit;
    const y = e.clientY / this.unit;
    if (e.pointerType === 'mouse') {
      this.mouse.x = x;
      this.mouse.y = y;
      return;
    }
    const s = this.thumbs.get(e.pointerId)?.stick;
    if (!s) return;
    s.x = x;
    s.y = y;
    // Drag the stick base along so the thumb never runs out of range.
    const dx = s.x - s.ox;
    const dy = s.y - s.oy;
    const d = Math.hypot(dx, dy);
    if (d > STICK_RADIUS * 1.4) {
      s.ox = s.x - (dx / d) * STICK_RADIUS * 1.4;
      s.oy = s.y - (dy / d) * STICK_RADIUS * 1.4;
    }
  }

  private up(e: PointerEvent) {
    if (e.pointerType === 'mouse') {
      if (e.button === 0) this.mouse.down = false;
      return;
    }
    const b = this.buttonPointers.get(e.pointerId);
    if (b) {
      this.heldButtons.delete(b);
      this.buttonPointers.delete(e.pointerId);
    }
    const t = this.thumbs.get(e.pointerId);
    if (!t) return;
    this.thumbs.delete(e.pointerId);
    if (this[t.side] === t.stick) this[t.side] = null;
  }

  private hitButton(x: number, y: number): string | null {
    // Generous touch slop; when two buttons are in reach, the closer one wins.
    let best: string | null = null;
    let bestD = Infinity;
    for (const b of this.buttons) {
      if (b.key) continue;
      const d = Math.hypot(x - b.x, y - b.y);
      if (d <= b.r + 14 && d - b.r < bestD) {
        best = b.id;
        bestD = d - b.r;
      }
    }
    return best;
  }

  /** Movement direction, length 0..1. */
  moveVec(): Vec {
    if (this.move) return stickVec(this.move);
    if (this.pad && (this.pad.move.x || this.pad.move.y)) return this.pad.move;
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    const d = Math.hypot(x, y);
    return d > 0 ? { x: x / d, y: y / d } : { x: 0, y: 0 };
  }
}

export function stickVec(s: Stick): Vec {
  let x = (s.x - s.ox) / STICK_RADIUS;
  let y = (s.y - s.oy) / STICK_RADIUS;
  const d = Math.hypot(x, y);
  if (d > 1) {
    x /= d;
    y /= d;
  }
  return { x, y };
}

/**
 * Browsers only make clicks out of the first finger on the glass. With a thumb resting on the stick, the other
 * one could tap a perk card or GO as often as it liked and nothing happened. This gives every finger its click.
 */
export function clickWithAnyFinger() {
  const taps = new Map<number, { on: HTMLElement; x: number; y: number }>();
  const target = (e: PointerEvent) => document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('button, a, label, summary, [role="button"]');
  document.addEventListener('pointerdown', (e) => {
    const on = e.pointerType === 'touch' && !e.isPrimary && target(e);
    if (on) taps.set(e.pointerId, { on, x: e.clientX, y: e.clientY });
  });
  document.addEventListener('pointerup', (e) => {
    const tap = taps.get(e.pointerId);
    if (!tap) return;
    taps.delete(e.pointerId);
    if (target(e) !== tap.on || Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 24) return;
    // `detail` is what tells a finger from a key press.
    tap.on.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: e.clientX, clientY: e.clientY }));
  });
  document.addEventListener('pointercancel', (e) => taps.delete(e.pointerId));
}
