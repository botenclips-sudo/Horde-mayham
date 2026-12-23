/** Gas Station: pumps on their islands, a road past the forecourt, and a looted store. */
import { BORDER, WORLD_H, WORLD_W } from '../../maps';
import { around, BRICK, common, CRACKS, type Dress, LITTER, OIL, PUDDLES, TUBE_LAMP, tufts } from '../dress';
import { fit, STREET_LAMP } from '../scene';

const W = WORLD_W;
const H = WORLD_H;
/** The road down the left side. */
const ROAD = [BORDER, 300] as const;
const STORE = [1490, 220, 370, 260] as const;

export const gas: Dress = {
  art: ['street', 'blood', 'lot', 'gas', 'mat-asphalt', 'mat-concrete', 'mat-tiles', 'mat-wear'],
  wall: BRICK,
  mist: { rgb: '132,136,146', a: 0.16 },
  // The store has a ceiling light, the forecourt has masts.
  lamp: (l) => (l.x > STORE[0] && l.y < STORE[1] + STORE[3] ? TUBE_LAMP : STREET_LAMP),
  drum: 'pump',
  solid: (w, i) => {
    if (w.kind === 'car') return fit({ '#c0c4c8': 'car_silver', '#8a2c2c': 'car_red' }[w.color ?? ''] ?? 'car_blue', w, 130);
    if (w.kind === 'concrete' && w.w > 400) return fit('island', w, 444);
    if (w.kind === 'crate' && w.h > 100) return fit('dumpster', w, 114);
    return common(w, i);
  },
  loose: [
    { name: 'cone_up', x: 640, y: 806 },
    { name: 'cone_down', x: 1160, y: 1008 },
    { name: 'tyres', x: 1930, y: 700 },
    { name: 'tyre', x: 1950, y: 892 },
    { name: 'bags', x: 2070, y: 716 },
    { name: 'bags', x: 2094, y: 880 },
    { name: 'bags', x: 1930, y: 214 },
    { name: 'cone_up', x: 366, y: 540 },
    { name: 'cone_up', x: 366, y: 640 },
    { name: 'cone_down', x: 380, y: 742 },
  ],
  floor: (p) => {
    const { c } = p;
    p.floor('concrete', 0, 0, W, H);
    p.tones(26, '0,0,0', 0.3, 120, 340);
    p.tones(14, '160,160,150', 0.08, 120, 320);

    // Road: darker tarmac, a kerb, worn paint.
    const [rx, rw] = ROAD;
    p.floor('asphalt', rx, 0, rw, H);
    c.fillStyle = 'rgba(8,10,16,0.3)';
    c.fillRect(rx, 0, rw, H);
    p.scatter(['patch_a', 'patch_b'], 5, { r: 60, turn: false, a: [0.6, 0.95] });
    p.floor('concrete', rx + rw, 0, 16, H, 0.7);
    c.fillStyle = 'rgba(0,0,0,0.6)';
    c.fillRect(rx + rw - 3, 0, 4, H);
    c.fillStyle = 'rgba(205,205,200,0.28)';
    c.fillRect(rx + rw + 1, 0, 2, H);
    const white = p.worn('#b9b9ae');
    const yellow = p.worn('#b98f2a', 1.2);
    c.globalAlpha = 0.85;
    c.fillStyle = yellow;
    for (let y = 30; y < H; y += 110) c.fillRect(rx + rw / 2 - 4, y, 8, 62);
    c.fillStyle = white;
    c.globalAlpha = 0.7;
    c.fillRect(rx + 16, 0, 5, H);
    c.fillRect(rx + rw - 22, 0, 5, H);

    // Filling bays around the pumps, with arrows for the lanes.
    for (const y of [700, 896, 1100]) c.fillRect(600, y, 600, 5);
    for (const x of [600, 898, 1195]) c.fillRect(x, 700, 5, 405);
    for (const [x, y, a] of [[750, 748, 0], [1050, 748, 0], [750, 950, Math.PI], [1050, 950, Math.PI], [750, 1056, 0]] as const) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.beginPath();
      for (const [px, py] of [[40, 0], [14, -15], [14, -5], [-40, -5], [-40, 5], [14, 5], [14, 15]]) c.lineTo(px, py);
      c.fill();
      c.restore();
    }
    // Parking bays by the store.
    for (let x = 1450; x <= 1900; x += 112) c.fillRect(x, 540, 5, 120);
    c.globalAlpha = 1;
    p.text('PUMP 1', 660, 724, 20, '#c9a227');
    p.text('PUMP 2', 660, 1080, 20, '#c9a227');
    p.text('KEEP CLEAR', 1995, 916, 22, '#b9b9ae', 0.6);
    p.text('STOP', 262, 1010, 62, '#b9b9ae', 0.6, -Math.PI / 2);

    // Inside the store: tiles, shelves on the floor, stock everywhere.
    p.floor('tiles', ...STORE, 1.5);
    p.floor('tiles', 1610, 478, 140, 44, 1.5);
    const [sx, sy, sw, sh] = STORE;
    c.fillStyle = 'rgba(96,70,40,0.16)';
    c.fillRect(sx, sy, sw, sh);
    for (const [x, y, w, h] of [[sx, sy, sw, 54], [sx, sy, 40, sh]]) {
      const g = w > h ? c.createLinearGradient(0, y, 0, y + h) : c.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.7)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(x, y, w, h);
    }
    c.fillStyle = '#17191b';
    c.fillRect(1624, 496, 112, 30);
    p.text('OPEN', 1680, 512, 17, '#8d9094', 0.6);
    p.put('shelf_a', 1720, 268, 0.05);
    p.put('shelf_b', 1788, 372, 1.45);
    p.put('shelf_b', 1560, 420, -0.22);
    for (let i = 0; i < 26; i++) p.put(p.pick(['carton', 'can', 'can', 'paper_a', 'paper_b']), p.rand(sx + 14, sx + sw - 14), p.rand(sy + 14, sy + sh - 14), p.rnd() * 6.3, p.rand(0.7, 1));
    p.put('glass_a', 1680, 540, 0.3, 1.1);
    p.put('glass_a', 1650, 470, 2.1, 0.8);

    p.put('skid', 210, 640, Math.PI / 2 + 0.06, 1.1, 0.9);
    p.put('skid', 460, 1130, 0.3, 0.9, 0.7);
    for (const [x, y] of [[800, 726], [1000, 730], [806, 1092], [1000, 1086], [800, 900], [1010, 908]]) p.put(p.pick(OIL), x + p.rand(-20, 20), y, p.rnd() * 6.3, p.rand(0.7, 1.2), 0.9);
    p.scatter(CRACKS, 34, { r: 20, s: [0.7, 1.3], a: [0.6, 1] });
    p.scatter(OIL, 10, { r: 20, s: [0.6, 1.2], a: [0.6, 0.9] });
    p.grimeAll(0.95);
    p.keep.push([STORE[0], STORE[1], STORE[2], STORE[3] + 60]);
    p.scatter(PUDDLES, 9, { r: 70, turn: false, s: [0.75, 1.2] });
    for (const [x, y] of [[560, 640], [1330, 1230]]) p.put('manhole', x, y);
    for (const [x, y] of [[352, 420], [352, 1180]]) p.put('drain', x, y);
    p.scatter(['gravel_a'], 18, { r: 24, a: [0.6, 1] });
    p.scatter(['leaves_a', 'leaves_b'], 20, { r: 20, s: [0.7, 1.1] });
    p.scatter(LITTER, 34, { r: 16, s: [0.75, 1], a: [0.7, 0.9] });
    tufts(p, 60);
  },
  outside: (p, out) => {
    p.floor('concrete', -out, -out, W + out * 2, H + out * 2);
    // The road runs on past the station.
    p.floor('asphalt', ROAD[0], -out, ROAD[1], out);
    p.floor('asphalt', ROAD[0], H, ROAD[1], out);
    p.tones(40, '0,0,0', 0.42, 100, 300, -out, -out, W + out * 2, H + out * 2);
    around(p, 20, [120, 210], (x, y, side) => p.put(side < 2 ? p.pick(['car_silver', 'car_blue', 'car_green', 'car_burnt']) : 'taxi_v', x, y, p.rand(-0.12, 0.12)));
  },
};
