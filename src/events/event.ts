/**
 * A surprise in the middle of a wave (see index.ts). Each one is a small job of its own with a clock on it, so
 * that no two waves ask the same of you. An event owns its rules, its drawing on the floor and in the air, and
 * the line it shows in the HUD; everything it does to the world goes through the Field the game lends it.
 */
import type { LoopKind, SfxKind } from '../audio';
import type { Chopper } from '../chopper';
import type { ZombieKind } from '../data';
import type { Buzz } from '../haptics';

export type Ctx = CanvasRenderingContext2D;
export type EventKind = 'gold' | 'supply' | 'nest' | 'dark' | 'stampede' | 'bounty';

export interface Point {
  x: number;
  y: number;
}

/** A zombie, as far as an event cares. */
export interface Beast extends Point {
  id: number;
  def: { kind: ZombieKind };
  r: number;
  hp: number;
  maxHp: number;
  dead: boolean;
  face: number;
  abilityCd: number;
  /** The event it belongs to. */
  role?: EventKind;
  /** Where the event sends it, as a speed. It doesn't hunt you, and it can't touch you by itself. */
  will?: Point;
  /** Digging itself in: only a mound of earth shows. */
  sunk?: boolean;
  /** Eggs: seconds from laid to hatched, for how far their lips are open. */
  brew?: number;
  /** Stampede: where it was a moment ago. */
  lastX?: number;
  lastY?: number;
}

/**
 * What the game lends an event to play with. All places and speeds in world units. In co-op the host runs the event
 * for everybody; what it shows and plays through the field, its friends see and hear as well.
 */
export interface Field {
  /** You. Only for what you see: what an event does, it does to `players`. */
  readonly p: Point;
  /** Everyone who is up and playing: you, and your friends in co-op. */
  readonly players: readonly Point[];
  /** Whoever of them is closest to a spot. */
  closest(at: Point): Point;
  readonly wave: number;
  readonly clock: number;
  /** Is there a shop in this run? Coins buy nothing on a mission. */
  readonly shop: boolean;
  /** Do kills give XP? They don't in co-op, where nobody can stop to pick a perk. */
  readonly levels: boolean;
  /** Few effects, please: this phone is struggling. */
  readonly lite: boolean;
  /** Half the size of what you can see, and its middle. */
  readonly view: Point & { hw: number; hh: number };
  /** The damage your best guns do to one target in a second, roughly. */
  readonly punch: number;
  /** Zombies within `r` of a spot. */
  near(x: number, y: number, r: number): Beast[];
  wall(x: number, y: number): boolean;
  /** The spot closest to (x, y) with nothing standing within `r`. */
  clearing(x: number, y: number, r: number): Point;
  /** How long the walk from here to a player is, or -1 if there is none. */
  walk(x: number, y: number): number;
  /** A way in for something new: just out of sight, a short walk from a player. */
  wayIn(): Point;
  spawn(kind: ZombieKind, x: number, y: number, role?: EventKind, elite?: 'armored' | 'fast' | 'vampiric'): Beast;
  /** Takes someone off the field without a kill. */
  gone(z: Beast): void;
  /** Lets up to this many of the wave come in now instead of later, and says how many are left to do so. */
  take(n: number): number;
  /** This many extra ones come in on top of the wave, all at once. */
  rush(n: number): void;

  say(who: string, text: string): void;
  banner(text: string, sub: string, color: string, subColor?: string): void;
  warn(text: string, color: string): void;
  text(x: number, y: number, text: string, color: string, size: number): void;
  sfx(kind: SfxKind, vol?: number, at?: Point): void;
  buzz(kind: Buzz): void;
  /** Shoves the view a few pixels. */
  jolt(angle: number, px: number): void;
  flash(color: string, life: number, power?: number, at?: Point): void;
  slow(secs: number): void;

  light(x: number, y: number, r: number, life: number, color: string): void;
  ring(x: number, y: number, r: number, max: number, life: number, color: string): void;
  puff(x: number, y: number, vx: number, vy: number, life: number, size: number, color: string, grow: number): void;
  chip(x: number, y: number, a: number, speed: number, life: number, size: number, color: string): void;
  spark(x: number, y: number, a: number, speed: number, life: number, size: number, color: string): void;
  dirt(x: number, y: number, n: number): void;
  crack(x: number, y: number, r: number): void;

  /** `total`: what each player gets. */
  coins(x: number, y: number, n: number, total: number): void;
  gems(x: number, y: number, n: number, total: number): void;
  brains(n: number, x: number, y: number): void;
  power(x: number, y: number): void;
  hit(z: Beast, dmg: number, angle: number, knock: number): void;
  /** One of the players. */
  hurt(who: Point, amount: number, from: Beast, knock: Point): void;
  /** Puts a heavy gun in their hands until it runs dry (see heavyGun). */
  arm(who: Point): void;
  /** Another step of the best moment of this run. */
  highlight(text: string): void;
}

/** The line at the top of the screen while it runs. */
export interface Strip {
  icon: string;
  title: string;
  note: string;
  /** 0 to 1: how full its bar is. */
  share: number;
  color: string;
  /** Time is running out: it flashes. */
  hot?: boolean;
}

export interface Mark extends Point {
  color: string;
  hot?: boolean;
}

export type Dot = (x: number, y: number, r: number, color: string, a: number) => void;
export type Hole = (x: number, y: number, r: number, a: number) => void;

export abstract class WaveEvent {
  /** Seconds since it began. */
  t = 0;
  /** Over: the game can let go of it. The wave can't end before. */
  done = false;
  /** Did you do what it asked? Set when it ends. */
  won = false;
  /** What it sounds like while it lasts, and how loud. */
  hum: [LoopKind, number] | null = null;
  abstract readonly kind: EventKind;

  constructor(protected readonly f: Field) {}

  abstract update(dt: number): void;
  /** Co-op, on a friend's phone: time goes by until the host says how it really goes on. */
  glide(dt: number): void {
    this.t += dt;
  }
  /** Nothing to show once it is decided. */
  abstract strip(): Strip | null;
  marks(): Mark[] {
    return [];
  }
  /** Whose life is what this is about: your gun looks for them first. */
  readonly prized: EventKind | null = null;
  /** Something you and they have to walk around. */
  solid(): (Point & { r: number }) | null {
    return null;
  }
  /** One of its own got hit, or was killed. */
  onHit(_z: Beast, _dmg: number): void {}
  onKill(_z: Beast): void {}
  /** On the floor, under everyone. */
  drawFloor(_c: Ctx): void {}
  /** Over everyone's heads. */
  drawAir(_c: Ctx): void {}
  /** Light, added on top. */
  drawGlow(_dot: Dot, _c: Ctx): void {}
  /** Holes in the dark. */
  lightUp(_hole: Hole): void {}
  /** A helicopter it brought along. */
  chopper(): { c: Chopper; spot: Point } | null {
    return null;
  }
  /** How dead the lights are, 0 to 1. */
  get dark() {
    return 0;
  }
  /** What a kill's XP counts while it lasts. */
  get xpBoost() {
    return 1;
  }
}

// ------------------------------------------------------------------ small helpers

export const TAU = Math.PI * 2;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const pick = <T>(from: readonly T[]): T => from[Math.floor(Math.random() * from.length)];
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
/**
 * A clear spot between `lo` and `hi` away from you with `r` of room, on the side where the fewest of them are:
 * what an event wants from you must be worth the walk, not a walk into the crowd.
 */
export function spotFor(f: Field, lo: number, hi: number, r: number): Point {
  const { p } = f;
  let best: Point | null = null;
  let top = -Infinity;
  const turn = rand(0, TAU);
  for (let i = 0; i < 16; i++) {
    const a = turn + (i / 16) * TAU;
    const d = rand(lo, hi);
    const s = f.clearing(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, r);
    const far = dist(s, p);
    const walk = f.walk(s.x, s.y);
    if (walk < 0 || far < lo * 0.7) continue;
    // Who stands there, and who stands in the way.
    const crowd = f.near(s.x, s.y, 170).length + 1.4 * f.near((s.x + p.x) / 2, (s.y + p.y) / 2, 120).length;
    const score = -crowd - Math.max(0, far - hi) / 25 - Math.max(0, walk - far * 1.5) / 50 + rand(0, 1.5);
    if (score > top) (top = score), (best = s);
  }
  return best ?? f.clearing(p.x + lo, p.y, r);
}

/** Hands everyone a prize where they stand and says what it was: coins where there is a shop, XP on a mission. */
export function pay(f: Field, n: number, coins: number): string {
  for (const p of f.players) {
    const x = p.x + rand(-30, 30);
    const y = p.y + rand(-30, 30);
    if (f.shop) f.coins(x, y, n, coins / f.players.length);
    else f.gems(x, y, n, 6 + f.wave * 0.6);
  }
  return f.shop ? `+${coins} 🪙` : '';
}

/** The parts of a line that have something to say. */
export const joined = (...parts: (string | false)[]) => parts.filter(Boolean).join(' · ');

export { eventPurse as purse } from '../pacing';
