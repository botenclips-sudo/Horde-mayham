/** Written by art/operator/pack_soldier.py. */

/** Pixels per game unit in the sheets. */
export const SOLDIER_PX = 6;
/** Every part in parts.webp: x, y, width, height in pixels, then where its corner lies in game units, the middle of the soldier at 0, 0. */
export const SOLDIER_PARTS: Record<string, [sx: number, sy: number, w: number, h: number, x: number, y: number]> = {
  civdown: [0, 0, 678, 338, -58.67, -25.67],
  civfore: [770, 1258, 126, 62, -13.00, 9.00],
  civhead: [196, 1258, 170, 98, -17.00, -8.00],
  civtorso: [528, 636, 192, 154, -23.67, -12.67],
  down: [0, 340, 494, 294, -34.33, -20.67],
  foreL: [368, 1258, 100, 92, 8.33, -17.00],
  foreR: [114, 1258, 80, 102, -1.33, 1.67],
  handL: [898, 1258, 62, 58, 19.67, -7.00],
  handR: [716, 1258, 52, 64, 6.67, -4.33],
  head: [0, 1258, 112, 124, -9.33, -10.33],
  leg0: [0, 794, 336, 154, -29.00, -12.33],
  leg1: [338, 794, 312, 154, -28.00, -12.33],
  leg10: [0, 1106, 330, 150, -23.00, -12.67],
  leg11: [332, 1106, 350, 150, -27.00, -12.67],
  leg2: [0, 636, 278, 156, -25.00, -12.33],
  leg3: [280, 636, 246, 156, -21.67, -12.33],
  leg4: [652, 794, 220, 154, -17.33, -12.33],
  leg5: [0, 950, 206, 154, -11.67, -12.33],
  leg6: [208, 950, 208, 152, -9.67, -12.33],
  leg7: [418, 950, 232, 152, -12.67, -12.33],
  leg8: [684, 1106, 250, 150, -15.33, -12.33],
  leg9: [652, 950, 298, 152, -19.33, -12.67],
  legstand: [684, 340, 208, 164, -14.33, -13.67],
  mag: [0, 1384, 82, 36, -6.67, -3.67],
  torso: [496, 340, 186, 216, -21.00, -16.33],
  upperL: [586, 1258, 128, 80, -4.33, -17.67],
  upperR: [470, 1258, 114, 88, -11.00, 4.67],
};

type XY = [x: number, y: number];
/** Where the joints of an arm are in the pictures, in game units (x forward, y to the right), and how long it really is: upper arm, forearm, how far the hand hangs below the shoulder. */
export interface ArmMeta {
  shoulder: XY;
  elbow: XY;
  wrist: XY;
  hand: XY;
  reach: [upper: number, fore: number, drop: number];
}
export const ARM_L: ArmMeta = {"shoulder": [1.19, -10.6], "elbow": [12.8, -12.62], "wrist": [21.74, -4.86], "hand": [25.0, -2.02], "reach": [15.53, 16.69, 5.95]};
export const ARM_R: ArmMeta = {"shoulder": [-5.36, 10.48], "elbow": [3.27, 14.52], "wrist": [8.86, 4.55], "hand": [11.01, 0.71], "reach": [15.02, 16.05, 8.93]};
/** The bare right arm of the survivor. */
export const ARM_CIV: ArmMeta = {"shoulder": [-1.19, 10.24], "elbow": [-8.93, 14.58], "wrist": [0.05, 13.77], "hand": [4.17, 13.39], "reach": [14.61, 14.2, 16.96]};
/** Where the legs are attached: the soldier leans forward, the survivor less. */
export const HIP: XY = [-7.44, -0.0];
export const HIP_CIV: XY = [-5.06, -0.0];
