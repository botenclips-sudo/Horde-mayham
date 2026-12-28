// The soundtrack as sheet music: who plays what, sixteen signs to a bar. conductor.ts plays it, band.ts has the
// instruments. Every place has a song of its own, the bosses share two, and the main theme comes back in the parking
// lot, on the title screen and at the end of a run.
//
// Drums: X hard, x normal, o soft, . nothing.
// Guitars and basses: 0-9 a-d = muted notes, so many half steps above the key (z y x w v = 1 to 5 below it),
//   A-P = the same notes left to ring (Z Y X W V below), - keeps ringing, . is silence.
//   A line that starts with ^ counts from the chord of the bar instead of from the key.
// Runs (`arp`): like muted guitar notes, or with # the steps of the chord: 0 root, 1 third, 2 fifth, 3 root above...
// Tunes: half steps above the key : length in sixteenths, r = rest.
// Chords, one per bar: m minor, M major, 5 neither, s open (sus4), then half steps above the key.
// A line shorter than its part starts over.

export interface Beat {
  /** kick, snare, clap, hat, open hat, ride, crash */
  k?: string;
  s?: string;
  c?: string;
  h?: string;
  o?: string;
  r?: string;
  x?: string;
  /** toms from high to low, the big drum */
  t1?: string;
  t2?: string;
  t3?: string;
  t?: string;
  /** pipe, steel door, shaker */
  p?: string;
  a?: string;
  z?: string;
}

export type Voice = 'solo' | 'twang' | 'piano' | 'ice' | 'str' | 'choir' | 'organ' | 'glass' | 'spic' | 'pluck' | 'bell';

export interface Part {
  chords: string;
  beat?: keyof typeof BEATS;
  gtr?: string;
  /** 'gtr' = the bass doubles the guitars. */
  bass?: string;
  /** A synth bass instead of the picked one. */
  synth?: boolean;
  tune?: string;
  /** Who plays the tune, and how many half steps higher or lower. */
  by?: [Voice, number?][];
  /** Who holds the chords. */
  pad?: Voice[];
  arp?: string;
  arpBy?: Voice;
  /** The bell tolls (or the horn sounds) at the start of these bars. */
  toll?: string;
  braam?: string;
  /** Plays the bar before the next part as a run-up instead of a drum fill. */
  rise?: boolean;
  /** How loud, 1 = as written. */
  level?: number;
}

export interface Song {
  name: string;
  /** The key, as the lowest note of the guitars. */
  key: number;
  bpm: number;
  /** How late every second sixteenth comes: 0 = straight, 0.33 = a shuffle. */
  swing?: number;
  parts: Record<string, Part>;
  /** Which parts to play when, over and over. */
  forms: Partial<Record<'rest' | 'fight' | 'gear0' | 'gear1' | 'gear2', string>>;
  /** The run that joins in on a killing streak, where a part has none of its own. */
  run?: string;
  /** How loud next to the other songs, 1 = as written. */
  level?: number;
}

export const BEATS = {
  none: {},
  drive: { k: 'X..x..x.x..x..x.', s: '....X.......X...', h: 'x.x.x.x.x.x.x.x.' },
  open: { k: 'X..x..x.x..x..x.', s: '....X.......X...', o: 'x...x...x...x...', h: '..x...x...x...x.' },
  push: { k: 'X.x...x.x.x..x..', s: '....X.......X..o', h: 'x.x.x.x.x.x.x.x.' },
  gallop: { k: 'X.xxX.xxX.xxX.xx', s: '....X.......X...', r: 'x...x...x...x...' },
  double: { k: 'XxxxXxxxXxxxXxxx', s: '....X.......X...', r: 'x.x.x.x.x.x.x.x.' },
  half: { k: 'X.....x...x.....', s: '........X.......', h: 'x...x...x...x...', a: '........o.......' },
  sludge: { k: 'X..x......x..x..', c: '........X.......', h: 'x...x...x...x...', p: '......x.......o.' },
  groove: { k: 'X..x..x...x.x...', s: '....X..o....X...', h: 'x.xxx.xxx.xxx.xx', p: 'o...o...o...o...' },
  soft: { k: 'x.......x.......', h: '..o...o...o...o.', z: 'x.o.x.o.x.o.x.o.' },
  rails: { k: 'x...x...x...x...', h: '..o...o...o...o.', z: 'x.xxx.xxx.xxx.xx' },
  train: { k: 'X...X...X...X...', c: '....x.......x...', h: 'x.xxx.xxx.xxx.xx', p: '..o..x....o..x..' },
  four: { k: 'X...X...X...X...', c: '....X.......X...', o: '..x...x...x...x.', z: 'x.xxx.xxx.xxx.xx' },
  broken: { k: 'X.....x...X.....', s: '....X..o.o..X..o', h: 'x.xxx.xxx.xxx.xx' },
  stomp: { k: 'X..x..X...x..x..', s: '........X.......', t: 'X...............', t3: '............x.x.' },
  war: { t: 'X..x..x.X..x..x.', t3: '......x.......x.', t1: '..............xx', h: 'o...o...o...o...' },
  march: { k: 'X..x..x...x..x..', s: '........X.......', t: 'X.....x...x.....', h: 'x.x.x.x.x.x.x.x.' },
  graves: { t: 'x...............', z: '....o.......o...' },
  heart: { k: 'x.o.............' },
} satisfies Record<string, Beat>;

/** Played over the last half of a part. */
export const FILLS: Beat[] = [
  { s: '........o.ooxxXX', t3: '............x.x.' },
  { t1: '........xx......', t2: '..........xx....', t3: '............xxX.', s: '..............x.' },
  { s: '........X..x..X.', k: '........x..x..x.', t3: '............x.x.' },
  { t1: '........x.x.....', t2: '...........x.x..', t3: '..............XX' },
];

/** The main theme: eight bars over i VI III VII, i VI iv V. */
const THEME = '0:6 7:2 7:4 3:4 8:6 7:2 3:4 0:4 10:6 7:2 3:4 7:4 5:6 2:2 2:8 12:6 10:2 7:8 8:4 12:4 15:4 12:4 17:6 15:2 12:4 8:4 14:8 11:8';
const THEME_CHORDS = 'm0 M8 M3 M10 m0 M8 m5 M7';
/** The tunes of the other places: loud in the chorus, and softly in the break after a wave. */
const LAST_GAS = '12:4 10:2 7:6 3:4 10:6 7:2 3:4 7:4 5:6 2:2 -2:8 0:4 5:4 9:8 12:4 10:2 7:6 3:4 10:6 12:2 15:8 12:6 8:2 15:8 14:6 11:2 7:8';
const THIRD_RAIL = '12:6 14:2 15:8 14:6 12:2 10:8 12:6 10:2 8:8 11:6 7:2 14:8 19:6 17:2 15:8 17:6 15:2 14:8 15:6 14:2 12:8 14:4 11:4 14:4 19:4';
const SEXTON = '12:4 15:4 14:4 12:4 12:6 8:2 15:8 17:6 15:2 12:8 14:4 11:4 14:4 19:4 15:4 19:4 18:2 19:2 15:4 20:6 19:2 15:8 17:4 20:4 19:4 17:4 14:6 11:2 7:8';
const RUNOFF = '7:6 8:2 7:8 8:6 5:2 1:8 7:6 10:2 12:8 14:6 12:2 10:8 15:6 13:2 12:8 13:6 12:2 8:8 12:4 7:4 3:8 5:6 2:2 -2:8';
const SUBJECT = '12:6 13:2 12:8 13:6 12:2 8:8 15:6 13:2 12:8 14:6 13:2 11:8 19:6 18:2 19:8 20:6 17:2 13:8 15:4 20:4 15:8 14:6 11:2 7:8';
const WHITEOUT = '12:4 15:4 20:8 17:6 15:2 14:8 15:6 14:2 12:8 19:12 17:4 20:8 15:8 17:6 15:2 14:8 11:8 14:8 19:16';

export const SONGS: Record<string, Song> = {
  title: {
    name: 'Mayhem',
    key: 40,
    bpm: 84,
    level: 1.2,
    parts: {
      a: { chords: THEME_CHORDS, tune: THEME, by: [['piano']], pad: ['glass'], level: 0.95 },
      b: { chords: THEME_CHORDS, beat: 'graves', bass: '^A-------A-------', tune: THEME, by: [['piano'], ['choir', -12]], pad: ['str'], arp: '#0.2.3.2.4.2.3.2.', arpBy: 'twang' },
      c: { chords: THEME_CHORDS, beat: 'march', gtr: '^A-------A---A---', bass: '^A-------A---A---', tune: THEME, by: [['str', -12], ['solo']], pad: ['choir'], arp: '#0.2.3.2.4.2.3.2.', arpBy: 'spic' },
      d: { chords: 'm0 m0 M8 M7', beat: 'heart', tune: '7:6 3:10 0:6 2:2 3:8 3:6 0:10 2:8 -1:8', by: [['ice']], pad: ['glass'], level: 1.91 },
    },
    forms: { rest: 'a b c d', fight: 'a b c d' },
  },

  lot: {
    name: 'Evacuation',
    key: 40,
    bpm: 130,
    parts: {
      r: { chords: 'm0 m0 M8 M10', beat: 'soft', bass: '^0.0.0.0.0.0.0.0.', tune: '7:6 3:10 0:6 2:2 3:8 3:6 0:10 2:6 5:2 2:8', by: [['twang']], pad: ['glass'], level: 0.8 },
      q: { chords: THEME_CHORDS, beat: 'soft', bass: '^A-----0.0-------', tune: THEME, by: [['twang', -12]], pad: ['glass'], level: 0.82 },
      a: { chords: '50 50 50 50', beat: 'drive', gtr: '00.00.0.D--.0.0. 00.00.0.F--.D--. 00.00.0.D--.0.0. 00.00.0.F-D-Y---', bass: 'gtr' },
      b: { chords: '50 53 55 57', beat: 'push', gtr: 'A---..00D---..00 F---..00H-F-D-.. A---..00D---..00 H---H---K---L---', bass: 'gtr', pad: ['str'] },
      c: { chords: THEME_CHORDS, beat: 'open', gtr: '^A--A--A-A--A--A-', bass: '^0.0.0.0.0.0.0.0.', tune: THEME, by: [['solo']], pad: ['str'] },
      d: { chords: '50 50 51 5-2', beat: 'half', gtr: 'A-------....0.00 A-------....0.00 B-------....1.11 Y---....Y---Y---', bass: 'gtr', arp: '^0.7.c.7.0.7.c.7.', arpBy: 'pluck', pad: ['choir'], rise: true },
    },
    forms: { rest: 'r q', fight: 'a a b c a b d c' },
    run: '#0232423203234232',
  },

  gas: {
    name: 'Last Gas',
    key: 45,
    bpm: 112,
    swing: 0.24,
    parts: {
      r: { chords: 'm0 m0 M3 M5', beat: 'soft', bass: '^A-----0.0-------', arp: '#0.2.3.4.3.2.1.2.', arpBy: 'twang', level: 0.82 },
      q: { chords: 'm0 M3 M10 M5 m0 M3 M8 M7', beat: 'soft', bass: '^A-----0.0-------', tune: LAST_GAS, by: [['twang', -24]], pad: ['glass'], level: 0.95 },
      a: { chords: '50 50', beat: 'groove', gtr: 'A-03.F--0.3.6530 A-03.F--H-F-D---', bass: 'gtr' },
      b: { chords: '50 55 53 5-2', beat: 'push', gtr: 'A-.A-.0.F-.F-.5. F-.F-.5.D-.D-.3. D-.D-.3.F-.F-.5. Y-.Y-.Y-Y-Z-A---', bass: 'gtr' },
      c: {
        chords: 'm0 M3 M10 M5 m0 M3 M8 M7', beat: 'open', gtr: '^A--.A-A-A--.A-A-', bass: '^0.0.0.000.0.0.00', by: [['solo', -12], ['twang']],
        tune: LAST_GAS, level: 0.92,
      },
      d: { chords: 'm0 m0 m0 M7', beat: 'groove', bass: '0..00.3.5..0..6. 0..00.3.5.6.5.3. 0..00.3.5..0..6. 7..7..7.7.7.5.3.', arp: '^c...a...7...3.5.', arpBy: 'twang', rise: true, level: 0.91 },
    },
    forms: { rest: 'r q', fight: 'a a b a c d b c' },
    run: '^c.a.7.a.c.a.7.5.',
  },

  subway: {
    name: 'Third Rail',
    key: 38,
    bpm: 138,
    parts: {
      r: { chords: 'm0 m0 M8 M10', beat: 'rails', synth: true, bass: '^.0.0.0.0.0.0.0.0', arp: '#0...2...3...2...', arpBy: 'ice', pad: ['glass'], level: 1.32 },
      q: { chords: 'm0 M10 M8 M7 m0 M10 M8 M7', beat: 'rails', synth: true, bass: '^.0.0.0.0.0.0.0.0', tune: THIRD_RAIL, by: [['pluck'], ['glass']], pad: ['str'] },
      a: { chords: 'm0 m0 M8 M10', beat: 'train', synth: true, bass: '^.000.000.000.000', gtr: '^..A...A...A...A.', arp: '#0.2.3.2.4.2.3.2.', arpBy: 'pluck', level: 1.2 },
      b: { chords: '50 50 50 5-2', beat: 'four', gtr: '0.00.000.00.0.3. 0.00.000.00.5.3. 0.00.000.00.0.3. 0.00.000Y---Y---', bass: 'gtr', pad: ['str'], level: 1.05 },
      c: {
        chords: 'm0 M10 M8 M7 m0 M10 M8 M7', beat: 'four', synth: true, bass: '^.000.000.000.000', gtr: '^A-..A-..A-..A-A-', by: [['solo']], pad: ['str'],
        tune: THIRD_RAIL,
      },
      d: { chords: 'm0 m0 M1 M1', beat: 'rails', synth: true, bass: '^0..0..0.0..0..0.', pad: ['choir'], arp: '#0.2.4.2.0.2.4.2.', arpBy: 'pluck', rise: true, level: 1.57 },
    },
    forms: { rest: 'r q', fight: 'a a c b a d c b' },
    run: '#0232423203234232',
  },

  graveyard: {
    name: 'The Sexton',
    key: 36,
    bpm: 126,
    parts: {
      r: { chords: 'm0 M8 m5 M7', beat: 'graves', bass: '^A---------------', arp: '#0...1...2...1...', arpBy: 'spic', pad: ['organ'], toll: 'x...', level: 1.54 },
      q: { chords: 'm0 M8 m5 M7 m0 M8 m5 M7', beat: 'graves', bass: '^A---------------', tune: SEXTON, by: [['piano']], pad: ['organ'], toll: 'x...', level: 0.62 },
      a: { chords: 'm0 m0 M8 M7', beat: 'gallop', gtr: 'AAAAAAAADDDDCCCC AAAAAAAADDDDFFFF IIIIIIIIIIIIIIII HHHHHHHHOOOOHHHH', bass: '^0.000.000.000.00', pad: ['organ'], level: 0.85 },
      b: { chords: '50 50 50 57', beat: 'gallop', gtr: '0.000.000.003.2. 0.000.000.008.7. 0.000.000.003.2. 0.5.3.2.0.z.H---', bass: 'gtr', arp: '#0.1.2.1.3.1.2.1.', arpBy: 'spic' },
      c: {
        chords: 'm0 M8 m5 M7 m0 M8 m5 M7', beat: 'open', gtr: '^A--A--A-A--A--A-', bass: '^0.0.0.0.0.0.0.0.', by: [['solo'], ['choir', -12]], pad: ['organ'],
        tune: SEXTON,
      },
      d: { chords: 'm0 M8 M1 M7', beat: 'half', gtr: 'A-------........ I-------........ B-------........ H---O---H---....', bass: 'gtr', pad: ['choir'], arp: '#0.1.2.1.3.1.2.1.', arpBy: 'spic', toll: 'x.x.', rise: true },
    },
    forms: { rest: 'r q', fight: 'a a b c a d c b' },
    run: '#0121312101213121',
  },

  refinery: {
    name: 'Runoff',
    key: 37,
    bpm: 100,
    parts: {
      r: { chords: '50 50 51 50', beat: 'soft', synth: true, bass: '0.....c.0...1...', pad: ['glass', 'choir'], arp: '^......c.......7.', arpBy: 'ice', level: 1.68 },
      q: { chords: 'm0 M1 m0 M10 m0 M1 m0 M10', beat: 'soft', synth: true, bass: '^0.......0.......', tune: RUNOFF, by: [['choir', -12]], pad: ['glass'], arp: '^......c.......7.', arpBy: 'ice', level: 1.55 },
      a: { chords: '50 50', beat: 'sludge', gtr: 'A--.0..B--..0.0. A--.0..D--B--0..', bass: 'gtr', level: 1.22 },
      b: { chords: '50 50 50 56', beat: 'half', gtr: 'A.00B.00A.00D.B. A.00B.00G--F-D-B A.00B.00A.00D.B. A.00B.00G---G---', bass: 'gtr', pad: ['choir'], level: 1.07 },
      c: {
        chords: 'm0 M1 m0 M10 m0 M1 m0 M10', beat: 'sludge', gtr: '^A---..A-A---..A-', bass: '^0.0.0.0.0.0.0.0.', by: [['solo'], ['str']], pad: ['choir'],
        tune: RUNOFF,
      },
      d: { chords: '50 51', beat: 'war', synth: true, bass: '0.c.0.1.0.c.3.1. 1.d.1.3.1.6.5.3.', gtr: 'A--------------- B-------........', arp: '^c.......b.......', arpBy: 'ice', rise: true, level: 1.22 },
    },
    forms: { rest: 'r q', fight: 'a a b c a d c b' },
    run: '^0c0c7c0c0c0c8c7c',
  },

  lab: {
    name: 'Subject Zero',
    key: 43,
    bpm: 144,
    parts: {
      r: { chords: 'm0 m0 M1 m0', beat: 'heart', synth: true, bass: '^0.......0.0.....', arp: '#0.2.5.4.2.5.1.2.', arpBy: 'ice', pad: ['glass'], level: 1.15 },
      q: { chords: 'm0 M1 M8 M7 m0 M1 M8 M7', beat: 'heart', synth: true, bass: '^0.......0.0.....', tune: SUBJECT, by: [['ice', -24]], pad: ['glass'], level: 1.42 },
      a: { chords: 'm0 m0 M1 M1', beat: 'broken', synth: true, bass: '^0..0..0.3..0..0.', gtr: '^A..A..A.......0. ^A..A..A...D-B-0.', arp: '#0.3.4.3.0.3.5.3.', arpBy: 'pluck', level: 1.09 },
      b: { chords: '50 50 51 56', beat: 'push', gtr: '0..0..0.1..1..0. 0..0..0.6..5..1. 1..1..1.3..3..1. G--G--G-F--D--B-', bass: 'gtr', pad: ['str'] },
      c: {
        chords: 'm0 M1 M8 M7 m0 M1 M8 M7', beat: 'open', synth: true, bass: '^0.000.000.000.00', gtr: '^A--A--A-A--A--A-', by: [['solo', -12], ['glass', -12]], pad: ['choir'],
        tune: SUBJECT,
      },
      d: { chords: 'm0 M1', beat: 'broken', synth: true, bass: '^0.........0.0...', arp: '#0.2.5.4.2.5.1.2.', arpBy: 'ice', pad: ['choir'], rise: true, level: 0.87 },
    },
    forms: { rest: 'r q', fight: 'a a b c a d b c' },
    run: '#0343054303430543',
  },

  outpost: {
    name: 'Whiteout',
    key: 35,
    bpm: 118,
    parts: {
      r: { chords: 'm0 M8 M3 M10', beat: 'graves', bass: '^A---------------', arp: '#0...3...2...4...', arpBy: 'ice', pad: ['glass', 'str'], level: 1.23 },
      q: { chords: 'M8 M10 m0 m0 M8 M10 M7 M7', beat: 'graves', bass: '^A---------------', tune: WHITEOUT, by: [['str', -12]], pad: ['glass'], arp: '#0...3...2...4...', arpBy: 'ice', level: 1.26 },
      a: { chords: 'm0 M10 M8 M10', beat: 'war', gtr: '^A-------A---A---', bass: '^A-------A---A---', arp: '0.7.0.7.8.7.3.2.', arpBy: 'spic', pad: ['str'], level: 1.05 },
      b: { chords: '50 50 50 5-2', beat: 'march', gtr: '0..00..0D--.C--. 0..00..0H--.F--. 0..00..0D--.C--. Y---Y---X---Z---', bass: 'gtr', arp: '0.7.0.7.8.7.3.2.', arpBy: 'spic', level: 1.07 },
      c: {
        chords: 'M8 M10 m0 m0 M8 M10 M7 M7', beat: 'march', gtr: '^A--A--A-A--A--A-', bass: '^0.0.0.0.0.0.0.0.', by: [['solo'], ['choir', -12]], pad: ['str'],
        tune: WHITEOUT,
      },
      d: { chords: 'm0 M8 M3 M10', beat: 'heart', arp: '#0.2.3.2.4.2.3.2.', arpBy: 'ice', pad: ['choir'], bass: '^A---------------', rise: true, level: 1.5 },
    },
    forms: { rest: 'r q', fight: 'a a b c a b d c' },
    run: '#0232423203234232',
  },

  // Bosses that come to run you over.
  beast: {
    name: 'Something Big',
    key: 38,
    bpm: 146,
    parts: {
      a: { chords: '50 50 50 50', beat: 'stomp', gtr: 'A--.A--.A---B--- A--.A--.D---B--- A--.A--.A---B--- A--.A--.G---F---', bass: 'gtr', braam: 'x...', pad: ['choir'] },
      b: { chords: 'm0 M1 m0 M8', beat: 'march', gtr: '^A-----0.0.0.A-A-', bass: 'gtr', by: [['str'], ['solo']], tune: '12:12 11:4 13:16 12:8 15:8 8:16', braam: 'x...', level: 0.89 },
      c: { chords: '50 50 50 56', beat: 'drive', gtr: '000.000.000.3.1. 000.000.000.6.5. 000.000.000.3.1. G-G-G-F-F-F-D-B-', bass: 'gtr', pad: ['choir'], level: 1.2 },
      d: { chords: 'm0 M8 M1 M7', beat: 'push', gtr: '^A--A--A-A-A-A-A-', bass: '^0.0.0.0.0.0.0.0.', by: [['solo']], tune: '19:6 18:2 19:4 15:4 20:6 19:2 15:8 17:6 13:2 13:8 14:4 19:4 23:8', pad: ['choir'], arp: '#0.1.2.1.3.1.2.1.', arpBy: 'spic', level: 0.9 },
      e: { chords: '50 50', beat: 'double', gtr: 'AAAABBBBAAAADDDD AAAAGGGGFFFFDDDD', bass: '0000111100003333 0000666655553333', pad: ['choir'], braam: 'x...', level: 1.04 },
      f: { chords: 'm0 M8 M1 M7', beat: 'double', gtr: '^AAAAAAAAAAAAAAAA', bass: '^0000000000000000', by: [['solo'], ['str']], tune: '12:2 13:2 12:2 7:2 12:2 13:2 15:4 20:4 15:4 12:8 17:2 18:2 17:2 13:2 17:4 13:4 14:4 11:4 19:8', pad: ['choir'] },
    },
    forms: { gear0: 'a b', gear1: 'c d', gear2: 'e f' },
    run: '#0121312101213121',
  },

  // And those that take their time.
  dread: {
    name: 'Something Old',
    key: 37,
    bpm: 140,
    parts: {
      a: { chords: 'm0 M8 m5 M7', beat: 'stomp', gtr: '^A-------....0.0.', bass: 'gtr', arp: '0.3.7.3.8.7.3.2.', arpBy: 'spic', pad: ['organ'], toll: 'x...', level: 1.11 },
      b: { chords: 'm0 M1 m0 M7', beat: 'march', gtr: '^A-----0.0.0.A---', bass: 'gtr', by: [['choir', -12], ['organ']], tune: '12:8 15:8 13:12 8:4 12:8 7:8 11:8 14:8', arp: '#0.1.2.1.3.1.2.1.', arpBy: 'spic' },
      c: { chords: 'm0 M8 m5 M7', beat: 'gallop', gtr: '^0.000.000.000.00', bass: 'gtr', by: [['choir', -12], ['solo']], tune: '19:6 20:2 19:8 15:6 14:2 12:8 17:6 20:2 17:8 14:4 19:4 23:8', pad: ['organ'], level: 0.93 },
      d: { chords: '50 50 51 57', beat: 'drive', gtr: '0.00.0.00.8.7.3. 0.00.0.00.b.8.7. 1.11.1.11.8.7.5. H-H-H-H-L-L-L-L-', bass: 'gtr', arp: '0.3.7.3.8.7.3.2.', arpBy: 'spic', toll: 'x...', level: 1.22 },
      e: { chords: 'm0 M8 m5 M7', beat: 'double', gtr: '^AAAAAAAAAAAAAAAA', bass: '^0000000000000000', by: [['choir', -12], ['solo']], tune: '12:4 15:4 19:8 20:6 19:2 15:8 17:4 20:4 24:8 23:8 19:8', pad: ['organ'], toll: 'x.x.', level: 0.95 },
      f: { chords: 'm0 M1 m0 M7', beat: 'double', gtr: 'AAAAAAAAIIIIHHHH BBBBBBBBIIIIFFFF AAAAAAAAIIIIHHHH HHHHHHHHOOOOHHHH', bass: '^0000000000000000', arp: '#0123432101234321', arpBy: 'spic', pad: ['choir'], level: 1.05 },
    },
    forms: { gear0: 'a b', gear1: 'c d', gear2: 'e f' },
    run: '#0121312101213121',
  },

  win: {
    name: 'Out Alive',
    key: 40,
    bpm: 104,
    parts: {
      a: { chords: 'M8 M10 m0 m0 M8 M10 M0 M0', beat: 'march', gtr: '^A-------A---A---', bass: '^A-------A---A---', by: [['solo'], ['str', -12]], pad: ['choir'], tune: '12:6 15:2 20:8 17:6 15:2 14:8 15:4 14:4 12:8 7:16 12:6 15:2 20:8 17:6 19:2 22:8 19:16 16:16' },
    },
    forms: { rest: 'a' },
  },

  lose: {
    name: 'Left Behind',
    key: 40,
    bpm: 72,
    level: 1.2,
    parts: {
      a: { chords: 'm0 M8 m5 m0', tune: '7:6 8:2 7:4 3:4 3:6 2:2 0:8 5:6 3:2 0:4 -4:4 0:16', by: [['piano']], pad: ['choir'], toll: 'x...' },
    },
    forms: { rest: 'a' },
  },
};

/** Which of the two boss songs fits who. */
export const BOSS_SONG: Record<string, 'beast' | 'dread'> = { boss: 'beast', juggernaut: 'beast', sludge: 'beast', brood: 'dread', reaper: 'dread', titan: 'dread', zero: 'dread' };
