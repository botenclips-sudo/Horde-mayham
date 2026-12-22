/** Parking Lot: wet tarmac, abandoned cars, a police car still flashing. */
import { BORDER, WORLD_H, WORLD_W } from '../../maps';
import { around, BRICK, common, CRACKS, type Dress, LITTER, OIL, PUDDLES, tufts } from '../dress';
import { fit } from '../scene';

export const lot: Dress = {
  art: ['street', 'blood', 'lot', 'mat-asphalt', 'mat-concrete', 'mat-wear'],
  mist: { rgb: '118,136,164', a: 0.22 },
  wall: BRICK,
  solid: (w, i) => {
    if (w.kind !== 'car') return common(w, i);
    const name = { '#8a2c2c': 'car_red', '#2c4f8a': 'police', '#c9a227': 'taxi_v', '#3f6b3a': 'car_burnt' }[w.color ?? ''] ?? 'car_blue';
    return fit(name, w, 130);
  },
  loose: [
    { name: 'cone_up', x: 1452, y: 402 },
    { name: 'cone_down', x: 1748, y: 412 },
    { name: 'cone_up', x: 752, y: 1282 },
    { name: 'cone_down', x: 452, y: 1206 },
    { name: 'tyres', x: 92, y: 520 },
    { name: 'tyre', x: 128, y: 548 },
    { name: 'tyre', x: 2090, y: 1100 },
    { name: 'bags', x: 92, y: 1010 },
    { name: 'bags', x: 2104, y: 470 },
    { name: 'bags', x: 640, y: 84 },
    { name: 'tyres', x: 1560, y: 1522 },
  ],
  floor: (p) => {
    const { c } = p;
    const W = WORLD_W;
    const H = WORLD_H;
    const mid = H / 2;
    p.floor('asphalt', 0, 0, W, H);
    // The through road is newer and darker.
    c.fillStyle = 'rgba(8,10,16,0.34)';
    c.fillRect(0, mid - 150, W, 300);
    p.tones(26, '0,0,0', 0.3, 120, 360);
    p.tones(16, '150,160,180', 0.09, 120, 340);
    p.scatter(['patch_a', 'patch_b'], 9, { r: 60, turn: false, s: [0.8, 1.25], a: [0.6, 0.95] });

    // Kerb and pavement along the walls.
    for (const y of [BORDER, H - BORDER - 22]) {
      p.floor('concrete', 0, y, W, 22, 0.75);
      const inner = y < mid ? y + 22 : y;
      c.fillStyle = 'rgba(0,0,0,0.55)';
      c.fillRect(0, y < mid ? inner : inner - 3, W, 3);
      c.fillStyle = 'rgba(200,205,210,0.3)';
      c.fillRect(0, y < mid ? inner - 2 : inner, W, 1.5);
    }
    // Parking bays with worn lines.
    const white = p.worn('#b9b9ae');
    const yellow = p.worn('#b98f2a', 1.2);
    c.fillStyle = white;
    c.globalAlpha = 0.8;
    for (let x = 160; x < W - 120; x += 110)
      for (const y0 of [62, H - 232]) if (Math.abs(x - W / 2) >= 120) c.fillRect(x - 2.5, y0, 5, 170);
    // Road edges and the dashed middle.
    for (const y of [mid - 150, mid + 145]) c.fillRect(0, y, W, 5);
    c.globalAlpha = 0.85;
    c.fillStyle = yellow;
    for (let x = 70; x < W - 60; x += 110) c.fillRect(x, mid - 4, 62, 8);
    // Crossings at the two side gates and turn arrows on the road.
    c.fillStyle = white;
    c.globalAlpha = 0.7;
    for (const x of [150, W - 210]) for (let y = mid - 134; y < mid + 130; y += 34) c.fillRect(x, y, 60, 18);
    for (const [x, y, a] of [
      [620, mid - 75, Math.PI],
      [1580, mid + 75, 0],
    ] as const) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.beginPath();
      for (const [px, py] of [[52, 0], [18, -20], [18, -6], [-52, -6], [-52, 6], [18, 6], [18, 20]]) c.lineTo(px, py);
      c.fill();
      c.restore();
    }
    c.globalAlpha = 1;

    p.put('skid', 930, mid - 70, 0.05, 1, 0.9);
    p.put('skid', 1380, mid + 84, Math.PI + 0.08, 1.1, 0.85);
    p.put('skid', 760, 300, 0.5, 0.8, 0.6);
    p.scatter(CRACKS, 34, { r: 20, s: [0.7, 1.3], a: [0.7, 1] });
    p.scatter(OIL, 16, { r: 20, s: [0.6, 1.3], a: [0.6, 0.95] });
    p.grimeAll(0.95);
    p.scatter(PUDDLES, 11, { r: 70, turn: false, s: [0.75, 1.25] });
    for (const [x, y] of [[700, 640], [1500, 960]]) p.put('manhole', x, y);
    for (const [x, y] of [[420, 78], [1780, 78], [820, H - 78], [1400, H - 78]]) p.put('drain', x, y);
    p.scatter(['gravel_a'], 26, { r: 24, a: [0.6, 1] });
    p.scatter(['glass_a'], 9, { r: 10, near: 46 });
    p.scatter(['leaves_a', 'leaves_b'], 26, { r: 20, s: [0.7, 1.1] });
    p.scatter(LITTER, 24, { r: 20, s: [0.75, 1], a: [0.7, 0.9] });
    tufts(p, 70);
  },
  outside: (p, out) => {
    const W = WORLD_W;
    const H = WORLD_H;
    p.floor('asphalt', -out, -out, W + out * 2, H + out * 2);
    // Pavement on the far side of the wall, then a street with abandoned cars.
    for (const [x, y, w, h] of [[-90, -90, W + 180, 60], [-90, H + 30, W + 180, 60], [-90, -30, 60, H + 60], [W + 30, -30, 60, H + 60]]) p.floor('concrete', x, y, w, h);
    p.tones(40, '0,0,0', 0.4, 100, 300, -out, -out, W + out * 2, H + out * 2);
    around(p, 26, [130, 210], (x, y, side) => p.put(side < 2 ? p.pick(['car_red', 'car_blue', 'car_green', 'car_burnt']) : 'taxi_v', x, y, p.rand(-0.12, 0.12)));
  },
};
