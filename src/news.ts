/**
 * Small news at the bottom of the screen during a run: a line of text that comes and goes, or something
 * you just got, on its medal. One medal at a time; the rest wait their turn.
 */
import { FONT, label, labelWidth, TEXT } from './hud';
import { drawMedal, type Medal } from './medals';
import { glintSprite } from './vfx';

export interface Award {
  on: Medal;
  /** The symbol on the medal. */
  icon: string;
  /** What kind of thing it is: "Badge earned". */
  what: string;
  name: string;
  /** What it brings. */
  gain: string;
  color: string;
}

const LINE_T = 2.6;
const AWARD_T = 2.8;
/** With more waiting, the one on screen makes room early. */
const BUSY_T = 1.7;
const MEDAL_SIZE = 50;

let shade: HTMLCanvasElement | undefined;

/** A soft patch of dark, so words can be read over a burning car. It has no edge, so it isn't a box. */
function shadow() {
  if (shade) return shade;
  shade = document.createElement('canvas');
  shade.width = 128;
  shade.height = 32;
  const c = shade.getContext('2d')!;
  c.scale(4, 1);
  const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  for (const [at, a] of [[0, 0.72], [0.45, 0.6], [0.75, 0.25], [1, 0]]) g.addColorStop(at, `rgba(4,8,14,${a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 32, 32);
  return shade;
}

export class News {
  private lines: { text: string; t: number }[] = [];
  private awards: (Award & { t: number })[] = [];

  /** A line of text. Symbols in it become icons. */
  say(text: string) {
    this.lines.push({ text, t: 0 });
    if (this.lines.length > 3) this.lines.shift();
  }

  award(a: Award) {
    this.awards.push({ ...a, t: 0 });
  }

  clear() {
    this.lines = [];
    this.awards = [];
  }

  tick(dt: number) {
    for (const l of this.lines) l.t += dt;
    this.lines = this.lines.filter((l) => l.t < LINE_T);
    const a = this.awards[0];
    if (!a) return;
    a.t += dt;
    if (a.t > (this.awards.length > 1 ? BUSY_T : AWARD_T)) this.awards.shift();
  }

  /** Bottom up from `base`, around `mid`, no wider than `room`. */
  draw(ctx: CanvasRenderingContext2D, mid: number, base: number, room: number) {
    const a = this.awards[0];
    if (a) base -= this.drawAward(ctx, a, mid, base, room);
    const shown = this.lines.slice(-2);
    shown.forEach((l, i) => {
      ctx.globalAlpha = Math.min(1, l.t * 6, (LINE_T - l.t) * 2);
      label(ctx, l.text, mid, base - (shown.length - 1 - i) * 19, 14, '#e9f0f4', `600 ${TEXT}`, room);
    });
    ctx.globalAlpha = 1;
  }

  /** Returns how much room it takes up. */
  private drawAward(ctx: CanvasRenderingContext2D, a: Award & { t: number }, mid: number, base: number, room: number): number {
    const end = this.awards.length > 1 ? BUSY_T : AWARD_T;
    const came = Math.min(1, a.t / 0.26);
    const pop = 1 - (1 - came) ** 3;
    ctx.save();
    ctx.globalAlpha = Math.min(1, a.t * 8, (end - a.t) * 5);
    ctx.translate(mid, base - 14 + (1 - pop) * 18);
    ctx.textAlign = 'left';
    const gainW = labelWidth(ctx, a.gain, 16, FONT);
    const nameW = Math.min(room - MEDAL_SIZE - 22 - gainW, labelWidth(ctx, a.name, 17, FONT));
    const w = MEDAL_SIZE + 8 + nameW + 14 + gainW;
    ctx.drawImage(shadow(), -w * 0.72, -38, w * 1.44, 76);
    const x = -w / 2;
    // The medal lands with a bounce and catches the light.
    const size = MEDAL_SIZE * (1 + 0.55 * (1 - pop) - 0.08 * Math.sin(Math.min(1, a.t / 0.4) * Math.PI));
    drawMedal(ctx, a.on, x + MEDAL_SIZE / 2, 0, size, a.icon);
    const g = Math.sin(Math.max(0, Math.min(1, (a.t - 0.2) / 0.45)) * Math.PI);
    if (g > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= g;
      ctx.translate(x + MEDAL_SIZE * 0.7, -MEDAL_SIZE * 0.2);
      ctx.rotate(a.t * 2);
      ctx.drawImage(glintSprite('#ffe9b0'), -17 * g, -17 * g, 34 * g, 34 * g);
      ctx.restore();
    }
    const left = x + MEDAL_SIZE + 8;
    label(ctx, a.what.toUpperCase(), left, -11, 10.5, a.color, `700 ${TEXT}`);
    label(ctx, a.name, left, 5, 17, '#ffffff', FONT, nameW);
    label(ctx, a.gain, left + nameW + 14, 4, 16, a.gain.includes('🧠') ? '#ff9ad4' : '#cfe0ea', FONT);
    ctx.restore();
    return 50;
  }
}
