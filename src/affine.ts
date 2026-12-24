/** Small helpers for moving picture parts around: 2D matrices in the order canvas.transform() takes them. */
export type M = [number, number, number, number, number, number];
export type XY = [number, number];

export const I: M = [1, 0, 0, 1, 0, 0];

/** First `n`, then `m`. */
export const mul = (m: M, n: M): M => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

export const apply = (m: M, x: number, y: number): XY => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** The way back. */
export const inverse = (m: M): M => {
  const d = m[0] * m[3] - m[1] * m[2];
  return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d];
};

/**
 * Moves the canvas by `m`, draws, and moves it back. save() and restore() can do that too, but every save()
 * leaves an object behind: a few hundred in each frame, and the browser stops every few seconds to clean up.
 * Whatever else `draw` changes (alpha, colors) stays changed.
 */
export function under(c: CanvasRenderingContext2D, m: M, draw: () => void) {
  c.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
  draw();
  const q = inverse(m);
  c.transform(q[0], q[1], q[2], q[3], q[4], q[5]);
}

/** Turns by `a` around the origin, then moves to `x, y`. */
export const place = (x: number, y: number, a: number, size = 1): M => {
  const c = Math.cos(a) * size;
  const s = Math.sin(a) * size;
  return [c, s, -s, c, x, y];
};

export const wrap = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
