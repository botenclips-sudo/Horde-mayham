/** Subway Yard: a tiled platform between two live tracks, lit by cold tubes. */
import { BORDER, WORLD_H, WORLD_W } from '../../maps';
import { common, CRACKS, type Dress, LITTER, OIL, PUDDLES, TUBE_LAMP } from '../dress';
import type { Painter } from '../ground';
import { fit, type WallLook } from '../scene';

const W = WORLD_W;
const H = WORLD_H;
const TILED: WallLook = { h: 'tiled_h', v: 'tiled_v', face: '#5d6b66', mortar: '#1d2321', row: 9, len: 9 };
/** Half the width of the ballast bed. */
const BED = 56;

function tracks(p: Painter, x0: number, x1: number) {
  for (const y of p.map.tracks ?? []) for (let x = x0 + 170; x < x1 + 170; x += 340) p.put('track', x, y);
}

export const subway: Dress = {
  art: ['street', 'blood', 'subway', 'mat-concrete', 'mat-tiles', 'mat-wear'],
  wall: TILED,
  lamp: TUBE_LAMP,
  mist: { rgb: '120,132,134', a: 0.15 },
  solid: (w, i) => {
    if (w.kind === 'pillar') return fit('pillar', w, 48, 1.06);
    if (w.kind === 'car') return fit('wagon', w, 288);
    if (w.kind === 'concrete' && w.h > w.w) return fit('barrier_s', w, 128);
    return common(w, i);
  },
  loose: [],
  *floor(p) {
    const { c } = p;
    p.floor('concrete', 0, 0, W, H);
    yield;
    c.fillStyle = 'rgba(10,9,8,0.34)';
    c.fillRect(0, 0, W, H);
    p.tones(24, '0,0,0', 0.34, 120, 320);
    yield;

    const beds = p.map.tracks ?? [];
    const top = beds[0] + BED;
    const bottom = beds[1] - BED;
    p.floor('tiles', 0, top, W, bottom - top);
    yield;
    p.gaps('tiles', 16, 7, 40, top + 40, W - 80, bottom - top - 80);
    p.tones(16, '0,0,0', 0.26, 90, 260, 0, top, W, bottom - top);
    p.tones(10, '190,180,150', 0.07, 100, 260, 0, top, W, bottom - top);
    yield;
    tracks(p, 0, W);
    yield;
    for (const y of beds) p.keep.push([0, y - BED, W, BED * 2]);
    // The drop from the platform to the tracks: a stone lip, and shadow on the side away from the light.
    for (const y of beds)
      for (const [e, dir] of [[y - BED, 1], [y + BED, -1]]) {
        const g = c.createLinearGradient(0, e, 0, e + 34 * dir);
        g.addColorStop(0, `rgba(0,0,0,${dir > 0 ? 0.85 : 0.6})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g;
        c.fillRect(0, dir > 0 ? e : e - 34, W, 34);
        c.fillStyle = '#6b6a64';
        c.fillRect(0, dir > 0 ? e - 7 : e, W, 7);
        c.fillStyle = 'rgba(0,0,0,0.45)';
        for (let x = 60; x < W; x += 120) c.fillRect(x, dir > 0 ? e - 7 : e, 1.5, 7);
        c.fillStyle = 'rgba(225,225,215,0.35)';
        c.fillRect(0, dir > 0 ? e - 7 : e, W, 1.2);
      }
    yield;
    // Raised yellow safety strips along the platform.
    const yellow = p.worn('#a8801f', 0.8);
    for (const y of [top + 10, bottom - 28]) {
      c.fillStyle = 'rgba(0,0,0,0.4)';
      c.fillRect(0, y - 1, W, 20);
      c.fillStyle = yellow;
      c.fillRect(0, y, W, 18);
      c.fillStyle = 'rgba(0,0,0,0.3)';
      for (let x = 4; x < W; x += 9) for (const o of [4.5, 13.5]) c.fillRect(x + 1, y + o - 1, 4, 4);
      c.fillStyle = 'rgba(255,235,170,0.22)';
      for (let x = 4; x < W; x += 9) for (const o of [4.5, 13.5]) c.fillRect(x, y + o - 2, 3.4, 3.4);
    }
    yield;
    for (const x of [560, 1100, 1640]) {
      p.text('MIND THE GAP', x, top + 46, 20, '#b9b9ae', 0.6);
      p.text('MIND THE GAP', x, bottom - 46, 20, '#b9b9ae', 0.6, Math.PI);
    }
    p.text('PLATFORM 1', 1100, 700, 40, '#9aa8a2', 0.5);
    p.text('PLATFORM 2', 1100, 900, 40, '#9aa8a2', 0.5);
    p.text('SERVICE AREA', 700, 160, 34, '#a8801f', 0.45);
    p.text('NO ACCESS', 1300, 1470, 34, '#a8801f', 0.45);
    yield;

    p.scatter(CRACKS, 26, { r: 20, s: [0.7, 1.2], a: [0.6, 0.9] });
    p.grimeAll(1);
    yield;
    p.scatter(PUDDLES, 10, { r: 60, turn: false, s: [0.7, 1.15] });
    p.scatter(OIL, 12, { r: 20, s: [0.6, 1.1], a: [0.5, 0.9] });
    p.scatter(['gravel_a'], 14, { r: 24, a: [0.5, 0.9] });
    p.scatter(['glass_a'], 7, { r: 10, near: 60 });
    p.scatter(LITTER, 54, { r: 14, s: [0.75, 1], a: [0.75, 0.95] });
  },
  *outside(p, out) {
    p.floor('concrete', -out, -out, W + out * 2, H + out * 2);
    yield;
    p.c.fillStyle = 'rgba(6,6,8,0.6)';
    p.c.fillRect(-out, -out, W + out * 2, H + out * 2);
    // The tunnels go on into the dark.
    tracks(p, -out - 20, -BORDER);
    tracks(p, W, W + out);
  },
};
