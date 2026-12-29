/** "Stand here": a ring on the floor that fills up while you are in it. Supply drops and data drives share it. */
import { goalRgb, paler } from '../readability';
import { type Ctx, type Point, TAU } from './event';

/** `share`: how full it is. `shown`: how clearly you see it, 0 to 1. */
export function standHere(c: Ctx, at: Point, r: number, clock: number, inside: boolean, share: number, shown = 1) {
  const rgb = goalRgb();
  c.globalAlpha = shown;
  const g = c.createRadialGradient(at.x, at.y, r * 0.45, at.x, at.y, r);
  g.addColorStop(0, `rgba(${rgb},0)`);
  g.addColorStop(1, `rgba(${rgb},${inside ? 0.2 : 0.11})`);
  c.fillStyle = g;
  c.beginPath();
  c.arc(at.x, at.y, r, 0, TAU);
  c.fill();
  c.strokeStyle = `rgba(${paler(rgb, 0.6)},0.85)`;
  c.lineWidth = 2;
  c.stroke();
  c.lineWidth = 5;
  c.strokeStyle = `rgba(${rgb},0.55)`;
  c.setLineDash([20, 13]);
  c.lineDashOffset = -clock * (inside ? 60 : 22);
  c.beginPath();
  c.arc(at.x, at.y, r - 7, 0, TAU);
  c.stroke();
  c.setLineDash([]);
  if (!inside) {
    // Arrows run inward: come here.
    const k = (clock * 0.9) % 1;
    c.fillStyle = `rgb(${paler(rgb, 0.28)})`;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const d = r + 26 - k * 40;
      c.save();
      c.translate(at.x + Math.cos(a) * d, at.y + Math.sin(a) * d);
      c.rotate(a + Math.PI);
      c.globalAlpha = shown * Math.sin(k * Math.PI);
      c.beginPath();
      c.moveTo(9, 0);
      c.lineTo(-4, -8);
      c.lineTo(0, 0);
      c.lineTo(-4, 8);
      c.fill();
      c.restore();
    }
  }
  if (share > 0) {
    c.globalAlpha = shown;
    c.strokeStyle = `rgb(${rgb})`;
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(at.x, at.y, r - 20, -Math.PI / 2, -Math.PI / 2 + TAU * share);
    c.stroke();
    c.lineCap = 'butt';
  }
  c.globalAlpha = 1;
}
