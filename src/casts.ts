/**
 * Who comes in a wave. Each kind has a wave it first comes in, and a share of the crowd that grows from there.
 *
 * On top of that, most waves are led by a cast: a few kinds that belong together, while nearly everyone else
 * stays home. So a wave is "the one with the dogs" and not the same mix every time. Who leads is settled one
 * wave ahead, so that the break and the shop can show it.
 */
import type { SfxKind } from './audio';
import { ZOMBIES, type ZombieKind } from './data';

interface Share {
  /** The wave it first comes in. */
  from: number;
  /** How likely the next one in is one of these: in that wave, more with each wave after it, and at most. */
  p: [first: number, more: number, most: number];
  /** The same on the map it calls home. */
  home?: [first: number, more: number, most: number];
  /** Never more than this many at once. */
  cap?: number;
}

// prettier-ignore
const SHARES: Partial<Record<ZombieKind, Share>> = {
  bloater:  { from: 3,  p: [0.05,  0.01,  0.1] },
  tank:     { from: 4,  p: [0.04,  0.012, 0.1] },
  shield:   { from: 5,  p: [0.035, 0.006, 0.07] },
  leaper:   { from: 6,  p: [0.05,  0.008, 0.09] },
  webber:   { from: 6,  p: [0.04,  0.003, 0.06], cap: 4 },
  spitter:  { from: 6,  p: [0.05,  0.01,  0.09] },
  bomber:   { from: 7,  p: [0.035, 0.004, 0.06] },
  roller:   { from: 7,  p: [0.03,  0.002, 0.05], cap: 4 },
  screamer: { from: 8,  p: [0.03,  0.004, 0.05], cap: 3 },
  crawler:  { from: 9,  p: [0.045, 0.004, 0.08] },
  dog:      { from: 11, p: [0.025, 0.003, 0.045] },
  necro:    { from: 12, p: [0.02,  0.003, 0.035], cap: 2 },
  soldier:  { from: 13, p: [0.035, 0.004, 0.06] },
  electric: { from: 14, p: [0.03,  0.003, 0.05], cap: 3 },
  burrower: { from: 16, p: [0.025, 0.003, 0.04], cap: 3 },
  medic:    { from: 17, p: [0.02,  0.003, 0.035], cap: 2 },
  wraith:   { from: 18, p: [0.03,  0.003, 0.05], cap: 4 },
  sludger:  { from: 19, p: [0.03,  0.003, 0.045], cap: 4 },
  icer:     { from: 21, p: [0.03,  0.003, 0.05], home: [0.066, 0.003, 0.12] },
  parasite: { from: 21, p: [0.035, 0.004, 0.06] },
  mutant:   { from: 22, p: [0.03,  0.003, 0.05], cap: 4 },
  blob:     { from: 23, p: [0.03,  0.003, 0.05] },
  psyker:   { from: 24, p: [0.02,  0.003, 0.035], cap: 2 },
};
const KINDS = Object.entries(SHARES) as [ZombieKind, Share][];

/** Kinds that never come alone: how many turn up together, on average. */
const PACK: Partial<Record<ZombieKind, number>> = { dog: 5, parasite: 3.5 };

/** The kinds a map has earlier than the rest of the world, and from which wave. */
export type Natives = Partial<Record<ZombieKind, number>>;

/** The first wave of each kind in a normal run. */
export const FIRST_WAVE: Partial<Record<ZombieKind, number>> = { runner: 2, mimic: 4, ...Object.fromEntries(KINDS.map(([k, s]) => [k, s.from])) };

/** How a kind is introduced: who they are, and what to do about them. */
const NEW: Partial<Record<ZombieKind, [name: string, tip: string]>> = {
  mimic: ['MIMICS', 'SOME CRATES BITE'],
  runner: ['RUNNERS', 'FAST, BUT THEY GO DOWN EASY'],
  bloater: ['BLOATERS', "THEY BURST: DON'T LET THEM CLOSE"],
  tank: ['TANKS', 'SLOW, BUT THEY HIT HARD'],
  shield: ['SHIELD BRUTES', 'GET BEHIND THEM'],
  leaper: ['LEAPERS', 'SIDESTEP WHEN THEY CROUCH'],
  webber: ['WEBBERS', 'THEIR WEBS SLOW YOU DOWN'],
  spitter: ['SPITTERS', 'KEEP MOVING'],
  bomber: ['BOMBERS', 'SHOOT THEM FROM FAR AWAY'],
  roller: ['ROLLERS', 'STEP OUT OF THEIR LANE'],
  screamer: ['SCREAMERS', 'THEY SPEED UP THE REST: KILL THEM FIRST'],
  crawler: ['CRAWLERS', 'WATCH THE FLOOR'],
  dog: ['DOG PACKS', 'FASTER THAN YOU ARE'],
  necro: ['NECROMANCERS', 'THEY RAISE THE DEAD: KILL THEM FIRST'],
  soldier: ['ARMORED SOLDIERS', 'KEEP FIRING UNTIL THEIR PLATES BREAK'],
  electric: ['ELECTRIC ZOMBIES', 'BACK OFF WHEN THEY CRACKLE'],
  burrower: ['BURROWERS', 'WATCH THE GROUND MOVE'],
  medic: ['MEDICS', 'THEY HEAL THE HORDE: KILL THEM FIRST'],
  wraith: ['WRAITHS', 'WALLS WILL NOT STOP THEM'],
  sludger: ['SLUDGERS', 'STAY OUT OF THEIR TRAILS'],
  icer: ['ICERS', 'THEY SHATTER: KILL THEM FROM FAR AWAY'],
  parasite: ['PARASITES', 'DASH TO SHAKE THEM OFF'],
  mutant: ['MUTANTS', 'THEY HEAL: BURN OR FREEZE THEM'],
  blob: ['MITOSIS BLOBS', 'THEY SPLIT WHEN THEY POP'],
  psyker: ['PSYKERS', 'THEY PULL YOU IN: DASH SIDEWAYS'],
};

/** What you hear of a kind before you see it. */
// prettier-ignore
const VOICE: Partial<Record<ZombieKind, SfxKind>> = {
  mimic: 'mimic', bloater: 'gurgle', tank: 'thud', shield: 'clank', leaper: 'pounce', webber: 'web', spitter: 'spit', bomber: 'fuse', roller: 'roll', screamer: 'scream', crawler: 'hiss', dog: 'howl',
  necro: 'raise', soldier: 'plate', electric: 'zap', burrower: 'dig', medic: 'heal', wraith: 'blink', sludger: 'gurgle', icer: 'crack', parasite: 'latch', mutant: 'gurgle', blob: 'splat', psyker: 'psy',
};
export const voiceOf = (cast: Cast): SfxKind | undefined => VOICE[cast.who[0][0]];

export interface Cast {
  id: string;
  name: string;
  tip: string;
  /** The first wave it can lead. */
  from: number;
  /** Who leads, and how much of the wave's worth is theirs. Kinds that aren't out yet stay home. */
  who: [ZombieKind, number][];
  /** Compared to a mixed wave: what they are worth, how many of everyone else still come, how many runners, how many bodies in all. */
  worth?: number;
  rest?: number;
  runners?: number;
  crowd?: number;
  /** The share of elites in it. */
  elites?: number;
  /** Kinds that come side by side, this many at a time. */
  rows?: Partial<Record<ZombieKind, number>>;
}

// prettier-ignore
export const CASTS: Cast[] = [
  { id: 'heavies', from: 4, name: 'THE HEAVIES', tip: "SLOW, BUT DON'T GET CORNERED", who: [['tank', 5], ['mutant', 4]], worth: 1.9, runners: 0.6, crowd: 0.85 },
  { id: 'fuse', from: 4, name: 'SHORT FUSE', tip: 'ONE GOES OFF, THEY ALL GO OFF', who: [['bomber', 5], ['bloater', 4]], crowd: 1.5 },
  { id: 'swarm', from: 4, name: 'THE SWARM', tip: 'NOTHING SPECIAL. JUST FAR TOO MANY', who: [['runner', 1], ['walker', 1]], runners: 1.3, crowd: 1.45 },
  { id: 'jump', from: 6, name: 'LONG JUMP', tip: 'SIDESTEP WHEN THEY CROUCH', who: [['leaper', 5], ['roller', 3]], worth: 0.85, rows: { leaper: 2 } },
  { id: 'spit', from: 6, name: 'ACID RAIN', tip: 'NEVER STAND STILL', who: [['spitter', 4], ['webber', 2], ['sludger', 2]], worth: 0.95 },
  { id: 'choir', from: 8, name: 'THE CHOIR', tip: 'KILL THE SINGERS FIRST', who: [['screamer', 4], ['necro', 4], ['medic', 3]], worth: 0.9, rest: 0.5 },
  { id: 'under', from: 9, name: 'OUT OF SIGHT', tip: 'WATCH THE GROUND', who: [['crawler', 4], ['burrower', 3], ['wraith', 3]], worth: 1.15, rows: { crawler: 3 } },
  { id: 'pack', from: 11, name: 'THE PACK', tip: 'FASTER THAN YOU ARE', who: [['dog', 5], ['leaper', 2]], worth: 1.45, runners: 1.4 },
  { id: 'wall', from: 13, name: 'SHIELD WALL', tip: 'GET BEHIND THEM', who: [['shield', 5], ['soldier', 4]], worth: 0.7, rest: 0.08, runners: 0.7, crowd: 0.75, rows: { shield: 3, soldier: 3 } },
  { id: 'lab', from: 14, name: 'LAB ESCAPE', tip: 'NONE OF THEM FIGHTS FAIR', who: [['electric', 3], ['mutant', 3], ['blob', 3], ['psyker', 2], ['parasite', 2]], worth: 1.4 },
  { id: 'champions', from: 16, name: 'CHAMPIONS', tip: 'FEWER, BUT THE BEST THEY HAVE', who: [['walker', 1], ['runner', 1]], rest: 0.8, crowd: 0.75, elites: 0.5 },
  { id: 'ice', from: 21, name: 'COLD SNAP', tip: 'THEY SHATTER: KEEP AWAY', who: [['icer', 5], ['roller', 3]], worth: 0.45 },
];

/** Everyone else in a led wave: a pinch. */
const REST = 0.15;
/** What the specials of a led wave are worth at least (in kill cash per body), or the early ones have nobody to show. */
const LEAST = 1.6;
/** Leaders are never more of the crowd than this. */
const MOST = 0.6;
/** Many kinds at once grow harder to handle than a lot of the same, so with the waves a cast has to bring more to keep up. */
const keepUp = (wave: number) => Math.min(1.5, 0.75 + 0.035 * (wave - 7));

/** The first wave a kind comes in on this map. */
const firstWave = (k: ZombieKind, natives?: Natives) => natives?.[k] ?? FIRST_WAVE[k] ?? 1;

/** How likely the next one in is one of these, in a wave where everyone comes. */
function share(k: ZombieKind, wave: number, natives?: Natives) {
  const s = SHARES[k]!;
  const from = firstWave(k, natives);
  const [first, more, most] = (natives?.[k] && s.home) || s.p;
  return wave < from ? 0 : Math.min(most, first + more * (wave - from));
}

/** Every special of a wave, and how likely the next one in is one of them. `k`: how much of the crowd is specials. */
export function specials(wave: number, k: number, cast: Cast | null, natives?: Natives): { kind: ZombieKind; p: number; cap?: number }[] {
  const mix = KINDS.map(([kind, s]) => ({ kind, p: share(kind, wave, natives) * k, cap: s.cap })).filter((o) => o.p > 0);
  if (!cast) return mix;
  // Walkers and runners can lead too, but there is no share to give them: they are the crowd.
  const lead = cast.who.filter(([kind]) => SHARES[kind] && wave >= firstWave(kind, natives));
  const rest = mix.filter((o) => !lead.some(([kind]) => kind === o.kind)).map((o) => ({ ...o, p: o.p * (cast.rest ?? REST) }));
  // A led wave is worth what a mixed one is, whoever comes: what a kill pays says how much trouble it was.
  const worth = Math.max(LEAST, mix.reduce((n, o) => n + o.p * (PACK[o.kind] ?? 1) * ZOMBIES[o.kind].cash, 0) * keepUp(wave)) * (cast.worth ?? 1);
  const all = lead.reduce((n, [, w]) => n + w, 0);
  const bodies = lead.map(([kind, w]) => ((1 - REST) * worth * w) / all / ZOMBIES[kind].cash);
  const fit = Math.min(1, MOST / bodies.reduce((n, b) => n + b, 0));
  return [
    ...lead.map(([kind], i) => ({ kind, p: (bodies[i] * fit) / (cast.rows?.[kind] ?? PACK[kind] ?? 1), cap: SHARES[kind]!.cap && Math.ceil(SHARES[kind]!.cap! * (wave < 15 ? 1.5 : 2.2)) })),
    ...rest,
  ];
}

/** Kinds nobody has met yet lead their first wave, so that you really get to know them. */
function introduce(kinds: ZombieKind[], wave: number): Cast {
  const names = kinds.map((k) => NEW[k]![0]);
  return {
    id: `new:${kinds}`,
    from: wave,
    name: names.join(', ').replace(/, ([^,]*)$/, ' & $1'),
    tip: NEW[kinds[0]]![1],
    who: kinds.map((k) => [k, 1]),
    // The first few are for finding your feet.
    worth: wave < 6 ? 0.5 : 0.75,
    rest: 0.8,
  };
}

/** What another player's game calls a cast. */
export function castById(id: string, wave: number): Cast | null {
  if (!id.startsWith('new:')) return CASTS.find((c) => c.id === id) ?? null;
  const kinds = (id.slice(4).split(',') as ZombieKind[]).filter((k) => NEW[k]);
  return kinds.length ? introduce(kinds, wave) : null;
}

/** The faces of a cast, at most three: those who are out by then. */
export const faces = (cast: Cast, wave: number, natives?: Natives) =>
  cast.who
    .map(([k]) => k)
    .filter((k) => wave >= firstWave(k, natives))
    .slice(0, 3);

/** How often a wave is led by a cast. After one that isn't, the next one always is. */
const OFTEN = 0.72;

/** Which cast leads which wave of a run. */
export class Casting {
  private bag: Cast[] = [];
  private last: Cast | null = null;
  private mixed = false;

  constructor(private dice: () => number = Math.random) {}

  /** Who leads this wave, or null when everyone comes. `best`: the furthest the player has ever been. */
  next(wave: number, best: number, natives?: Natives): Cast | null {
    // Every 5th wave has a boss.
    if (wave < 2 || wave % 5 === 0) return null;
    const news = (Object.keys(NEW) as ZombieKind[]).filter((k) => firstWave(k, natives) === wave && best < FIRST_WAVE[k]!);
    if (news.length) return introduce(news, wave);
    if (wave < 4) return null;
    if (!this.mixed && this.dice() > OFTEN) {
      this.mixed = true;
      return null;
    }
    this.mixed = false;
    const fits = (c: Cast) => c !== this.last && (wave >= c.from || c.who.some(([k]) => natives?.[k] && wave > natives[k]!));
    // Everyone gets their turn before anyone comes back.
    if (!this.bag.some(fits)) this.bag = [...CASTS];
    const open = this.bag.filter(fits);
    const cast = open[Math.floor(this.dice() * open.length)];
    this.bag.splice(this.bag.indexOf(cast), 1);
    return (this.last = cast);
  }
}
