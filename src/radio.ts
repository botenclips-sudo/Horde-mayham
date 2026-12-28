/**
 * Who talks to you on the radio: Commander Hale and Dr. Okafor. A line of text says when they open their mouth and how
 * wide, the picture here and the voice (radioVoice.ts) both go by it.
 */
import sheetUrl from './assets/radio.webp';
import { HALE, OKAFOR } from './campaign';
import { picture, RUN, TITLE } from './load';
import { FACE, FACES } from './radioAtlas';

type Ctx = CanvasRenderingContext2D;
export type Voice = keyof typeof FACES;

const VOICES: Record<string, Voice> = { [HALE]: 'hale', [OKAFOR]: 'okafor' };
export const speakerOf = (who: string): Voice => VOICES[who] ?? 'hale';
export const COLORS: Record<Voice, string> = { hale: '#ffd23f', okafor: '#5ac8ff' };

let ready = false;
/** The very first run begins with one of them. */
const sheet = picture(sheetUrl, RUN, () => (ready = true));
/** A mission doesn't start without them. */
export const radioSheet = sheetUrl;

// ------------------------------------------------------------------ what they say, sound by sound

/** 0 shut, 1 a little open, 2 wide, 3 round. */
export type Mouth = 0 | 1 | 2 | 3;
export interface Sound {
  /** Seconds into the line, and how long. */
  at: number;
  len: number;
  mouth: Mouth;
  vowel: 'a' | 'e' | 'i' | 'o' | 'u';
  /** It starts with closed lips (m, b, p), or with a hiss (s, t, k, f). */
  lips: boolean;
  hiss: boolean;
  strong: boolean;
  /** What comes after it: nothing, a short stop, the end of a sentence, the end of a question. */
  end: '' | ',' | '.' | '?';
}
export interface Speech {
  sounds: Sound[];
  /** When each word begins. */
  words: number[];
  len: number;
}

const SHAPE = { a: 2, e: 1, i: 1, o: 3, u: 3 } as const;

const known = new Map<string, Speech>();
/** Cuts a line into its syllables. Spelling is a poor guide to English, but good enough for lips two centimeters away. */
export function speech(text: string): Speech {
  const done = known.get(text);
  if (done) return done;
  const sounds: Sound[] = [];
  let t = 0.12;
  const words: number[] = [];
  const read = text.replace(/\d+:\d+/g, 'three-hundred').replace(/\d+/g, (n) => (n.length > 2 ? 'a-hundred' : n.length > 1 ? 'twenty' : 'six'));
  for (const word of read.split(/\s+/)) {
    words.push(t);
    const w = word.toLowerCase().replace(/[^a-z]/g, '');
    // The e at the end is not heard ("line", "zombies", "scattered"), but it makes the i before it an "eye".
    const bare = w.replace(/([aeiouy][^aeiouy]+)e$/, '$1').replace(/([aeiouy][^aeiouydt]+)ed$/, '$1d').replace(/([aeiouy][^aeiouycghsxz]+)es$/, '$1s');
    const parts = [...bare.matchAll(/([^aeiouy]*)([aeiouy]+)/g)];
    parts.forEach(([, start, v], i) => {
      const eye = v === 'i' && i === parts.length - 1 && bare.length < w.length;
      const vowel = eye ? 'a' : /oo|ou|ow|ew|^u/.test(v) ? 'u' : v.startsWith('o') ? 'o' : v.startsWith('a') ? 'a' : /^(ee|ea|i|y)/.test(v) ? 'i' : 'e';
      const strong = i === 0 && w.length > 3;
      const len = strong ? 0.185 : 0.14;
      sounds.push({ at: t, len, mouth: SHAPE[vowel], vowel, lips: /[mbp]/.test(start), hiss: /[sztfkxcj]/.test(start), strong, end: '' });
      t += len;
    });
    t += 0.035;
    const stop = /[,;:]$/.test(word) ? ',' : /\?/.test(word) ? '?' : /[.!]$/.test(word) ? '.' : '';
    if (!stop || !sounds.length) continue;
    sounds[sounds.length - 1].end = stop;
    t += stop === ',' ? 0.13 : 0.26;
  }
  const last = sounds[sounds.length - 1];
  const out = { sounds, words, len: last ? last.at + last.len : 0 };
  known.set(text, out);
  return out;
}

/** The mouth `t` seconds into a line. */
export function mouthAt(text: string, t: number): Mouth {
  const { sounds, len } = speech(text);
  if (t < 0 || t > len) return 0;
  for (const s of sounds) {
    if (t < s.at) return 0;
    if (t >= s.at + s.len) continue;
    const k = (t - s.at) / s.len;
    if (k < 0.24) return s.lips ? 0 : 1;
    return k > 0.82 ? 1 : s.mouth;
  }
  return 0;
}

/** Eyes shut for a moment, every few seconds, now and then twice. */
const blinks = (clock: number) => {
  const n = Math.floor(clock / 3.4);
  const t = clock - n * 3.4 - ((n * 0.37) % 1);
  return (t > 0 && t < 0.12) || (n % 3 === 1 && t > 0.26 && t < 0.36);
};

// ------------------------------------------------------------------ what you see

const made = new Map<string, HTMLCanvasElement>();
/** One picture of a face at the size it is shown at, `n` pixels, `cut` of them missing at the corner. */
function still(who: Voice, mouth: Mouth, shut: boolean, n: number, cut: number): HTMLCanvasElement {
  const key = `${who} ${mouth} ${shut} ${n} ${cut}`;
  let c = made.get(key);
  if (c) return c;
  if (made.size > 60) made.clear(); // the window has another size now
  c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d')!;
  x.imageSmoothingQuality = 'high';
  const f = FACES[who];
  const k = n / FACE;
  x.drawImage(sheet, f.at[0], f.at[1], FACE, FACE, 0, 0, n, n);
  const part = ([px, py, w, h]: readonly number[], sx: number) => x.drawImage(sheet, sx, f.row, w, h, px * k, py * k, w * k, h * k);
  if (mouth) part(f.mouth, (mouth - 1) * f.mouth[2]);
  if (shut) part(f.eyes, 3 * f.mouth[2]);
  // The set it comes out of: lines, and darker towards the edges.
  x.fillStyle = 'rgba(0,8,14,0.13)';
  const step = Math.max(2, Math.round(n / 44));
  for (let y = 0; y < n; y += step * 2) x.fillRect(0, y, n, step);
  const dim = x.createRadialGradient(n / 2, n * 0.45, n * 0.36, n / 2, n * 0.45, n * 0.78);
  dim.addColorStop(0, 'rgba(0,6,10,0)');
  dim.addColorStop(1, 'rgba(0,6,10,0.62)');
  x.fillStyle = dim;
  x.fillRect(0, 0, n, n);
  if (cut) {
    x.globalCompositeOperation = 'destination-out';
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(cut, 0);
    x.lineTo(0, cut);
    x.fill();
  }
  made.set(key, c);
  return c;
}

let snow: HTMLCanvasElement | null = null;
/** Static: gray dots, painted once and shown somewhere else every time. */
function staticOf() {
  if (snow) return snow;
  snow = document.createElement('canvas');
  snow.width = snow.height = 128;
  const x = snow.getContext('2d')!;
  const d = x.createImageData(128, 128);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = 60 + Math.random() * 195;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = Math.random() < 0.6 ? 255 : 0;
  }
  x.putImageData(d, 0, 0);
  return snow;
}

export interface Said {
  who: Voice;
  text: string;
  /** Seconds since they came on. */
  t: number;
  /** Seconds until they go. */
  left?: number;
  /** Seconds that never stop, for the eyes. */
  clock: number;
}

/**
 * Their picture, `size` units wide on a canvas with `px` pixels a unit. It comes in through static and goes the same way.
 * False while the picture is still on its way.
 */
export function drawFace(ctx: Ctx, x: number, y: number, size: number, px: number, s: Said, cut = 0): boolean {
  if (!ready) return false;
  const n = Math.max(8, Math.round(size * px));
  const pic = still(s.who, mouthAt(s.text, s.t), blinks(s.clock), n, Math.round(cut * px));
  const bad = Math.max(0, 1 - s.t / 0.38, 1 - (s.left ?? 9) / 0.16);
  if (bad <= 0) {
    ctx.drawImage(pic, x, y, size, size);
    return true;
  }
  // Strips of it slide about, less and less, under the static.
  const rows = 9;
  const tick = Math.floor(s.clock * 24);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x + size, y + size);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x, y + cut);
  ctx.clip();
  for (let i = 0; i < rows; i++) {
    const off = Math.sin(tick * 7.3 + i * 12.9) * size * 0.3 * bad * bad;
    ctx.drawImage(pic, 0, (i * n) / rows, n, n / rows, x + off, y + (i * size) / rows, size, size / rows + 0.5);
  }
  ctx.globalAlpha *= 0.75 * bad;
  const at = [(tick * 37) % 64, (tick * 23) % 64];
  ctx.drawImage(staticOf(), at[0], at[1], 64, 64, x, y, size, size);
  ctx.restore();
  return true;
}

// ------------------------------------------------------------------ on a page

/** What somebody is saying on a page right now, and since when; and everything that has been said there before. */
let line = { text: '', from: 0 };
const heard = new Set<string>();

/**
 * Their picture for a page. It says `text` once, with `say` for the voice, and only looks at you after that, also when
 * the page is drawn again. `again`: it says it although you have heard it. Off the page it stops by itself.
 */
export function facePic(who: string, text: string, say: (who: Voice, said: Speech) => void, again = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.className = `rd-face ${speakerOf(who)}`;
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', who);
  const from = performance.now();
  if (!ready) picture(sheetUrl, TITLE); // somebody is waiting for it now
  if (again || !heard.has(text)) {
    heard.add(text);
    line = { text, from };
    say(speakerOf(who), speech(text));
  }
  let was = '';
  const look = () => {
    // Its size is known once it is on the page.
    const wide = c.clientWidth;
    if (!c.isConnected || (!wide && performance.now() > from + 1000)) return;
    requestAnimationFrame(look);
    if (!wide || !ready) return;
    const px = Math.min(3, window.devicePixelRatio || 1);
    const n = Math.round(wide * px);
    const clock = performance.now() / 1000;
    const t = line.text === text ? (performance.now() - line.from) / 1000 : 99;
    const now = t < 0.4 ? `${clock}` : `${mouthAt(text, t)} ${blinks(clock)} ${n}`;
    if (now === was) return;
    was = now;
    if (c.width !== n) c.width = c.height = n;
    const x = c.getContext('2d')!;
    x.clearRect(0, 0, n, n);
    drawFace(x, 0, 0, n, 1, { who: speakerOf(who), text, t, clock });
  };
  requestAnimationFrame(look);
  return c;
}
