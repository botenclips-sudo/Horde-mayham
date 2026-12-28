/** Parking Lot: an evacuation point that was overrun. The cars still blink, the landing circle is still there, nobody came back. */
import { BORDER, WORLD_H, WORLD_W } from '../../maps';
import { around, BRICK, common, CRACKS, type Dress, LITTER, OIL, PUDDLES, tufts } from '../dress';
import type { Painter } from '../ground';
import { fit } from '../scene';

const W = WORLD_W;
const H = WORLD_H;
const MID = H / 2;
const TAU = Math.PI * 2;

/** The circle the helicopters landed on. It is also where every run starts. */
const PAD = { x: W / 2, y: MID, r: 122 };
/** Road flares around it, as an angle on the circle and the way the stick points. Most of them still burn. */
const FLARES = [0.35, 1.2, 1.95, 2.8, 3.5, 4.35, 5.1, 5.95].map((a, i) => ({
  x: PAD.x + Math.cos(a) * (PAD.r + 24),
  y: PAD.y + Math.sin(a) * (PAD.r + 24),
  turn: a * 2.7 + i,
  burns: i !== 2 && i !== 5,
}));
/** Police tape around the crime scene, corner by corner. The cones stand on the corners. */
const TAPE: [number, number][] = [[1688, 1256], [1812, 1312], [1786, 1448], [1590, 1470], [1548, 1360], [1566, 1262]];

type Dot = [x: number, y: number];

/** The landing circle, painted over the road in a hurry. */
function landingPad(p: Painter) {
  const { c } = p;
  c.save();
  c.translate(PAD.x, PAD.y);
  c.globalAlpha = 0.82;
  c.strokeStyle = c.fillStyle = p.worn('#bdbdb1', 1.15);
  c.lineWidth = 9;
  c.beginPath();
  c.arc(0, 0, PAD.r, 0, TAU);
  c.stroke();
  for (const x of [-37, 20]) c.fillRect(x, -50, 17, 92);
  c.fillRect(-22, -12, 44, 16);
  c.restore();
  p.text('EVAC 3', PAD.x, PAD.y + 76, 24, '#b98f2a', 0.85);
}

/** EVAC and an arrow along the lane, pointing to the landing circle: `d` 1 = right, -1 = left. */
function thisWay(p: Painter, x: number, y: number, d: number) {
  const { c } = p;
  p.text('EVAC', x - d * 44, y, 44, '#b98f2a', 0.8);
  c.save();
  c.translate(x + d * 66, y);
  c.scale(d, 1);
  c.globalAlpha = 0.8;
  c.fillStyle = p.worn('#b98f2a');
  c.beginPath();
  for (const [px, py] of [[48, 0], [16, -21], [16, -6.5], [-34, -6.5], [-34, 6.5], [16, 6.5], [16, 21]]) c.lineTo(px, py);
  c.fill();
  c.restore();
}

/** No parking in front of a gate: a box of slanted yellow lines. */
function hatched(p: Painter, x: number, y: number, w: number, h: number) {
  const { c } = p;
  c.save();
  c.globalAlpha = 0.62;
  c.fillStyle = c.strokeStyle = p.worn('#b98f2a', 1.1);
  c.lineWidth = 5;
  c.strokeRect(x, y, w, h);
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.beginPath();
  for (let u = -h; u < w; u += 34) {
    c.moveTo(x + u, y + h);
    c.lineTo(x + u + h, y);
  }
  c.stroke();
  c.restore();
}

/** Police tape blown to the ground between its cones. */
function tape(p: Painter, pts: Dot[]) {
  const { c } = p;
  const line = new Path2D();
  pts.forEach(([x, y], i) => {
    if (!i) return line.moveTo(x, y);
    const [px, py] = pts[i - 1];
    line.quadraticCurveTo((px + x) / 2 + p.rand(-14, 14), (py + y) / 2 + p.rand(-4, 16), x, y);
  });
  c.save();
  c.lineCap = 'round';
  for (const [d, color, w, dash] of [[2.2, 'rgba(0,0,0,0.5)', 4, []], [0, '#a07d1c', 3.4, []], [0, '#14110a', 1.7, [6, 8]], [-0.9, 'rgba(255,236,170,0.28)', 0.7, []]] as const) {
    c.save();
    c.translate(d * 0.7, d);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.setLineDash([...dash]);
    c.stroke(line);
    c.restore();
  }
  c.restore();
}

/** The chalk outline of somebody who got up again. */
function outline(p: Painter, x: number, y: number, turn: number) {
  const { c } = p;
  const body: Dot[] = [
    [4, -20], [12, -17], [22, -27], [27, -23], [18, -10], [11, -6], [10, 6], [15, 20], [21, 33], [14, 36], [6, 22], [0, 13], [-5, 23], [-8, 38], [-15, 36], [-11, 20], [-9, 5], [-10, -6],
    [-19, 5], [-25, 1], [-16, -13], [-10, -18], [-4, -20], [-6, -25], [-6, -31], [0, -35], [6, -31], [6, -25],
  ];
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(1.15, 1.15);
  c.strokeStyle = p.worn('#c9ccc8', 0.5);
  c.lineJoin = 'round';
  c.lineWidth = 2.8;
  c.globalAlpha = 0.85;
  c.stroke(p.wobbly(body, 0.5, 7));
  c.restore();
}

/** A cord pulled tight and gone slack again. */
function cord(p: Painter, [ax, ay]: Dot, [bx, by]: Dot) {
  const { c } = p;
  const mx = (ax + bx) / 2 + p.rand(-12, 12);
  const my = (ay + by) / 2 + p.rand(-8, 14);
  for (const [d, color, w] of [[1.4, 'rgba(0,0,0,0.45)', 1.5], [0, '#8d897c', 0.9]] as const) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(ax + d, ay + d);
    c.quadraticCurveTo(mx + d, my + d, bx + d, by + d);
    c.stroke();
  }
}

/** Everything that tells what happened here, story by story. */
function whatWasLeft(p: Painter) {
  const { c } = p;
  // Help fell from the sky once: a parachute, its cords still tied to the crates.
  p.put('chute', 938, 436, 0.12, 0.78, 0.86);
  for (const rim of [[1011, 409], [1021, 429], [1022, 448], [1010, 465], [991, 475], [972, 479], [956, 485]] as Dot[]) cord(p, rim, [1050 + p.rand(0, 10), 532 + p.rand(0, 18)]);

  // A family packed the red car and never drove off.
  p.put('drag', 472, 440, 2.5, 0.9);
  p.put('suitcase_open', 566, 432, 0.35);
  p.put('suitcase', 500, 292, -0.3);
  p.put('suitcase', 636, 424, 1.9, 0.92);
  p.put('backpack', 602, 288, 0.7);
  p.put('teddy', 524, 470, -0.8, 1.1);

  // The burnt car.
  p.put('scorch', 1104, 1046, 0.1, 1.02, 0.95);

  // The crime scene next to the police car.
  p.splat('guts', 1650, 1366, 92, 0.6, '#4a0d0a', 0.75);
  outline(p, 1652, 1366, 0.5);
  p.put('drag', 1772, 1392, 0.16, 0.95, 0.9);
  p.put('shells', 1602, 1306, 0.4);
  p.put('marker_1', 1610, 1282);
  p.put('marker_2', 1700, 1318);
  p.put('marker_3', 1622, 1428);
  tape(p, TAPE);

  // First aid, until there was nobody left to give it.
  p.put('tarp', 196, 1150, -0.06, 1, 0.97);
  p.splat('drop', 236, 1160, 60, 1, '#4a0d0a', 0.8);
  p.put('stretcher', 238, 1160, 1.5);
  p.put('stretcher', 372, 1130, 0.55);
  p.splat('spray', 392, 1112, 80, -0.4, '#4a0d0a', 0.75);
  p.put('bodybag', 128, 1262, 0.04);
  p.put('bodybag', 134, 1296, -0.05);
  p.put('bodybag', 226, 1288, 0.5);

  // The sign that sent everybody here.
  p.put('sign', 1926, 1040, -0.2);
  p.put('cart', 1822, 1016, 1.1);
  p.put('pallet', 2040, 1140, 0.3);
  p.put('pallet', 2028, 1196, -0.12, 0.95);
  p.put('sos', 1600, 560, -0.05, 1, 0.78);

  // The roadblocks at both ends, and the brass of those who held them.
  p.put('sawhorse', 226, 702, 0.1);
  p.put('sawhorse', 238, 906, -0.35);
  p.put('spikes', 236, 800, 1.5);
  p.put('sawhorse', 1958, 902, -0.08);
  p.put('sawhorse', 1948, 690, 0.5);
  p.put('spikes', 1926, 800, 1.66);
  for (const [x, y, a] of [[372, 742, 0], [384, 866, 1.8], [1564, 412, 2.6], [1672, 404, 4], [600, 1190, 5]] as const) p.put('shells', x, y, a);
  for (const f of FLARES) p.put('flare', f.x, f.y, f.turn);
  c.globalAlpha = 1;
}

export const lot: Dress = {
  art: ['street', 'blood', 'lot', 'evac', 'mat-asphalt', 'mat-concrete', 'mat-wear'],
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
    ...TAPE.slice(1, -1).map(([x, y], i) => ({ name: i === 1 ? 'cone_down' : 'cone_up', x, y })),
    { name: 'tyres', x: 92, y: 520 },
    { name: 'tyre', x: 128, y: 548 },
    { name: 'tyre', x: 2090, y: 1100 },
    { name: 'bags', x: 92, y: 1010 },
    { name: 'bags', x: 2104, y: 470 },
    { name: 'bags', x: 640, y: 84 },
    { name: 'tyres', x: 1560, y: 1522 },
  ],
  glow: [
    ...FLARES.filter((f) => f.burns).map((f) => ({ name: 'flare', x: f.x + Math.cos(f.turn) * 7, y: f.y + Math.sin(f.turn) * 7 })),
    { name: 'beacon', x: 206, y: 688 },
    { name: 'beacon', x: 1938, y: 892 },
  ],
  *floor(p) {
    const { c } = p;
    p.floor('asphalt', 0, 0, W, H);
    yield;
    // The through road is newer and darker.
    c.fillStyle = 'rgba(8,10,16,0.34)';
    c.fillRect(0, MID - 150, W, 300);
    p.tones(26, '0,0,0', 0.3, 120, 360);
    p.tones(16, '150,160,180', 0.09, 120, 340);
    yield;

    // Kerb and pavement along the walls.
    for (const y of [BORDER, H - BORDER - 22]) {
      p.floor('concrete', 0, y, W, 22, 0.75);
      const inner = y < MID ? y + 22 : y;
      c.fillStyle = 'rgba(0,0,0,0.55)';
      c.fillRect(0, y < MID ? inner : inner - 3, W, 3);
      c.fillStyle = 'rgba(200,205,210,0.3)';
      c.fillRect(0, y < MID ? inner - 2 : inner, W, 1.5);
    }
    yield;
    // Numbered bays with worn lines.
    const white = p.worn('#b9b9ae');
    const yellow = p.worn('#b98f2a', 1.2);
    let bay = 0;
    for (const y0 of [62, H - 232])
      for (let x = 160; x < W - 120; x += 110) {
        if (Math.abs(x - W / 2) < 120) continue;
        c.globalAlpha = 0.8;
        c.fillStyle = white;
        c.fillRect(x - 2.5, y0, 5, 170);
        if (Math.abs(x + 55 - W / 2) > 120 && x + 110 < W - 120) p.text(String(++bay).padStart(2, '0'), x + 55, y0 < MID ? y0 + 146 : y0 + 26, 27, '#b9b9ae', 0.8);
      }
    for (const y of [70, H - 224]) hatched(p, W / 2 - 104, y, 208, 154);
    yield;
    // Road edges and the dashed middle, which stops short of the landing circle.
    c.fillStyle = white;
    c.globalAlpha = 0.8;
    for (const y of [MID - 150, MID + 145]) c.fillRect(0, y, W, 5);
    c.globalAlpha = 0.85;
    c.fillStyle = yellow;
    for (let x = 70; x < W - 60; x += 110) if (Math.abs(x + 31 - PAD.x) > PAD.r + 36) c.fillRect(x, MID - 4, 62, 8);
    // Crossings at the two side gates.
    c.fillStyle = white;
    c.globalAlpha = 0.7;
    for (const x of [150, W - 210]) for (let y = MID - 134; y < MID + 130; y += 34) c.fillRect(x, y, 60, 18);
    c.globalAlpha = 1;
    thisWay(p, 740, MID + 74, 1);
    thisWay(p, 1470, MID - 74, -1);
    landingPad(p);
    yield;

    // Two pipes were dug up from the manholes to the pavement, long after the lines were painted.
    p.trench([[676, 612], [726, 610], [728, 372], [716, 210], [718, 66], [668, 66], [670, 226], [678, 380]]);
    yield;
    p.trench([[1474, 992], [1524, 990], [1530, 1160], [1518, 1330], [1522, 1534], [1470, 1534], [1468, 1322], [1478, 1150]]);
    yield;

    p.put('skid', 880, MID - 74, 0.05, 1, 0.9);
    p.put('skid', 1390, MID + 84, Math.PI + 0.08, 1.1, 0.85);
    p.put('skid', 760, 300, 0.5, 0.8, 0.6);
    p.scatter(CRACKS, 34, { r: 20, s: [0.7, 1.3], a: [0.7, 1] });
    p.scatter(OIL, 16, { r: 20, s: [0.6, 1.3], a: [0.6, 0.95] });
    yield;
    p.grimeAll(0.95);
    for (const [name, x, y, a, s] of [['pothole_a', 856, 912, 0, 0.8], ['pothole_b', 1296, 700, 1.4, 0.9], ['pothole_a', 1840, 1330, 2.4, 0.85], ['pothole_b', 420, 960, 0.6, 1], ['pothole_a', 1330, 1130, 4.2, 0.7], ['pothole_b', 330, 560, 3.3, 0.9]] as const)
      p.put(name, x, y, a, s);
    yield;
    // Nothing blows over the things somebody should see.
    p.keep = [[PAD.x - 130, PAD.y - 130, 260, 260], [810, 330, 270, 220], [1460, 490, 280, 140], [96, 1080, 220, 240], [1560, 1262, 250, 200], [1840, 990, 180, 110], [450, 262, 220, 230]];
    p.scatter(PUDDLES, 10, { r: 70, turn: false, s: [0.75, 1.25] });
    for (const [x, y] of [[700, 640], [1500, 960]]) p.put('manhole', x, y);
    for (const [x, y] of [[420, 78], [1780, 78], [820, H - 78], [1400, H - 78]]) p.put('drain', x, y);
    whatWasLeft(p);
    yield;
    p.scatter(['gravel_a'], 26, { r: 24, a: [0.6, 1] });
    p.scatter(['glass_a'], 9, { r: 10, near: 46 });
    yield;
    p.scatter(['leaves_a', 'leaves_b'], 26, { r: 20, s: [0.7, 1.1] });
    p.scatter(LITTER, 34, { r: 20, s: [0.75, 1], a: [0.7, 0.9] });
    tufts(p, 70);
  },
  *outside(p, out) {
    p.floor('asphalt', -out, -out, W + out * 2, H + out * 2);
    yield;
    // Pavement on the far side of the wall, then a street with abandoned cars.
    for (const [x, y, w, h] of [[-90, -90, W + 180, 60], [-90, H + 30, W + 180, 60], [-90, -30, 60, H + 60], [W + 30, -30, 60, H + 60]]) {
      p.floor('concrete', x, y, w, h);
      yield;
    }
    p.tones(40, '0,0,0', 0.4, 100, 300, -out, -out, W + out * 2, H + out * 2);
    around(p, 26, [130, 210], (x, y, side) => p.put(side < 2 ? p.pick(['car_red', 'car_blue', 'car_green', 'car_burnt']) : 'taxi_v', x, y, p.rand(-0.12, 0.12)));
  },
};
