/**
 * What you hear of the people on the radio: no words, only the sound of somebody talking, in time with the lips in
 * their picture (radio.ts cuts the line into sounds for both). A buzz, like vocal cords make it, goes through three
 * filters that sit where a mouth puts them for each vowel, and all of it comes out of a cheap little speaker.
 */
import type { Sound, Speech, Voice } from './radio';

/** Where the mouth of a grown man puts the vowels (Hz). */
const VOWELS: Record<Sound['vowel'], [number, number, number]> = {
  a: [730, 1090, 2440],
  e: [530, 1840, 2480],
  i: [300, 2200, 2900],
  o: [570, 860, 2410],
  u: [330, 920, 2240],
};
const LOUD = [1, 0.62, 0.3];
/** How deep they speak (Hz), and how much smaller than that their mouth is. */
const WHO: Record<Voice, { pitch: number; mouth: number; v: number }> = {
  hale: { pitch: 98, mouth: 1, v: 1 },
  okafor: { pitch: 196, mouth: 1.17, v: 0.82 },
};

/** Up on what matters, down towards the end of a sentence, and up again for a question. */
function tune({ sounds }: Speech): number[] {
  const out: number[] = [];
  let from = 0;
  sounds.forEach((s, i) => {
    if (s.end !== '.' && s.end !== '?' && i < sounds.length - 1) return;
    for (let k = from; k <= i; k++) {
      const far = i > from ? (k - from) / (i - from) : 1;
      const { strong, end } = sounds[k];
      // Nobody speaks two syllables alike: a little up or down, the same way every time.
      const own = Math.sin(k * 12.9 + sounds.length) * 0.035;
      out.push(1.13 - 0.24 * far + (strong ? 0.12 : 0) + own + (end === '?' ? 0.42 : end === ',' ? 0.09 : k === i ? -0.12 : 0));
    }
    from = i + 1;
  });
  return out;
}

/** Starts at `t` on the clock of `ctx`. Returns how to cut them off. */
export function babble(ctx: BaseAudioContext, noise: AudioBuffer, to: AudioNode, who: Voice, said: Speech, t: number, v: number): () => void {
  const { pitch, mouth, v: own } = WHO[who];
  const { sounds, len } = said;
  const end = t + len + 0.12;
  const gain = (level = 0) => {
    const g = ctx.createGain();
    g.gain.value = level;
    return g;
  };
  const filter = (type: BiquadFilterType, f: number, q = 0.7) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  const hiss = (offset: number) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    s.start(t, offset);
    s.stop(end);
    return s;
  };

  // The speaker: no lows, no highs, and it rattles a little when they get loud.
  const out = gain(v * own);
  const set = filter('highpass', 380);
  const cone = ctx.createWaveShaper();
  cone.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 2.6));
  set.connect(cone).connect(filter('lowpass', 3000)).connect(out).connect(to);
  // The air between the stations is there for as long as the button is held.
  const air = gain(0.016);
  hiss(0.3).connect(filter('bandpass', 1700, 0.6)).connect(air).connect(out);

  const cords = ctx.createOscillator();
  cords.type = 'sawtooth';
  const breath = gain(0);
  const lips = gain(0);
  const throat = VOWELS[sounds[0]?.vowel ?? 'e'].map((f, i) => {
    const b = filter('bandpass', f * mouth, [5, 7, 8][i]);
    const g = gain(LOUD[i]);
    cords.connect(b).connect(g).connect(lips);
    return b.frequency;
  });
  lips.connect(set);
  // S, t, k and f: only air, past the vocal cords.
  hiss(1.1).connect(filter('bandpass', 2700, 1.1)).connect(breath).connect(set);

  const notes = tune(said);
  cords.frequency.setValueAtTime(pitch * (notes[0] ?? 1), t);
  sounds.forEach((s, i) => {
    const at = t + s.at;
    cords.frequency.setTargetAtTime(pitch * notes[i], at, 0.035);
    if (s.strong) cords.frequency.setTargetAtTime(pitch * notes[i] * 0.95, at + s.len * 0.55, 0.05);
    VOWELS[s.vowel].forEach((f, k) => throat[k].setTargetAtTime(f * mouth, at, 0.022));
    if (s.hiss) {
      breath.gain.setTargetAtTime(0.2, at - 0.026, 0.009);
      breath.gain.setTargetAtTime(0, at + 0.014, 0.011);
    }
    // Lips that were shut let it out late and all at once.
    lips.gain.setTargetAtTime(s.strong ? 1 : 0.7, at + (s.lips ? 0.045 : s.hiss ? 0.03 : 0.008), s.lips ? 0.006 : 0.014);
    // One word runs into the next. Only a comma or a full stop is silence, and so are closed lips, for a moment.
    const next = sounds[i + 1];
    const rest = !next || s.end ? 0 : next.lips ? 0.04 : next.at - s.at - s.len < 0.02 ? 0.45 : 0.2;
    lips.gain.setTargetAtTime(rest, at + s.len - 0.026, rest ? 0.013 : 0.024);
  });
  cords.start(t);
  cords.stop(end);
  cords.onended = () => out.disconnect();
  return () => {
    const now = ctx.currentTime;
    if (now >= end) return;
    out.gain.cancelScheduledValues(now);
    out.gain.setTargetAtTime(0, now, 0.02);
    cords.stop(now + 0.12);
  };
}
