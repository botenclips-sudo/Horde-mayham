/**
 * A supply drop: a chopper lets a pod go over the arena and you have to hold the ground around it until it
 * opens. Inside is a heavy gun, and the noise brings half the hive.
 */
import { HALE, OKAFOR } from '../campaign';
import { type Chopper, passing } from '../chopper';
import { goalRgb, hexOf } from '../readability';
import { drawPiece } from './art';
import { clamp, type Ctx, dist, type Dot, type Field, type Hole, pick, type Point, rand, spotFor, type Strip, TAU, WaveEvent } from './event';
import { standHere } from './ring';

/** The color of a place to go to. */
const hue = () => hexOf(goalRgb());
const AMBER = '#ffc84a';
/** When the chopper is right above the spot, how long the pod falls, and when it has flown out of earshot. */
const OVER = 1.9;
const FALL = 2.2;
const FLOWN = 5;
/** The ring you have to stand in, for how long, and how long the pod waits for you. */
const REACH = 128;
const HOLD = 4;
const WAIT = 26;
/** From open to the gun in your hands. */
const LIFT = 0.55;
/** What can be inside, and its shots: about eleven seconds of fire each. It hits harder than one from the shop. */
export const HEAVY: [gun: string, shots: number][] = [
  ['minigun', 260], ['flamer', 300], ['rocket', 12], ['launcher', 18], ['autoshotgun', 46], ['swarm', 18], ['tesla', 46], ['cluster', 11], ['plasma', 230], ['railgun', 14],
];
const POWER = 1.35;

/** One from the pod for somebody who has these already, if there is one they don't have. */
export function heavyGun(owns: (gun: string) => boolean) {
  const fresh = HEAVY.filter(([gun]) => !owns(gun));
  const [gun, shots] = pick(fresh.length ? fresh : HEAVY);
  return { gun, shots, power: POWER };
}

export class SupplyDrop extends WaveEvent {
  readonly kind = 'supply';
  private readonly at: Point;
  private phase: 'call' | 'fall' | 'hold' | 'open' | 'lost' = 'call';
  /** Seconds in this phase, and seconds you have held the ring. */
  private age = 0;
  private held = 0;
  private inside = false;
  private beep = 0;
  private empty = false;

  constructor(f: Field) {
    super(f);
    this.at = spotFor(f, 270, 380, 84);
    f.say(...pick([
      [HALE, 'Heavy gun coming down on the green smoke!'],
      [OKAFOR, 'I packed you something loud. Go and get it!'],
      [HALE, 'Supply bird overhead. Hold the ground it marks.'],
    ] as [string, string][]));
  }

  private go(phase: SupplyDrop['phase']) {
    this.phase = phase;
    this.age = 0;
  }

  /** How far above the floor the pod hangs. */
  private get high() {
    return this.phase === 'fall' ? 300 * (1 - this.age / FALL) ** 1.25 : 0;
  }

  update(dt: number) {
    const { f, at } = this;
    this.t += dt;
    this.age += dt;
    if (this.phase === 'call' || (this.phase === 'hold' && this.age < 2) || this.phase === 'fall') this.smoke(dt);
    if (this.phase === 'call' && this.age >= OVER) {
      this.go('fall');
      f.sfx('chute');
    } else if (this.phase === 'fall' && this.age >= FALL) this.land();
    else if (this.phase === 'hold') this.hold(dt);
    else if (this.phase === 'open' && this.age >= LIFT && !this.empty) this.arm();
    else if ((this.phase === 'open' && this.age > 1.6) || (this.phase === 'lost' && this.age > 0.8)) this.done = true;
    if (this.phase === 'open' && !f.lite && Math.random() < dt * 24) f.spark(at.x + rand(-18, 18), at.y + rand(-10, 10), -Math.PI / 2 + rand(-0.6, 0.6), rand(40, 160), rand(0.4, 0.8), 2, AMBER);
  }

  /** Green smoke marks the spot from the first second, so you can start running. */
  private smoke(dt: number) {
    const { f, at } = this;
    if (Math.random() < dt * (f.lite ? 9 : 22)) f.puff(at.x + rand(-8, 8), at.y + rand(-8, 8), rand(-14, 34), rand(-52, -16), rand(1, 1.9), rand(9, 16), pick(['rgba(70,200,96,0.34)', 'rgba(110,235,130,0.26)']), 20);
    if (Math.random() < dt * 5) f.light(at.x, at.y, 120, 0.3, hue());
  }

  private land() {
    const { f, at } = this;
    this.go('hold');
    f.crack(at.x, at.y, 62);
    f.ring(at.x, at.y, 20, 150, 0.45, 'rgba(210,230,200,');
    for (let i = 0; i < (f.lite ? 10 : 22); i++) {
      const a = (i / 22) * TAU;
      f.puff(at.x + Math.cos(a) * 34, at.y + Math.sin(a) * 26, Math.cos(a) * rand(120, 280), Math.sin(a) * rand(120, 280), rand(0.4, 0.8), rand(8, 15), 'rgba(150,140,120,0.4)', 16);
    }
    f.sfx('podland', 1, at);
    f.buzz('blast');
    f.jolt(Math.PI / 2, clamp(9 - dist(at, f.closest(at)) / 80, 3, 9));
    // Whatever stood under it, and a head start for you.
    for (const z of f.near(at.x, at.y, REACH + 40)) f.hit(z, dist(z, at) < 80 ? 260 : 45, Math.atan2(z.y - at.y, z.x - at.x), 520);
  }

  private hold(dt: number) {
    const { f, at } = this;
    this.inside = dist(at, f.closest(at)) < REACH;
    this.held = clamp(this.held + (this.inside ? dt : -dt * 0.35), 0, HOLD);
    if (this.inside) {
      this.beep -= dt;
      if (this.beep <= 0) {
        // Faster and faster, the closer it is to opening.
        this.beep = 0.52 - 0.34 * (this.held / HOLD);
        f.sfx('unlock', 0.6 + 0.4 * (this.held / HOLD), at);
      }
    }
    if (this.held >= HOLD) this.open();
    else if (this.age > WAIT && !this.inside) {
      this.go('lost');
      f.text(at.x, at.y - 40, 'LOCKED FOR GOOD', '#c9b8a0', 15);
      f.sfx('powerdown', 0.5);
    }
  }

  private open() {
    const { f, at } = this;
    this.go('open');
    f.sfx('podopen', 1, at);
    f.buzz('reward');
    f.light(at.x, at.y, 280, 0.6, AMBER);
    f.ring(at.x, at.y, 24, REACH, 0.4, 'rgba(255,214,110,');
    for (let i = 0; i < (f.lite ? 8 : 20); i++) f.puff(at.x + rand(-26, 26), at.y + rand(-18, 18), rand(-60, 60), rand(-60, 60), rand(0.4, 0.9), rand(8, 14), 'rgba(220,230,230,0.4)', 18);
  }

  private arm() {
    const { f, at } = this;
    this.empty = true;
    // One for each of you. Whoever kept the horde off the ring has earned it as much as who stood in it.
    for (const p of f.players) f.arm(p);
    // The noise brings them. That is the fun part.
    f.rush(Math.round(12 + f.wave * 1.6));
    f.warn('HERE THEY COME!', '#ff6a3a');
    for (let i = 0; i < 12; i++) f.spark(at.x, at.y, rand(0, TAU), rand(120, 360), 0.4, 2, AMBER);
    this.won = true;
  }

  glide(dt: number) {
    super.glide(dt);
    this.age += dt;
  }

  strip(): Strip | null {
    if (this.phase === 'open' || this.phase === 'lost') return null;
    if (this.phase !== 'hold') return { icon: '📦', title: 'SUPPLY DROP', note: 'GET TO THE SMOKE', share: 0, color: hue() };
    const left = WAIT - this.age;
    return { icon: '📦', title: 'SUPPLY DROP', note: this.inside ? 'HOLD IT!' : left < 10 ? `LOCKS IN ${Math.max(1, Math.ceil(left))}s` : 'STAND IN THE RING', share: this.held / HOLD, color: hue(), hot: !this.inside && left < 10 };
  }

  marks() {
    return this.phase === 'open' || this.phase === 'lost' ? [] : [{ ...this.at, color: hue() }];
  }

  chopper(): { c: Chopper; spot: Point } | null {
    const t = this.t - OVER;
    return t < FLOWN - OVER ? { c: passing(this.at.x, this.at.y, this.f.clock, t), spot: this.at } : null;
  }

  solid() {
    return this.phase === 'call' || this.phase === 'fall' ? null : { ...this.at, r: 25 };
  }

  drawFloor(c: Ctx) {
    const { at, f } = this;
    const shown = this.phase === 'hold' ? 1 : this.phase === 'open' ? Math.max(0, 1 - this.age * 3) : this.phase === 'lost' ? 0 : 0.5;
    if (shown > 0) standHere(c, at, REACH, f.clock, this.inside, this.held / HOLD, shown);
    if (this.phase === 'fall') {
      // Its shadow pulls together under it.
      const k = this.high / 300;
      const r = 34 + 40 * k;
      c.fillStyle = `rgba(0,0,0,${0.5 - 0.3 * k})`;
      c.beginPath();
      c.ellipse(at.x + this.high * 0.12, at.y + this.high * 0.16, r, r * 0.8, 0, 0, TAU);
      c.fill();
    } else if (this.phase !== 'call') {
      c.save();
      c.translate(at.x, at.y);
      drawPiece(c, this.phase === 'open' ? 'pod_open' : 'pod');
      c.restore();
    }
  }

  drawAir(c: Ctx) {
    const { at } = this;
    if (this.phase === 'fall') {
      const h = this.high;
      const s = 1 + h / 520;
      const sway = Math.sin(this.age * 3.1) * 0.12 * Math.min(1, h / 80);
      c.save();
      c.translate(at.x + sway * 60, at.y - h * 0.8);
      c.rotate(sway);
      c.scale(s, s);
      drawPiece(c, 'pod');
      // The chute snaps open right after it was let go.
      const open = clamp((this.age - 0.12) / 0.3, 0, 1);
      c.translate(0, -16);
      const w = open * (1 + 0.03 * Math.sin(this.age * 9));
      c.scale(w, w);
      c.rotate(this.age * 0.25);
      if (open > 0) drawPiece(c, 'chute');
      c.restore();
    } else if (this.phase === 'hold' && this.age < 1.3) {
      // It comes down beside the pod, runs out of air and fades.
      const k = this.age / 1.3;
      c.save();
      c.globalAlpha = 1 - k * k;
      c.translate(at.x + 34 * Math.sqrt(k), at.y - 16 + 30 * k);
      c.rotate(FALL * 0.25 + k * 0.5);
      c.scale(1 + 0.1 * k, 1 - 0.62 * k);
      drawPiece(c, 'chute');
      c.restore();
    }
  }

  drawGlow(dot: Dot) {
    const { at, f } = this;
    if (this.phase === 'hold') {
      const k = this.held / HOLD;
      const on = 0.2 + 0.2 * Math.sin(f.clock * (4 + 14 * k));
      dot(at.x, at.y - 21, 17 + 9 * k, hue(), on);
      dot(at.x, at.y + 21, 17 + 9 * k, hue(), on);
    } else if (this.phase === 'open') {
      const k = Math.max(0, 1 - this.age / 1.6);
      dot(at.x, at.y, 120, AMBER, 0.7 * k);
      dot(at.x, at.y - 30, 70, '#fff0c0', 0.5 * k);
    }
  }

  lightUp(hole: Hole) {
    hole(this.at.x, this.at.y, REACH * 1.5, this.phase === 'call' ? 0.4 : 0.75);
  }
}
