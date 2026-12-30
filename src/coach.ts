/**
 * Shows how to aim whoever stands in front of a zombie and doesn't, in any run: nobody aims for you. The rest is
 * for the first run only. Each tip waits for the moment it helps (dash when you're being swarmed, a grenade when
 * there's a crowd), points at the real button, and gets out of the way by itself. Never a checklist.
 */
export type TipId = 'fire' | 'dash' | 'nade' | 'gems';

export interface CoachSight {
  touch: boolean;
  /** Playing with a controller: what is printed on the button for something. */
  key?: (what: string) => string;
  /** Zombies close enough to grab you. */
  close: number;
  /** Zombies on screen. */
  crowd: number;
  dashReady: boolean;
  nades: number;
  /** An XP gem is lying on screen. */
  gem: boolean;
}

/** Seconds a tip stays up when nobody follows it, and how often it may come back. */
const SHOW_T = 5;
const GAP_T = 6;
const MAX_SHOWS = 2;
/** Seconds with a zombie in sight and no thumb on the aim stick before the picture of one comes up. */
const IDLE_T = 3;

const TEXT: Record<TipId, (s: CoachSight) => string> = {
  fire: (s) => (!s.touch && !s.key ? 'WASD TO MOVE · MOUSE TO SHOOT' : s.key ? 'RIGHT STICK TO AIM AND SHOOT' : 'DRAG YOUR OTHER THUMB TO AIM AND SHOOT'),
  dash: (s) => (s.touch ? 'SWARMED? TAP DASH' : `SWARMED? PRESS ${s.key?.('dash') ?? 'SPACE'} TO DASH`),
  nade: (s) => (s.touch ? 'BIG CROWD: TAP NADE' : `BIG CROWD: PRESS ${s.key?.('nade') ?? 'G'} FOR A GRENADE`),
  gems: () => 'BLUE GEMS FILL YOUR NEXT PERK',
};

export class Coach {
  tip: TipId | null = null;
  text = '';
  /** Seconds the current tip has been up. */
  t = 0;
  /** The picture of a thumb on each stick: how clearly it shows, and how long you have used that stick yourself. */
  readonly guide = { move: { shown: 0, used: 0 }, aim: { shown: 0, used: 0 } };
  private gap = 1;
  private shows: Record<TipId, number> = { fire: 0, dash: 0, nade: 0, gems: 0 };
  private done = new Set<TipId>();
  private idle = 0;

  /** `tips`: the first run, with everything there is to learn. Otherwise only how to aim. */
  constructor(readonly tips = true) {}

  /** You have aimed and fired for a moment. */
  get aims() {
    return this.guide.aim.used >= 0.5;
  }

  /**
   * `held`: how far you are pushing each stick (0 to 1). `early`: the first seconds on the ground. `foe`: there is
   * somebody to shoot at. The pictures go once you know what to do.
   */
  teach(dt: number, held: { move: number; aim: number }, early: boolean, foe: boolean) {
    if (foe && !held.aim) this.idle += dt;
    if (this.aims) this.done.add('fire');
    const wanted = { move: this.tips && early, aim: (this.tips && early) || (foe && this.idle > IDLE_T) };
    for (const k of ['move', 'aim'] as const) {
      const g = this.guide[k];
      if (held[k] > 0.3) g.used += dt;
      const show = wanted[k] && g.used < 0.5 && !held[k];
      g.shown = Math.max(0, Math.min(1, g.shown + (show ? dt : -dt * 2) / 0.35));
    }
  }

  get guiding() {
    return this.guide.move.shown > 0 || this.guide.aim.shown > 0;
  }

  /** You did the thing: that tip is learned for good. */
  learned(id: TipId) {
    this.done.add(id);
    if (this.tip === id && this.t > 0.6) this.hide();
  }

  private hide() {
    this.tip = null;
    this.gap = GAP_T;
  }

  /** Every tip was followed, or shown as often as it is allowed to be. */
  get finished() {
    return (Object.keys(this.shows) as TipId[]).every((id) => this.done.has(id) || this.shows[id] >= (id === 'dash' || id === 'nade' ? MAX_SHOWS : 1)) && !this.tip;
  }

  update(dt: number, see: CoachSight) {
    if (this.tip) {
      this.t += dt;
      if (this.t > SHOW_T || (this.done.has(this.tip) && this.t > 0.6)) this.hide();
      return;
    }
    this.gap -= dt;
    if (this.gap > 0) return;
    const want = (id: TipId, now: boolean, max = 1) => now && !this.done.has(id) && this.shows[id] < max;
    const id: TipId | null = want('fire', true)
      ? 'fire'
      : want('dash', see.close >= 4 && see.dashReady, MAX_SHOWS)
        ? 'dash'
        : want('nade', see.crowd >= 7 && see.nades > 0, MAX_SHOWS)
          ? 'nade'
          : want('gems', see.gem)
            ? 'gems'
            : null;
    if (!id) return;
    this.tip = id;
    this.text = TEXT[id](see);
    this.t = 0;
    this.shows[id]++;
  }
}
