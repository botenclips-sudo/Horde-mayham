// What there is to hear when nobody shoots: wind or machines, and now and then something far away.
import { type Recording } from './kit';

interface Scene {
  /** How hard the wind blows. */
  wind?: number;
  /** What hums: the pitch of the lowest note (Hz), and how loud. */
  hum?: [hz: number, level: number];
  crickets?: number;
  /** Air in a shaft, steam in pipes: a steady rush below this many Hz. */
  rush?: [hz: number, level: number];
  /** What happens out there, and how many seconds lie in between. */
  far: [Recording, level: number][];
  every: [min: number, max: number];
  /** What your boots are on, where it isn't concrete. */
  floor?: Floor;
}
type Floor = 'stone' | 'grass' | 'snow';

export const SCENES: Record<string, Scene> = {
  lot: { wind: 0.7, crickets: 0.8, far: [['dog', 0.5], ['siren', 0.4], ['gust', 0.4], ['dog', 0.35]], every: [9, 22] },
  gas: { wind: 0.7, crickets: 1, hum: [100, 0.2], far: [['train', 0.35], ['dog', 0.4], ['crow', 0.35], ['gust', 0.5]], every: [9, 20] },
  subway: { hum: [50, 0.45], rush: [380, 0.7], far: [['drip', 0.6], ['drip', 0.45], ['drip', 0.6], ['clang', 0.35]], every: [2, 7] },
  graveyard: { wind: 0.9, crickets: 0.4, far: [['crow', 0.55], ['gust', 0.6], ['crow', 0.35], ['gust', 0.8]], every: [6, 15], floor: 'grass' },
  refinery: { hum: [60, 0.5], rush: [520, 0.7], far: [['clang', 0.55], ['clang', 0.35], ['train', 0.3]], every: [7, 16] },
  outpost: { wind: 1.1, far: [['gust', 0.8], ['ice', 0.6], ['gust', 0.6]], every: [5, 13], floor: 'snow' },
  lab: { hum: [120, 0.4], rush: [700, 0.5], far: [['drip', 0.4], ['clang', 0.3], ['drip', 0.3]], every: [5, 14] },
};

export const floorOf = (place: string): Floor => SCENES[place]?.floor ?? 'stone';

/** How loud all of it is next to the effects. */
const LEVEL = 0.05;
/** How much harder it blows in a blizzard. */
const STORM = 2;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class Ambience {
  private here = '';
  private bed: { out: GainNode; wind: GainNode | null; sources: AudioScheduledSourceNode[] } | null = null;
  private next = 0;
  private storm = 0;

  constructor(
    private ctx: BaseAudioContext,
    private to: AudioNode,
    private noise: AudioBuffer,
    private far: (name: Recording, level: number, pan: number) => void,
  ) {}

  /** Where you are (nowhere in a menu), and how hard a storm blows there (0..1). */
  be(place: string, storm = 0) {
    const now = this.ctx.currentTime;
    if (place !== this.here) {
      this.here = place;
      this.leave(now);
      if (SCENES[place]) this.enter(SCENES[place], now);
    }
    if (storm === this.storm) return;
    this.storm = storm;
    this.bed?.wind?.gain.setTargetAtTime(1 + storm * STORM, now, 0.8);
  }

  /** Call it now and then: it knows when it is time for something. */
  tick() {
    const s = SCENES[this.here];
    const now = this.ctx.currentTime;
    if (!s || now < this.next) return;
    this.next = now + rnd(...s.every);
    const [name, level] = s.far[Math.floor(Math.random() * s.far.length)];
    this.far(name, level * rnd(0.5, 1), rnd(-0.9, 0.9));
  }

  private leave(now: number) {
    if (!this.bed) return;
    this.bed.out.gain.setTargetAtTime(0, now, 0.4);
    for (const s of this.bed.sources) s.stop(now + 2.5);
    this.bed = null;
  }

  private enter(s: Scene, now: number) {
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = 0;
    out.gain.setTargetAtTime(LEVEL, now, 0.9);
    out.connect(this.to);
    const sources: AudioScheduledSourceNode[] = [];
    const run = (src: AudioScheduledSourceNode) => {
      src.start(now);
      sources.push(src);
      return src;
    };
    const rush = (type: BiquadFilterType, hz: number, level: number, into: AudioNode, q = 0.6) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      src.playbackRate.value = rnd(0.9, 1.1);
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = level;
      run(src).connect(f).connect(g).connect(into);
      return { f, g };
    };
    const sway = (hz: number, much: number, what: AudioParam) => {
      const o = ctx.createOscillator();
      o.frequency.value = hz;
      const g = ctx.createGain();
      g.gain.value = much;
      run(o).connect(g).connect(what);
    };
    let wind: GainNode | null = null;
    if (s.wind) {
      // Two streams of air that come and go at their own pace: a broad one, and a thin one that whistles up and down.
      wind = ctx.createGain();
      wind.gain.value = 1 + this.storm * STORM;
      wind.connect(out);
      const low = rush('lowpass', 420, 2 * s.wind, wind);
      sway(0.128, 0.64 * s.wind, low.g.gain);
      sway(0.34, 140, low.f.frequency);
      const high = rush('bandpass', 650, 1.1 * s.wind, wind, 14);
      sway(0.2, 0.55 * s.wind, high.g.gain);
      sway(0.49, 0.45 * s.wind, high.g.gain);
      sway(0.16, 230, high.f.frequency);
      sway(0.56, 80, high.f.frequency);
    }
    if (s.rush) {
      const { g } = rush('lowpass', s.rush[0], 2 * s.rush[1], out);
      sway(0.05, 0.3 * s.rush[1], g.gain);
    }
    if (s.hum) {
      const [hz, level] = s.hum;
      for (const [k, v] of [[1, 0.5], [2, 0.42], [3.01, 0.2], [4, 0.16], [6.02, 0.07]]) {
        const o = ctx.createOscillator();
        o.frequency.value = hz * k;
        const g = ctx.createGain();
        g.gain.value = v * level;
        run(o).connect(g).connect(out);
      }
    }
    if (s.crickets) {
      const src = ctx.createBufferSource();
      src.buffer = this.chirps();
      src.loop = true;
      const g = ctx.createGain();
      g.gain.value = s.crickets * 0.5;
      run(src).connect(g).connect(out);
    }
    this.bed = { out, wind, sources };
    this.next = now + rnd(3, 8);
  }

  /** Two crickets that never quite agree, one on each side. */
  private chirps() {
    const sr = this.ctx.sampleRate;
    const b = this.ctx.createBuffer(2, Math.floor(sr * 3.1), sr);
    for (const [side, hz, every] of [[0, 4300, 0.775], [1, 4720, 0.62]]) {
      const d = b.getChannelData(side);
      for (let t0 = side * 0.21; t0 < 3; t0 += every)
        for (let k = 0; k < 3; k++) {
          const at = Math.floor((t0 + k * 0.034) * sr);
          const n = Math.floor(0.024 * sr);
          for (let i = 0; i < n && at + i < d.length; i++) d[at + i] = Math.sin((2 * Math.PI * hz * i) / sr) * Math.sin((Math.PI * i) / n) ** 2 * (0.6 + 0.2 * k);
        }
    }
    return b;
  }
}
