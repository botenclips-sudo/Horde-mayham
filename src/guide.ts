/**
 * The field guide: who you have met, how many of each you have killed, and what that is worth. Kills count over all
 * runs. A rank pays brains once, and from then on you hit that kind harder. Kept outside the save, like the danger levels.
 */
import { FIRST_WAVE } from './casts';
import { BOSS_KINDS, BOSS_ORDER, type ZombieKind } from './data';
import { kept } from './kept';

/** Name, and what they do. What to do about them is in deaths.ts. */
// prettier-ignore
export const FOES: Partial<Record<ZombieKind, [name: string, does: string]>> = {
  walker:     ['Walker', 'Slow and weak on its own. It never is on its own.'],
  runner:     ['Runner', 'Twice as fast as a Walker and half as tough.'],
  bloater:    ['Bloater', 'Full of poison. It bursts when it dies and leaves a green pool.'],
  mimic:      ['Mimic', 'Looks like a supply crate until you walk up to it.'],
  tank:       ['Tank', 'Eight times as tough as a Walker. Only bosses hit harder.'],
  shield:     ['Shield Brute', 'Its armored claw stops every bullet from the front.'],
  leaper:     ['Leaper', 'Crouches, then jumps right at you from far away.'],
  webber:     ['Webber', 'Keeps its distance and spits webs that slow you down.'],
  spitter:    ['Spitter', 'Keeps its distance and spits acid at where you are heading.'],
  bomber:     ['Bomber', 'Lights its own fuse and sprints the last few steps.'],
  roller:     ['Roller', 'Curls up and rolls straight through everything in its lane.'],
  screamer:   ['Screamer', 'Its scream makes everybody around it faster.'],
  crawler:    ['Crawler', 'Low and quick. You see it late, between the legs of the others.'],
  dog:        ['Dog', 'The fastest of them all, and it always brings the pack.'],
  necro:      ['Necromancer', 'Hangs back and raises the ones you just killed.'],
  soldier:    ['Armored Soldier', 'Three plates of armor. All of them have to break first.'],
  electric:   ['Electric Zombie', 'Stops, crackles, and shocks everyone close to it.'],
  burrower:   ['Burrower', 'Digs under every wall and comes up below your feet.'],
  medic:      ['Medic', 'Hangs back and heals everybody around it.'],
  wraith:     ['Wraith', 'Turns into a ghost now and then: no wall stops it, and no bullet.'],
  sludger:    ['Sludger', 'Drags a trail of slime across the floor.'],
  icer:       ['Icer', 'Made of ice. It cannot freeze, and it bursts into sharp pieces.'],
  parasite:   ['Parasite', 'Jumps on your back and keeps biting.'],
  mutant:     ['Mutant', 'Its wounds close again while you look at them.'],
  blob:       ['Mitosis Blob', 'Splits into smaller ones when it pops. Those split again.'],
  psyker:     ['Psyker', 'Grabs you with its mind and pulls you in.'],
  boss:       ['Abomination', 'Charges straight at you and calls runners to help.'],
  brood:      ['Mother Brood', 'Lays eggs around her. As long as one is left, a shield protects her.'],
  juggernaut: ['Juggernaut', 'Armor in front, a charge that flattens everybody, and a slam that shakes the floor.'],
  reaper:     ['Reaper', 'Blinks up to you, sweeps a wide circle and lets lost souls fly.'],
  sludge:     ['Sludge King', 'Rains slime, drags a trail of it behind him and splits when he is hurt.'],
  titan:      ['Frost Titan', 'Rings of frost, boulders of ice, and a blizzard once it gets angry.'],
  zero:       ['Patient Zero', 'Where all of this began. It changes twice before it dies.'],
};
/** In the order you meet them. */
export const KINDS: ZombieKind[] = [
  ...(Object.keys(FOES) as ZombieKind[]).filter((k) => !BOSS_KINDS.has(k)).sort((a, b) => (FIRST_WAVE[a] ?? 1) - (FIRST_WAVE[b] ?? 1)),
  ...BOSS_ORDER,
];

/** How much harder you hit a kind with none, one, two and all three ranks. */
export const EDGE = [0, 0.03, 0.06, 0.1];
export const edgeText = (rank: number) => `+${Math.round(EDGE[rank] * 100)}% damage`;
export const ROMAN = ['', 'I', 'II', 'III'];
/** What a rank pays in brains, for a boss twice as much. */
const PAY = [10, 25, 60];
export const payOf = (k: ZombieKind, rank: number) => PAY[rank - 1] * (BOSS_KINDS.has(k) ? 2 : 1);

/**
 * How many it takes for each rank: the first within one run, the last after about ten good ones. By how many of them a
 * run to wave 18 has (tests/playtest.mjs counts them as `kinds`): a thousand Walkers, twelve Mimics.
 */
// prettier-ignore
const GOALS: [kinds: ZombieKind[], goals: [number, number, number]][] = [
  [['walker', 'runner'], [200, 2000, 8000]],
  [['blob'], [100, 800, 3000]],
  [['dog'], [50, 400, 1500]],
  [['bloater', 'leaper', 'crawler', 'tank', 'spitter', 'parasite', 'icer', 'bomber'], [30, 200, 800]],
  [['shield', 'webber', 'roller', 'screamer', 'soldier', 'electric', 'wraith', 'sludger', 'mutant'], [15, 100, 400]],
  [['mimic', 'necro', 'burrower', 'medic', 'psyker'], [8, 50, 200]],
  [BOSS_ORDER, [1, 5, 15]],
];
const goals = Object.fromEntries(GOALS.flatMap(([kinds, g]) => kinds.map((k) => [k, g]))) as Partial<Record<ZombieKind, [number, number, number]>>;
/** Nothing for those who are not in the guide: eggs, and the one that runs off with the gold. */
export const goalsOf = (k: ZombieKind) => goals[k] ?? [];

/** A rank you reached. */
export interface Hunt {
  kind: ZombieKind;
  rank: number;
  pay: number;
}
/** What says how far you have been: a guide begun late knows some of them already. */
export interface Past {
  best: number;
  badges: string[];
}

/** What the end screen says about a run: the best rank it brought, the others, and who was new. */
export function tidings({ met, hunts }: { met: ZombieKind[]; hunts: Hunt[] }): { kind: ZombieKind; name: string; sub: string }[] {
  const ranks = [...hunts].sort((a, b) => b.rank - a.rank || b.pay - a.pay);
  // The ranks of one kind that came at once count as one: the highest.
  const best = ranks.filter((h, i) => ranks.findIndex((o) => o.kind === h.kind) === i);
  const pay = (list: Hunt[]) => `+${list.reduce((sum, h) => sum + h.pay, 0)} 🧠`;
  const one = ({ kind, rank }: Hunt) => ({ kind, name: FOES[kind]![0], sub: `Rank ${ROMAN[rank]} ${pay(ranks.filter((h) => h.kind === kind))}` });
  const [first, ...rest] = best;
  const out = first ? [one(first)] : [];
  if (rest.length === 1) out.push(one(rest[0]));
  else if (rest.length) out.push({ kind: rest[0].kind, name: `${rest.length} more hunter ranks`, sub: pay(ranks.filter((h) => h.kind !== first.kind)) });
  const last = met[met.length - 1];
  if (last) out.push({ kind: last, name: met.length > 1 ? `${met.length} new kinds` : `New: ${FOES[last]![0]}`, sub: 'See the guide' });
  return out;
}

class Guide {
  /** Killed so far. */
  private n: Partial<Record<ZombieKind, number>> = {};
  /** Met since the page was open last. */
  private news: ZombieKind[] = [];
  private write = kept('horde-guide', (raw) => {
    const { n, news } = (raw ?? {}) as { n?: Record<string, unknown>; news?: unknown };
    if (!n || typeof n !== 'object') return;
    for (const k of KINDS) this.n[k] = Math.max(0, Math.floor(Number(n[k]) || 0));
    this.news = Array.isArray(news) ? KINDS.filter((k) => news.includes(k)) : [];
  });
  private save() {
    this.write({ n: this.n, news: this.news });
  }

  killed(k: ZombieKind) {
    return this.n[k] ?? 0;
  }

  /** `more`: killed in a run that is not counted yet. */
  rank(k: ZombieKind, more = 0) {
    const n = this.killed(k) + more;
    let rank = 0;
    for (const goal of goalsOf(k)) if (n >= goal) rank++;
    return rank;
  }

  /** Of these, the one that is closest to its next rank. */
  closest(kinds: ZombieKind[]) {
    const all = kinds.flatMap((kind) => {
      const goal = goalsOf(kind)[this.rank(kind)];
      return goal ? [{ kind, rank: this.rank(kind) + 1, left: goal - this.killed(kind), frac: this.killed(kind) / goal }] : [];
    });
    return all.sort((a, b) => b.frac - a.frac)[0];
  }

  /** Do you know them? The badges for bosses are called like them. */
  met(k: ZombieKind, { best, badges }: Past) {
    return this.killed(k) > 0 || (BOSS_KINDS.has(k) ? k !== 'boss' && badges.includes(k) : best >= (FIRST_WAVE[k] ?? 1));
  }

  get anyNews() {
    return this.news.length > 0;
  }
  /** Who is new to the page. It is being read, so they are not new any more. */
  read(): ZombieKind[] {
    const { news } = this;
    if (news.length) {
      this.news = [];
      this.save();
    }
    return news;
  }

  /** Counts a run. Returns who was in it for the first time, and the ranks it brought. */
  add(kills: Partial<Record<ZombieKind, number>>, past: Past): { met: ZombieKind[]; hunts: Hunt[] } {
    const met: ZombieKind[] = [];
    const hunts: Hunt[] = [];
    for (const kind of KINDS) {
      const more = kills[kind] ?? 0;
      if (!more) continue;
      if (!this.met(kind, past)) met.push(kind);
      const had = this.rank(kind);
      this.n[kind] = this.killed(kind) + more;
      for (let rank = had + 1; rank <= this.rank(kind); rank++) hunts.push({ kind, rank, pay: payOf(kind, rank) });
    }
    this.news = [...new Set([...this.news, ...met])];
    if (Object.keys(kills).length) this.save();
    return { met, hunts };
  }
}
export const guide = new Guide();
