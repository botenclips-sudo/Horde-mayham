/** Written by art/fx/pack.py. Where each picture (`s`) and its shadow (`h`) is in fx.webp, and the box it fills around its middle, in world units. */
type Cut = [x: number, y: number, w: number, h: number, dx: number, dy: number, dw: number, dh: number];

// prettier-ignore
export const FX = {
  ice_a: { s: [278, 226, 140, 178, -15.25, -22.33, 35, 44.5] },
  ice_b: { s: [145, 226, 131, 181, -13.17, -23.42, 32.75, 45.25] },
  ice_c: { s: [0, 226, 143, 184, -15.75, -23.58, 35.75, 46] },
  bone_a: { s: [420, 226, 196, 161, -12.08, -20.67, 49, 40.25] },
  bone_b: { s: [191, 412, 183, 149, -13.08, -18.5, 45.75, 37.25] },
  bone_c: { s: [0, 412, 189, 152, -14.67, -18.83, 47.25, 38] },
  boulder: { s: [618, 226, 179, 159, -22.92, -21.33, 44.75, 39.75], h: [134, 680, 84, 80, -28, -26.67, 56, 53.33] },
  glob: { s: [555, 566, 171, 88, -29.83, -11, 42.75, 22], h: [220, 680, 105, 49, -35, -16.33, 70, 32.67] },
  pod: { s: [546, 0, 213, 186, -26.58, -23.25, 53.25, 46.5], h: [728, 566, 96, 86, -32, -28.67, 64, 57.33] },
  drive: { s: [0, 680, 132, 82, -15.42, -10.25, 33, 20.5], h: [327, 680, 69, 46, -23, -15.33, 46, 30.67] },
  gen_fan: { s: [450, 566, 103, 97, -12.92, -12.17, 25.75, 24.25] },
  gen: { s: [226, 0, 318, 195, -48.42, -35.75, 106, 65], h: [376, 412, 187, 123, -62.33, -41, 124.67, 82] },
  crack: { s: [0, 566, 448, 112, -84, -21, 168, 42] },
  web: { s: [0, 0, 224, 224, -42, -42, 84, 84] },
} satisfies Record<string, { s: Cut; h?: Cut }>;

/** Where each light is in fx-light.webp: x, y, width, height. */
// prettier-ignore
export const LIGHT = {
  arc: [322, 386, 512, 256],
  zap: [0, 708, 336, 112],
  swirl: [0, 386, 320, 320],
  shock: [0, 0, 384, 384],
  rime: [386, 0, 384, 384],
  beam: [338, 708, 256, 80],
} satisfies Record<string, [x: number, y: number, w: number, h: number]>;
