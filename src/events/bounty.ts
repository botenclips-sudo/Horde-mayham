/** A bounty: one of them has a name and a price on its head. The longer it lives, the less it pays. */
import { HALE, OKAFOR } from '../campaign';
import type { ZombieKind } from '../data';
import { type Beast, clamp, type Ctx, type Dot, type Field, type Hole, pick, purse, rand, type Strip, TAU, WaveEvent } from './event';

const RED = '#ff4a5a';
/** The pot, as a share of the purse, and how long it takes to melt. */
const FULL = 2.4;
const LEAST = 0.8;
const MELT = 30;

type Elite = 'armored' | 'fast' | 'vampiric';
/** Who can turn up from which wave on. */
const WANTED: [from: number, kind: ZombieKind, name: string, elite: Elite][] = [
  [6, 'tank', 'OLD IRONJAW', 'fast'],
  [6, 'leaper', 'JACKKNIFE', 'armored'],
  [6, 'shield', 'THE WALL', 'fast'],
  [7, 'webber', 'THE WIDOW', 'armored'],
  [8, 'tank', 'BIG MERCY', 'vampiric'],
  [13, 'soldier', 'SARGE', 'fast'],
  [14, 'electric', 'LIVEWIRE', 'armored'],
  [22, 'mutant', 'THE BUTCHER', 'vampiric'],
];
let lastName = '';

export class Bounty extends WaveEvent {
  readonly kind = 'bounty';
  readonly prized = 'bounty';
  private readonly who: Beast;
  private readonly name: string;
  private seen = false;

  constructor(f: Field) {
    super(f);
    const open = WANTED.filter(([from, , name]) => f.wave >= from && name !== lastName);
    const [, kind, name, elite] = pick(open.length ? open : WANTED.slice(0, 1));
    this.name = lastName = name;
    const at = f.wayIn();
    this.who = f.spawn(kind, at.x, at.y, 'bounty', elite);
    // Light ones need more to be worth the name.
    const tough = kind === 'tank' || kind === 'shield' || kind === 'mutant' ? 1.15 : 2;
    this.who.hp = this.who.maxHp *= tough;
    f.say(...pick([
      [HALE, `${name}. There is a price on that head!`],
      [OKAFOR, `${name} tore up our last team. Drop it!`],
    ] as [string, string][]));
    f.sfx('boss', 0.6);
    f.buzz('grab');
  }

  private get pot() {
    return Math.round(purse(this.f.wave) * (FULL - (FULL - LEAST) * clamp(this.t / MELT, 0, 1)));
  }

  update(dt: number) {
    const { f, who } = this;
    if (who.dead) return;
    const inView = Math.abs(who.x - f.view.x) < f.view.hw && Math.abs(who.y - f.view.y) < f.view.hh;
    if (inView) this.seen = true;
    // The pot starts to melt when you could have seen it, or after a while.
    this.t += this.seen ? dt : dt * 0.25;
  }

  onKill(z: Beast) {
    const { f } = this;
    const pot = this.pot;
    f.coins(z.x, z.y, f.lite ? 10 : 18, pot);
    f.gems(z.x, z.y, 5, 8);
    f.brains(3, z.x, z.y - z.r - 14);
    f.banner(`${this.name} IS DOWN`, `BOUNTY +${pot} 🪙`, RED, '#ffd23f');
    f.sfx('jackpot', 0.8);
    f.buzz('reward');
    f.slow(0.5);
    f.light(z.x, z.y, 300, 0.6, '#ffc82e');
    f.ring(z.x, z.y, 10, 170, 0.5, 'rgba(255,90,90,');
    for (let i = 0; i < (f.lite ? 10 : 24); i++) f.spark(z.x, z.y, rand(0, TAU), rand(120, 480), rand(0.35, 0.8), rand(1.6, 3), pick(['#ffd76a', RED, '#fff']));
    f.highlight(`${this.name} bounty`);
    this.won = this.done = true;
  }

  strip(): Strip | null {
    const { who } = this;
    if (who.dead) return null;
    return { icon: '💀', title: this.name, note: `BOUNTY ${this.pot} 🪙`, share: who.hp / who.maxHp, color: RED };
  }

  marks() {
    return this.who.dead ? [] : [{ x: this.who.x, y: this.who.y, color: RED }];
  }

  drawFloor(c: Ctx) {
    const { who, f } = this;
    if (who.dead) return;
    // Crosshairs turn slowly around its feet.
    const r = who.r + 20;
    c.save();
    c.translate(who.x, who.y);
    c.rotate(f.clock * 0.7);
    c.strokeStyle = RED;
    c.lineWidth = 3.5;
    c.globalAlpha = 0.9;
    for (let i = 0; i < 4; i++) {
      c.rotate(TAU / 4);
      c.beginPath();
      c.arc(0, 0, r, 0.2, TAU / 4 - 0.2);
      c.moveTo(r - 6, 0);
      c.lineTo(r + 10, 0);
      c.stroke();
    }
    c.restore();
  }

  drawGlow(dot: Dot) {
    const { who } = this;
    if (!who.dead) dot(who.x, who.y, who.r * 2.6, RED, 0.2 + 0.05 * Math.sin(this.f.clock * 5));
  }

  lightUp(hole: Hole) {
    if (!this.who.dead) hole(this.who.x, this.who.y, 130, 0.6);
  }
}
