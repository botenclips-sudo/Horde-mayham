/** Toxic Refinery: steel deck plates, sludge under the gratings, tanks that should not hum like that. */
import { WORLD_H, WORLD_W } from '../../maps';
import { around, CRACKS, type Dress, LITTER, OIL } from '../dress';
import { fit, type WallLook } from '../scene';

const W = WORLD_W;
const H = WORLD_H;
const STEEL: WallLook = { h: 'steel_h', v: 'steel_v', face: '#3c4342', mortar: '#0f1212', row: 26, len: 80 };

export const refinery: Dress = {
  art: ['street', 'blood', 'refinery', 'mat-deck', 'mat-concrete', 'mat-wear'],
  wall: STEEL,
  mist: { rgb: '118,146,92', a: 0.2 },
  gate: '14,14,10',
  solid: (w) => {
    if (w.kind === 'tank') return { ...fit('tank', w, 200), flip: false };
    if (w.kind === 'pipe') return fit(w.w > w.h ? 'pipes_h' : 'pipes_v', w, w.w > w.h ? 236 : 216);
    if (w.kind === 'crate') return { ...fit('cabinet', w, 60), flip: w.x > W / 2 };
    return null;
  },
  loose: [],
  *floor(p) {
    const { c } = p;
    p.floor('deck', 0, 0, W, H);
    yield;
    p.tones(26, '0,0,0', 0.34, 120, 340);
    p.tones(12, '96,120,40', 0.12, 90, 260);
    yield;
    // Worn walkway lines around the tanks, and their numbers.
    const yellow = p.worn('#a8801f');
    let k = 0;
    for (const w of p.map.walls) {
      if (w.kind !== 'tank') continue;
      c.strokeStyle = yellow;
      c.globalAlpha = 0.75;
      c.lineWidth = 7;
      c.strokeRect(w.x - 26, w.y - 26, w.w + 52, w.h + 52);
      c.globalAlpha = 1;
      p.text(`TANK ${++k}`, w.x + w.w / 2, w.y < H / 2 ? w.y + w.h + 50 : w.y - 48, 26, '#b9b9ae', 0.6);
    }
    yield;
    p.strip('channel', H / 2, 340);
    p.keep.push([0, H / 2 - 40, W, 80]);
    for (const v of p.map.vents ?? []) {
      p.put('vent', v.x, v.y);
      p.keep.push([v.x - 50, v.y - 50, 100, 100]);
    }
    p.text('NO SMOKING', 860, 180, 26, '#a8801f', 0.55);
    p.text('HOT STEAM', 700, 890, 20, '#b9b9ae', 0.55);
    p.text('HOT STEAM', 1500, 890, 20, '#b9b9ae', 0.55);
    yield;
    // Where the sludge has been spilled and dried.
    for (let i = 0; i < 26; i++) {
      const t = p.pick(p.map.walls.filter((w) => w.kind === 'tank' || w.kind === 'pipe'));
      const a = p.rnd() * 6.3;
      p.splat(p.rnd() < 0.7 ? 'drop' : 'spray', t.x + t.w / 2 + Math.cos(a) * (t.w / 2 + p.rand(10, 60)), t.y + t.h / 2 + Math.sin(a) * (t.h / 2 + p.rand(10, 60)), p.rand(40, 110), a, '#3f4a17', p.rand(0.6, 0.95));
    }
    yield;
    p.scatter(CRACKS, 8, { r: 20, s: [0.6, 0.9], a: [0.3, 0.6] });
    p.grimeAll(1);
    yield;
    p.scatter(OIL, 20, { r: 20, s: [0.6, 1.3], a: [0.6, 0.95] });
    p.scatter(['puddle_a', 'puddle_b', 'puddle_c'], 8, { r: 70, turn: false, s: [0.7, 1.1], a: [0.7, 0.9] });
    p.scatter(['gravel_a'], 12, { r: 24, a: [0.5, 0.9] });
    p.scatter(LITTER, 18, { r: 16, s: [0.75, 1], a: [0.7, 0.9] });
  },
  *outside(p, out) {
    p.floor('deck', -out, -out, W + out * 2, H + out * 2);
    yield;
    p.tones(40, '0,0,0', 0.45, 100, 300, -out, -out, W + out * 2, H + out * 2);
    yield;
    for (let x = -out + 170; x < 0; x += 340) p.put('channel', x, H / 2);
    for (let x = W + 170; x < W + out; x += 340) p.put('channel', x, H / 2);
    around(p, 26, [130, 190], (x, y, side) => p.put(p.rnd() < 0.55 ? 'tank' : side < 2 ? 'pipes_h' : 'pipes_v', x, y));
  },
};
