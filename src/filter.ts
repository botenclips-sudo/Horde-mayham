/**
 * Canvas filters for every browser. Safari, and with it every browser on an iPhone, has no `ctx.filter`: there the
 * same is done by hand, pixel by pixel. That is meant for pictures that are made once and kept, not for every frame.
 */

type Ctx = CanvasRenderingContext2D;
/** Rows of a color matrix: red, green, blue, and what is added (0 to 255). */
type Matrix = number[];

const native = 'filter' in CanvasRenderingContext2D.prototype;

/** Draws like `ctx.drawImage(src, ...at)` with `ctx.filter = how` would. `how`: brightness, contrast, saturate, grayscale, hue-rotate, blur. */
export function drawFiltered(g: Ctx, how: string, src: HTMLCanvasElement | HTMLImageElement, ...at: number[]) {
  if (!native) return byHand(g, how, src, ...at);
  g.filter = how;
  g.drawImage(src, ...(at as [number, number]));
  g.filter = 'none';
}

/** The shape of `mask` as a soft light, blurred by `soft`: its shadow without the thing itself, which every browser can do. */
export function glow(g: Ctx, mask: HTMLCanvasElement, rgb: string, soft: number) {
  const away = mask.width * 2;
  g.shadowColor = `rgb(${rgb})`;
  g.shadowBlur = soft * 2;
  g.shadowOffsetX = away;
  g.drawImage(mask, -away, 0);
  g.shadowColor = 'transparent';
}

/** From red, green and blue to gray and back: what saturate and grayscale do. The numbers are the ones of the standard. */
const toward = (s: number): Matrix => [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0, 0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0, 0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s, 0];
const scaled = (k: number, plus = 0): Matrix => [k, 0, 0, plus, 0, k, 0, plus, 0, 0, k, plus];

const COLOR: Record<string, (v: number) => Matrix> = {
  brightness: (v) => scaled(v),
  contrast: (v) => scaled(v, 127.5 * (1 - v)),
  saturate: toward,
  grayscale: (v) => toward(1 - v),
  'hue-rotate': (deg) => {
    const c = Math.cos((deg * Math.PI) / 180);
    const s = Math.sin((deg * Math.PI) / 180);
    return [0.213 + 0.787 * c - 0.213 * s, 0.715 - 0.715 * c - 0.715 * s, 0.072 - 0.072 * c + 0.928 * s, 0, 0.213 - 0.213 * c + 0.143 * s, 0.715 + 0.285 * c + 0.14 * s, 0.072 - 0.072 * c - 0.283 * s, 0, 0.213 - 0.213 * c - 0.787 * s, 0.715 - 0.715 * c + 0.715 * s, 0.072 + 0.928 * c + 0.072 * s, 0];
  },
};

/** The same without the browser's help. */
export function byHand(g: Ctx, how: string, src: HTMLCanvasElement | HTMLImageElement, ...at: number[]) {
  const sw = 'naturalWidth' in src ? src.naturalWidth : src.width;
  const sh = 'naturalHeight' in src ? src.naturalHeight : src.height;
  const [x, y, w, h, X, Y, W, H] = at.length > 4 ? at : [0, 0, sw, sh, at[0], at[1], at[2] ?? sw, at[3] ?? sh];
  const steps = [...how.matchAll(/([\w-]+)\(([-\d.]+)/g)].map(([, name, v]) => [name, Number(v)] as const);
  const blur = steps.find(([name]) => name === 'blur')?.[1] ?? 0;
  // Room around the picture for what the blur carries over its edge.
  const pad = Math.ceil(blur * 3);
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(W) + pad * 2;
  cv.height = Math.ceil(H) + pad * 2;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.imageSmoothingQuality = g.imageSmoothingQuality;
  c.drawImage(src, x, y, w, h, pad, pad, W, H);
  const d = c.getImageData(0, 0, cv.width, cv.height);
  recolor(d.data, steps.flatMap(([name, v]) => (COLOR[name] ? [COLOR[name](v)] : [])));
  if (blur) soften(d, blur);
  c.putImageData(d, 0, 0);
  g.drawImage(cv, X - pad, Y - pad);
}

function recolor(px: Uint8ClampedArray, colors: Matrix[]) {
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    for (const m of colors) {
      const r = px[i];
      const g = px[i + 1];
      const b = px[i + 2];
      px[i] = m[0] * r + m[1] * g + m[2] * b + m[3];
      px[i + 1] = m[4] * r + m[5] * g + m[6] * b + m[7];
      px[i + 2] = m[8] * r + m[9] * g + m[10] * b + m[11];
    }
  }
}

/** Blurs along the rows, then along the columns. Colors count as much as they cover, or the clear parts would darken the edges. */
function soften({ data: px, width: w, height: h }: ImageData, blur: number) {
  const reach = Math.ceil(blur * 3);
  const bell = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * blur * blur)));
  const whole = bell.reduce((a, b) => a + b);
  let from = new Float32Array(px.length);
  let to = new Float32Array(px.length);
  for (let i = 0; i < px.length; i += 4) {
    from[i + 3] = px[i + 3];
    for (let k = 0; k < 3; k++) from[i + k] = (px[i + k] * px[i + 3]) / 255;
  }
  for (const [step, len, side, lines] of [[4, w, w * 4, h], [w * 4, h, 4, w]]) {
    to.fill(0);
    for (let l = 0; l < lines; l++)
      for (let p = 0; p < len; p++) {
        const at = l * side + p * step;
        for (let j = Math.max(-reach, -p); j <= reach && p + j < len; j++) {
          const k = bell[j + reach] / whole;
          const o = at + j * step;
          to[at] += from[o] * k;
          to[at + 1] += from[o + 1] * k;
          to[at + 2] += from[o + 2] * k;
          to[at + 3] += from[o + 3] * k;
        }
      }
    [from, to] = [to, from];
  }
  for (let i = 0; i < px.length; i += 4) {
    const a = from[i + 3];
    px[i + 3] = a;
    if (a > 0) for (let k = 0; k < 3; k++) px[i + k] = (from[i + k] * 255) / a;
  }
}
