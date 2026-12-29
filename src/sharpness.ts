/**
 * How sharp the game is drawn, in canvas pixels per pixel of the page (on a phone with room for the menus as they are,
 * see safeArea.ts). "Auto" looks for the sharpest picture this phone can keep up with: it starts with a guess, gives up
 * the moving shadows and then draws fewer pixels the moment a fight lags, and after a run without any lag it tries one
 * step more. What it found out is remembered on the device.
 */
import { shrink } from './safeArea';
import { settings } from './settings';

const STEPS = [1, 1.2, 1.5, 2, 2.5, 3];
/** Below this step fewer pixels no longer help much, so the game also has to draw simpler enemies. */
const PLENTY = 2;
const KEY = 'horde-sharpness';
/** Seconds of smooth fighting before a sharper picture is worth a try. */
const SMOOTH = 45;
/** So many times that before it tries a step again that lagged once: maybe the phone was only hot that day. */
const AGAIN = 8;
/** A phone that saves power (an iPhone in Low Power Mode, say) draws 30 pictures a second, however little there is to do. */
const SAVING = 1 / 30;
/** So many menu frames in a row at that pace, and it is no coincidence. */
const SURE = 24;

export class Sharpness {
  private at = guess();
  /** The highest step that has not lagged yet. */
  private top = STEPS.length - 1;
  private due = false;
  private rounds = 0;
  private avg = 1 / 60;
  private slow = 0;
  private smooth = 0;
  private steady = 0;
  private saving = false;
  private quick = 0;
  /** The shadows that move with the lights were too much for this phone. */
  private flat = false;

  constructor() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      const ok = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < STEPS.length;
      if (ok(s.at) && ok(s.top)) [this.at, this.top, this.due] = [Math.min(s.at, s.top), s.top, !!s.due];
      this.flat = !!s.flat;
    } catch {
      /* no storage, or a broken entry: the guess will do */
    }
  }

  get ratio(): number {
    return Math.min(window.devicePixelRatio || 1, (settings.quality === 'low' ? 1 : settings.quality === 'high' ? 3 : STEPS[this.at]) / shrink);
  }

  /** Do monsters and soldiers throw shadows in the lights around them? */
  get shadows(): boolean {
    return settings.quality === 'high' || (settings.quality === 'auto' && !this.flat);
  }

  /** A frame of a menu. There is next to nothing to do then, so it shows how fast this screen goes at best. */
  idle(dt: number) {
    this.steady = Math.min(SURE, Math.max(0, this.steady + (Math.abs(dt - SAVING) < 0.003 ? 1 : -2)));
    if (this.steady === SURE) this.saving = true;
    else if (!this.steady) this.saving = false;
  }

  /**
   * Watches the frame rate of a fight with `crowd` enemies. 'pixels' = draw fewer of them from now on (ratio has
   * changed), 'lite' = that and simpler enemies. `spare` switches off something the fight doesn't need, if there is
   * anything left: that goes before the picture gets worse.
   */
  watch(dt: number, crowd: number, spare?: () => boolean): '' | 'pixels' | 'lite' {
    this.avg += (dt - this.avg) * 0.05;
    if (settings.quality !== 'auto') return '';
    const plenty = this.at > PLENTY;
    // A few quicker frames, and it was not the battery that held the menus back.
    this.quick = Math.max(0, this.quick + (dt < 1 / 45 ? 1 : -0.25));
    if (this.quick > 3) this.saving = false;
    // 30 a second is lag, unless this screen has no more to give.
    const lag = this.saving ? 1 / 24 : plenty ? 1 / 50 : 1 / 45;
    this.slow = this.avg > lag && (plenty || crowd > 25) ? this.slow + dt : 0;
    if (this.slow > (plenty ? 1 : 2)) {
      if (spare?.()) {
        this.rest();
        return '';
      }
      // The shadows go before the picture gets worse.
      if (!this.flat) {
        this.flat = true;
        this.rounds = 0;
        this.save();
        this.rest();
        return '';
      }
      this.at = Math.max(0, this.at - 1);
      this.top = this.at;
      this.due = false;
      this.rounds = 0;
      this.save();
      // Give the new setting a fair try before stepping down again.
      this.rest();
      return plenty ? 'pixels' : 'lite';
    }
    if (crowd > 20 && this.avg < 1 / 56) this.smooth += dt;
    if (this.smooth > SMOOTH) this.praise();
    return '';
  }

  /** Forgets the last fight's frame rate. */
  rest() {
    this.avg = 1 / 60;
    this.slow = this.smooth = this.quick = 0;
  }

  private praise() {
    this.smooth = 0;
    if (this.due) return;
    if (STEPS[this.at] / shrink >= (window.devicePixelRatio || 1)) {
      // As sharp as this screen can be, and still time to spare: the shadows get another try.
      if (!this.flat || ++this.rounds < AGAIN) return;
      this.flat = false;
      this.rounds = 0;
      return this.save();
    }
    if (this.at >= this.top) {
      if (++this.rounds < AGAIN || this.at >= STEPS.length - 1) return;
      this.top++;
      this.rounds = 0;
    }
    this.due = true;
    this.save();
  }

  /** Whether a sharper picture should be tried. Every enemy has to be made anew for it: do that behind a loading card. */
  get waiting() {
    return this.due && settings.quality === 'auto';
  }

  /** Takes that step. */
  step() {
    if (!this.waiting) return;
    this.due = false;
    this.at = Math.min(this.at + 1, this.top);
    this.save();
  }

  private save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ at: this.at, top: this.top, due: this.due, flat: this.flat }));
    } catch {
      /* it will find out again next time */
    }
  }
}

/** Where to start on a device nobody has played on: by its memory (Safari does not tell, and is quick enough). */
function guess(): number {
  const gb = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  return Math.max(PLENTY, (gb >= 8 ? 4 : gb >= 4 ? 3 : 2) - ((navigator.hardwareConcurrency || 8) < 6 ? 1 : 0));
}
