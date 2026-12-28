/** Gun Roulette: the wheel over your head. After a wave the guns run by, slower and slower, until one of them is yours. */
import type { WeaponDef } from './data';
import { drawGunSide } from './gunArt';
import { FONT, HUD_AMBER, label } from './hud';

/** Seconds it turns, and stands still for you to read. */
const TURN = 1.6;
const STAY = 1.7;
const [W, H] = [128, 54];

export class Wheel {
  private t = 0;
  private at = 0;

  /** The last gun is the one it stops at. */
  constructor(private readonly guns: WeaponDef[], private readonly level: number) {}

  get waiting() {
    return this.t === 0;
  }
  get turning() {
    return this.t < TURN;
  }
  get done() {
    return this.t > TURN + STAY;
  }
  /** The gun in the window. */
  get gun() {
    return this.guns[this.at];
  }
  /** How far it has turned, in guns. */
  private get turned() {
    return (this.guns.length - 1) * (1 - (1 - Math.min(1, this.t / TURN)) ** 2.6);
  }

  /** Straight to the end: you have been told already. */
  stop() {
    this.t = Math.max(this.t, TURN);
    this.at = this.guns.length - 1;
  }

  /** 'next' when another gun comes into the window, 'yours' when it stops. */
  tick(dt: number): 'next' | 'yours' | '' {
    const was = this.turning;
    this.t += dt;
    if (was && !this.turning) {
      this.at = this.guns.length - 1;
      return 'yours';
    }
    const at = Math.round(this.turned);
    if (at === this.at) return '';
    this.at = at;
    return 'next';
  }

  /** Its middle at `x, y`. */
  draw(c: CanvasRenderingContext2D, x: number, y: number) {
    if (this.waiting) return;
    const [l, t, cut] = [x - W / 2, y - H / 2, 9];
    const fresh = Math.max(0, 1 - (this.t - TURN) / 0.35);
    const pop = this.turning ? 1 : 1 + 0.12 * fresh;
    c.save();
    c.globalAlpha = Math.min(1, this.t / 0.15, (TURN + STAY - this.t) / 0.3);
    c.translate(x, y);
    c.scale(pop, pop);
    c.translate(-x, -y);
    const frame = new Path2D();
    frame.moveTo(l + cut, t);
    frame.lineTo(l + W, t);
    frame.lineTo(l + W, t + H - cut);
    frame.lineTo(l + W - cut, t + H);
    frame.lineTo(l, t + H);
    frame.lineTo(l, t + cut);
    frame.closePath();
    c.fillStyle = 'rgba(7, 12, 19, 0.92)';
    c.fill(frame);
    c.save();
    c.clip(frame);
    if (!this.turning) {
      const glow = c.createRadialGradient(x, y, 4, x, y, W * 0.55);
      glow.addColorStop(0, `rgba(255, 214, 110, ${0.3 + 0.6 * fresh})`);
      glow.addColorStop(1, 'rgba(255, 190, 60, 0)');
      c.fillStyle = glow;
      c.fillRect(l, t, W, H);
    }
    const from = this.turned;
    for (let i = Math.max(0, Math.floor(from) - 1); i < Math.min(this.guns.length, from + 2); i++) drawGunSide(c, this.guns[i].id, x, y + (from - i) * H * 0.92, 104);
    // It is round: darker where it turns away.
    const shade = c.createLinearGradient(0, t, 0, t + H);
    for (const [at, a] of [[0, 0.85], [0.3, 0], [0.7, 0], [1, 0.85]]) shade.addColorStop(at, `rgba(5, 9, 15, ${a})`);
    c.fillStyle = shade;
    c.fillRect(l, t, W, H);
    c.restore();
    c.strokeStyle = this.turning ? 'rgba(240, 180, 41, 0.65)' : HUD_AMBER;
    c.lineWidth = this.turning ? 1.5 : 2.5;
    c.stroke(frame);
    // Two pointers at the middle.
    c.fillStyle = HUD_AMBER;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(x + side * (W / 2 - 7), y);
      c.lineTo(x + side * (W / 2 + 5), y - 7);
      c.lineTo(x + side * (W / 2 + 5), y + 7);
      c.fill();
    }
    if (!this.turning) {
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const { name } = this.guns[this.guns.length - 1];
      label(c, `${name}${this.level > 1 ? ` Lv${this.level}` : ''}`.toUpperCase(), x, t - 11, 15, '#ffe08a', FONT, 210);
    }
    c.restore();
  }
}
