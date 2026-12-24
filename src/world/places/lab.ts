/** Hive Lab: once spotless tiles, specimens in glowing tubes, a containment zone that did not contain. */
import { WORLD_H, WORLD_W } from '../../maps';
import { around, CRACKS, type Dress, TUBE_LAMP } from '../dress';
import { fit, type WallLook } from '../scene';

const W = WORLD_W;
const H = WORLD_H;
const PANEL: WallLook = { h: 'panel_h', v: 'panel_v', face: '#48545b', mortar: '#0f1417', row: 39, len: 80, strip: 'rgba(120,226,240,0.85)' };

export const lab: Dress = {
  art: ['street', 'blood', 'lab', 'mat-clinic', 'mat-concrete', 'mat-wear'],
  wall: PANEL,
  lamp: { ...TUBE_LAMP, pool: '150,214,226' },
  mist: { rgb: '110,150,150', a: 0.13 },
  gate: '12,15,16',
  solid: (w) => {
    const hor = w.w > w.h;
    if (w.kind === 'glass') return fit(hor ? 'glass_h' : 'glass_v', w, hor ? 181 : 111);
    if (w.kind === 'tube') return fit((w.x + w.y) % 3 === 0 ? 'tube_b' : 'tube_a', w, 56);
    if (w.kind === 'bench') return hor ? { ...fit('bench_h', w, 200), flip: w.x > W / 2 } : fit(w.h > 140 ? 'bench_v' : 'bench_s', w, w.h > 140 ? 160 : 130);
    return null;
  },
  loose: [],
  *floor(p) {
    const { c } = p;
    const m = W / 2;
    const n = H / 2;
    p.floor('clinic', 0, 0, W, H);
    yield;
    p.gaps('clinic', 12, 3);
    yield;
    p.tones(24, '0,0,0', 0.32, 120, 340);
    p.tones(12, '170,210,214', 0.07, 120, 300);
    yield;

    // Containment zone: a worn hazard band around the chamber, the sign in the middle.
    const yellow = p.worn('#a8801f');
    c.save();
    c.beginPath();
    c.rect(790, 560, 620, 480);
    c.rect(822, 592, 556, 416);
    c.clip('evenodd');
    c.fillStyle = 'rgba(14,16,17,0.66)';
    c.fillRect(790, 560, 620, 480);
    c.fillStyle = yellow;
    for (let i = -560; i < 640; i += 44) {
      c.beginPath();
      c.moveTo(m + i, 540);
      c.lineTo(m + i + 22, 540);
      c.lineTo(m + i + 22 - 520, 1060);
      c.lineTo(m + i - 520, 1060);
      c.fill();
    }
    c.restore();
    p.put('biohazard', m, n - 12, 0, 1.12, 0.62);
    p.text('ZONE 0', m, n + 124, 34, '#a8801f', 0.7);
    yield;
    // Lanes to the four exits.
    for (const [x, y, a] of [[m, 380, -Math.PI / 2], [m, 1220, Math.PI / 2], [500, n, Math.PI], [1700, n, 0]] as const) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.globalAlpha = 0.75;
      c.fillStyle = yellow;
      c.beginPath();
      for (const [px, py] of [[44, 0], [4, -26], [4, -10], [-44, -10], [-44, 10], [4, 10], [4, 26]]) c.lineTo(px, py);
      c.fill();
      c.restore();
    }
    yield;
    // Pads around the laser consoles.
    for (const k of p.map.consoles ?? []) {
      c.fillStyle = 'rgba(16,19,21,0.62)';
      c.beginPath();
      c.arc(k.x, k.y, 53, 0, 6.3);
      c.fill();
      c.strokeStyle = p.worn('#8d2a2a');
      c.lineWidth = 9;
      c.setLineDash([22, 11]);
      c.stroke();
      c.setLineDash([]);
    }
    c.globalAlpha = 1;
    for (const [x, y, s] of [[420, 180, 'SECTOR A'], [1780, 180, 'SECTOR B'], [420, 1430, 'SECTOR C'], [1780, 1430, 'SECTOR D']] as const) p.text(s, x, y, 26, '#aab6b8', 0.5);
    for (const [x, y] of [[420, 620], [1780, 980], [700, 1300], [1500, 300]]) p.put('drainage', x, y);
    yield;

    // Broken tubes emptied themselves over the floor.
    for (const w of p.map.walls) {
      if (w.kind !== 'tube') continue;
      const broken = (w.x + w.y) % 3 === 0;
      for (let i = 0; i < (broken ? 5 : 1); i++) p.splat('drop', w.x + 28 + p.rand(-46, 46), w.y + 28 + p.rand(10, 62), p.rand(60, broken ? 150 : 80), p.rnd() * 6.3, '#1f5a44', p.rand(0.45, 0.8));
      if (broken) p.put('glass_a', w.x + 28 + p.rand(-30, 30), w.y + 66, p.rnd() * 6.3, 1.1);
    }
    for (let i = 0; i < 12; i++) p.splat('drop', p.rand(140, W - 140), p.rand(140, H - 140), p.rand(50, 120), p.rnd() * 6.3, '#6a1f4e', p.rand(0.3, 0.55));
    yield;
    // Somebody was dragged away. Several somebodies.
    for (let i = 0; i < 12; i++) {
      const x = p.rand(180, W - 180);
      const y = p.rand(180, H - 180);
      const a = p.rnd() * 6.3;
      p.splat('guts', x, y, p.rand(70, 110), a, '#5a0c0a', 0.8);
      for (let k = 1; k < 5; k++) p.splat('spray', x + Math.cos(a) * k * 38, y + Math.sin(a) * k * 38, 92 - k * 9, a, '#560d0b', 0.7 - k * 0.11);
    }
    yield;
    p.scatter(CRACKS, 18, { r: 20, s: [0.6, 1.1], a: [0.5, 0.85] });
    p.grimeAll(0.8);
    yield;
    p.scatter(['glass_a'], 14, { r: 6, near: 50, s: [0.7, 1.1] });
    p.scatter(['paper_a', 'paper_b'], 64, { r: 12, s: [0.8, 1.05], a: [0.75, 0.95] });
    p.scatter(['puddle_a', 'puddle_c'], 6, { r: 60, turn: false, s: [0.6, 1], a: [0.5, 0.7] });
  },
  *outside(p, out) {
    p.floor('clinic', -out, -out, W + out * 2, H + out * 2);
    yield;
    p.c.fillStyle = 'rgba(6,9,11,0.5)';
    p.c.fillRect(-out, -out, W + out * 2, H + out * 2);
    around(p, 44, [100, 240], (x, y, side) => p.put(p.pick(['tube_a', 'tube_a', 'tube_b', side < 2 ? 'bench_h' : 'bench_v']), x, y));
  },
};
