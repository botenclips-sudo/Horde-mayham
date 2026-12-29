// Boss moments: how a boss arrives, how it changes as it gets hurt, and how it comes apart. Looks only: the
// entrance runs while the game is held, and the rest is read off the boss (its health, its rig) every frame,
// so co-op guests see the same thing without anything extra being sent.

import { drawRig, drawRigGlow, rigLimbs, type RigState } from './bossRig';
import { drawBit, moundBit } from './bugBits';
import type { ZombieKind } from './data';
import { drawPiece, iceRing, iceWave } from './fx';
import { FONT, label, MONO } from './hud';
import { DANGER, floorRgb } from './readability';
import { drawShot } from './shots';
import { Tint } from './zombieArt';

type Ctx = CanvasRenderingContext2D;
type Put = (name: Parameters<typeof drawPiece>[1], x: number, y: number, a: number, scale: number, alpha: number) => void;

/** What the game lends the show to throw things around. */
export interface Kit {
  puff(x: number, y: number, vx: number, vy: number, life: number, size: number, color: string, grow: number): void;
  chunk(x: number, y: number, a: number, speed: number, size: number, color: string): void;
  spark(x: number, y: number, a: number, speed: number, life: number, size: number, color: string): void;
  light(x: number, y: number, r: number, life: number, color: string): void;
  ring(x: number, y: number, max: number, life: number, color: string): void;
}

const TAU = Math.PI * 2;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (q: number) => 1 - (1 - q) ** 3;
const smooth = (q: number) => q * q * (3 - 2 * q);

/** One line under the name: what to watch for. */
const TIPS: Partial<Record<ZombieKind, string>> = {
  boss: 'STEP ASIDE WHEN IT CHARGES',
  brood: 'SHOOT HER EGGS TO BREAK HER SHIELD',
  juggernaut: 'DODGE ITS CHARGE, THEN SHOOT ITS BACK',
  reaper: 'STAY OUT OF THE SCYTHE',
  sludge: 'KEEP OFF THE SLIME',
  titan: 'RUN WHEN THE FROST GATHERS',
  zero: 'IT WILL CHANGE. TWICE.',
};

/** Shares of its health at which a boss visibly changes. */
export const STAGES: Partial<Record<ZombieKind, number[]>> = {
  boss: [1 / 2], brood: [1 / 2], juggernaut: [1 / 2], reaper: [1 / 2], titan: [1 / 2], sludge: [2 / 3, 1 / 3], zero: [2 / 3, 1 / 3],
};

/** How far along it is: 0 when fresh, one more for every mark its health has passed. */
export function stageOf(kind: ZombieKind, frac: number): number {
  return (STAGES[kind] ?? []).filter((f) => frac < f).length;
}

// ------------------------------------------------------------------ entrance

const GO = 0.45; // the camera travels there
const COME = 0.55; // it shows up
const BACK = 0.45; // the camera travels home

export interface Pose {
  dx: number;
  dy: number;
  sx: number;
  sy: number;
  alpha: number;
  /** Nothing glows on it until it is really there. */
  dark: boolean;
}

export interface Arriving {
  kind: ZombieKind;
  x: number;
  y: number;
  r: number;
}

export class Entrance {
  t = 0;
  landed = false;
  /** Seconds from its first moment until it hits the floor. */
  readonly land = GO + COME;
  private readonly hold: number;
  /** Away from the player: where it comes in from. */
  private readonly away: number;

  constructor(readonly z: Arriving, private from: { x: number; y: number }, readonly mini: boolean, readonly head: string, readonly name: string, readonly color: string, quick: boolean) {
    this.hold = quick ? 0.55 : 1.15;
    this.away = Math.atan2(z.y - from.y, z.x - from.x);
  }

  get done() {
    return this.t >= this.land + this.hold + BACK;
  }

  /** Jump to the way home. */
  skip() {
    this.t = Math.max(this.t, this.land + this.hold);
  }

  /** Seconds since it hit the floor (negative before). */
  private get since() {
    return this.t - this.land;
  }

  /** True on the frame it lands. */
  tick(dt: number, kit: Kit, lite: boolean): boolean {
    this.t += dt;
    const { z } = this;
    const q = clamp01((this.t - GO) / COME);
    kit.light(z.x, z.y, z.r * 6, 0.12, '#5a5048');
    if (q > 0 && q < 1) this.coming(q, this.pose()!, kit, lite);
    if (this.landed || this.since < 0) return false;
    this.landed = true;
    this.landing(kit, lite);
    return true;
  }

  private coming(q: number, p: Pose, kit: Kit, lite: boolean) {
    const { kind, x, y, r } = this.z;
    const a = rand(0, TAU);
    const n = lite ? 1 : 2;
    if (kind === 'brood') for (let i = 0; i < n; i++) kit.chunk(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, a, rand(120, 320), rand(5, 11), i % 2 ? '#6a5236' : '#3a2c1e');
    else if (kind === 'reaper') for (let i = 0; i < n; i++) kit.spark(x + Math.cos(a) * r * 3.4, y + Math.sin(a) * r * 3.4, a + Math.PI + 0.7, 420, 0.4, 2.4, i ? '#e8fffb' : '#7affea');
    else if (kind === 'sludge') kit.puff(x + Math.cos(a) * r * q * 1.3, y + Math.sin(a) * r * q * 1.3, 0, rand(-60, -20), 0.4, rand(8, 16), 'rgba(160,220,40,0.7)', 14);
    else if (kind === 'juggernaut') kit.puff(x + p.dx + rand(-r, r) * 0.7, y + p.dy + rand(-r, r) * 0.7, 0, 0, 0.6, 22, 'rgba(120,104,90,0.5)', 26);
    else if (kind === 'titan') kit.spark(x + Math.cos(a) * r * 2.6, y + Math.sin(a) * r * 2.6, a + Math.PI, 260, 0.35, 2.6, '#dff6ff');
  }

  private landing(kit: Kit, lite: boolean) {
    const { kind, x, y, r } = this.z;
    const n = lite ? 12 : 26;
    const bits: Partial<Record<ZombieKind, string[]>> = { titan: ['#dff6ff', '#8fd4f5'], sludge: ['#a8d820', '#5a7a10'], reaper: ['#1c2430', '#3a4a58'], zero: ['#8a1450', '#3a1026'] };
    const colors = bits[kind] ?? ['#6a5a48', '#3a3028'];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.1, 0.1);
      const px = x + Math.cos(a) * r * 0.8;
      const py = y + Math.sin(a) * r * 0.8;
      if (i % 2) kit.chunk(px, py, a, rand(180, 520), rand(5, 13), colors[(i >> 1) % 2]);
      else kit.puff(px, py, Math.cos(a) * rand(160, 380), Math.sin(a) * rand(160, 380), rand(0.5, 0.9), rand(12, 20), kind === 'titan' ? 'rgba(200,235,255,0.4)' : kind === 'reaper' ? 'rgba(20,30,40,0.55)' : 'rgba(120,104,90,0.45)', 22);
    }
    kit.ring(x, y, r * 4.2, 0.45, this.color);
    kit.light(x, y, r * 6, 0.35, this.color);
  }

  /** Where and how it is drawn right now. */
  pose(): Pose | null {
    if (this.t >= this.land + 0.6) return null;
    const q = clamp01((this.t - GO) / COME);
    const p: Pose = { dx: 0, dy: 0, sx: 1, sy: 1, alpha: 1, dark: !this.landed };
    const { kind } = this.z;
    if (this.landed) {
      // Weight: it sinks, then comes up.
      const s = this.since;
      const k = Math.exp(-s * 8) * Math.cos(s * 16);
      p.sy = 1 - 0.16 * k;
      p.sx = 1 + 0.12 * k;
      return p;
    }
    if (q <= 0) p.alpha = 0;
    else if (kind === 'boss') {
      p.dy = -(1 - q * q) * 460;
      p.sx = p.sy = 1.45 - 0.45 * q;
    } else if (kind === 'juggernaut') {
      const d = (1 - easeOut(q)) * 430;
      p.dx = Math.cos(this.away) * d;
      p.dy = Math.sin(this.away) * d;
    } else if (kind === 'brood') {
      p.sx = p.sy = 0.3 + 0.7 * easeOut(q);
      p.alpha = clamp01(q * 3);
      p.dx = rand(-3, 3);
    } else if (kind === 'sludge') {
      p.sx = 0.5 + 0.5 * q;
      p.sy = 0.15 + 0.85 * q * q;
      p.alpha = clamp01(q * 2);
    } else if (kind === 'titan') p.alpha = 0.6 * q;
    else if (kind === 'zero') {
      p.alpha = Math.random() < q ? 1 : 0.1;
      p.dx = rand(-1, 1) * (1 - q) * 26;
    } else {
      p.alpha = q * q;
      p.sx = p.sy = 1.3 - 0.3 * q;
    }
    return p;
  }

  /** Where the camera is on its trip out and back. */
  camera(home: { x: number; y: number }): { x: number; y: number; zoom: number } {
    const out = this.t < GO ? smooth(this.t / GO) : 1 - smooth(clamp01((this.t - this.land - this.hold) / BACK));
    const a = this.t < GO ? this.from : home;
    return { x: a.x + (this.z.x - a.x) * out, y: a.y + (this.z.y - a.y) * out, zoom: 1 + 0.16 * out };
  }

  /** How wide the slime is that the Sludge King rises from. */
  pool(): number {
    return this.z.kind === 'sludge' ? this.z.r * 1.7 * easeOut(clamp01((this.t - GO) / COME)) : 0;
  }

  /** On the floor, under the boss. */
  drawUnder(ctx: Ctx) {
    const { kind, x, y, r } = this.z;
    const q = clamp01((this.t - GO) / COME);
    if (q <= 0) return;
    if (kind === 'brood' && !this.landed) {
      ctx.fillStyle = '#2a1f14';
      blob(ctx, x, y, r * (0.5 + 0.9 * q), 8);
      ctx.fillStyle = '#120c08';
      blob(ctx, x, y, r * (0.3 + 0.8 * q), 5);
    } else if (kind === 'boss' && !this.landed) {
      ctx.fillStyle = `rgba(0,0,0,${0.6 * q})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r * (0.5 + 0.7 * q), r * (0.4 + 0.6 * q), 0, 0, TAU);
      ctx.fill();
    }
  }

  /** Ice that grows over the Titan before it breaks out. */
  drawOver(put: Put) {
    if (this.z.kind !== 'titan' || this.landed) return;
    const q = clamp01((this.t - GO) / COME);
    if (q <= 0) return;
    for (const [i, k] of [1.15, 0.75, 0.35].entries()) iceRing(put, this.z.x, this.z.y, this.z.r * k, 14 - i * 4, (0.6 + 1.5 * q) * (1 + i * 0.15), 1, i);
  }

  /** The name, in screen pixels. */
  drawCard(ctx: Ctx, w: number, h: number) {
    const end = this.land + this.hold;
    const bars = Math.min(smooth(clamp01(this.t / 0.3)), 1 - smooth(clamp01((this.t - end) / BACK)));
    const bh = Math.round(h * 0.13 * bars);
    ctx.fillStyle = '#050506';
    ctx.fillRect(0, 0, w, bh);
    ctx.fillRect(0, h - bh, w, bh);
    const s = this.since;
    const fade = 1 - clamp01((this.t - end) / 0.2);
    if (s < 0 || fade <= 0) return;
    const size = Math.max(30, Math.min(60, h * 0.145));
    const y = h - h * 0.13 - size * 0.62;
    const slam = s < 0.13 ? 1.9 - (0.9 * s) / 0.13 : 1;
    ctx.save();
    ctx.globalAlpha = fade * clamp01(s / 0.06);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // A dark band behind the name, open at both ends, so it reads on snow too.
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(5,5,6,0)');
    g.addColorStop(0.28, 'rgba(5,5,6,0.72)');
    g.addColorStop(0.72, 'rgba(5,5,6,0.72)');
    g.addColorStop(1, 'rgba(5,5,6,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y - size * 0.62, w, size * 1.24 + 1);
    ctx.save();
    ctx.translate(w / 2, y);
    ctx.scale(slam, slam);
    ctx.font = `${size}px ${FONT}`;
    label(ctx, this.name, 0, 2, size, this.color, FONT, w * 0.86);
    ctx.restore();
    const wide = w * 0.34 * easeOut(clamp01(s / 0.35));
    ctx.fillStyle = this.color;
    ctx.fillRect(w / 2 - wide, y - size * 0.62 - 2, wide * 2, 2);
    label(ctx, this.head, w / 2, h * 0.068, 15, '#f2efe2', MONO);
    ctx.globalAlpha = fade * clamp01((s - 0.15) / 0.15);
    label(ctx, TIPS[this.z.kind] ?? '', w / 2, h - h * 0.065, 14, '#f2efe2', FONT, w * 0.9);
    ctx.restore();
  }
}

function blob(ctx: Ctx, x: number, y: number, r: number, seed: number) {
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * TAU;
    const k = r * (1 + 0.09 * Math.sin(a * 3 + seed) + 0.06 * Math.sin(a * 7 + seed * 2));
    ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  ctx.fill();
}

/** Cracks running out from where something very heavy came down. */
export function crackFloor(d: Ctx, x: number, y: number, r: number) {
  const n = 7;
  const turn = rand(0, TAU);
  for (let i = 0; i < n; i++) {
    const a = turn + ((i + rand(-0.3, 0.3)) / n) * TAU;
    const len = r * rand(0.6, 1);
    // One jagged run, wide at the impact and thin at its tip.
    const steps = 7;
    const at = Array.from({ length: steps + 1 }, (_, k) => {
      const side = k ? rand(-0.09, 0.09) * len : 0;
      const f = (len * k) / steps;
      return [x + Math.cos(a) * f - Math.sin(a) * side, y + Math.sin(a) * f + Math.cos(a) * side];
    });
    const edge = (k: number, half: number) => [at[k][0] - Math.sin(a) * half * (1 - k / steps), at[k][1] + Math.cos(a) * half * (1 - k / steps)];
    for (const [half, color] of [[r * 0.035 + 2, 'rgba(190,180,165,0.22)'], [r * 0.03, 'rgba(8,7,9,0.85)']] as const) {
      d.fillStyle = color;
      d.beginPath();
      for (let k = 0; k <= steps; k++) d.lineTo(...(edge(k, half) as [number, number]));
      for (let k = steps; k >= 0; k--) d.lineTo(...(edge(k, -half) as [number, number]));
      d.fill();
    }
  }
}

// ------------------------------------------------------------------ the kill

/** Real seconds from the last bullet to the blast. The game runs slow all the while. */
const BLAST = 0.95;
const POPS = [0.18, 0.36, 0.52, 0.65, 0.76, 0.85];
const REST = 0.75;

interface Limb {
  ids: Set<number>;
  at: [number, number];
  body: boolean;
  free: boolean;
  x: number;
  y: number;
  a: number;
  h: number;
  vx: number;
  vy: number;
  va: number;
  vh: number;
}

export class Finale {
  t = 0;
  private limbs: Limb[] | null = null;
  private pop = 0;
  private blown = false;
  private readonly seed = Math.random() * 100;
  /** Where it is shaking to right now. */
  private jx = 0;
  private jy = 0;

  constructor(readonly kind: ZombieKind, private st: RigState, private S: number, readonly x: number, readonly y: number, readonly r: number, private angle: number, readonly color: string, private goo: string) {}

  /** Runs in real time. Tells the game when a limb goes, when it blows and when the pieces lie still. */
  tick(dt: number, kit: Kit, lite: boolean): 'pop' | 'blast' | 'rest' | null {
    this.t += dt;
    this.limbs ??= rigLimbs(this.st, this.S).map((l) => ({ ...l, free: false, x: 0, y: 0, a: 0, h: 0, vx: 0, vy: 0, va: 0, vh: 0 }));
    for (const l of this.limbs) {
      if (!l.free) continue;
      l.h += l.vh * dt;
      l.vh -= 900 * dt;
      if (l.h <= 0) {
        l.h = 0;
        l.vh *= -0.3;
      }
      const k = Math.exp(-dt * (l.h > 0 ? 1.6 : 7));
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      l.a += l.va * dt;
      l.vx *= k;
      l.vy *= k;
      l.va *= k;
    }
    if (this.t >= BLAST + REST) return 'rest';
    if (this.t >= BLAST) {
      if (this.blown) return null;
      this.blown = true;
      for (const l of this.limbs) this.free(l, l.body ? 0.12 : 1);
      return 'blast';
    }
    // Light and goo leak out of it, faster and faster.
    if (Math.random() < dt * (lite ? 20 : 55) * (0.4 + this.t)) {
      const a = rand(0, TAU);
      kit.spark(this.x + Math.cos(a) * this.r * 0.4, this.y + Math.sin(a) * this.r * 0.4, a, rand(200, 520), rand(0.25, 0.5), rand(2, 3.4), Math.random() < 0.5 ? '#fff6e0' : this.color);
    }
    kit.light(this.x, this.y, this.r * (2.5 + 2.5 * this.t), 0.1, '#6a5a50');
    if (this.pop < POPS.length && this.t >= POPS[this.pop]) {
      this.pop++;
      const left = this.limbs.filter((l) => !l.free && !l.body);
      const l = left[Math.floor(Math.random() * left.length)];
      if (l && left.length > 2) {
        this.free(l, 0.7);
        for (let i = 0; i < (lite ? 4 : 9); i++) kit.chunk(l.at[0], l.at[1], Math.atan2(l.at[1] - this.y, l.at[0] - this.x) + rand(-0.8, 0.8), rand(140, 420), rand(4, 9), this.goo);
        kit.puff(l.at[0], l.at[1], 0, 0, 0.5, 16, 'rgba(60,50,46,0.5)', 30);
        kit.light(l.at[0], l.at[1], this.r * 3, 0.25, '#ffd9a0');
      }
      return 'pop';
    }
    return null;
  }

  /** Seconds until it blows. */
  get fuse() {
    return Math.max(0, BLAST - this.t);
  }

  /** Still standing, so whatever it dropped stays hidden under it. */
  covers(x: number, y: number) {
    return !this.blown && Math.hypot(x - this.x, y - this.y) < this.r * 1.5;
  }

  private free(l: Limb, power: number) {
    if (l.free) return;
    l.free = true;
    const a = l.body ? this.angle : Math.atan2(l.at[1] - this.y, l.at[0] - this.x) + rand(-0.35, 0.35);
    const v = rand(300, 620) * power;
    l.vx = Math.cos(a) * v;
    l.vy = Math.sin(a) * v;
    l.va = rand(-9, 9) * power;
    l.vh = rand(170, 330) * power;
  }

  private drawLimbs(ctx: Ctx) {
    for (const l of [...this.limbs!].reverse()) {
      if (!l.free) continue;
      const k = 1 + l.h / 260;
      ctx.save();
      ctx.translate(l.at[0] + l.x, l.at[1] + l.y - l.h);
      ctx.rotate(l.a);
      ctx.scale(k, k);
      ctx.translate(-l.at[0], -l.at[1]);
      drawRig(ctx, this.st, this.S, Tint.None, 2, l.ids);
      ctx.restore();
    }
  }

  draw(ctx: Ctx) {
    if (!this.limbs) return;
    this.drawLimbs(ctx);
    if (this.blown) return;
    // What's left still stands, shaking harder and harder.
    const j = 1.5 + 6 * (this.t / BLAST) ** 2;
    this.jx = rand(-j, j);
    this.jy = rand(-j, j);
    this.standing(ctx, (rest) => drawRig(ctx, this.st, this.S, Tint.None, 2, rest));
  }

  /** Draws on whatever has not come off yet, in its place. */
  private standing(ctx: Ctx, draw: (rest: Set<number>) => void) {
    const rest = new Set<number>();
    for (const l of this.limbs!) if (!l.free) l.ids.forEach((i) => rest.add(i));
    const swell = 1 + 0.1 * (this.t / BLAST) ** 3;
    ctx.save();
    ctx.translate(this.x + this.jx, this.y + this.jy);
    ctx.scale(swell, swell);
    ctx.translate(-this.x, -this.y);
    draw(rest);
    ctx.restore();
  }

  /** Added over the darkness: it heats up from the inside, cracks open, and beams break out before it goes. */
  drawLight(ctx: Ctx, lite: boolean) {
    if (this.blown || !this.limbs) return;
    const q = this.t / BLAST;
    this.standing(ctx, (rest) => drawRigGlow(ctx, this.st, this.S, q, { level: 2, alpha: 0.6 + 0.4 * q }, rest));
    const n = lite ? 4 : 7;
    const len = this.r * (1.2 + 4 * q * q);
    const g = ctx.createRadialGradient(this.x, this.y, this.r * 0.35, this.x, this.y, len);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.12, this.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    for (let i = 0; i < n; i++) {
      const open = clamp01(q * 1.5 - i / n / 1.6);
      if (open <= 0) continue;
      const a = this.seed + i * 2.4 + this.t * (i % 2 ? 0.5 : -0.4);
      const half = 0.035 + 0.1 * open * (0.6 + 0.4 * Math.sin(this.seed + i * 4));
      ctx.globalAlpha = 0.65 * open;
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(this.x + Math.cos(a - half) * len, this.y + Math.sin(a - half) * len);
      ctx.lineTo(this.x + Math.cos(a + half) * len, this.y + Math.sin(a + half) * len);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** The Titan doesn't burn: it goes off as one last frost nova. */
  drawFrost(put: Put) {
    const s = this.t - BLAST;
    if (this.kind === 'titan' && s > 0) iceWave(put, this.x, this.y, this.r + 520 * s, this.r + 390, 30);
  }

  /** The pieces stay behind as part of the floor. */
  stamp(d: Ctx) {
    if (!this.limbs) return;
    d.save();
    d.globalAlpha = 1;
    this.drawLimbs(d);
    d.restore();
  }
}

// ------------------------------------------------------------------ attack warnings

/** Everything a warning needs besides its shape: its color, how close the hit is (0..1), whether you stand in it. */
export interface Warn {
  rgb: string;
  q: number;
  inside: boolean;
  /** Darkens the floor under the fill: pale warnings vanish on snow. */
  dim?: number;
}

/**
 * All boss warnings work the same way: the whole danger area shows at once, a fill runs out to its edge, and
 * the hit lands when the fill gets there. Standing in it makes it burn brighter.
 */
function paint(ctx: Ctx, w: Warn, area: () => void, fill: () => void) {
  const late = w.q > 0.82;
  if (w.dim) {
    ctx.fillStyle = `rgba(6,26,60,${w.dim})`;
    ctx.beginPath();
    fill();
    ctx.fill();
  }
  ctx.fillStyle = `rgba(${w.rgb},${w.inside ? 0.17 : 0.09})`;
  ctx.beginPath();
  area();
  ctx.fill();
  ctx.fillStyle = `rgba(${w.rgb},${(w.inside ? 0.26 : 0.17) + (late ? 0.14 : 0)})`;
  ctx.beginPath();
  fill();
  ctx.fill();
  // The front of the fill has its own line: on snow, and when the edge is off the screen, it's all you see of it.
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = `rgba(${w.rgb},0.9)`;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.beginPath();
  area();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = w.inside ? 8 : 6;
  ctx.stroke();
  ctx.strokeStyle = late ? '#fff4e2' : `rgb(${w.rgb})`;
  ctx.lineWidth = w.inside ? 4.5 : 3;
  ctx.stroke();
}

export function warnCircle(ctx: Ctx, x: number, y: number, r: number, w: Warn) {
  const at = (k: number) => () => {
    ctx.moveTo(x + r * k, y);
    ctx.arc(x, y, r * k, 0, TAU);
  };
  paint(ctx, w, at(1), at(clamp01(w.q)));
}

export function warnCone(ctx: Ctx, x: number, y: number, r: number, from: number, to: number, w: Warn) {
  const at = (k: number) => () => {
    ctx.moveTo(x, y);
    ctx.arc(x, y, r * k, from, to);
    ctx.closePath();
  };
  paint(ctx, w, at(1), at(clamp01(w.q)));
}

export function warnLane(ctx: Ctx, x: number, y: number, a: number, len: number, half: number, w: Warn) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const at = (k: number) => () => {
    ctx.rect(0, -half, Math.max(0, len - half) * k, half * 2);
    if (k < 1) return;
    ctx.moveTo(len - half, -half);
    ctx.lineTo(len, 0);
    ctx.lineTo(len - half, half);
  };
  paint(ctx, w, () => {
    ctx.moveTo(0, -half);
    ctx.lineTo(len - half, -half);
    ctx.lineTo(len, 0);
    ctx.lineTo(len - half, half);
    ctx.lineTo(0, half);
    ctx.closePath();
  }, at(clamp01(w.q)));
  // Arrows run the way it will come.
  ctx.strokeStyle = `rgba(${w.rgb},0.8)`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let k = 40 + ((w.q * 220) % 80); k < len - half; k += 80) {
    ctx.moveTo(k, -half * 0.45);
    ctx.lineTo(k + half * 0.45, 0);
    ctx.lineTo(k, half * 0.45);
  }
  ctx.stroke();
  ctx.restore();
}

// Three attacks have no area to stay out of. What comes next gathers in plain sight instead.

/** The Reaper's souls rise and circle in on him: as many as will fly out, each to where it will leave from. */
export function cueSouls(ctx: Ctx, z: Place, q: number, n: number, to: number, clock: number) {
  const k = smooth(q);
  const far = z.r * (3 - 1.8 * k);
  const g = ctx.createRadialGradient(z.x, z.y, z.r * 0.7, z.x, z.y, far + 26);
  g.addColorStop(0, `rgba(${DANGER.mind},0)`);
  g.addColorStop(0.75, `rgba(${DANGER.mind},${0.34 * q})`);
  g.addColorStop(1, `rgba(${DANGER.mind},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(z.x, z.y, far + 26, 0, TAU);
  ctx.fill();
  // They look where they go: round him at first, outward when they are about to.
  const turn = (-Math.PI / 2) * (1 - smooth(clamp01((q - 0.55) / 0.45)));
  for (let i = 0; i < n; i++) {
    const a = to + (i / n) * TAU + (1 - k) * 2.4;
    ctx.save();
    ctx.globalAlpha = clamp01(q * 3.5);
    ctx.translate(z.x + Math.cos(a) * far, z.y + Math.sin(a) * far);
    ctx.rotate(a + turn);
    ctx.scale(0.5 + 0.5 * k, 0.5 + 0.5 * k);
    drawShot(ctx, 'soul', clock, i / n);
    ctx.restore();
  }
}

/** The brood is about to spit: five lanes with room between them, and a glob swelling at the mouth of each. */
export function cueSpit(ctx: Ctx, z: Place, q: number, to: number, clock: number) {
  const len = 360;
  const [from, end] = [3, 15];
  const lane = (k: number) => {
    const half = from + (end - from) * k;
    ctx.beginPath();
    ctx.moveTo(0, -from);
    ctx.lineTo(len * k, -half);
    ctx.lineTo(len * k + half, 0);
    ctx.lineTo(len * k, half);
    ctx.lineTo(0, from);
    ctx.closePath();
  };
  const fade = (color: string, a: number) => {
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, `rgba(${color},${a})`);
    g.addColorStop(0.45, `rgba(${color},${a * 0.6})`);
    g.addColorStop(1, `rgba(${color},0)`);
    return g;
  };
  const [shade, fill, edge] = [fade('0,0,0', 0.4), fade(DANGER.poison, 0.42), fade(DANGER.poison, 0.9)];
  const at = (i: number, far: number, draw: () => void) => {
    ctx.save();
    ctx.translate(z.x, z.y);
    ctx.rotate(to + i * 0.22);
    ctx.translate(far, 0);
    draw();
    ctx.restore();
  };
  for (let i = -2; i <= 2; i++)
    at(i, z.r * 1.2, () => {
      lane(1);
      ctx.strokeStyle = shade;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      lane(q);
      ctx.fillStyle = fill;
      ctx.fill();
    });
  for (let i = -2; i <= 2; i++)
    at(i, z.r * (0.95 + 0.25 * q), () => {
      ctx.scale(0.35 + 0.75 * q, 0.35 + 0.75 * q);
      drawShot(ctx, 'acid', clock, (i + 2) / 5);
    });
}

/** Somebody is digging their way up around the Abomination: the floor heaves where they will come out. */
export function cueCall(ctx: Ctx, holes: { x: number; y: number }[], q: number, clock: number) {
  const rgb = floorRgb('mind');
  for (const [i, h] of holes.entries()) {
    // One after the other, all of them open at the end.
    const k = clamp01(q * 1.35 - i * 0.12);
    if (k <= 0) continue;
    const g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, 62);
    g.addColorStop(0, `rgba(${rgb},${0.55 * k})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(h.x, h.y, 62, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = clamp01(k * 3);
    ctx.translate(h.x + Math.sin(clock * 47 + i) * 1.6 * k, h.y);
    ctx.rotate(i * 2.1);
    drawBit(ctx, moundBit(clock + i * 0.3), 10 + 20 * easeOut(k));
    ctx.restore();
  }
}

interface Place {
  x: number;
  y: number;
  r: number;
}
