// The instruments of the soundtrack. All of their notes lie in one sound file (made by art/music/band.py); every note
// here is a piece of it, played faster or slower to the right pitch and sent through the channel of its instrument.
import url from '../assets/music/band.mp3?url';
import { BANK } from './bank';

/** Enough for everything a phone can play, in a third less memory than the usual 48000. */
const RATE = 32000;

interface Bank {
  buf: AudioBuffer;
  /** Where the opening click is: browsers put different bits of silence in front of an mp3. */
  zero: number;
}

let loading: Promise<Bank | null> | null = null;
let bank: Bank | null = null;

/** Fetches and unpacks the instruments, once. Resolves to false where that fails: then there is no music. */
export function loadBand(): Promise<boolean> {
  loading ??= (async () => {
    try {
      const Ctx = window.OfflineAudioContext || (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
      const data = url.startsWith('data:') ? Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer : await (await fetch(url)).arrayBuffer();
      const buf = await new Ctx(1, 1, RATE).decodeAudioData(data);
      const d = buf.getChannelData(0);
      let at = 0;
      while (at < d.length && Math.abs(d[at]) < 0.25) at++;
      return { buf, zero: at / buf.sampleRate };
    } catch {
      loading = null;
      return null;
    }
  })();
  return loading.then((b) => ((bank = b), !!b));
}

export const bandReady = () => !!bank;

interface StripDef {
  /** Level, and place between the ears. */
  v: number;
  pan?: number;
  /** How much of it goes into the echo. */
  echo?: number;
  /** Makes room for the kick drum. */
  pump?: boolean;
}

const STRIPS = {
  kick: { v: 0.72 },
  snare: { v: 0.58 },
  hats: { v: 0.46, pan: 0.25 },
  cym: { v: 0.4, pan: -0.2 },
  toms: { v: 0.42, pan: 0.15 },
  perc: { v: 0.26, pan: -0.35, echo: 0.15 },
  bass: { v: 0.48, pump: true },
  synth: { v: 0.5, pump: true },
  gtrL: { v: 0.36, pan: -0.8 },
  gtrR: { v: 0.36, pan: 0.8 },
  solo: { v: 0.34, echo: 0.3, pan: 0.08 },
  twang: { v: 0.35, echo: 0.3, pan: -0.25 },
  piano: { v: 0.62, echo: 0.12 },
  ice: { v: 0.3, echo: 0.4, pan: 0.3 },
  pluck: { v: 0.25, echo: 0.3, pan: 0.35, pump: true },
  spic: { v: 0.33, pan: -0.3, echo: 0.08 },
  str: { v: 0.27, pan: -0.15, pump: true },
  choir: { v: 0.27, pan: 0.15, pump: true },
  organ: { v: 0.24, pump: true },
  glass: { v: 0.26, pump: true },
  bell: { v: 0.42, echo: 0.1 },
  moment: { v: 0.6 },
} satisfies Record<string, StripDef>;
export type Strip = keyof typeof STRIPS;

/** The takes there are of every sound (snare, snareB, ...), and the notes of every take, by the key they were played in. */
const TAKES: Record<string, string[]> = {};
const KEYS: Record<string, [string, number][]> = {};
for (const [name, [, , midi]] of Object.entries(BANK)) {
  const take = midi ? name.replace(/\d+$/, '') : name;
  const all = (TAKES[take.replace(/[BC]$/, '')] ??= []);
  if (!all.includes(take)) all.push(take);
  if (midi) (KEYS[take] ??= []).push([name, midi]);
}

/** The recorded note closest to this one. */
const closest = new Map<string, [string, number]>();
function near(take: string, midi: number) {
  const key = take + midi;
  let l = closest.get(key);
  if (!l) closest.set(key, (l = KEYS[take].reduce((a, b) => (Math.abs(b[1] - midi) < Math.abs(a[1] - midi) ? b : a))));
  return l;
}

/** A note that has been laid out, from start to end. */
interface Ringing {
  src: AudioBufferSourceNode;
  gain: GainNode;
  start: number;
  end: number;
}

export class Band {
  private strips = {} as Record<Strip, GainNode>;
  /** How loud all of them are together. */
  private fader: GainNode;
  private pump: GainNode;
  private echo: DelayNode;
  private ringing: Ringing[] = [];
  /** Its own dice, so that the music never changes what happens in the game. */
  private dice = 1;
  /** Whose turn it is among the takes of a sound: the same recording twice in a row sounds like a machine. */
  private turn: Record<string, number> = {};
  /** Everything that is sounding, for the tests. */
  notes = 0;

  constructor(
    private ctx: BaseAudioContext,
    out: AudioNode,
  ) {
    // Pressed together a little, like any record, and brightened for small speakers.
    const press = ctx.createDynamicsCompressor();
    press.threshold.value = -25;
    press.knee.value = 12;
    press.ratio.value = 2.5;
    press.attack.value = 0.012;
    press.release.value = 0.16;
    const shine = ctx.createBiquadFilter();
    shine.type = 'highshelf';
    shine.frequency.value = 1300;
    shine.gain.value = 2.5;
    this.fader = ctx.createGain();
    press.connect(shine).connect(this.fader).connect(out);
    this.pump = ctx.createGain();
    this.pump.connect(press);
    this.echo = ctx.createDelay(1.2);
    this.echo.delayTime.value = 0.35;
    const back = ctx.createGain();
    back.gain.value = 0.36;
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 2600;
    this.echo.connect(soft).connect(back).connect(this.echo);
    soft.connect(press);
    for (const [name, d] of Object.entries(STRIPS) as [Strip, StripDef][]) {
      const g = ctx.createGain();
      g.gain.value = d.v;
      let end: AudioNode = g;
      if (d.pan && ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = d.pan;
        end = g.connect(p);
      }
      end.connect(d.pump ? this.pump : press);
      if (d.echo) {
        const send = ctx.createGain();
        send.gain.value = d.echo;
        g.connect(send).connect(this.echo);
      }
      this.strips[name] = g;
    }
  }

  /** The echo answers on the off-beat: three sixteenths later. */
  tempo(sixteenth: number, t: number) {
    this.echo.delayTime.setTargetAtTime(Math.min(1.1, sixteenth * 3), t, 0.05);
  }

  /** How loud everybody plays, 1 = as usual. */
  level(v: number, t: number) {
    this.fader.gain.setTargetAtTime(v, t, 0.01);
  }

  private rnd() {
    this.dice = (Math.imul(this.dice, 1103515245) + 12345) & 0x7fffffff;
    return this.dice / 0x7fffffff;
  }

  private next(who: string, sound: string, first = 0) {
    const n = (this.turn[who + sound] ??= first);
    this.turn[who + sound]++;
    return TAKES[sound][n % TAKES[sound].length];
  }

  /** One hit of a drum or a one-off, by its name in the bank. */
  hit(strip: Strip, name: string, t: number, v: number, rate = 1) {
    this.start(strip, this.next(strip, name), t, v * (0.9 + this.rnd() * 0.15), rate * (0.985 + this.rnd() * 0.03));
    if (strip === 'kick') {
      const g = this.pump.gain;
      g.setTargetAtTime(1 - 0.38 * v, t, 0.004);
      g.setTargetAtTime(1, t + 0.05, 0.07);
    }
  }

  /** One note of an instrument, `dur` seconds long. `take`: which one to begin with, so that two guitars never play the same. */
  note(strip: Strip, inst: string, midi: number, t: number, dur: number, v: number, release = 0.06, take = 0) {
    const [name, from] = near(this.next(strip, inst, take), midi);
    this.start(strip, name, t, v * (0.93 + this.rnd() * 0.14), 2 ** ((midi - from) / 12) * (1 + (this.rnd() - 0.5) * 0.002), dur, release);
  }

  private start(strip: Strip, name: string, t: number, v: number, rate: number, dur = Infinity, release = 0.05) {
    if (!bank) return;
    const [at, len] = BANK[name];
    const { ctx } = this;
    const src = ctx.createBufferSource();
    src.buffer = bank.buf;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.setValueAtTime(v, t);
    let end = t + len / rate;
    if (t + dur + release < end) {
      g.gain.setValueAtTime(v, t + dur);
      g.gain.linearRampToValueAtTime(0, t + dur + release);
      end = t + dur + release;
    }
    src.connect(g).connect(this.strips[strip]);
    src.start(t, bank.zero + at, (end - t) * rate);
    this.notes++;
    src.onended = () => {
      this.notes--;
      g.disconnect();
    };
    this.ringing.push({ src, gain: g, start: t, end });
  }

  /** Lets go of everything that rings, and drops what was about to. */
  cut(t: number, fade = 0.05) {
    for (const { src, gain, start, end } of this.ringing) {
      if (end <= t) continue;
      if (start > t) gain.disconnect();
      else {
        gain.gain.cancelScheduledValues(t);
        gain.gain.setTargetAtTime(0, t, fade);
      }
      src.stop(Math.max(t, start) + fade * 6);
    }
    this.ringing = [];
  }

  /** Forgets what has ended. */
  sweep(now: number) {
    if (this.ringing.length > 60) this.ringing = this.ringing.filter((r) => r.end > now);
  }
}
