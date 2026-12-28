// The recordings among the sound effects: shots, blasts, voices, gore and metal. All of them lie in one sound file, made
// by art/sfx/kit.py.
import url from '../assets/sfx/kit.mp3?url';
import { openReel, type Reel } from '../reel';
import { BANK, type Take } from './bank';

export type Recording = keyof typeof BANK;

let loading: Promise<boolean> | null = null;
let reel: Reel | null = null;

/** Fetches and unpacks them, once. Resolves to false where that fails: then the game keeps its synthesized sounds. */
export function loadKit(): Promise<boolean> {
  loading ??= openReel(url).then(
    (r) => !!(reel = r),
    () => {
      loading = null;
      return false;
    },
  );
  return loading;
}

export const kitReady = () => !!reel;

/** The take of each recording that was played last. */
const last: Partial<Record<Recording, number>> = {};

/** One of the takes of a recording, never the same twice in a row: that is what makes a gun sound like a machine. */
export function takeOf(name: Recording) {
  const takes: Take[] = BANK[name];
  const n = takes.length;
  const i = n > 1 ? ((last[name] ?? 0) + 1 + Math.floor(Math.random() * (n - 1))) % n : 0;
  last[name] = i;
  const [start, length, level] = takes[i];
  return { buf: reel!.buf, start: reel!.zero + start, length, level };
}
