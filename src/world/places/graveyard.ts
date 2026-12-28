/** Graveyard: gravel paths between leaning stones, open graves, dead trees reaching over the wall. */
import { BORDER, isInnerGate, WORLD_H, WORLD_W } from '../../maps';
import { around, type Dress, tufts } from '../dress';
import { fit, type Piece, type WallLook } from '../scene';

const W = WORLD_W;
const H = WORLD_H;
const STONE: WallLook = { h: 'stone_h', v: 'stone_v', face: '#474b47', mortar: '#191b19', row: 15, len: 32 };
const CLUMPS = ['clump_a', 'clump_b'] as const;

const tree = (x: number, y: number, s: number, flip = false): Piece => ({ name: 'tree', x, y, s, flip, thin: true });

export const graveyard: Dress = {
  art: ['street', 'blood', 'graveyard', 'mat-grass', 'mat-gravel'],
  wall: STONE,
  lamp: { head: 'lantern', height: 64, stand: 'post', pool: '255,150,70', halo: '255,170,90', bulb: '255,222,160', a: 0.26 },
  mist: { rgb: '128,150,146', a: 0.34 },
  gate: '20,15,10',
  solid: (w, i) => {
    if (w.kind === 'crypt') return { ...fit(w.y < H / 2 ? 'crypt' : 'crypt_b', w, 176), flip: w.x > W / 2 };
    if (w.kind === 'pillar') return fit('angel', w, 68);
    if (w.kind === 'grave') return { name: ['grave_0', 'grave_1', 'grave_0', 'grave_2'][(i * 7) % 4], x: w.x + w.w / 2, y: w.y + w.h / 2 - 1, s: 1.12 };
    return null;
  },
  loose: [
    { name: 'candles', x: 1064, y: 846 },
    { name: 'candles', x: 1140, y: 750, flip: true },
    { name: 'candles', x: 672, y: 548 },
    { name: 'candles', x: 1452, y: 1038, flip: true },
    { name: 'candles', x: 516, y: 330 },
    { name: 'candles', x: 1684, y: 1330 },
  ],
  over: [tree(-46, 420, 1.15), tree(2246, 330, 1.1, true), tree(500, -52, 1.05), tree(1500, -58, 1.2, true), tree(-40, 1290, 1.05, true), tree(2242, 1240, 1.2), tree(640, 1656, 1.15, true), tree(1700, 1650, 1.1)],
  *floor(p) {
    p.floor('grass', 0, 0, W, H);
    yield;
    p.tones(26, '0,0,0', 0.4, 120, 340);
    p.tones(14, '150,150,90', 0.06, 120, 300);
    yield;

    // Paths in a cross with a round square in the middle.
    const m = W / 2;
    const n = H / 2;
    const paths = new Path2D();
    paths.addPath(p.wobbly([[0, n - 55], [W, n - 55], [W, n + 55], [0, n + 55]], 7));
    paths.addPath(p.wobbly([[m - 55, 0], [m + 55, 0], [m + 55, H], [m - 55, H]], 7));
    const ring: [number, number][] = [];
    for (let i = 0; i < 40; i++) ring.push([m + Math.cos((i / 40) * 6.2832) * 192, n + Math.sin((i / 40) * 6.2832) * 192]);
    paths.addPath(p.wobbly(ring, 5, 40));
    p.rim(paths, '10,8,5', 0.5, 26);
    yield;
    p.area('gravel', paths, [0, 0, W, H]);
    yield;
    p.tones(12, '0,0,0', 0.3, 60, 170, 0, n - 80, W, 160);
    yield;
    // Grass creeps back in over the edges.
    for (let i = 0; i < 300; i++) {
      const s = p.rnd() < 0.5 ? -1 : 1;
      const o = s * (55 + p.rand(-6, 8));
      const u = p.rnd();
      if (i % 5 === 0) p.put(p.pick(CLUMPS), m + Math.cos(u * 6.3) * p.rand(188, 200), n + Math.sin(u * 6.3) * p.rand(188, 200), p.rnd() * 6.3, p.rand(0.5, 0.9), 0.95);
      else if (i % 5 < 3) p.put(p.pick(CLUMPS), u * W, n + o, p.rnd() * 6.3, p.rand(0.4, 0.8), 0.95);
      else p.put(p.pick(CLUMPS), m + o, u * H, p.rnd() * 6.3, p.rand(0.4, 0.8), 0.95);
    }
    yield;
    for (const g of p.map.walls) if (g.kind === 'grave') p.put(p.rnd() < 0.3 ? 'mound_f' : 'mound', g.x + 13, g.y + 52, 0, p.rand(0.86, 0.98), 1, p.rnd() < 0.5);
    for (const g of p.map.gates) {
      if (!isInnerGate(g)) continue;
      p.put('pit', g.x + 16, g.y);
      p.keep.push([g.x - 34, g.y - 44, 90, 88]);
    }
    p.scatter(CLUMPS, 150, { r: 16, s: [0.6, 1.2], a: [0.8, 1] });
    yield;
    p.grimeAll(0.8);
    yield;
    p.scatter(['gravel_a'], 20, { r: 24, a: [0.6, 1] });
    p.scatter(['puddle_a', 'puddle_b', 'puddle_c'], 7, { r: 70, turn: false, s: [0.7, 1.1], a: [0.6, 0.8] });
    yield;
    p.scatter(['leaves_a', 'leaves_b'], 90, { r: 10, s: [0.7, 1.15] });
    tufts(p, 90, CLUMPS);
  },
  *outside(p, out) {
    p.floor('grass', -out, -out, W + out * 2, H + out * 2);
    yield;
    p.tones(40, '0,0,0', 0.45, 100, 300, -out, -out, W + out * 2, H + out * 2);
    yield;
    around(p, 90, [70, 300], (x, y) => {
      if (p.rnd() < 0.4) return p.put(p.pick(CLUMPS), x, y, p.rnd() * 6, 1.2);
      p.put('mound', x, y + 40, 0, 0.95);
      p.put(p.pick(['grave_0', 'grave_1', 'grave_2']), x, y, 0, 1.1);
    });
    p.c.fillStyle = 'rgba(0,0,0,0.2)';
    p.c.fillRect(-BORDER, -BORDER, W + BORDER * 2, H + BORDER * 2);
  },
};
