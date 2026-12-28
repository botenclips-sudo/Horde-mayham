/** Written by art/events/pack.py. Where each picture is in events.webp, and the box it fills around its middle: in world units, the nest in units of its radius. */
type Cut = [x: number, y: number, w: number, h: number, dx: number, dy: number, dw: number, dh: number];

// prettier-ignore
export const EVENT_ART = {
  pod: [272, 418, 265, 197, -33.167, -24.583, 66.25, 49.25],
  pod_open: [0, 691, 434, 197, -54.25, -24.583, 108.5, 49.25],
  chute: [0, 418, 270, 271, -51.929, -51.929, 103.846, 104.231],
  nest: [0, 0, 343, 416, -1.623, -1.998, 3.298, 4],
  nest_dead: [345, 0, 266, 320, -1.638, -2, 3.325, 4],
  nest_glow: [436, 691, 112, 103, -1.027, -1.008, 2.154, 1.981],
} satisfies Record<string, Cut>;
