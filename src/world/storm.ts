/**
 * Snow: flurries, and blizzards that send it snaking over the ground and in sheets through the air while
 * frost grows in from the corners of the screen. Pictures from art/storm.
 */
import stormUrl from '../assets/storm.webp?url';
import { LATER, picture } from '../load';
import { canvas, colorBlob } from './assets';
import type { View } from './scene';

/** Where the wisps and the frost are in the sheet. */
const DRIFT = { x: 0, w: 512, h: 256 };
const FROST = { x: 514, w: 320, h: 320 };
const SNOW = [226, 236, 247] as const;
/** Snow in the air at night. As white as the flakes it turned the whole screen grey, and every flash in it white. */
const NIGHT = [136, 158, 190] as const;

let wisps: CanvasPattern | null = null;
let ice: HTMLCanvasElement | null = null;
const sheet = picture(stormUrl, LATER, () => {
  ice = snowy(FROST, SNOW);
  const [, c] = canvas(1, 1);
  wisps = c.createPattern(snowy(DRIFT, NIGHT), 'repeat');
});

/** Snow, as thick as the picture is white. */
function snowy({ x, w, h }: typeof DRIFT, color: readonly [number, number, number]) {
  const [cv, c] = canvas(w, h);
  c.drawImage(sheet, x, 0, w, h, 0, 0, w, h);
  const all = c.getImageData(0, 0, w, h);
  const d = all.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i + 3] = d[i];
    [d[i], d[i + 1], d[i + 2]] = color;
  }
  c.putImageData(all, 0, 0);
  return cv;
}

/** Flakes far away, close by, and so close that they blur: how many, how big, how fast, how strong. */
const DEPTHS = [
  { n: 62, r: 1.7, speed: 0.72, a: 0.75 },
  { n: 44, r: 2.9, speed: 1, a: 0.7 },
  { n: 12, r: 7.5, speed: 1.6, a: 0.2 },
];

const M = typeof DOMMatrix === 'undefined' ? null : new DOMMatrix();
const wrap = (v: number, max: number) => ((v % max) + max) % max;

export class Storm {
  /** How hard it blows, 0 to 1, and how far the frost has come. Both follow the weather with some delay. */
  private force = 0;
  private frost = 0;
  private dir = 0;
  /** How far the wind has blown, and where that has carried the flakes. */
  private run = 0;
  private fx = 0;
  private fy = 0;
  private clock = 0;

  /** Once per frame. `want` is how hard it should blow by now, `dir` where to. */
  blow(clock: number, want: number, dir: number) {
    const dt = Math.min(0.1, Math.max(0, clock - this.clock));
    this.clock = clock;
    if (want > 0) this.dir = dir;
    const go = (v: number, to: number, up: number, down: number) => (to > v ? Math.min(to, v + dt * up) : Math.max(to, v - dt * down));
    this.force = go(this.force, want, 1.5, 0.7);
    this.frost = go(this.frost, want, 0.55, 0.3);
    // It comes in gusts.
    const v = this.speed() * (1 + 0.16 * Math.sin(clock * 2.1) + 0.1 * Math.sin(clock * 3.7 + 1));
    this.run += v * dt;
    this.fx += Math.cos(this.dir) * v * dt;
    this.fy += (Math.sin(this.dir) * v + 80) * dt;
  }

  /** Screen pixels per second. */
  private speed() {
    return 28 + 980 * this.force ** 1.5;
  }

  /** Fills a box with wisps `size` times as big as in the picture that have come `run` far. (x0, y0) moves them all. */
  private wisp(c: CanvasRenderingContext2D, box: [number, number, number, number], size: number, run: number, a: number, turn = 0, x0 = 0, y0 = 0) {
    if (!wisps || !M) return;
    const cos = Math.cos(this.dir + turn);
    const sin = Math.sin(this.dir + turn);
    M.a = cos * size;
    M.b = sin * size;
    M.c = -sin * size;
    M.d = cos * size;
    M.e = cos * run + x0;
    M.f = sin * run + y0;
    wisps.setTransform(M);
    c.globalAlpha = a;
    c.fillStyle = wisps;
    c.fillRect(...box);
    c.globalAlpha = 1;
  }

  /** Snow snaking over the ground. `c` is in world units; draw it before anyone who stands there. */
  overGround(c: CanvasRenderingContext2D, v: View) {
    if (this.force > 0.03) this.wisp(c, [v.x - v.hw, v.y - v.hh, v.hw * 2, v.hh * 2], 0.8, this.run * 0.42, 0.9 * this.force);
  }

  /**
   * Snow that fills the air, in screen pixels. Goes on the small darkness layer: soft as it is nobody sees the
   * difference, it costs a sixteenth, and light, warnings and the soldier stay clear on top of it.
   * (camX, camY) is where the camera is, in the same pixels.
   */
  inAir(c: CanvasRenderingContext2D, w: number, h: number, camX: number, camY: number) {
    const f = this.force;
    if (f < 0.03) return;
    // Further away you see less.
    const R = Math.max(w, h);
    const far = c.createRadialGradient(w / 2, h / 2, R * 0.12, w / 2, h / 2, R * 0.62);
    far.addColorStop(0, `rgba(${NIGHT},${0.05 * f})`);
    far.addColorStop(1, `rgba(${NIGHT},${0.36 * f})`);
    c.fillStyle = far;
    c.fillRect(0, 0, w, h);
    const gust = 0.8 + 0.2 * Math.sin(this.clock * 1.7);
    this.wisp(c, [0, 0, w, h], 1.9, this.run * 1.15, 0.4 * f * gust, 0.04, -camX * 1.1, -camY * 1.1);
    this.wisp(c, [0, 0, w, h], 3.4, this.run * 1.9, 0.26 * f * (1.8 - gust), -0.05, -camX * 1.3, 90 - camY * 1.3);
  }

  /** Flakes and frost, right in front of your eyes. `flurries`: it snows here even without a storm. */
  upClose(c: CanvasRenderingContext2D, w: number, h: number, camX: number, camY: number, flurries: boolean, lite: boolean) {
    const f = this.force;
    if (flurries || f > 0.03) this.flakes(c, w, h, camX, camY, flurries ? 0.55 + 0.45 * f : f, lite);
    if (this.frost > 0.05) this.corners(c, w, h);
  }

  private flakes(c: CanvasRenderingContext2D, w: number, h: number, camX: number, camY: number, share: number, lite: boolean) {
    const flake = colorBlob(SNOW.join());
    const v = this.speed();
    const vx = Math.cos(this.dir) * v;
    const vy = Math.sin(this.dir) * v + 80;
    // The faster they go, the longer the streak.
    const a = Math.atan2(vy, vx);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    c.save();
    c.rotate(a);
    DEPTHS.forEach(({ n, r, speed, a: alpha }, k) => {
      if (lite && k === 2) return;
      const tail = Math.hypot(vx, vy) * speed * 0.013;
      c.globalAlpha = alpha;
      for (let i = 0; i < n * share; i++) {
        const own = 0.85 + ((i * 37) % 11) / 34;
        const sway = (1 - this.force) * Math.sin(this.clock * (0.7 + ((i * 13) % 7) / 9) + i) * 14 * speed;
        const x = wrap(i * 211.7 + k * 71 + (this.fx - camX) * speed * own, w + 120) - 60 + sway;
        const y = wrap(i * 97.3 + k * 43 + (this.fy - camY) * speed * own, h + 120) - 60;
        const R = r * (0.7 + ((i * 29) % 10) / 15) * (1 - 0.35 * this.force);
        const L = Math.max(R, tail * own);
        c.drawImage(flake, x * cos + y * sin - L, y * cos - x * sin - R, L * 2, R * 2);
      }
    });
    c.restore();
    c.globalAlpha = 1;
  }

  /** Frost creeps in from outside the screen, from every corner. */
  private corners(c: CanvasRenderingContext2D, w: number, h: number) {
    if (!ice) return;
    const q = this.frost * this.frost * (3 - 2 * this.frost);
    const s = Math.min(h * 0.86, w * 0.42);
    const out = s * 0.55 * (1 - q);
    c.globalAlpha = 0.62 * q;
    // The middle of the picture is clear glass: leave that part out.
    const cut = 0.56;
    for (const [x, y, sx, sy, k] of [[0, 0, 1, 1, 1], [w, 0, -1, 1, 0.9], [0, h, 1, -1, 0.94], [w, h, -1, -1, 1.06]]) {
      c.save();
      c.translate(x - out * sx, y - out * sy);
      c.scale(sx * k, sy * k);
      c.drawImage(ice, 0, 0, FROST.w, FROST.h * cut, 0, 0, s, s * cut);
      c.drawImage(ice, 0, FROST.h * cut, FROST.w * cut, FROST.h * (1 - cut), 0, s * cut, s * cut, s * (1 - cut));
      c.restore();
    }
    c.globalAlpha = 1;
  }
}
