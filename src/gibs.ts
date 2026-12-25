/**
 * What flies when something breaks. Armor that was shot off, and when an enemy bursts, splinters of its shell, legs,
 * jaws and flesh in its own colors (modelled in art/swarm/bits.py). They bounce, lie in the dirt for a while and
 * fade. Also the small stuff in the air: drops of blood and chips of whatever was hit. Looks only.
 */
import { place, under } from './affine';
import { type Recipe, bake } from './bakery';
import { BITS } from './bitsAtlas';
import { type Bit, bitsReady, cutBit } from './bugBits';
import { swarmOn } from './swarmArt';
import { insideOf } from './wounds';

type Ctx = CanvasRenderingContext2D;
type Rgb = [number, number, number];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;

/** The shell of every kind, as its model is painted. */
const SHELL: Record<string, string> = {
  walker: '#7446bc', runner: '#c4731f', tank: '#4a6a98', bloater: '#8ab440', spitter: '#aa4090', screamer: '#b8384e', shield: '#a8703a',
  leaper: '#bc5632', necro: '#4660ac', crawler: '#b84e2a', dog: '#8e5634', soldier: '#778c3a', electric: '#3268bc', bomber: '#b0462e',
  burrower: '#a87442', wraith: '#a0acd4', webber: '#40649a', medic: '#ccb8bc', sludger: '#7cb02e', icer: '#88b8e2', roller: '#4484b6',
  mimic: '#66733e', parasite: '#b83030', mutant: '#aa3e38', blob: '#42b498', psyker: '#9060cc', egg: '#8a5a2c', goldback: '#e0a020',
  boss: '#7c46a8', juggernaut: '#9a5038', brood: '#a86430', reaper: '#8e4478', sludge: '#74a02e', titan: '#4c86b4', zero: '#a84478',
};

/** What is left of one. The first ones on a list turn up in every burst. */
const HARD: Bit[] = ['leg0', 'gib0', 'meat0', 'gib1', 'jaw', 'leg1', 'gib2', 'meat1'];
const LEFT: Record<string, Bit[]> = {
  bloater: ['meat0', 'leg0', 'meat1', 'gib2'],
  blob: ['meat1', 'meat0'],
  sludger: ['meat1', 'meat0', 'gib2'],
  psyker: ['meat0', 'gib2', 'meat1'],
  egg: ['gib2', 'meat1'],
};
/** The old look has no bugs: it only leaves flesh. */
const FLESH: Bit[] = ['meat0', 'meat1'];

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

/** A part in the air, and how it looks once it lies in the dirt. */
interface Looks {
  fresh: HTMLCanvasElement;
  dirty: HTMLCanvasElement;
}

const dyed = new Map<string, Looks>();
/** Paints a part: what is grey in the picture becomes shell, what is red becomes flesh, the warm white of bone stays. */
function dye(name: Bit, shell: string, inside: string): Looks {
  const key = `${name} ${shell} ${inside}`;
  let out = dyed.get(key);
  if (out) return out;
  const src = cutBit(name);
  const { width: w, height: h } = src;
  out = { fresh: canvas(w, h), dirty: canvas(w, h) };
  const c = out.fresh.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(src, 0, 0);
  const pic = c.getImageData(0, 0, w, h);
  const hard = rgb(shell);
  const soft = rgb(inside);
  const d = pic.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const grey = Math.min(g, b);
    const bone = Math.min(1, Math.max(0, (r - b) / (r * 0.15 + 1))) * Math.min(1, Math.max(0, (g / (r + 1) - 0.6) / 0.2));
    const shine = Math.max(0, grey - 195) * 1.7;
    for (let k = 0; k < 3; k++) d[i + k] = (grey * 1.28 * hard[k] + (r - grey) * 1.15 * soft[k] + shine) * (1 - bone) + d[i + k] * bone;
  }
  c.putImageData(pic, 0, 0);
  dirty(out);
  dyed.set(key, out);
  return out;
}

function dirty({ fresh, dirty: low }: Looks) {
  const c = low.getContext('2d')!;
  c.drawImage(fresh, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = 'rgba(16,13,14,0.46)';
  c.fillRect(0, 0, low.width, low.height);
}

/** A part as it was modelled, for armor. */
function plain(name: Bit): Looks {
  let out = dyed.get(name);
  if (!out) {
    const fresh = cutBit(name);
    out = { fresh, dirty: canvas(fresh.width, fresh.height) };
    dirty(out);
    dyed.set(name, out);
  }
  return out;
}

const partsOf = (kind: string) => (swarmOn(kind) ? LEFT[kind] ?? HARD : FLESH);
const looksOf = (part: Bit, kind: string, classic: string) => (swarmOn(kind) ? dye(part, SHELL[kind] ?? '#808080', insideOf(kind)) : dye(part, classic, '#b01418'));

/** Someone of this kind is on the way: paints its parts in quiet moments. `classic` = its color in the old look. */
export function wantGibs(kind: string, classic: string) {
  bake(`gibs ${kind} ${swarmOn()}`, function* (): Recipe {
    for (const part of partsOf(kind)) yield looksOf(part, kind, classic);
  }, true, bitsReady);
}

interface Piece {
  pic: Looks;
  /** Where the picture goes around its middle, in world units. */
  box: readonly number[];
  size: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** How high above the floor, and how fast that changes. */
  z: number;
  vz: number;
  a: number;
  spin: number;
  life: number;
  /** Bleeds this color. */
  blood: string;
}

/** Who has to know what a piece does on its way. */
export interface ShedHooks {
  solid(x: number, y: number): boolean;
  /** It lost a drop in the air. */
  drip(x: number, y: number, blood: string): void;
  /** It hit the floor for the first time. */
  lands(x: number, y: number, size: number, blood: string): void;
}

const MOST = 90;
const FADE = 0.7;

export class Shed {
  private pieces: Piece[] = [];

  constructor(private hooks: ShedHooks) {}

  clear() {
    this.pieces.length = 0;
  }

  /** A plate of armor comes off someone with radius `r`. */
  add(bit: Bit, r: number, x: number, y: number, a: number, speed: number) {
    if (bitsReady()) this.fling(bit, plain(bit), r, x, y, a, speed, '');
  }

  /** `n` pieces of someone fly off in the direction `a`, give or take `spread`. False while the pictures are on their way. */
  burst(kind: string, classic: string, r: number, x: number, y: number, n: number, a: number, spread: number, lo: number, hi: number, blood: string): boolean {
    if (!bitsReady()) return false;
    const parts = partsOf(kind);
    for (let i = 0; i < n; i++) {
      const part = i < 2 ? parts[i % parts.length] : pick(parts);
      // The small ones leave bigger pieces than they should, or you would not see them.
      const size = r * rand(0.85, 1.15) + Math.max(0, 20 - r) * 0.45;
      const dir = a + rand(-spread, spread);
      this.fling(part, looksOf(part, kind, classic), size, x + Math.cos(dir) * r * 0.4, y + Math.sin(dir) * r * 0.4, dir, rand(lo, hi), blood);
    }
    return true;
  }

  private fling(bit: Bit, pic: Looks, r: number, x: number, y: number, a: number, speed: number, blood: string) {
    // Too many: the oldest ones that still lie around start to fade.
    if (this.pieces.length >= MOST) this.pieces.shift();
    const old = this.pieces[this.pieces.length - MOST + 12];
    if (old) old.life = Math.min(old.life, FADE);
    this.pieces.push({ pic, box: BITS[bit].at, size: r, x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, z: 6, vz: rand(80, 190), a: rand(0, 6.3), spin: rand(-13, 13), life: rand(4.5, 7.5), blood });
  }

  update(dt: number) {
    for (const p of this.pieces) {
      p.life -= dt;
      const [x, y] = [p.x + p.vx * dt, p.y + p.vy * dt];
      if ((p.vx || p.vy) && this.hooks.solid(x, y)) {
        p.vx *= -0.4;
        p.vy *= -0.4;
      } else [p.x, p.y] = [x, y];
      p.a += p.spin * dt;
      p.vz -= 620 * dt;
      p.z += p.vz * dt;
      if (p.z > 0) {
        if (p.blood && Math.random() < dt * 13) this.hooks.drip(p.x, p.y - p.z * 0.6, p.blood);
        continue;
      }
      if (p.vz < -60) {
        if (p.blood) this.hooks.lands(p.x, p.y, p.size, p.blood);
        // Only the first time.
        p.blood = '';
      }
      p.z = 0;
      p.vz = p.vz < -60 ? -p.vz * 0.33 : 0;
      const k = p.vz > 0 ? 0.55 : Math.exp(-14 * dt);
      p.vx = Math.abs(p.vx) > 1 ? p.vx * k : 0;
      p.vy = Math.abs(p.vy) > 1 ? p.vy * k : 0;
      p.spin *= k;
    }
    if (this.pieces.some((p) => p.life <= 0)) this.pieces = this.pieces.filter((p) => p.life > 0);
  }

  /** The ones on the floor go under everybody's feet, the ones in the `air` over their heads. */
  draw(c: Ctx, air: boolean, sees: (x: number, y: number, pad: number) => boolean) {
    for (const p of this.pieces) {
      if (p.z > 3 !== air || !sees(p.x, p.y, p.size * 2)) continue;
      const [x, y, w, h] = p.box;
      const r = p.size * (1 + p.z * 0.005);
      if (air) {
        c.globalAlpha = 0.4;
        c.drawImage(shade(), p.x - r * 0.5 + p.z * 0.4, p.y - r * 0.4 + p.z * 0.3, r, r * 0.8);
      }
      c.globalAlpha = Math.min(1, p.life / FADE);
      under(c, place(p.x, p.y - p.z * 0.6, p.a), () => c.drawImage(air || p.vx || p.vy ? p.pic.fresh : p.pic.dirty, x * r, y * r, w * r, h * r));
    }
    c.globalAlpha = 1;
  }
}

let dark: HTMLCanvasElement | null = null;
/** The soft shadow of something in the air. */
function shade(): HTMLCanvasElement {
  if (dark) return dark;
  dark = canvas(32, 32);
  const c = dark.getContext('2d')!;
  const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(0,0,0,0.9)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 32, 32);
  return dark;
}

// ------------------------------------------------------------------ small stuff

/** The color of the blood a kind loses, darker than its wounds: only danger is bright. */
export function bloodOf(kind: string): string {
  if (!swarmOn(kind)) return kind === 'bloater' ? '#6a8f10' : kind === 'blob' ? '#3a9a82' : '#8a1414';
  const [r, g, b] = rgb(insideOf(kind));
  return `#${[r, g, b].map((v) => Math.round(v * 168).toString(16).padStart(2, '0')).join('')}`;
}

/** `k` below 0 goes to black, above 0 to white. */
function tone(color: string, k: number): string {
  if (!color.startsWith('#')) return color;
  const to = k > 0 ? 1 : 0;
  return `rgb(${rgb(color).map((v) => Math.round((v + (to - v) * Math.abs(k)) * 255)).join(',')})`;
}

const small = new Map<string, HTMLCanvasElement>();
function sprite(key: string, w: number, h: number, paint: (c: Ctx) => void): HTMLCanvasElement {
  let s = small.get(key);
  if (!s) {
    s = canvas(w, h);
    paint(s.getContext('2d')!);
    small.set(key, s);
  }
  return s;
}

/** A drop of blood that flies to the right: round in front, a tail behind it, wet on top. */
export const dropPic = (color: string) =>
  sprite(`drop ${color}`, 40, 20, (c) => {
    const g = c.createLinearGradient(0, 3, 0, 18);
    g.addColorStop(0, tone(color, 0.22));
    g.addColorStop(0.45, color);
    g.addColorStop(1, tone(color, -0.55));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(1, 10);
    c.bezierCurveTo(13, 9, 17, 2.5, 29, 2.5);
    c.arc(29, 10, 7.5, -Math.PI / 2, Math.PI / 2);
    c.bezierCurveTo(17, 17.5, 13, 11, 1, 10);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.7)';
    c.beginPath();
    c.ellipse(30, 6.4, 3.6, 1.7, 0.15, 0, Math.PI * 2);
    c.fill();
  });

const CHIPS = [
  [[2, 9], [9, 1], [19, 6], [17, 15], [7, 19]],
  [[1, 5], [12, 2], [19, 12], [9, 18]],
  [[3, 13], [6, 3], [18, 2], [15, 17]],
];
/** A splinter of something hard with three cut faces. */
export const chipPic = (color: string, i: number) =>
  sprite(`chip ${color} ${i % CHIPS.length}`, 20, 20, (c) => {
    const pts = CHIPS[i % CHIPS.length];
    const [mx, my] = [8 + (i % 3), 9];
    pts.forEach(([x, y], k) => {
      const [nx, ny] = pts[(k + 1) % pts.length];
      // Faces that look up to the left catch the light.
      const lit = Math.cos(Math.atan2((y + ny) / 2 - my, (x + nx) / 2 - mx) + 2.2);
      c.fillStyle = tone(color, lit > 0 ? lit * 0.45 : lit * 0.5);
      c.beginPath();
      c.moveTo(mx, my);
      c.lineTo(x, y);
      c.lineTo(nx, ny);
      c.closePath();
      c.fill();
    });
  });
