/** A stampede: the hive drives a pack straight through the arena. Get off the lane, or let them run your enemies over. */
import { HALE, OKAFOR } from '../campaign';
import type { ZombieKind } from '../data';
import { DANGER, goalRgb, hexOf, paler } from '../readability';
import { type Beast, clamp, type Ctx, dist, type Dot, type Field, joined, pay, pick, type Point, purse, rand, type Strip, TAU, WaveEvent } from './event';

/** The color of the lane and of everything that talks about it. */
const hue = () => hexOf(DANGER.impact);
/** From the first rumble to the first claw, half the width of the lane, how fast they run. */
const WARN = 2.4;
const HALF = 84;
const SPEED = 470;
/** How long a pass takes at most. */
const PASS = 4.5;

interface Lane {
  from: Point;
  to: Point;
  a: number;
  long: number;
}

export class Stampede extends WaveEvent {
  readonly kind = 'stampede';
  private readonly passes: number;
  private pass = 0;
  private lane!: Lane;
  private age = 0;
  private pack: Beast[] = [];
  private ran = new Set<number>();
  private sent = false;
  private touched = false;
  private trampled = 0;
  /** Until when those who got hit are left alone. */
  private readonly spared = new Map<Point, number>();

  constructor(f: Field) {
    super(f);
    this.passes = f.wave >= 16 ? 3 : f.wave >= 9 ? 2 : 1;
    this.next();
    f.say(...pick([
      [HALE, 'The ground is shaking. Get off that lane!'],
      [OKAFOR, 'Step aside! Let them trample their own.'],
      [HALE, 'Stampede coming in! Clear the lane.'],
    ] as [string, string][]));
  }

  /** Marks the next lane: through where somebody stands, along the longest open stretch. */
  private next() {
    const { f } = this;
    const p = pick(f.players);
    this.pass++;
    this.age = this.pass > 1 ? 0.7 : 0;
    this.sent = false;
    let best: Lane | null = null;
    let top = -Infinity;
    const before = this.lane?.a;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      const back = this.reach(p, a + Math.PI);
      const ahead = this.reach(p, a);
      // They should come from out of sight and run past you, not into a wall at your feet.
      let s = Math.min(back, 620) * 1.2 + Math.min(ahead, 480) + rand(0, 90);
      if (before !== undefined) s -= 160 * Math.abs(Math.cos(a - before));
      if (s > top) {
        top = s;
        const [c, n] = [Math.cos(a), Math.sin(a)];
        best = { from: { x: p.x - c * back, y: p.y - n * back }, to: { x: p.x + c * ahead, y: p.y + n * ahead }, a, long: back + ahead };
      }
    }
    this.lane = best!;
    f.sfx('stampede', 1, { x: (this.lane.from.x + p.x) / 2, y: (this.lane.from.y + p.y) / 2 });
    f.warn(this.pass > 1 ? 'ANOTHER ONE!' : 'STAMPEDE!', hue());
    f.buzz('hurt');
  }

  /** How far a lane stays open from there in this direction, for its whole width. */
  private reach(p: Point, a: number) {
    const { f } = this;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    let d = 0;
    for (d = 30; d < 660; d += 30)
      for (const w of [-0.6, 0, 0.6]) if (f.wall(p.x + c * d - s * HALF * w, p.y + s * d + c * HALF * w)) return d - 30;
    return d;
  }

  /** Where someone is along the lane and beside it. */
  private onLane(q: Point): [number, number] {
    const { from, a } = this.lane;
    const x = q.x - from.x;
    const y = q.y - from.y;
    return [x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a)];
  }

  update(dt: number) {
    const { f, lane } = this;
    this.t += dt;
    this.age += dt;
    const rumble = this.sent ? 1 : 0.35 + 0.65 * (this.age / WARN);
    this.hum = ['rumble', rumble];
    if (settle(this.age, dt)) f.jolt(rand(0, TAU), 1 + 2.4 * rumble);
    // Dust jumps off the floor before they are there.
    if (!f.lite && Math.random() < dt * 40 * rumble) {
      const k = Math.random();
      const w = rand(-HALF, HALF);
      f.puff(lane.from.x + (lane.to.x - lane.from.x) * k - Math.sin(lane.a) * w, lane.from.y + (lane.to.y - lane.from.y) * k + Math.cos(lane.a) * w, rand(-20, 20), rand(-46, -12), rand(0.4, 0.8), rand(4, 9), 'rgba(170,150,120,0.3)', 12);
    }
    if (!this.sent) {
      if (this.age >= WARN) this.send();
      return;
    }
    const here = Math.max(...f.players.map((p) => this.onLane(p)[0]));
    let running = 0;
    for (const z of this.pack) {
      if (z.dead || !z.will) continue;
      const [far] = this.onLane(z);
      // Held up by a wall, or past everybody: from here on it is an ordinary one, and turns round.
      if (far > Math.min(lane.long - 20, here + 300) || (this.age > WARN + 0.8 && Math.hypot(z.x - (z.lastX ?? 0), z.y - (z.lastY ?? 0)) < SPEED * dt * 0.3)) {
        z.will = undefined;
        z.role = undefined;
        continue;
      }
      z.lastX = z.x;
      z.lastY = z.y;
      running++;
      for (const p of f.players) {
        if (dist(z, p) >= z.r + 17 || (this.spared.get(p) ?? 0) > this.t) continue;
        this.spared.set(p, this.t + 0.45);
        this.touched = true;
        const side = Math.sign(this.onLane(p)[1]) || 1;
        f.hurt(p, 11 + f.wave * 0.7, z, { x: -Math.sin(lane.a) * side * 420, y: Math.cos(lane.a) * side * 420 });
      }
    }
    // Whoever stands in the way gets run over.
    if (running) for (const z of this.pack) if (!z.dead && z.will && Math.random() < dt * 9) for (const o of f.near(z.x, z.y, z.r + 14)) if (o.role !== 'stampede' && !this.ran.has(o.id)) {
      this.ran.add(o.id);
      const alive = !o.dead;
      f.hit(o, 90 + 14 * f.wave, lane.a + rand(-0.7, 0.7), 380);
      if (alive && o.dead) this.trampled++;
    }
    if (running && this.age < WARN + PASS) return;
    for (const z of this.pack) z.will = z.role = undefined;
    this.pack = [];
    if (this.pass < this.passes) {
      this.next();
      return;
    }
    this.finish();
  }

  private send() {
    const { f, lane } = this;
    this.sent = true;
    const want = Math.min(26, 11 + Math.round(f.wave * 0.8));
    // They belong to this wave: they come early, not on top. A few always do.
    f.take(want);
    const [c, s] = [Math.cos(lane.a), Math.sin(lane.a)];
    for (let i = 0; i < want; i++) {
      const row = Math.floor(i / 4);
      const w = ((i % 4) - 1.5) * ((HALF * 1.7) / 4) + rand(-12, 12);
      const d = 14 + rand(-10, 10) - row * 34;
      const kind: ZombieKind = f.wave >= 9 && i % 5 === 2 ? 'dog' : f.wave >= 8 && i % 7 === 4 ? 'crawler' : 'runner';
      let x = lane.from.x + c * d - s * w;
      let y = lane.from.y + s * d + c * w;
      if (f.wall(x, y)) (x = lane.from.x + c * rand(20, 60)), (y = lane.from.y + s * rand(20, 60));
      const z = f.spawn(kind, x, y, 'stampede');
      const v = SPEED * rand(0.94, 1.06);
      z.will = { x: c * v, y: s * v };
      z.face = lane.a;
      z.lastX = z.lastY = undefined;
      this.pack.push(z);
    }
    f.sfx('roar', 0.6, lane.from);
  }

  private finish() {
    const { f } = this;
    this.done = true;
    this.won = !this.touched;
    if (this.touched) return;
    f.banner('CLEAN DODGE', joined(pay(f, 10, Math.round(purse(f.wave) * 0.9)), this.trampled > 0 && `${this.trampled} TRAMPLED`), '#5dff7a', '#ffd23f');
    f.sfx('clear', 0.8);
    f.buzz('reward');
  }

  glide(dt: number) {
    super.glide(dt);
    this.age += dt;
  }

  strip(): Strip | null {
    const more = this.passes > 1 ? `  ${this.pass}/${this.passes}` : '';
    if (this.sent) return { icon: '🚨', title: `STAMPEDE${more}`, note: 'HOLD ON', share: 0, color: hue() };
    const inLane = Math.abs(this.onLane(this.f.p)[1]) < HALF + 18;
    return { icon: '🚨', title: `STAMPEDE${more}`, note: inLane ? 'GET OFF THE LANE!' : 'YOU ARE SAFE HERE', share: clamp(1 - this.age / WARN, 0, 1), color: inLane ? hue() : hexOf(goalRgb()), hot: inLane };
  }

  drawFloor(c: Ctx) {
    const { lane, f } = this;
    const k = this.sent ? clamp(1 - (this.age - WARN) / 1.2, 0, 1) : clamp(this.age * 4, 0, 1);
    if (k <= 0) return;
    c.save();
    c.translate(lane.from.x, lane.from.y);
    c.rotate(lane.a);
    c.globalAlpha = k;
    const beat = 0.5 + 0.5 * Math.sin(f.clock * (8 + 8 * (this.age / WARN)));
    c.fillStyle = `rgba(${DANGER.impact},${0.13 + 0.09 * beat})`;
    c.fillRect(0, -HALF, lane.long, HALF * 2);
    c.fillStyle = `rgba(${paler(DANGER.impact, 0.3)},0.85)`;
    c.fillRect(0, -HALF - 2, lane.long, 3);
    c.fillRect(0, HALF - 1, lane.long, 3);
    // Chevrons run the way they will.
    c.strokeStyle = `rgba(${paler(DANGER.impact, 0.45)},0.8)`;
    c.lineWidth = 9;
    c.lineJoin = 'miter';
    const step = 96;
    const run = (f.clock * 300) % step;
    c.beginPath();
    for (let x = run; x < lane.long - 24; x += step) {
      c.moveTo(x, -HALF * 0.5);
      c.lineTo(x + 26, 0);
      c.lineTo(x, HALF * 0.5);
    }
    c.stroke();
    c.restore();
  }

  drawGlow(dot: Dot) {
    if (this.sent) return;
    const { lane } = this;
    const k = (this.t * 1.6) % 1;
    dot(lane.from.x + (lane.to.x - lane.from.x) * k, lane.from.y + (lane.to.y - lane.from.y) * k, HALF * 1.5, hue(), 0.22 * Math.sin(k * Math.PI));
  }
}

/** True about eleven times a second: a shake that doesn't depend on the frame rate. */
const settle = (t: number, dt: number) => Math.floor(t * 11) !== Math.floor((t - dt) * 11);
