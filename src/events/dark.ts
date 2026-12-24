/** Blackout: every lamp dies and only your torch and their eyes are left. Kills count double until the power is back. */
import { HALE, OKAFOR } from '../campaign';
import { clamp, type Field, pick, purse, rand, type Strip, WaveEvent } from './event';

const COLD = '#9fc4ff';
/** The lamps flicker, stay dead and flicker back on. */
const DYING = 1.5;
const OUT = 17;
const WAKING = 0.9;

export class Blackout extends WaveEvent {
  readonly kind = 'dark';
  private clunks = 0;
  private kills = 0;

  constructor(f: Field) {
    super(f);
    f.say(...pick([
      [HALE, "We're losing the grid! Watch for their eyes."],
      [OKAFOR, 'Power is failing. They love the dark!'],
      [HALE, 'Going dark. Torch up and keep shooting!'],
    ] as [string, string][]));
    f.sfx('relay', 0.8);
  }

  get dark() {
    const { t } = this;
    if (t < DYING) return this.blink(t / DYING);
    if (t < DYING + OUT) return 1;
    return 1 - this.blink(clamp((t - DYING - OUT) / WAKING, 0, 1));
  }

  /** Off and on a few times, never in step. */
  private blink(k: number) {
    if (k >= 1) return 1;
    return Math.sin(k * 41) + Math.sin(k * 67 + 1) > 1.1 - 2.4 * k ? 0.55 + 0.45 * k : 0.12 * k;
  }

  get xpBoost() {
    return this.t > DYING && !this.done ? 2 : 1;
  }

  update(dt: number) {
    const { f } = this;
    this.t += dt;
    if (this.t < DYING && this.t > 0.4 * (this.clunks + 1)) {
      this.clunks++;
      f.sfx('relay', 0.5 + 0.2 * this.clunks);
    }
    if (this.clunks < 90 && this.t >= DYING) {
      this.clunks = 90;
      f.sfx('powerdown');
      f.buzz('blast');
      f.warn('LIGHTS OUT', COLD);
      // A few that were waiting for this.
      for (let i = Math.min(3 + Math.floor(f.wave / 6), f.take(8)); i > 0; i--) {
        const at = f.wayIn();
        f.spawn('runner', at.x, at.y);
      }
    }
    if (this.t < DYING + OUT + WAKING) return;
    this.won = this.done = true;
    f.sfx('relay', 1);
    f.sfx('clear', 0.8);
    f.buzz('reward');
    f.flash('#dfeaff', 0.45, 0.5);
    f.banner('LIGHTS ON', `YOU MADE IT · +${Math.round(purse(f.wave) * 0.6)} 🪙`, COLD, '#ffd23f');
    f.coins(f.p.x + rand(-30, 30), f.p.y + rand(-30, 30), 8, Math.round(purse(f.wave) * 0.6));
  }

  onKill() {
    this.kills++;
  }

  strip(): Strip | null {
    const left = clamp(DYING + OUT - this.t, 0, OUT);
    if (left <= 0) return null;
    return { icon: '⚡', title: 'BLACKOUT', note: this.t < DYING ? 'POWER FAILING' : `DOUBLE XP · ${Math.ceil(left)}s`, share: left / OUT, color: COLD, hot: this.t < DYING };
  }
}
