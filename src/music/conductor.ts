// Plays the songs (songs.ts) on the band (band.ts), sixteenth by sixteenth, and follows the fight: which song, which
// part of it, and how many layers on top.
import type { ZombieKind } from '../data';
import { Band, type Strip } from './band';
import { BANK } from './bank';
import { BEATS, type Beat, BOSS_SONG, FILLS, type Part, type Song, SONGS, type Voice } from './songs';

/** What is going on in the game. */
export interface Cue {
  /** Nothing, the title screen, a break, a wave, a boss, and how a run ended. */
  mood: 'off' | 'menu' | 'calm' | 'fight' | 'boss' | 'win' | 'lose';
  /** The map. */
  place: string;
  boss?: ZombieKind;
  /** A boss's gear, 0 to 2. -1 = it hasn't begun yet: the chopper is coming in, or the boss is. */
  phase: number;
  /** In how many seconds it begins. */
  soon?: number;
  /** How full the screen is, 0 to 1. */
  heat: number;
  /** Killing streak, 0 to 4. */
  streak: number;
}

const LOUD: Record<string, number> = { X: 1, x: 0.74, o: 0.42 };
/** Which drum plays which line, and through which channel. */
const DRUMS: [keyof Beat, Strip, string, number][] = [
  ['k', 'kick', 'kick', 1],
  ['s', 'snare', 'snare', 1],
  ['c', 'snare', 'clap', 1.05],
  ['h', 'hats', 'hat', 1],
  ['o', 'hats', 'open', 1],
  ['r', 'cym', 'ride', 0.6],
  ['x', 'cym', 'crash', 1],
  ['t1', 'toms', 'tom1', 0.8],
  ['t2', 'toms', 'tom2', 0.85],
  ['t3', 'toms', 'tom3', 0.95],
  ['t', 'toms', 'taiko', 1],
  ['p', 'perc', 'pipe', 1],
  ['a', 'perc', 'anvil', 1.5],
  ['z', 'hats', 'shaker', 0.8],
];
const CHORDS: Record<string, number[]> = { m: [0, 3, 7], M: [0, 4, 7], '5': [0, 7, 12], s: [0, 5, 7] };

interface Hit {
  /** Half steps above the key. */
  n: number;
  /** Length in sixteenths; muted notes have none. */
  len: number;
  mute: boolean;
  /** Sixteenths until the hand strikes again. */
  gap: number;
}
interface Bar {
  root: number;
  chord: number[];
  gtr: (Hit | null)[];
  bass: (Hit | null)[];
  arp: (number | null)[];
  tune: ([number, number] | null)[];
}

const LOW = 'zyxwv';
const HIGH = 'ZYXWV';
/** One sign of a guitar line as half steps, or null if it isn't a note. */
function pitch(c: string): { n: number; mute: boolean } | null {
  const i = LOW.indexOf(c);
  if (i >= 0) return { n: -1 - i, mute: true };
  const j = HIGH.indexOf(c);
  if (j >= 0) return { n: -1 - j, mute: false };
  if (c >= '0' && c <= '9') return { n: Number(c), mute: true };
  if (c >= 'a' && c <= 'd') return { n: 10 + c.charCodeAt(0) - 97, mute: true };
  if (c >= 'A' && c <= 'P') return { n: c.charCodeAt(0) - 65, mute: false };
  return null;
}

/** The steps of a chord, on and on upwards: 3 is the root again, an octave higher. */
export const rung = (chord: number[], i: number) => chord[i % 3] + 12 * Math.floor(i / 3);

function line(src: string | undefined, bar: number, root: number): (Hit | null)[] {
  if (!src) return Array(16).fill(null);
  const rel = src[0] === '^';
  const bars = src.slice(rel ? 1 : 0).trim().split(/\s+/);
  // A line can say it for every bar anew.
  const own = bars[bar % bars.length].replace('^', '');
  const up = rel ? root : 0;
  return [...own].map((c, i) => {
    const p = pitch(c);
    if (!p) return null;
    let len = 1;
    if (!p.mute) while (own[i + len] === '-') len++;
    let gap = len;
    while (i + gap < own.length && !pitch(own[i + gap])) gap++;
    return { n: p.n + up, len, mute: p.mute, gap };
  });
}

/** The arp of a bar: steps of the chord (#), half steps above the chord (^) or above the key. */
function run(src: string | undefined, bar: number, root: number, chord: number[]): (number | null)[] {
  if (!src) return Array(16).fill(null);
  const how = src[0] === '#' || src[0] === '^' ? src[0] : '';
  const bars = src.slice(how ? 1 : 0).trim().split(/\s+/);
  return [...bars[bar % bars.length]].map((c) => {
    if (c === '.' || c === '-') return null;
    if (how === '#') return root + rung(chord, Number(c));
    const p = pitch(c);
    return p && p.n + (how ? root : 0);
  });
}

const written = new Map<Part, Bar[]>();
/** A part written out, bar by bar. */
export function barsOf(part: Part): Bar[] {
  const have = written.get(part);
  if (have) return have;
  const chords = part.chords.split(/\s+/);
  const tune: ([number, number] | null)[] = Array(chords.length * 16).fill(null);
  let at = 0;
  for (const w of part.tune?.split(/\s+/) ?? []) {
    const [n, len] = w.split(':');
    if (n !== 'r' && at < tune.length) tune[at] = [Number(n), Number(len)];
    at += Number(len);
  }
  const bars = chords.map((c, i) => {
    // A chord below the key plays at the top instead: M10 and M-2 are the same chord.
    const root = Number(c.slice(1));
    const chord = CHORDS[c[0]];
    const gtr = line(part.gtr, i, root > 7 ? root - 12 : root);
    return {
      root,
      chord,
      gtr,
      bass: part.bass === 'gtr' ? gtr : line(part.bass, i, root > 7 ? root - 12 : root),
      arp: run(part.arp, i, root > 7 ? root - 12 : root, chord),
      tune: tune.slice(i * 16, i * 16 + 16),
    };
  });
  written.set(part, bars);
  return bars;
}

/** How long a note of each voice is let to ring after its end (seconds), how far above the guitars it sits, and from
 * where on a run goes on an octave lower. */
const VOICE: Record<Voice, { inst: string; strip: Strip; ring: number; up: number; top?: number }> = {
  solo: { inst: 'solo', strip: 'solo', ring: 0.09, up: 24 },
  twang: { inst: 'twang', strip: 'twang', ring: 0.4, up: 24, top: 78 },
  piano: { inst: 'piano', strip: 'piano', ring: 0.7, up: 24 },
  ice: { inst: 'ice', strip: 'ice', ring: 0.8, up: 36, top: 94 },
  str: { inst: 'str', strip: 'str', ring: 0.25, up: 24 },
  choir: { inst: 'choir', strip: 'choir', ring: 0.35, up: 24 },
  organ: { inst: 'organ', strip: 'organ', ring: 0.2, up: 24 },
  glass: { inst: 'glass', strip: 'glass', ring: 0.9, up: 24 },
  spic: { inst: 'spic', strip: 'spic', ring: 0.15, up: 24, top: 76 },
  pluck: { inst: 'pluck', strip: 'pluck', ring: 0.1, up: 24, top: 88 },
  bell: { inst: 'bell', strip: 'bell', ring: 1.5, up: 24 },
};

const GEARS = ['gear0', 'gear1', 'gear2'] as const;
/** How loud the band is in a break. */
const CALM = 0.7;
/** Every gear of a boss is faster than the one before. */
const FASTER = [1, 1.07, 1.16];

/** How long the swell in the bank is (seconds). */
const RISER = BANK.riser[1];

function songFor(c: Cue): Song {
  switch (c.mood) {
    case 'boss':
      return SONGS[BOSS_SONG[c.boss ?? 'boss'] ?? 'beast'];
    case 'win':
    case 'lose':
      return SONGS[c.mood];
    case 'menu':
      return SONGS.title;
    default:
      return SONGS[c.place] ?? SONGS.lot;
  }
}

/** Which part of its song a wave starts with, taking turns. */
const OPENERS = [0, 2, 3, 4];

export class Conductor {
  private cue: Cue = { mood: 'off', place: 'lot', phase: 0, heat: 0, streak: 0 };
  private song: Song = SONGS.title;
  private form = '';
  /** The parts of the song in the order they are played. */
  private order: string[] = [];
  /** Place in the form, bar of the part, sixteenth of the bar. */
  private at = 0;
  private bar = 0;
  private step = 0;
  private next = 0;
  /** Streak layers: how many are playing, and how loud while they fade out. */
  private heard = 0;
  private fade = 1;
  private crash = false;
  private fill: Beat | null = null;
  private slow = false;
  private fights = 0;
  /** Something of its own to play once before the title song: the end of a run. */
  private once = false;

  constructor(
    private ctx: BaseAudioContext,
    private band: Band,
  ) {}

  /** The key of what is playing, 0 = C: jingles are played in it. */
  get key() {
    return this.song.key % 12;
  }

  get notes() {
    return this.band.notes;
  }

  setSlow(on: boolean) {
    this.slow = on;
  }

  /** From now on this is what goes on. */
  follow(c: Cue) {
    const was = this.cue;
    this.cue = c;
    const now = this.ctx.currentTime;
    if (c.mood === 'off') {
      if (was.mood !== 'off') this.band.cut(now, 0.15);
      return;
    }
    const song = songFor(c);
    const form = song.forms[c.mood === 'fight' ? 'fight' : c.mood === 'boss' ? GEARS[Math.max(0, c.phase)] : 'rest']!;
    const begins = c.phase >= 0 && was.phase < 0;
    if (song === this.song && form === this.form && was.mood !== 'off' && !begins && c.phase >= 0) return;
    this.song = song;
    this.form = form;
    this.order = form.split(' ');
    if (c.mood === 'fight' && c.phase >= 0) {
      // Not every wave from the top.
      const from = OPENERS[this.fights++ % OPENERS.length];
      this.order = [...this.order.slice(from), ...this.order.slice(0, from)];
    }
    this.once = c.mood === 'win' || c.mood === 'lose';
    if (c.phase < 0) {
      // Something is on its way: a heartbeat in the dark and a howl that rises until it is here.
      this.start(now + 0.06, 0.25);
      if (c.soon) this.rise(now + 0.05, c.soon);
    } else if (c.mood === 'boss') {
      // The beat drops when it has arrived, and again, after a breath, each time it changes.
      this.start(now + (was.mood === 'boss' && !begins && c.phase > was.phase ? 0.55 : 0.04), 0.04);
      this.crash = true;
      this.band.hit('moment', 'braam', this.next, 0.9);
    } else if (c.mood === 'fight') {
      this.start(now + 0.05, 0.03);
      this.crash = true;
    } else if (c.mood === 'calm' && (was.mood === 'fight' || was.mood === 'boss')) {
      // The wave is over: one last chord, let it ring, then the quiet part.
      this.start(now + 0.05, 0.05);
      this.last(this.next);
      this.next += this.sixteenth() * 14;
    } else this.start(now + (this.once ? 0.35 : 0.08), 0.5);
  }

  private start(t: number, fade: number) {
    this.band.cut(this.ctx.currentTime, fade);
    this.next = t;
    this.at = this.bar = this.step = 0;
    this.heard = 0;
    this.fill = null;
    this.crash = false;
    this.band.tempo(this.sixteenth(), t);
    this.band.level((this.song.level ?? 1) * (this.cue.mood === 'calm' ? CALM : 1), t);
  }

  /** A swell that ends exactly `dur` seconds from `t`. */
  private rise(t: number, dur: number) {
    const rate = Math.min(1.7, Math.max(1, RISER / dur));
    this.band.hit('moment', 'riser', t + Math.max(0, dur - RISER / rate), 0.5, rate);
  }

  private sixteenth() {
    const gear = this.cue.mood === 'boss' ? FASTER[Math.max(0, this.cue.phase)] : 1;
    const heat = this.cue.mood === 'fight' ? 1 + this.cue.heat * 0.04 + this.heard * 0.008 : 1;
    return 15 / (this.song.bpm * gear * heat * (this.slow ? 0.5 : 1));
  }

  /** Plays everything up to this moment. */
  play(until: number) {
    if (this.cue.mood === 'off') return;
    const now = this.ctx.currentTime;
    // The tab slept or the phone was busy: go on from here instead of playing it all at once.
    if (now > this.next + 0.25) this.next = now + 0.05;
    while (this.next < until) {
      const len = this.sixteenth();
      this.beat(this.next + (this.step % 2 ? (this.song.swing ?? 0) * len : 0), len);
      this.next += len;
      if (++this.step < 16) continue;
      this.step = 0;
      this.band.sweep(now);
      this.band.tempo(len, this.next);
      if (++this.bar < barsOf(this.part).length) continue;
      this.bar = 0;
      this.at++;
      this.fill = null;
      if (this.at < this.order.length) {
        this.crash = this.cue.mood === 'fight' || this.cue.mood === 'boss';
        continue;
      }
      this.at = 0;
      if (this.once) {
        this.once = false;
        this.song = SONGS.title;
        this.form = this.song.forms.rest!;
        this.order = this.form.split(' ');
        this.band.level(this.song.level ?? 1, this.next);
      }
    }
  }

  private get part(): Part {
    return this.song.parts[this.order[this.at]];
  }

  /** The hit a wave ends on. */
  private last(t: number) {
    const { band } = this;
    const key = this.song.key;
    band.hit('kick', 'kick', t, 1);
    band.hit('cym', 'crash', t, 0.8);
    band.hit('toms', 'taiko', t, 0.9);
    band.note('gtrL', 'gtr', key, t, 1.1, 0.9, 0.9);
    band.note('gtrR', 'gtr', key, t, 1.1, 0.9, 0.9, 1);
    band.note('bass', 'bass', key - 12, t, 0.8, 0.9, 0.3);
  }

  /** One sixteenth. */
  private beat(t: number, len: number) {
    const { cue, step, band } = this;
    if (cue.phase < 0) {
      if (step === 0) band.hit('toms', 'taiko', t, 0.8);
      if (step === 3) band.hit('toms', 'taiko', t, 0.45);
      if (step === 0 && this.bar % 2 === 0) band.note('choir', 'choir', this.song.key + 12, t, len * 30, 0.8, 0.6);
      return;
    }
    const part = this.part;
    const bars = barsOf(part);
    const b = bars[this.bar];
    const key = this.song.key;
    const vol = part.level ?? 1;
    const fight = cue.mood === 'fight' || cue.mood === 'boss';
    const lastBar = this.bar === bars.length - 1;
    this.layers(step, t);

    // Drums. The bar before the next part runs up to it.
    if (lastBar && step === 0 && fight) {
      this.fill = part.rise ? null : FILLS[(this.at * 7 + bars.length) % FILLS.length];
      if (part.rise) this.rise(t, len * 16);
    }
    const beat: Beat = BEATS[part.beat ?? 'none'];
    const filling = this.fill && step >= 8;
    for (const [k, strip, name, v] of DRUMS) {
      const own = LOUD[beat[k]?.[step] ?? '.'] ?? 0;
      let hit = filling && (k === 's' || k === 'c' || k[0] === 't') ? 0 : own;
      if (filling) hit = Math.max(hit, LOUD[this.fill![k]?.[step] ?? '.'] ?? 0);
      // Few enemies left: the drummer holds back between the beats.
      if (fight && cue.heat < 0.4 && strip === 'hats' && step % 4) hit *= 0.6;
      if (hit) band.hit(strip, name, t, hit * v * vol);
    }
    if (this.crash && step === 0) {
      this.crash = false;
      band.hit('cym', 'crash', t, 1);
    }

    // Guitars and bass.
    const g = b.gtr[step];
    if (g) this.guitars(g, t, len, vol * (step % 4 ? 0.88 : 1));
    const n = b.bass[step];
    if (n) {
      const long = n.mute ? len * 0.92 : n.len * len;
      if (part.synth) band.note('synth', 'reese', key + n.n - 12, t, long, vol * (step % 4 ? 0.85 : 1), 0.04);
      else band.note('bass', 'bass', key + n.n - 12, t, long, vol * (step % 4 ? 0.85 : 1), 0.05);
    }

    // Whoever holds the chords, a new one whenever the chord changes and every second bar.
    if (step === 0) {
      const before = bars[this.bar - 1];
      if (!before || before.root !== b.root || this.bar % 2 === 0) {
        let hold = 1;
        while (this.bar % 2 === 0 && hold < 2 && bars[this.bar + hold]?.root === b.root) hold++;
        for (const p of part.pad ?? []) this.chord(p, b, t, hold * 16 * len, 0.62 * vol);
      }
      if (part.toll?.[this.bar % part.toll.length] === 'x') band.note('bell', 'bell', key + 12 + (key < 40 ? 12 : 0), t, 9, 0.8 * vol);
      if (part.braam?.[this.bar % part.braam.length] === 'x') band.note('moment', 'braam', key, t, 9, 0.75);
    }

    // The tune, and what runs along underneath.
    const m = b.tune[step];
    if (m) for (const [who, up] of part.by ?? []) this.sing(who, key + m[0] + (up ?? 0), t, m[1] * len, vol);
    const a = b.arp[step];
    if (a !== null) this.run(part.arpBy ?? 'pluck', key + a, t, len * 1.6, 0.8 * vol * (step % 4 ? 0.8 : 1));
  }

  private guitars(g: Hit, t: number, len: number, v: number) {
    const midi = this.song.key + g.n;
    // A chord rings a little longer than written, up to the next stroke: cut off neatly it sounds like a keyboard.
    const dur = Math.min(g.gap * len, (g.mute ? 1 : g.len) * len + (g.mute ? 0.15 : 0.12));
    for (const [strip, take, late] of [['gtrL', 0, 0], ['gtrR', 1, 0.007]] as const)
      this.band.note(strip, g.mute ? 'mute' : 'gtr', midi, t + late, dur, v, 0.03, take);
  }

  private sing(who: Voice, midi: number, t: number, dur: number, v: number) {
    const w = VOICE[who];
    this.band.note(w.strip, w.inst, midi + w.up, t, dur, v, w.ring);
  }

  private run(who: Voice, midi: number, t: number, dur: number, v: number) {
    const { up, top = 127 } = VOICE[who];
    this.sing(who, midi + up > top ? midi - 12 : midi, t, dur, v);
  }

  /** A chord close together, in the middle of the instrument. */
  private chord(who: Voice, b: Bar, t: number, dur: number, v: number) {
    const w = VOICE[who];
    const key = this.song.key;
    // The chord the shortest way from the last one: every note in the octave above G.
    const low = 55;
    for (const [i, c] of b.chord.entries()) {
      if (i === 2 && b.chord[2] === 12) continue;
      const n = low + ((((key + b.root + c - low) % 12) + 12) % 12);
      this.band.note(w.strip, w.inst, n, t, dur, v * (i ? 0.8 : 1), w.ring);
    }
  }

  /** What a killing streak stacks on top, one layer per step: shaker, a run of notes, more kick and guitar, voices. */
  private layers(s: number, t: number) {
    const { cue, band } = this;
    const want = cue.mood === 'fight' || cue.mood === 'boss' ? cue.streak : 0;
    if (want > this.heard) {
      // Up a step: comes in on the beat, with a crash that grows.
      if (s % 4 === 0) {
        this.heard = want;
        this.fade = 1;
        band.hit('cym', 'crash', t, 0.25 + want * 0.12);
      }
    } else if (want === this.heard) this.fade = Math.min(1, this.fade + 0.13);
    else if ((this.fade -= 0.05) <= 0) {
      this.heard = want;
      this.fade = 1;
    }
    const n = this.heard;
    if (!n) return;
    const v = this.fade;
    const len = this.sixteenth();
    const part = this.part;
    const b = barsOf(part)[this.bar];
    const key = this.song.key;
    band.hit('hats', 'shaker', t, (s % 4 === 2 ? 1.4 : 0.8) * v);
    if (n >= 2 && !part.arp) {
      const a = run(this.song.run, this.bar, b.root > 7 ? b.root - 12 : b.root, b.chord)[s];
      if (a !== null) this.run('pluck', key + a, t, len * 1.2, (0.9 + n * 0.12) * v);
    }
    if (n >= 3) {
      if (s % 4 === 2) band.hit('kick', 'kick', t, 0.6 * v);
      const g = b.gtr[s];
      // The same riff an octave up, in the middle.
      if (g) band.note('solo', g.mute ? 'mute' : 'gtr', key + g.n + 12, t, g.mute ? len : g.len * len * 0.9, 0.8 * v, 0.04);
    }
    if (n >= 4) {
      if (s === 0) this.chord('choir', b, t, len * 16, 0.95 * v);
      if (s === 0 && this.bar % 2 === 0) band.hit('cym', 'crash', t, 0.5 * v);
      if (s % 2 === 0) band.hit('cym', 'ride', t, 0.5 * v);
    }
  }
}
