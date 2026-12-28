/** A nest breaks out of the floor. Shoot every egg before the lot of them hatches. */
import { HALE, OKAFOR } from '../campaign';
import { drawPiece } from './art';
import { type Beast, clamp, type Ctx, type Dot, type Field, type Hole, pick, type Point, purse, rand, spotFor, type Strip, TAU, WaveEvent } from './event';

const SLIME = '#ff9a3a';
/** The floor bulges this long before it breaks, and then they need this long to hatch. */
const RISE = 1.3;
const HATCH = 15;
const SIZE = 52;

export class Nest extends WaveEvent {
  readonly kind = 'nest';
  readonly prized = 'nest';
  private readonly at: Point;
  private eggs: Beast[] = [];
  private laid = 0;
  private burned = 0;
  private broke = false;
  private over = 0;
  /** An egg burst a moment ago: how many are left is said once, not for each. */
  private count = 0;

  constructor(f: Field) {
    super(f);
    this.at = spotFor(f, 260, 350, 96);
    f.say(...pick([
      [OKAFOR, 'A nest, right here! Burn the eggs in time.'],
      [HALE, 'Nest coming through the floor. Kill every egg!'],
      [OKAFOR, 'Heartbeats under the floor. Get to that nest!'],
    ] as [string, string][]));
    f.sfx('quake', 1, this.at);
  }

  update(dt: number) {
    const { f, at } = this;
    this.t += dt;
    if (!this.broke) {
      if (Math.random() < dt * 26) f.dirt(at.x + rand(-40, 40), at.y + rand(-34, 34), 1);
      if (this.t >= RISE) this.burst();
      return;
    }
    if (this.over > 0) {
      this.over -= dt;
      this.done = this.over <= 0;
      return;
    }
    if (this.count > 0 && (this.count -= dt) <= 0) f.text(at.x, at.y - 46, `${this.laid - this.burned} LEFT`, '#ffd0a0', 16);
    this.eggs = this.eggs.filter((e) => !e.dead);
    if (!this.eggs.length && this.burned >= this.laid) this.win();
    else if (!this.eggs.length || this.t > RISE + HATCH + 2.5) {
      // Whatever was left has hatched; that part the hive does by itself.
      if (this.burned) f.text(at.x, at.y - 50, `${this.burned}/${this.laid} EGGS`, '#d8b090', 14);
      this.over = 0.6;
    }
  }

  private burst() {
    const { f, at } = this;
    this.broke = true;
    f.crack(at.x, at.y, 110);
    f.dirt(at.x, at.y, f.lite ? 14 : 34);
    f.ring(at.x, at.y, 20, 150, 0.45, 'rgba(255,170,90,');
    f.sfx('splat', 1, at);
    f.sfx('slam', 0.7, at);
    f.buzz('blast');
    f.light(at.x, at.y, 240, 0.5, SLIME);
    for (const z of f.near(at.x, at.y, 70)) f.hit(z, 60, Math.atan2(z.y - at.y, z.x - at.x), 380);
    this.laid = Math.min(7, 4 + Math.floor(f.wave / 6));
    const turn = rand(0, TAU);
    for (let i = 0; i < this.laid; i++) {
      const a = turn + (i / this.laid) * TAU + rand(-0.16, 0.16);
      const r = SIZE + rand(26, 46);
      const x = at.x + Math.cos(a) * r;
      const y = at.y + Math.sin(a) * r;
      const egg = f.spawn('egg', x, y, 'nest');
      egg.brew = egg.abilityCd = HATCH + rand(-0.4, 1.2);
      egg.hp = egg.maxHp *= 0.8;
      egg.face = a;
      this.eggs.push(egg);
    }
  }

  onKill(z: Beast) {
    const { f } = this;
    this.burned++;
    f.gems(z.x, z.y, 2, 2);
    f.light(z.x, z.y, 130, 0.25, SLIME);
    this.count = this.burned < this.laid ? 0.12 : 0;
  }

  private win() {
    const { f, at } = this;
    this.won = true;
    this.over = 1.2;
    f.gems(at.x, at.y, 10, 12 + f.wave * 0.8);
    f.coins(at.x, at.y, 8, purse(f.wave) * 0.6);
    f.banner('NEST DESTROYED', `ALL ${this.laid} EGGS BURNED`, SLIME);
    f.sfx('splat', 1, at);
    f.sfx('clear');
    f.buzz('reward');
    f.light(at.x, at.y, 300, 0.6, SLIME);
    f.ring(at.x, at.y, 20, 190, 0.5, 'rgba(255,160,70,');
    for (let i = 0; i < (f.lite ? 10 : 26); i++) f.chip(at.x, at.y, rand(0, TAU), rand(120, 420), rand(0.4, 0.8), rand(4, 8), pick(['#7a3440', '#a04a44', '#ffb05a']));
  }

  strip(): Strip | null {
    if (this.over > 0) return null;
    if (!this.broke) return { icon: '🐣', title: 'NEST', note: 'UNDER THE FLOOR', share: 1, color: SLIME };
    const left = clamp(RISE + HATCH - this.t, 0, HATCH);
    const n = this.laid - this.burned;
    return { icon: '🐣', title: 'NEST', note: `${n} EGG${n === 1 ? '' : 'S'} · ${Math.ceil(left)}s`, share: left / HATCH, color: SLIME, hot: left < 5 };
  }

  marks() {
    return this.over > 0 ? [] : [{ ...this.at, color: SLIME, hot: this.broke && this.t > RISE + HATCH - 5 }];
  }

  solid() {
    return this.broke ? { ...this.at, r: SIZE * 0.86 } : null;
  }

  drawFloor(c: Ctx) {
    const { at, f } = this;
    c.save();
    c.translate(at.x, at.y);
    if (!this.broke) {
      // The floor lifts and cracks glow.
      const k = clamp(this.t / RISE, 0, 1);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 80);
      g.addColorStop(0, `rgba(255,140,40,${0.5 * k})`);
      g.addColorStop(1, 'rgba(255,140,40,0)');
      c.fillStyle = g;
      c.fillRect(-80, -80, 160, 160);
    } else {
      const pop = Math.min(1, (this.t - RISE) * 5);
      const s = SIZE * (0.6 + 0.4 * pop) * (this.won || this.over > 0 ? 1 : 1 + 0.03 * Math.sin(f.clock * 5));
      c.globalAlpha = this.over > 0 ? Math.min(1, this.over * 2) : 1;
      drawPiece(c, this.over > 0 ? 'nest_dead' : 'nest', s);
    }
    c.restore();
  }

  drawGlow(dot: Dot, c: Ctx) {
    const { at, f } = this;
    if (!this.broke || this.over > 0) return;
    const hurry = clamp((this.t - RISE) / HATCH, 0, 1);
    const beat = 0.5 + 0.5 * Math.sin(f.clock * (3 + 9 * hurry));
    dot(at.x, at.y, 70, '#ff8a1e', 0.22 + 0.2 * beat);
    for (const e of this.eggs) if (!e.dead) dot(e.x, e.y, 26 + 10 * beat * hurry, '#ffb03a', 0.15 + 0.35 * hurry * beat);
    c.save();
    c.globalAlpha = 0.45 + 0.4 * beat;
    c.translate(at.x, at.y);
    drawPiece(c, 'nest_glow', SIZE);
    c.restore();
  }

  lightUp(hole: Hole) {
    hole(this.at.x, this.at.y, 190, this.broke ? 0.7 : 0.3);
  }
}
