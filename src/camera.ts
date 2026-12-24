// How the camera behaves: it stays tight on you, leans toward your aim, gets one short shake from a big
// explosion, and is pushed (never rattled) by recoil and by hits you take. Looks only.

/** Blasts at least this wide shake the screen. Perk pops, bloaters and bomblets don't. */
export const BIG_BLAST = 110;

const FOLLOW = 13; // how fast the camera catches up with you
const EVENT_FOLLOW = 6; // slower glides for kill cam and the chopper
const LEAN = 3.4; // how fast it leans over to a new aim
/** Share of the half screen it leans when you're shooting: you see more of what you shoot at. */
const LEAN_X = 0.27;
const LEAN_Y = 0.3;
const MAX_PUSH = 9;

export interface CameraAim {
  x: number;
  y: number;
  angle: number;
  /** 0 = resting, 1 = shooting. */
  power: number;
  /** Half the visible world. */
  halfW: number;
  halfH: number;
}

export class CameraRig {
  private leanX = 0;
  private leanY = 0;
  private follow = FOLLOW;
  private shake = { t: 0, max: 0, amp: 0, angle: 0 };
  private pushX = 0;
  private pushY = 0;

  reset() {
    this.leanX = this.leanY = this.pushX = this.pushY = this.shake.t = 0;
    this.follow = FOLLOW;
  }

  /** Follow the player and lean toward the aim. The two are separate, so a fast flick never makes you slide around. */
  track(cam: { x: number; y: number }, aim: CameraAim, dt: number) {
    this.follow += (FOLLOW - this.follow) * (1 - Math.exp(-dt * 2));
    const k = 1 - Math.exp(-dt * this.follow);
    const bx = cam.x - this.leanX;
    const by = cam.y - this.leanY;
    const l = 1 - Math.exp(-dt * LEAN);
    this.leanX += (Math.cos(aim.angle) * aim.halfW * LEAN_X * aim.power - this.leanX) * l;
    this.leanY += (Math.sin(aim.angle) * aim.halfH * LEAN_Y * aim.power - this.leanY) * l;
    cam.x = bx + (aim.x - bx) * k + this.leanX;
    cam.y = by + (aim.y - by) * k + this.leanY;
  }

  /** Glide to a spot that isn't the player. */
  glide(cam: { x: number; y: number }, x: number, y: number, dt: number) {
    const k = 1 - Math.exp(-dt * EVENT_FOLLOW);
    cam.x += (x - cam.x) * k;
    cam.y += (y - cam.y) * k;
    // Hand back to the player gently.
    this.leanX = this.leanY = 0;
    this.follow = 3;
  }

  /** Puts the camera exactly here (an entrance moves it on its own rails), then hands back gently. */
  place(cam: { x: number; y: number }, x: number, y: number) {
    cam.x = x;
    cam.y = y;
    this.leanX = this.leanY = 0;
    this.follow = 3;
  }

  /** One short shake away from a blast. A chain of blasts is one shake, not an earthquake. */
  blast(angle: number, strength: number) {
    const s = this.shake;
    const amp = 4 + 9 * strength;
    if (s.t > 0 && amp < s.amp * 1.25) return;
    s.amp = amp;
    s.max = s.t = 0.2 + 0.16 * strength;
    s.angle = angle;
  }

  /** Shoves the view along an angle, then it settles. */
  push(angle: number, px: number) {
    this.pushX += Math.cos(angle) * px;
    this.pushY += Math.sin(angle) * px;
    const d = Math.hypot(this.pushX, this.pushY);
    if (d > MAX_PUSH) {
      this.pushX *= MAX_PUSH / d;
      this.pushY *= MAX_PUSH / d;
    }
  }

  settle(dt: number) {
    this.shake.t = Math.max(0, this.shake.t - dt);
    const k = Math.exp(-dt * 13);
    this.pushX *= k;
    this.pushY *= k;
  }

  /** Screen offset right now, in pixels. */
  offset(): { x: number; y: number } {
    const s = this.shake;
    if (s.t <= 0) return { x: this.pushX, y: this.pushY };
    const age = s.max - s.t;
    const fade = (s.t / s.max) ** 2 * s.amp;
    const along = Math.cos(age * 62) * fade;
    const across = Math.sin(age * 47) * fade * 0.45;
    const c = Math.cos(s.angle);
    const n = Math.sin(s.angle);
    return { x: this.pushX + c * along - n * across, y: this.pushY + n * along + c * across };
  }
}
