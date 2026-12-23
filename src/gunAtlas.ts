/** Written by art/guns/pack.py. */
type R4 = [x: number, y: number, w: number, h: number];

/** Guns in guns.webp, left to right and top to bottom, in equal cells. */
export const SIDE_COLS = 4;
export const SIDE_CELL: [w: number, h: number] = [520, 240];
export const SIDE = [
  'pistol',
  'smg',
  'shotgun',
  'rifle',
  'flamer',
  'rocket',
  'launcher',
  'sniper',
  'freeze',
  'tesla',
  'minigun',
  'crossbow',
  'autoshotgun',
  'ripper',
  'acid',
  'swarm',
  'glaive',
  'harpoon',
  'cluster',
  'railgun',
  'plasma',
  'mindray',
  'singularity',
  'prism',
];

/** Each gun in guns_top.webp, and the box it fills in the player's hands, in world units. */
export const TOP: Record<string, { s: R4; d: R4 }> = {
  pistol: { s: [0, 521, 100, 40], d: [0.3, -6.3, 31.3, 12.5] },
  smg: { s: [154, 415, 117, 51], d: [-2.6, -8.0, 36.5, 16.0] },
  shotgun: { s: [173, 470, 128, 47], d: [-2.7, -6.7, 40.1, 14.6] },
  rifle: { s: [303, 470, 149, 45], d: [-4.8, -7.0, 46.6, 14.1] },
  flamer: { s: [240, 270, 99, 74], d: [6.6, -11.5, 30.9, 23.0] },
  rocket: { s: [341, 270, 169, 67], d: [-8.7, -10.5, 52.9, 20.9] },
  launcher: { s: [169, 104, 142, 81], d: [-4.0, -12.6, 44.4, 25.2] },
  sniper: { s: [0, 104, 167, 82], d: [-2.7, -11.7, 52.3, 25.8] },
  freeze: { s: [282, 349, 129, 54], d: [-2.5, -8.5, 40.4, 17.0] },
  tesla: { s: [116, 270, 122, 76], d: [-0.7, -11.9, 38.2, 23.7] },
  minigun: { s: [314, 188, 153, 78], d: [-2.0, -10.9, 48.0, 24.4] },
  crossbow: { s: [331, 0, 128, 93], d: [-2.3, -14.5, 40.1, 29.1] },
  autoshotgun: { s: [273, 415, 138, 49], d: [-3.3, -7.6, 43.0, 15.3] },
  ripper: { s: [228, 0, 101, 100], d: [6.0, -18.0, 31.7, 31.3] },
  acid: { s: [0, 349, 138, 64], d: [-4.9, -10.0, 43.1, 20.0] },
  swarm: { s: [313, 104, 175, 81], d: [-13.6, -12.7, 54.7, 25.3] },
  glaive: { s: [0, 0, 108, 102], d: [-0.1, -15.4, 33.9, 31.7] },
  harpoon: { s: [0, 415, 152, 53], d: [-3.9, -8.4, 47.5, 16.7] },
  cluster: { s: [0, 188, 163, 80], d: [-10.3, -12.5, 51.1, 25.0] },
  railgun: { s: [0, 470, 171, 49], d: [-5.5, -7.0, 53.4, 15.2] },
  plasma: { s: [110, 0, 116, 101], d: [4.0, -15.9, 36.3, 31.7] },
  mindray: { s: [0, 270, 114, 77], d: [2.3, -12.0, 35.7, 24.1] },
  singularity: { s: [165, 188, 147, 80], d: [-3.7, -12.4, 45.9, 24.9] },
  prism: { s: [140, 349, 140, 63], d: [-1.8, -11.2, 43.7, 19.6] },
};
