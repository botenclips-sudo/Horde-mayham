/** The Goldback: a fat golden beetle that runs away from you. Every hit shakes coins out of it, and it digs itself in when its time is up. */
import { HALE, OKAFOR } from '../campaign';
import { hpScale } from '../pacing';
import { type Beast, clamp, type Ctx, dist, type Dot, type Field, type Hole, pick, purse, rand, type Strip, TAU, WaveEvent } from './event';

const GOLD = '#ffc82e';
/** Seconds until it digs in, and how long the digging takes. */
const STAY = 18;
const DIG = 1.1;
/** Seconds it has to find its way to you. Then it digs its way there. */
const LOST = 6;
/** Seconds of steady fire from your best gun it takes: a chase for a pistol and for a maxed-out minigun alike. */
const TOUGH = 3.4;
/** How many times it spills on the way down. */
const SPILLS = 10;
/** You run 230. It keeps this far away from you, so it stays on your screen and in reach of most guns. */
const FAST = 224;
const EASY = 135;
const AWAY = 270;

export class GoldRush extends WaveEvent {
  readonly kind = 'gold';
  readonly prized = 'gold';
  private readonly bug: Beast;
  private spilled = 0;
  /** It catches its breath now and then: your chance to close in. */
  private restIn = 2.4;
  private rest = 0;
  private dir = 0;
  private seen = false;
  private shine = 0;

  constructor(f: Field) {
    super(f);
    const at = f.wayIn();
    this.bug = f.spawn('goldback', at.x, at.y, 'gold');
    this.bug.hp = this.bug.maxHp = clamp(f.punch * TOUGH, 200, 500 * hpScale(f.wave) ** 1.6);
    this.bug.will = { x: 0, y: 0 };
    const p = f.closest(at);
    this.dir = Math.atan2(p.y - at.y, p.x - at.x);
    f.say(...pick([
      [HALE, 'Something shiny! Drop it before it digs in.'],
      [OKAFOR, 'A Goldback! It eats coins. Get ours back!'],
      [HALE, "That bug is worth a fortune. Don't lose it!"],
    ] as [string, string][]));
    f.sfx('gold');
    f.buzz('pickup');
  }

  update(dt: number) {
    const { f, bug } = this;
    this.t += dt;
    if (bug.dead) return;
    const p = f.closest(bug);
    const d = dist(bug, p);
    const inView = Math.abs(bug.x - f.view.x) < f.view.hw - 30 && Math.abs(bug.y - f.view.y) < f.view.hh - 30;
    if (inView && !this.seen) {
      // The clock starts when you can see it.
      this.seen = true;
      this.t = 0;
    }
    if (!this.seen && this.t > LOST) this.comeUp();
    const left = STAY - this.t;
    const will = bug.will!;
    if (left <= 0) {
      this.digIn(dt, -left);
      return;
    }
    let speed = 0;
    if (!this.seen) {
      speed = FAST;
      this.dir = this.steer(p, true);
    } else if (this.rest > 0) this.rest -= dt;
    else {
      this.restIn -= dt;
      if (this.restIn <= 0) {
        this.restIn = rand(1.9, 2.8);
        this.rest = 0.55;
      }
      speed = d < AWAY * 0.8 ? FAST : EASY;
      this.dir = this.steer(p, false);
    }
    const k = 1 - Math.exp(-dt * 9);
    will.x += (Math.cos(this.dir) * speed - will.x) * k;
    will.y += (Math.sin(this.dir) * speed - will.y) * k;
    this.shine -= dt;
    if (this.shine <= 0) {
      this.shine = f.lite ? 0.22 : 0.09;
      f.spark(bug.x + rand(-1, 1) * bug.r, bug.y + rand(-1, 1) * bug.r, rand(0, TAU), rand(10, 60), rand(0.3, 0.6), 1.8, pick(['#fff2b0', GOLD]));
    }
  }

  /** Something was in its way: it went under it. */
  private comeUp() {
    const { f, bug } = this;
    const a = rand(0, TAU);
    Object.assign(bug, f.clearing(f.view.x + Math.cos(a) * f.view.hw * 0.7, f.view.y + Math.sin(a) * f.view.hh * 0.6, bug.r + 12));
    f.dirt(bug.x, bug.y, 14);
    f.sfx('dig', 1, bug);
    this.seen = true;
    this.t = 0;
  }

  /** Picks the way that keeps its distance and doesn't end at a wall. */
  private steer(from: { x: number; y: number }, come: boolean): number {
    const { f, bug } = this;
    let best = this.dir;
    let top = -Infinity;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      let s = Math.cos(a - this.dir) * 0.55;
      for (const l of [55, 120, 185]) {
        const x = bug.x + Math.cos(a) * l;
        const y = bug.y + Math.sin(a) * l;
        if (f.wall(x, y)) s -= l < 100 ? 3 : 1;
      }
      const x = bug.x + Math.cos(a) * 120;
      const y = bug.y + Math.sin(a) * 120;
      const d = Math.hypot(x - from.x, y - from.y);
      // Too close is worse than too far, but off your screen is no good to it either.
      s -= come ? d / 90 : d < AWAY ? (AWAY - d) / 55 : (d - AWAY) / 90;
      const v = f.view;
      if (!come && (Math.abs(x - v.x) > v.hw - 60 || Math.abs(y - v.y) > v.hh - 45)) s -= 1.6;
      if (s > top) (top = s), (best = a);
    }
    return best;
  }

  private digIn(dt: number, gone: number) {
    const { f, bug } = this;
    bug.will!.x = bug.will!.y = 0;
    if (!bug.sunk) {
      if (gone < dt * 1.5) f.sfx('dig', 1, bug);
      if (Math.random() < dt * 30) f.dirt(bug.x + rand(-14, 14), bug.y + rand(-14, 14), 1);
      if (gone > DIG * 0.55) {
        bug.sunk = true;
        f.dirt(bug.x, bug.y, 14);
      }
    }
    if (gone < DIG) return;
    f.gone(bug);
    f.text(bug.x, bug.y - 26, 'GOT AWAY!', '#d8b060', 17);
    this.done = true;
  }

  onHit(z: Beast) {
    const { f } = this;
    const spills = Math.min(SPILLS - 1, Math.floor((1 - Math.max(0, z.hp) / z.maxHp) * SPILLS));
    if (spills <= this.spilled) return;
    // A third of the gold comes off on the way, the rest when it bursts.
    f.coins(z.x, z.y, 2 * (spills - this.spilled), (purse(f.wave) * 0.6 * (spills - this.spilled)) / SPILLS);
    this.spilled = spills;
    f.sfx('goldhit', 1, z);
    f.light(z.x, z.y, 110, 0.18, GOLD);
    this.rest = 0;
  }

  onKill(z: Beast) {
    const { f } = this;
    const prize = Math.round(purse(f.wave) * 1.7);
    f.coins(z.x, z.y, f.lite ? 12 : 22, prize);
    f.gems(z.x, z.y, 6, 8);
    f.power(z.x, z.y);
    for (let i = 0; i < (f.lite ? 14 : 34); i++) f.spark(z.x, z.y, rand(0, TAU), rand(120, 520), rand(0.35, 0.8), rand(1.6, 3), pick(['#fff6cc', GOLD, '#ff9a1e']));
    f.ring(z.x, z.y, 10, 170, 0.5, 'rgba(255,210,70,');
    f.light(z.x, z.y, 330, 0.6, GOLD);
    f.banner('JACKPOT!', `+${prize} 🪙`, GOLD, '#fff2c0');
    f.sfx('jackpot');
    f.buzz('reward');
    f.slow(0.45);
    f.highlight('Goldback jackpot');
    this.won = this.done = true;
  }

  strip(): Strip | null {
    const { bug } = this;
    if (bug.dead) return null;
    const left = clamp(STAY - this.t, 0, STAY);
    if (left <= 0) return { icon: '🪙', title: 'GOLDBACK', note: 'DIGGING IN!', share: bug.hp / bug.maxHp, color: GOLD, hot: true };
    return { icon: '🪙', title: 'GOLDBACK', note: this.seen ? `ESCAPES IN ${Math.ceil(left)}s` : 'COMING IN', share: bug.hp / bug.maxHp, color: GOLD, hot: this.seen && left < 5 };
  }

  marks() {
    return this.bug.dead ? [] : [{ x: this.bug.x, y: this.bug.y, color: GOLD }];
  }

  drawFloor(c: Ctx) {
    const { bug, f } = this;
    if (bug.dead || bug.sunk) return;
    // A soft pool of gold light that it drags along.
    const r = bug.r * 2.6;
    const g = c.createRadialGradient(bug.x, bug.y, 0, bug.x, bug.y, r);
    g.addColorStop(0, `rgba(255,190,40,${0.26 + 0.05 * Math.sin(f.clock * 7)})`);
    g.addColorStop(1, 'rgba(255,190,40,0)');
    c.fillStyle = g;
    c.fillRect(bug.x - r, bug.y - r, r * 2, r * 2);
  }

  drawGlow(dot: Dot) {
    const { bug, f } = this;
    if (!bug.dead && !bug.sunk) dot(bug.x, bug.y, bug.r * 2.7, '#ffb020', 0.26 + 0.07 * Math.sin(f.clock * 7));
  }

  lightUp(hole: Hole) {
    if (!this.bug.dead) hole(this.bug.x, this.bug.y, 120, 0.85);
  }
}
