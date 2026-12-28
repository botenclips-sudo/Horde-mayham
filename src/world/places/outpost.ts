/** Frozen Outpost: wind-packed snow, a frozen lake, huts with the lights still on. */
import { WORLD_H, WORLD_W } from '../../maps';
import { around, type Dress } from '../dress';
import type { Painter } from '../ground';
import { fit, type Piece, STREET_LAMP, type WallLook } from '../scene';

const W = WORLD_W;
const H = WORLD_H;
const LOGS: WallLook = { h: 'snow_h', v: 'snow_v', face: '#4b3a2a', mortar: '#120d09', row: 78, len: 20 };
const DRIFTS = ['drift_a', 'drift_b'] as const;

const pine = (x: number, y: number, s: number, b = false): Piece => ({ name: b ? 'pine_b' : 'pine', x, y, s });

/** Tyre tracks along a gentle curve. */
function drive(p: Painter, y: number, bend: number) {
  const f = (x: number) => y + Math.sin(x / 260) * bend;
  for (let x = 0; x < W + 250; x += 250) p.put('tread', x, f(x), Math.atan2(f(x + 60) - f(x - 60), 120), 1, 0.95);
}

export const outpost: Dress = {
  art: ['street', 'outpost', 'blood', 'mat-snow', 'mat-ice'],
  wall: LOGS,
  lamp: { ...STREET_LAMP, pool: '255,190,120', halo: '255,205,150' },
  mist: { rgb: '190,210,232', a: 0.2 },
  pale: 0.5,
  drum: 'drum_snow',
  gate: '48,52,60',
  solid: (w) => {
    if (w.kind === 'hut') return { ...fit('hut', w, 220), flip: w.x > W / 2 };
    if (w.kind === 'snowbank') return fit(w.w > w.h ? 'snowbank_h' : 'snowbank_v', w, 200);
    if (w.kind === 'crate') return { ...fit('crate_snow', w, 60), flip: w.x > W / 2 };
    return null;
  },
  loose: [],
  over: [pine(-34, 300, 1), pine(-60, 440, 1, true), pine(2236, 260, 1.05), pine(2256, 400, 1, true), pine(360, -40, 1), pine(500, -54, 1, true), pine(1640, -46, 1.1), pine(1790, -30, 0.9, true), pine(-40, 1180, 1.05), pine(-30, 1340, 1, true), pine(2240, 1290, 1.1), pine(540, 1640, 1.1), pine(690, 1650, 1, true), pine(1540, 1646, 1), pine(1680, 1636, 0.95, true)],
  *floor(p) {
    const { c } = p;
    p.floor('snow', 0, 0, W, H, 1.25);
    yield;
    p.tones(26, '40,58,84', 0.2, 130, 360);
    p.tones(12, '235,242,250', 0.12, 120, 300);
    yield;
    drive(p, H / 2 - 330, 16);
    yield;
    drive(p, H / 2 + 330, -16);
    yield;
    // Ice sheets: a hard edge of packed snow, its shadow, dark clear ice inside.
    for (const r of p.map.ice ?? []) {
      const k = 34;
      const x1 = r.x + r.w;
      const y1 = r.y + r.h;
      const shape = p.wobbly([[r.x + k, r.y], [x1 - k, r.y], [x1, r.y + k], [x1, y1 - k], [x1 - k, y1], [r.x + k, y1], [r.x, y1 - k], [r.x, r.y + k]], 4, 26);
      p.rim(shape, '232,240,248', 0.55, 30);
      p.area('ice', shape, [r.x - 12, r.y - 12, r.w + 24, r.h + 24], 1.2);
      c.save();
      c.clip(shape);
      // The bank throws its shadow onto the ice from the upper left.
      c.translate(5, 6);
      p.rim(shape, '6,18,30', 0.7, 26);
      c.translate(-9, -11);
      p.rim(shape, '225,240,250', 0.28, 12);
      c.restore();
    }
    yield;
    const wet = (x: number, y: number) => (p.map.ice ?? []).some((r) => x > r.x - 60 && x < r.x + r.w + 60 && y > r.y - 60 && y < r.y + r.h + 60);
    for (let i = 0; i < 46; i++) {
      const x = p.rand(80, W - 80);
      const y = p.rand(80, H - 80);
      if (!wet(x, y) && p.free(x, y, 50)) p.put(p.pick(DRIFTS), x, y, p.rand(-0.35, 0.1), p.rand(0.7, 1.2), p.rand(0.7, 1), p.rnd() < 0.5);
    }
    yield;
    // Drifts blown onto the edges of the ice.
    for (const r of p.map.ice ?? [])
      for (let i = 0; i < (r.w + r.h) / 60; i++) {
        const top = p.rnd() < 0.5;
        const u = p.rnd();
        if (p.rnd() < r.w / (r.w + r.h)) p.put(p.pick(DRIFTS), r.x + u * r.w, top ? r.y - 12 : r.y + r.h + 14, p.rand(-0.2, 0.2), p.rand(0.5, 0.9), 0.95);
        else p.put(p.pick(DRIFTS), top ? r.x - 12 : r.x + r.w + 12, r.y + u * r.h, 1.57 + p.rand(-0.2, 0.2), p.rand(0.4, 0.7), 0.95);
      }
    yield;
    for (let i = 0; i < 26; i++) {
      let x = p.rand(200, W - 200);
      let y = p.rand(200, H - 200);
      const a = p.rnd() * 6.3;
      for (let k = 0; k < 3; k++) {
        if (!wet(x, y) && p.free(x, y, 40)) p.put('prints', x, y, a + p.rand(-0.06, 0.06), 0.9, 0.85);
        x += Math.cos(a) * 172;
        y += Math.sin(a) * 172;
      }
    }
    for (const w of p.map.walls) if (w.kind !== 'border') for (let i = 0; i < 5; i++) p.put('drift_b', w.x + p.rnd() * w.w, w.y + (p.rnd() < 0.5 ? -4 : w.h + 6), p.rand(-0.1, 0.1), p.rand(0.5, 0.9), 0.95);
    p.grimeAll(1, 'snow_edge');
    yield;
    p.scatter(['carton', 'can', 'paper_a'], 12, { r: 16, s: [0.75, 1], a: [0.7, 0.9] });
  },
  *outside(p, out) {
    p.floor('snow', -out, -out, W + out * 2, H + out * 2, 1.25);
    yield;
    p.tones(30, '30,46,70', 0.3, 100, 300, -out, -out, W + out * 2, H + out * 2);
    yield;
    around(p, 130, [80, 330], (x, y) => p.put(p.rnd() < 0.55 ? 'pine' : 'pine_b', x, y, 0, p.rand(0.8, 1.15)));
  },
};
