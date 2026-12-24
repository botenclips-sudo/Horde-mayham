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
  pistol: { s: [0, 993, 195, 75], d: [0.7, -5.8, 30.4, 11.7] },
  smg: { s: [303, 795, 231, 97], d: [-2.3, -7.6, 36.0, 15.2] },
  shotgun: { s: [341, 899, 272, 88], d: [-5.1, -6.3, 42.4, 13.8] },
  rifle: { s: [615, 899, 295, 85], d: [-4.5, -6.6, 46.1, 13.3] },
  flamer: { s: [471, 519, 195, 142], d: [6.8, -11.1, 30.5, 22.2] },
  rocket: { s: [668, 519, 335, 129], d: [-8.4, -10.1, 52.4, 20.1] },
  launcher: { s: [724, 200, 280, 156], d: [-3.7, -12.2, 43.8, 24.4] },
  sniper: { s: [0, 200, 375, 160], d: [-9.1, -11.3, 58.6, 25.0] },
  freeze: { s: [554, 670, 256, 104], d: [-2.3, -8.1, 39.9, 16.2] },
  tesla: { s: [227, 519, 242, 146], d: [-0.5, -11.5, 37.9, 22.9] },
  minigun: { s: [617, 362, 323, 151], d: [-4.7, -10.5, 50.5, 23.6] },
  crossbow: { s: [649, 0, 254, 184], d: [-2.1, -14.4, 39.6, 28.7] },
  autoshotgun: { s: [536, 795, 273, 93], d: [-3.0, -7.3, 42.6, 14.5] },
  ripper: { s: [447, 0, 200, 196], d: [6.2, -17.6, 31.2, 30.6] },
  acid: { s: [0, 670, 273, 123], d: [-4.7, -9.6, 42.6, 19.2] },
  swarm: { s: [377, 200, 345, 157], d: [-13.2, -12.3, 53.9, 24.5] },
  glaive: { s: [0, 0, 214, 198], d: [0.1, -15.0, 33.5, 30.9] },
  harpoon: { s: [0, 795, 301, 102], d: [-3.7, -8.0, 47.1, 15.9] },
  cluster: { s: [0, 362, 323, 155], d: [-10.0, -12.1, 50.4, 24.2] },
  railgun: { s: [0, 899, 339, 92], d: [-5.3, -6.6, 52.9, 14.4] },
  plasma: { s: [216, 0, 229, 198], d: [4.3, -15.5, 35.8, 30.9] },
  mindray: { s: [0, 519, 225, 149], d: [2.6, -11.6, 35.2, 23.3] },
  singularity: { s: [325, 362, 290, 154], d: [-3.4, -12.0, 45.3, 24.1] },
  prism: { s: [275, 670, 277, 120], d: [-1.6, -10.8, 43.2, 18.8] },
};
