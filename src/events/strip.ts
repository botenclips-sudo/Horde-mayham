/** The line at the top of the screen that says what a wave event wants from you. */
import { bar, FONT, label, MONO } from '../hud';
import { plate, timeRing } from '../hudArt';
import { drawIcon } from '../icons';
import type { Ctx, Strip } from './event';

/** How much bigger it is while it is new. */
const BIG = 0.22;

/**
 * Big when it comes up, then it steps back. `age`: seconds it has been up. Above `clear` the corners of the
 * screen are taken and it has only `room` to be wide; if that is too tight it moves down there. Returns where
 * the next thing may start.
 */
export function drawStrip(c: Ctx, s: Strip, mid: number, top: number, room: number, clear: number, age: number, clock: number): number {
  const grow = 1 + BIG * Math.min(1, Math.max(0, (1.9 - age) / 0.35)) * Math.min(1, age / 0.18);
  if (top < clear && room / (1 + BIG) < 250) top = clear;
  const w = top < clear ? Math.min(286, room / (1 + BIG)) : 286;
  const h = 34;
  c.save();
  c.globalAlpha = Math.min(1, age * 6);
  c.translate(mid, top + 3);
  c.scale(grow, grow);
  const beat = s.hot && Math.sin(clock * 13) > 0;
  plate(c, -w / 2, 0, w, h, beat ? '#ffffff' : s.color, beat ? 'rgba(70,16,12,0.84)' : 'rgba(8,13,19,0.8)');
  const x = -w / 2 + 20;
  // The icon in a ring that is as full as the bar.
  c.fillStyle = 'rgba(0,0,0,0.55)';
  c.beginPath();
  c.arc(x, h / 2, 14, 0, 7);
  c.fill();
  timeRing(c, x, h / 2, 13.5, s.share, s.color, 2.5);
  drawIcon(c, s.icon, x, h / 2, 18);
  const left = x + 22;
  const right = w / 2 - 10;
  c.textAlign = 'right';
  const note = label(c, s.note, right, 12, 12, beat ? '#ffffff' : s.color, MONO, (right - left) * 0.62);
  c.textAlign = 'left';
  label(c, s.title, left, 12, 14, '#fff', FONT, right - left - note - 10);
  bar(c, left, 23, right - left, 5, s.share, beat ? '#ffffff' : s.color);
  c.restore();
  return top + 3 + h * grow + 4;
}
