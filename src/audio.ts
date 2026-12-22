// Synthesized sound effects and a procedural soundtrack, so the game needs no audio files.
//
// Signal flow (everything is built from oscillators and one shared noise buffer):
//   per-sound out -> [panner] -> sfx bus ------------------\
//   low thumps    -> punch bus (saturated, so phone speakers  -> master -> glue comp -> makeup -> limiter -> speakers
//                    that can't play sub bass still hear it) /
//   send          -> room reverb -----------------------------/
//   music         -> music bus -> duck (dips under big moments) /
//
// Every play gets a little random pitch and level so rapid fire never sounds like a stuck sample.

export type SfxKind =
  | 'heatwarn'
  | 'overheat'
  | 'thud'
  | 'pistol'
  | 'smg'
  | 'shotgun'
  | 'rifle'
  | 'minigun'
  | 'flamer'
  | 'rocket'
  | 'hit'
  | 'crit'
  | 'death'
  | 'coin'
  | 'gem'
  | 'hurt'
  | 'reload'
  | 'explode'
  | 'wave'
  | 'perk'
  | 'pick'
  | 'evolve'
  | 'xplevel'
  | 'clear'
  | 'tick'
  | 'buy'
  | 'dash'
  | 'boss'
  | 'empty'
  | 'throw'
  | 'power'
  | 'combo'
  | 'nuke'
  | 'spit'
  | 'splat'
  | 'heart'
  | 'pounce'
  | 'scream'
  | 'raise'
  | 'clank'
  | 'levelup'
  | 'launcher'
  | 'sniper'
  | 'freeze'
  | 'tesla'
  | 'zap'
  | 'slam'
  | 'shatter'
  | 'plate'
  | 'horn'
  | 'train'
  | 'crossbow'
  | 'autoshotgun'
  | 'ripper'
  | 'fuse'
  | 'dig'
  | 'blink'
  | 'scythe'
  | 'acid'
  | 'ui'
  | 'swarm'
  | 'singularity'
  | 'vortex'
  | 'hiss'
  | 'vent'
  | 'heal'
  | 'web'
  | 'mortar'
  | 'gurgle'
  | 'sizzle'
  | 'glaive'
  | 'harpoon'
  | 'cluster'
  | 'catch'
  | 'wind'
  | 'mimic'
  | 'boulder'
  | 'nova'
  | 'roll'
  | 'crack'
  | 'railgun'
  | 'charge'
  | 'plasma'
  | 'mindray'
  | 'charm'
  | 'latch'
  | 'psy'
  | 'yank'
  | 'alarm'
  | 'laser'
  | 'powerdown'
  | 'powerup'
  | 'tendril'
  | 'roar'
  | 'radio'
  | 'prism'
  | 'pickup';

/** Sustained sounds the game keeps alive by calling loop() every frame (they fade out when it stops). */
export type LoopKind = 'rotor' | 'spin' | 'flame' | 'frost';

export type MusicMood = 'menu' | 'calm' | 'fight' | 'boss' | 'off';

// E minor-ish riffs, one note per 8th. 0 = rest.
const BASS_FIGHT = [40, 40, 52, 40, 43, 40, 47, 45, 40, 40, 52, 40, 50, 48, 47, 43];
const BASS_BOSS = [38, 38, 50, 38, 41, 38, 44, 43, 38, 38, 50, 38, 46, 45, 44, 41];
const LEADS = [
  [64, 0, 67, 0, 71, 0, 69, 67, 64, 0, 62, 0, 64, 0, 0, 0],
  [71, 0, 69, 0, 67, 0, 64, 0, 67, 69, 71, 0, 74, 0, 71, 0],
  [64, 64, 0, 67, 0, 64, 0, 62, 0, 59, 0, 62, 64, 0, 0, 0],
];
// Bar-by-bar root movement (i, i, VI, VII) so the loop stops sounding like one bar on repeat.
const PROGRESSION = [0, 0, -4, -2];
// Gem pickups climb this ladder while you keep collecting (major pentatonic, semitones).
const GEM_LADDER = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Kinds that always play even when the voice cap is hit (rare, important events). */
const PRIORITY = new Set<SfxKind>(['boss', 'roar', 'hurt', 'heart', 'xplevel', 'evolve', 'pick', 'clear', 'wave', 'nuke', 'overheat', 'heatwarn', 'levelup', 'perk', 'buy', 'ui', 'tick', 'power', 'empty', 'reload']);
/** Minimum gap between two plays of the same kind (seconds). */
const GAP: Partial<Record<SfxKind, number>> = {
  hit: 0.03, crit: 0.05, hurt: 0.16, coin: 0.04, gem: 0.028, death: 0.03, clank: 0.05, shatter: 0.04, plasma: 0.045, tendril: 0.06, plate: 0.05, splat: 0.05, explode: 0.04,
};
/** How much random pitch each kind gets (fraction). */
const JITTER: Partial<Record<SfxKind, number>> = {
  hit: 0.14, crit: 0.06, death: 0.12, splat: 0.12, pistol: 0.05, smg: 0.06, rifle: 0.04, minigun: 0.07, shotgun: 0.04, autoshotgun: 0.05, plasma: 0.08, coin: 0.03, plate: 0.08, clank: 0.08, spit: 0.1, explode: 0.06, prism: 0.04,
  ui: 0.04, dash: 0.08, thud: 0.1, hurt: 0.06, gurgle: 0.1, pounce: 0.08, scream: 0.05, tesla: 0.06, zap: 0.08,
};
/** Reverb send per kind: big things get room, rapid fire stays dry so it doesn't wash out. */
const VERB: Partial<Record<SfxKind, number>> = {
  pistol: 0.18, rifle: 0.14, shotgun: 0.3, autoshotgun: 0.2, sniper: 0.45, rocket: 0.3, launcher: 0.25, explode: 0.45, nuke: 0.7, boss: 0.6, roar: 0.5, railgun: 0.45, cluster: 0.25,
  harpoon: 0.2, crossbow: 0.15, wave: 0.5, xplevel: 0.4, evolve: 0.6, clear: 0.4, perk: 0.3, pick: 0.25, levelup: 0.35, power: 0.3, slam: 0.4, scream: 0.4, horn: 0.5, train: 0.3,
  death: 0.08, crit: 0.15, gem: 0.12, scythe: 0.3, nova: 0.4, singularity: 0.3, vortex: 0.4, prism: 0.2, mortar: 0.3, boulder: 0.25, powerdown: 0.4, powerup: 0.4, alarm: 0.3,
};
const MASTER = 0.9;
const SFX_LEVEL = 0.62;
const MUSIC_LEVEL = 0.3;
const VOICE_CAP = 90;

export class Sfx {
  private ctx: BaseAudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private punch: GainNode | null = null;
  private verbIn: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicDuck: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private tap: MediaStreamAudioDestinationNode | null = null;
  private last: Partial<Record<SfxKind, number>> = {};
  private mood: MusicMood = 'menu';
  private intensity = 0;
  private step = 0;
  private bar = 0;
  private nextStepTime = 0;
  private drone: { osc: OscillatorNode[]; gain: GainNode } | null = null;
  private loops: Partial<Record<LoopKind, { gain: GainNode; seen: number; extra?: (lvl: number, t: number) => void }>> = {};
  private voices = 0;
  /** Pitch multiplier of the sound being built right now (random per play). */
  private pm = 1;
  /** True while building a sound effect (so low sine thumps go to the punch bus). */
  private inSfx = false;
  private gemStep = 0;
  private gemT = -1;
  muted = false;
  /** Zombie deaths sound like crunching bugs when the Swarm look is on. */
  bugs = false;
  /** Bus levels from the Settings screen, 0..1 (1 = the default mix). */
  private musicVol = 1;
  private sfxVol = 1;

  constructor() {
    try {
      this.muted = localStorage.getItem('horde-muted') === '1';
    } catch {
      /* storage unavailable */
    }
  }

  /** Starts audio on the first tap. Tests can pass an OfflineAudioContext to render sounds. */
  unlock(offline?: BaseAudioContext) {
    if (this.ctx) {
      if (this.ctx instanceof AudioContext && this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = (this.ctx = offline ?? new Ctx());
      // Glue compressor, then makeup gain into a hard-ish limiter: loud on phone speakers, never clips.
      const glue = ctx.createDynamicsCompressor();
      glue.threshold.value = -20;
      glue.knee.value = 8;
      glue.ratio.value = 3.5;
      glue.attack.value = 0.004;
      glue.release.value = 0.18;
      const makeup = ctx.createGain();
      makeup.gain.value = 1.35;
      const lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -3.5;
      lim.knee.value = 0;
      lim.ratio.value = 20;
      lim.attack.value = 0.001;
      lim.release.value = 0.09;
      glue.connect(makeup).connect(lim).connect(ctx.destination);
      this.limiter = lim;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : MASTER;
      this.master.connect(glue);
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = SFX_LEVEL * this.sfxVol;
      this.sfxBus.connect(this.master);
      // Punch bus: saturating low thumps adds harmonics a phone speaker can actually play.
      const sat = ctx.createWaveShaper();
      sat.curve = Sfx.curve(3.2);
      sat.oversample = '2x';
      const pre = ctx.createGain();
      pre.gain.value = 1.6;
      const tame = ctx.createBiquadFilter();
      tame.type = 'lowpass';
      tame.frequency.value = 2200;
      this.punch = ctx.createGain();
      this.punch.connect(pre).connect(sat).connect(tame).connect(this.sfxBus);
      // A small room so shots and booms have a tail instead of stopping dead.
      const verb = ctx.createConvolver();
      verb.buffer = Sfx.room(ctx, 1.1);
      const verbOut = ctx.createGain();
      verbOut.gain.value = 0.55;
      this.verbIn = ctx.createGain();
      const verbHp = ctx.createBiquadFilter();
      verbHp.type = 'highpass';
      verbHp.frequency.value = 220;
      this.verbIn.connect(verbHp).connect(verb).connect(verbOut).connect(this.sfxBus);
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = MUSIC_LEVEL * this.musicVol;
      this.musicDuck = ctx.createGain();
      this.musicBus.connect(this.musicDuck).connect(this.master);
      const len = ctx.sampleRate * 3;
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.startDrone();
      this.nextStepTime = ctx.currentTime + 0.1;
      if (!offline) window.setInterval(() => this.schedule(), 25);
    } catch {
      this.ctx = null;
    }
  }

  private static curve(k: number) {
    const n = 1024;
    const c = new Float32Array(n);
    const norm = Math.tanh(k);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      c[i] = Math.tanh(k * x) / norm;
    }
    return c;
  }

  /** A stereo impulse response: decaying noise, darker as it fades. */
  private static room(ctx: BaseAudioContext, secs: number) {
    const len = Math.floor(ctx.sampleRate * secs);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const k = i / len;
        const a = 0.25 + k * 0.7; // smoothing grows: high end dies first
        lp = lp * a + (Math.random() * 2 - 1) * (1 - a);
        d[i] = lp * Math.pow(1 - k, 2.6) * (i < 90 ? i / 90 : 1);
      }
    }
    return b;
  }

  /** The game's mixed audio as a stream, for recording clips (null before the first tap). */
  recordStream(): MediaStream | null {
    if (!(this.ctx instanceof AudioContext) || !this.limiter) return null;
    try {
      if (!this.tap) {
        this.tap = this.ctx.createMediaStreamDestination();
        this.limiter.connect(this.tap);
      }
      return this.tap.stream;
    } catch {
      return null;
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem('horde-muted', this.muted ? '1' : '0');
    } catch {
      /* storage unavailable */
    }
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : MASTER, this.ctx.currentTime, 0.05);
    return this.muted;
  }

  /** Music and effects volume, 0..1 each. Safe to call before audio is unlocked. */
  setVolumes(music: number, sfx: number) {
    this.musicVol = music;
    this.sfxVol = sfx;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicBus?.gain.setTargetAtTime(MUSIC_LEVEL * music, t, 0.05);
    this.sfxBus?.gain.setTargetAtTime(SFX_LEVEL * sfx, t, 0.05);
  }

  /** Turns sound on or off (same saved flag as toggleMute). */
  setMuted(m: boolean) {
    if (m !== this.muted) this.toggleMute();
  }

  /** Silences everything while an ad plays, without touching the player's mute setting. */
  duck(on: boolean) {
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(on || this.muted ? 0 : MASTER, this.ctx.currentTime, 0.05);
  }

  /** Dips the music for a moment so a big sound reads clearly. */
  private duckMusic(depth: number, hold: number) {
    const g = this.musicDuck?.gain;
    if (!g || !this.ctx) return;
    const t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(1 - depth, t, 0.02);
    g.setTargetAtTime(1, t + hold, 0.35);
  }

  setMusic(mood: MusicMood, intensity = 0) {
    this.mood = mood;
    this.intensity = intensity;
    if (this.drone && this.ctx) {
      const v = mood === 'off' ? 0 : mood === 'menu' ? 0.2 : mood === 'boss' ? 0.2 : 0.11;
      this.drone.gain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.6);
      const base = mood === 'boss' ? midi(26) : midi(28);
      this.drone.osc[0].frequency.setTargetAtTime(base, this.ctx.currentTime, 0.5);
      this.drone.osc[1].frequency.setTargetAtTime(base * 1.007, this.ctx.currentTime, 0.5);
      this.drone.osc[2].frequency.setTargetAtTime(base * 1.498, this.ctx.currentTime, 0.5);
    }
  }

  private startDrone() {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 420;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain).connect(filt.frequency);
    lfo.start();
    // Root, a detuned root and a quiet fifth: wide and a bit audible on small speakers.
    const osc = [ctx.createOscillator(), ctx.createOscillator(), ctx.createOscillator()];
    osc.forEach((o, i) => {
      o.type = 'sawtooth';
      o.frequency.value = midi(28) * (i === 2 ? 1.498 : 1);
      if (i === 2) {
        const q = ctx.createGain();
        q.gain.value = 0.35;
        o.connect(q).connect(filt);
      } else o.connect(filt);
      o.start();
    });
    filt.connect(gain).connect(this.musicBus!);
    this.drone = { osc, gain };
    this.setMusic(this.mood, this.intensity);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    // Loops nobody refreshed lately fade out on their own (pause, death, weapon swap...).
    for (const k of Object.keys(this.loops) as LoopKind[]) {
      const l = this.loops[k]!;
      if (now - l.seen > 0.12) l.gain.gain.setTargetAtTime(0, now, 0.08);
    }
    if (now > this.nextStepTime + 1) this.nextStepTime = now + 0.05;
    while (this.nextStepTime < now + 0.12) {
      this.playStep(this.step, this.nextStepTime);
      const bpm = this.mood === 'boss' ? 150 : this.mood === 'fight' ? 128 + this.intensity * 14 : 110;
      this.nextStepTime += 60 / bpm / 2;
      this.step = (this.step + 1) % 16;
      if (this.step === 0) this.bar++;
    }
  }

  private playStep(s: number, t: number) {
    const mood = this.mood;
    if (mood === 'off' || mood === 'menu') {
      if (mood === 'menu' && s % 8 === 0) this.kick(t, 0.32);
      return;
    }
    const fight = mood === 'fight' || mood === 'boss';
    const hot = this.intensity > 0.45 || mood === 'boss';
    const root = PROGRESSION[this.bar % 4];
    if (s % 4 === 0) this.kick(t, fight ? 0.8 : 0.5);
    if (fight && hot && s % 4 === 2 && Math.random() < 0.5) this.kick(t, 0.45);
    if (fight && (s === 4 || s === 12)) this.snare(t, 1);
    // A little fill into every fourth bar.
    if (fight && this.bar % 4 === 3 && s >= 13) this.snare(t, 0.35 + (s - 13) * 0.15);
    if (fight && (s % 2 === 1 || hot)) this.hat(t, s % 2 ? 0.12 : 0.06);
    if (mood === 'calm') {
      if (s % 2 === 0) this.bass(t, midi(BASS_FIGHT[s] - 12 + root), 0.18);
      return;
    }
    const line = mood === 'boss' ? BASS_BOSS : BASS_FIGHT;
    this.bass(t, midi(line[s] - 12 + root), 0.28);
    const lead = LEADS[Math.floor(this.bar / 2) % LEADS.length];
    if (hot && lead[s]) this.lead(t, midi(lead[s] + root - (mood === 'boss' ? 2 : 0)));
  }

  private kick(t: number, v: number) {
    const bus = this.musicBus!;
    this.tone(t, 0.25, 150, 40, v, 'sine', bus);
    // The click and an octave-up body are what a phone speaker actually plays.
    this.tone(t, 0.06, 300, 90, v * 0.35, 'triangle', bus);
    this.noiseBurst(t, 0.012, 3000, v * 0.25, 'highpass', bus);
  }

  private snare(t: number, v: number) {
    this.noiseBurst(t, 0.16, 1800, 0.35 * v, 'bandpass', this.musicBus!);
    this.tone(t, 0.08, 220, 160, 0.15 * v, 'triangle', this.musicBus!);
  }

  private hat(t: number, v: number) {
    this.noiseBurst(t, 0.04, 7000, v, 'highpass', this.musicBus!);
  }

  private bass(t: number, f: number, v: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = f;
    filt.type = 'lowpass';
    filt.Q.value = 6;
    filt.frequency.setValueAtTime(1000, t);
    filt.frequency.exponentialRampToValueAtTime(160, t + 0.18);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(filt).connect(g).connect(this.musicBus!);
    o.start(t);
    o.stop(t + 0.25);
  }

  private lead(t: number, f: number) {
    this.tone(t, 0.2, f, f, 0.05, 'square', this.musicBus!);
    this.tone(t, 0.2, f * 1.006, f * 1.006, 0.03, 'sawtooth', this.musicBus!);
  }

  /**
   * Keeps a sustained sound going at `level` (0..1). Call it every frame while the sound should play;
   * it fades out by itself a moment after the calls stop.
   */
  loop(kind: LoopKind, level: number) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || this.muted) return;
    let l = this.loops[kind];
    if (!l) {
      if (level <= 0.01) return;
      l = this.loops[kind] = this.makeLoop(kind);
    }
    const now = ctx.currentTime;
    l.seen = now;
    const v = Math.max(0, Math.min(1, level));
    l.gain.gain.setTargetAtTime(v, now, 0.06);
    l.extra?.(v, now);
  }

  private makeLoop(kind: LoopKind) {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.sfxBus!);
    const src = () => {
      const s = ctx.createBufferSource();
      s.buffer = this.noiseBuf;
      s.loop = true;
      s.start(ctx.currentTime, Math.random() * 2);
      return s;
    };
    const filt = (type: BiquadFilterType, f: number, q = 1) => {
      const b = ctx.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      return b;
    };
    let extra: ((lvl: number, t: number) => void) | undefined;
    if (kind === 'rotor') {
      // Blade chop: low noise pulsed ~13 times a second, plus the turbine whine.
      const chop = ctx.createGain();
      chop.gain.value = 0.5;
      const lfo = ctx.createOscillator();
      lfo.type = 'square';
      lfo.frequency.value = 12.5;
      const depth = ctx.createGain();
      depth.gain.value = 0.48;
      lfo.connect(depth).connect(chop.gain);
      lfo.start();
      const n = src();
      const lp = filt('lowpass', 520, 0.8);
      const lvl = ctx.createGain();
      lvl.gain.value = 1.4;
      n.connect(lp).connect(chop).connect(lvl).connect(gain);
      // A thumpy sine riding the chop so it's felt as well as heard.
      const body = ctx.createOscillator();
      body.frequency.value = 75;
      const bodyG = ctx.createGain();
      bodyG.gain.value = 0.35;
      body.connect(bodyG).connect(chop);
      body.start();
      const whine = ctx.createOscillator();
      whine.type = 'triangle';
      whine.frequency.value = 1650;
      const wg = ctx.createGain();
      wg.gain.value = 0.025;
      whine.connect(wg).connect(gain);
      whine.start();
    } else if (kind === 'spin') {
      // Minigun barrels: a whine whose pitch rises with spin speed, plus a mechanical rattle.
      const whine = ctx.createOscillator();
      whine.type = 'sawtooth';
      whine.frequency.value = 200;
      const bp = filt('bandpass', 900, 3);
      const wg = ctx.createGain();
      wg.gain.value = 0.3;
      whine.connect(bp).connect(wg).connect(gain);
      whine.start();
      const n = src();
      const hp = filt('bandpass', 3000, 2);
      const ng = ctx.createGain();
      ng.gain.value = 0.06;
      n.connect(hp).connect(ng).connect(gain);
      extra = (v, t) => {
        whine.frequency.setTargetAtTime(160 + v * 420, t, 0.08);
        bp.frequency.setTargetAtTime(600 + v * 1400, t, 0.08);
      };
    } else if (kind === 'flame') {
      // A roaring torch: low rumble plus crackle.
      const n = src();
      const lp = filt('lowpass', 900, 0.7);
      const ng = ctx.createGain();
      ng.gain.value = 0.55;
      n.connect(lp).connect(ng).connect(gain);
      const n2 = src();
      const bp = filt('bandpass', 2600, 1.5);
      const cg = ctx.createGain();
      cg.gain.value = 0.12;
      const flick = ctx.createOscillator();
      flick.frequency.value = 9;
      const fd = ctx.createGain();
      fd.gain.value = 0.1;
      flick.connect(fd).connect(cg.gain);
      flick.start();
      n2.connect(bp).connect(cg).connect(gain);
      const rumble = ctx.createOscillator();
      rumble.frequency.value = 62;
      const rg = ctx.createGain();
      rg.gain.value = 0.2;
      rumble.connect(rg).connect(this.punch!);
      // The rumble bypasses `gain`, so drive it from the level too.
      extra = (v, t) => rg.gain.setTargetAtTime(0.2 * v, t, 0.06);
      rumble.start();
      rg.gain.value = 0;
    } else {
      // Freeze ray: icy hiss and a shimmering high tone.
      const n = src();
      const hp = filt('highpass', 4200, 0.7);
      const ng = ctx.createGain();
      ng.gain.value = 0.28;
      n.connect(hp).connect(ng).connect(gain);
      const sh = ctx.createOscillator();
      sh.type = 'triangle';
      sh.frequency.value = 2300;
      const vib = ctx.createOscillator();
      vib.frequency.value = 7;
      const vd = ctx.createGain();
      vd.gain.value = 60;
      vib.connect(vd).connect(sh.frequency);
      vib.start();
      const sg = ctx.createGain();
      sg.gain.value = 0.045;
      sh.connect(sg).connect(gain);
      sh.start();
    }
    const l = { gain, seen: ctx.currentTime, extra };
    // When the loop goes quiet for good, its nodes stay connected but silent; that's a handful of nodes per kind.
    return l;
  }

  /**
   * Plays a one-shot sound. `pan` is -1 (left) .. 1 (right); the game passes it for things happening
   * off to one side of the screen.
   */
  play(kind: SfxKind, volume = 1, pan = 0) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || this.muted || volume <= 0) return;
    const now = ctx.currentTime;
    // Rate-limit so 40 zombies dying at once doesn't turn to mush.
    if (now - (this.last[kind] ?? -1) < (GAP[kind] ?? 0.015)) return;
    if (this.voices > VOICE_CAP && !PRIORITY.has(kind)) return;
    this.last[kind] = now;
    const j = JITTER[kind] ?? 0.02;
    this.pm = 1 + rnd(-j, j);
    const v = volume * rnd(0.9, 1.05);
    const bus = this.out(pan, VERB[kind] ?? 0.05);
    this.inSfx = true;
    try {
      this.build(kind, now, v, bus);
    } finally {
      this.inSfx = false;
      this.pm = 1;
    }
  }

  /** One sound's output: optional stereo position and a send to the room. */
  private out(pan: number, verb: number): AudioNode {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p).connect(this.sfxBus!);
    } else g.connect(this.sfxBus!);
    if (verb > 0 && this.verbIn) {
      const s = ctx.createGain();
      s.gain.value = verb;
      g.connect(s).connect(this.verbIn);
    }
    return g;
  }

  // ------------------------------------------------------------------ building blocks

  /** A gunshot from four layers: crack (transient), body (the bang), punch (felt), tail (the room). */
  private gun(t: number, v: number, bus: AudioNode, o: { crack: number; body: number; bodyDur: number; punch: number; punchDur: number; tail: number; tailDur: number; bite?: number }) {
    this.noise(t, 0.012, 5200, 0.55 * o.crack * v, 'highpass', bus);
    this.noise(t, o.bodyDur, o.body, 0.9 * v, 'bandpass', bus, { q: 0.9, f1: o.body * 0.45 });
    if (o.bite) this.tone(t, o.bodyDur * 0.6, o.bite, o.bite * 0.4, 0.12 * v, 'square', bus);
    this.thump(t, o.punchDur, 150, 50, o.punch * v);
    this.noise(t + 0.01, o.tailDur, 1100, o.tail * v, 'lowpass', bus, { f1: 300, atk: 0.01 });
  }

  /** A low hit that phone speakers can still play (routed through the saturated punch bus). */
  private thump(t: number, dur: number, f0: number, f1: number, vol: number) {
    this.tone(t, dur, f0, f1, vol, 'sine', this.punch!);
  }

  /** A short metal-on-metal click (mag, bolt, pump). */
  private clack(t: number, f: number, v: number, bus: AudioNode) {
    this.noise(t, 0.025, f, 0.4 * v, 'bandpass', bus, { q: 4 });
    this.tone(t, 0.03, f * 0.7, f * 0.5, 0.08 * v, 'square', bus);
  }

  /** A bell-like ping (two inharmonic partials), for gems and pickups. */
  private bell(t: number, f: number, dur: number, v: number, bus: AudioNode) {
    this.tone(t, dur, f, f, v, 'sine', bus, 0.003);
    this.tone(t, dur * 0.6, f * 2.76, f * 2.76, v * 0.35, 'sine', bus, 0.002);
    this.tone(t, dur * 0.3, f * 5.4, f * 5.4, v * 0.12, 'sine', bus, 0.001);
  }

  /** A voice-ish growl: a buzzy source through two vowel formants. */
  private growl(t: number, dur: number, f0: number, f1: number, v: number, bus: AudioNode, vowel: [number, number] = [600, 1000]) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * this.pm, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1 * this.pm), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + Math.min(0.05, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    for (const [i, f] of vowel.entries()) {
      const b = ctx.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = f * this.pm;
      b.Q.value = 5;
      const fg = ctx.createGain();
      fg.gain.value = i ? 0.6 : 1;
      o.connect(b).connect(fg).connect(g);
    }
    g.connect(bus);
    this.voice(o, t, dur + 0.03);
  }

  /** A held chord with a soft attack (for stingers). */
  private chord(t: number, notes: number[], dur: number, v: number, bus: AudioNode, type: OscillatorType = 'triangle') {
    for (const n of notes) {
      this.tone(t, dur, midi(n), midi(n), v, type, bus, 0.02);
      this.tone(t, dur, midi(n) * 1.004, midi(n) * 1.004, v * 0.5, type, bus, 0.02);
    }
  }

  // ------------------------------------------------------------------ the sounds

  private build(kind: SfxKind, now: number, v: number, bus: AudioNode) {
    switch (kind) {
      // ---- guns
      case 'pistol':
        this.gun(now, v, bus, { crack: 1, body: 1500, bodyDur: 0.07, punch: 0.55, punchDur: 0.08, tail: 0.14, tailDur: 0.22, bite: 210 });
        break;
      case 'smg':
        this.gun(now, v * 0.8, bus, { crack: 0.8, body: 1900, bodyDur: 0.05, punch: 0.35, punchDur: 0.05, tail: 0.07, tailDur: 0.1, bite: 240 });
        break;
      case 'minigun':
        this.gun(now, v * 0.7, bus, { crack: 0.9, body: 2300, bodyDur: 0.04, punch: 0.3, punchDur: 0.045, tail: 0.05, tailDur: 0.07 });
        break;
      case 'rifle':
        this.gun(now, v, bus, { crack: 1.2, body: 1250, bodyDur: 0.07, punch: 0.55, punchDur: 0.07, tail: 0.14, tailDur: 0.2, bite: 170 });
        break;
      case 'shotgun':
        this.gun(now, v * 1.1, bus, { crack: 1.2, body: 900, bodyDur: 0.16, punch: 1, punchDur: 0.2, tail: 0.35, tailDur: 0.5 });
        this.noise(now, 0.12, 2400, 0.35 * v, 'bandpass', bus, { q: 0.6 }); // pellet spray
        // Rack the pump.
        this.clack(now + 0.32, 1900, 0.8 * v, bus);
        this.clack(now + 0.43, 1500, 0.9 * v, bus);
        break;
      case 'autoshotgun':
        this.gun(now, v, bus, { crack: 1.1, body: 1000, bodyDur: 0.12, punch: 0.8, punchDur: 0.14, tail: 0.22, tailDur: 0.3 });
        this.noise(now, 0.08, 2600, 0.25 * v, 'bandpass', bus, { q: 0.6 });
        break;
      case 'sniper':
        this.noise(now, 0.02, 6000, 0.9 * v, 'highpass', bus);
        this.gun(now, v * 1.2, bus, { crack: 1.4, body: 1100, bodyDur: 0.14, punch: 1, punchDur: 0.25, tail: 0.4, tailDur: 0.9 });
        this.tone(now, 0.25, 300, 45, 0.3 * v, 'sawtooth', bus);
        // Bolt cycle.
        this.clack(now + 0.45, 1700, 0.7 * v, bus);
        this.clack(now + 0.6, 1300, 0.8 * v, bus);
        break;
      case 'prism':
        // A clean bright zap with a glassy ring.
        this.tone(now, 0.12, 2600, 900, 0.16 * v, 'sawtooth', bus, 0.002);
        this.tone(now, 0.16, 1760, 1720, 0.1 * v, 'sine', bus);
        this.tone(now, 0.16, 2640, 2600, 0.06 * v, 'sine', bus);
        this.noise(now, 0.05, 6000, 0.2 * v, 'highpass', bus);
        this.thump(now, 0.05, 200, 90, 0.25 * v);
        break;
      case 'flamer':
        this.noise(now, 0.14, 800, 0.3 * v, 'lowpass', bus);
        break;
      case 'freeze':
        this.noise(now, 0.1, 5000, 0.12 * v, 'highpass', bus);
        break;
      case 'rocket':
        this.thump(now, 0.18, 120, 50, 0.7 * v);
        this.noise(now, 0.5, 700, 0.6 * v, 'bandpass', bus, { f1: 2400, q: 0.7, atk: 0.02 });
        this.tone(now, 0.35, 300, 90, 0.18 * v, 'sawtooth', bus);
        break;
      case 'launcher':
        // Thoonk.
        this.thump(now, 0.14, 170, 70, 0.8 * v);
        this.noise(now, 0.12, 600, 0.5 * v, 'lowpass', bus);
        this.tone(now, 0.08, 420, 260, 0.08 * v, 'square', bus);
        break;
      case 'crossbow':
        this.noise(now, 0.06, 1400, 0.4 * v, 'bandpass', bus, { q: 2 });
        this.tone(now, 0.18, 330, 300, 0.12 * v, 'triangle', bus); // string twang
        this.tone(now, 0.1, 520, 140, 0.12 * v, 'triangle', bus);
        this.thump(now, 0.06, 160, 80, 0.3 * v);
        break;
      case 'ripper':
        this.tone(now, 0.18, 900, 1500, 0.16 * v, 'sawtooth', bus);
        this.noise(now, 0.12, 3500, 0.35 * v, 'bandpass', bus, { q: 2 });
        this.thump(now, 0.06, 140, 80, 0.3 * v);
        break;

      // ---- hits & kills
      case 'hit':
        // A wet thwack.
        this.noise(now, 0.05, 1400, 0.32 * v, 'lowpass', bus, { f1: 400 });
        this.thump(now, 0.05, 210, 100, 0.22 * v);
        break;
      case 'crit':
        this.noise(now, 0.06, 1600, 0.38 * v, 'lowpass', bus, { f1: 400 });
        this.thump(now, 0.07, 230, 90, 0.35 * v);
        this.bell(now, 1900, 0.14, 0.07 * v, bus);
        break;
      case 'death':
        if (this.bugs) {
          // Shell crunch and a dying chitter.
          this.noise(now, 0.05, 2600, 0.45 * v, 'bandpass', bus, { q: 1.5 });
          this.noise(now + 0.035, 0.07, 1500, 0.35 * v, 'bandpass', bus, { q: 1.2 });
          this.tone(now, 0.16, 2200, 900, 0.05 * v, 'sawtooth', bus);
          this.noise(now, 0.16, 600, 0.25 * v, 'lowpass', bus); // goo
          this.thump(now, 0.08, 170, 70, 0.3 * v);
        } else {
          // Squelch, body drop, and a short groan.
          this.noise(now, 0.16, 1800, 0.38 * v, 'lowpass', bus, { f1: 260 });
          this.thump(now, 0.12, 150, 45, 0.4 * v);
          if (Math.random() < 0.55) this.growl(now, rnd(0.18, 0.3), rnd(130, 170), rnd(70, 90), 0.12 * Math.min(1, v), bus, Math.random() < 0.5 ? [600, 1000] : [450, 800]);
        }
        if (v > 1.4) {
          // A boss going down.
          this.thump(now, 0.9, 90, 25, 0.9);
          this.noise(now, 1.2, 400, 0.7, 'lowpass', bus, { f1: 120 });
          this.growl(now, 1.2, 110, 40, 0.25, bus, [500, 850]);
          this.duckMusic(0.6, 1);
        }
        break;
      case 'splat':
        this.noise(now, 0.15, 1100, 0.5 * v, 'lowpass', bus, { f1: 300 });
        this.noise(now + 0.02, 0.08, 700, 0.25 * v, 'bandpass', bus, { q: 3 });
        this.thump(now, 0.12, 110, 50, 0.35 * v);
        break;
      case 'plate':
        this.tone(now, 0.15, 900, 500, 0.15 * v, 'square', bus);
        this.bell(now, 1300, 0.12, 0.08 * v, bus);
        this.noise(now, 0.08, 3000, 0.25 * v, 'bandpass', bus);
        break;
      case 'shatter':
        this.noise(now, 0.2, 6000, 0.28 * v, 'highpass', bus);
        for (let i = 0; i < 3; i++) this.bell(now + i * 0.03, rnd(2400, 3600), 0.1, 0.04 * v, bus);
        break;

      // ---- pickups & progression
      case 'coin':
        this.bell(now, 1568, 0.08, 0.08 * v, bus);
        this.bell(now + 0.05, 2093, 0.14, 0.08 * v, bus);
        break;
      case 'gem': {
        // XP gems climb a scale while you keep scooping them up.
        if (now - this.gemT > 0.6) this.gemStep = 0;
        this.gemT = now;
        const n = GEM_LADDER[Math.min(this.gemStep, GEM_LADDER.length - 1)];
        this.gemStep++;
        this.pm = 1;
        this.bell(now, midi(81 + n), 0.12, 0.09 * Math.min(1, v), bus);
        break;
      }
      case 'pickup':
        [880, 1320, 1760].forEach((f, i) => this.bell(now + i * 0.05, f, 0.12, 0.08, bus));
        break;
      case 'heal':
        [660, 880, 1100].forEach((f, i) => this.tone(now + i * 0.06, 0.2, f, f * 1.02, 0.07 * v, 'sine', bus, 0.01));
        this.noise(now, 0.3, 3000, 0.05 * v, 'bandpass', bus, { atk: 0.1 });
        break;
      case 'xplevel': {
        // Level up mid-run: whoosh up, a bright run of notes, then a chord that rings.
        this.noise(now, 0.35, 500, 0.25, 'bandpass', bus, { f1: 5000, q: 1.2, atk: 0.25 });
        [72, 76, 79, 84].forEach((n, i) => this.tone(now + 0.12 + i * 0.055, 0.16, midi(n), midi(n), 0.11, 'square', bus, 0.003));
        this.chord(now + 0.34, [72, 76, 79, 84], 0.9, 0.06, bus);
        this.bell(now + 0.34, midi(96), 0.5, 0.05, bus);
        this.thump(now + 0.34, 0.18, 180, 80, 0.35);
        this.duckMusic(0.55, 0.8);
        break;
      }
      case 'pick':
        // Perk chosen: a confident two-note confirm and a swish.
        this.noise(now, 0.18, 1200, 0.3, 'bandpass', bus, { f1: 4000, q: 1 });
        this.tone(now, 0.1, midi(79), midi(79), 0.18, 'triangle', bus);
        this.tone(now + 0.07, 0.28, midi(84), midi(84), 0.2, 'triangle', bus);
        this.tone(now + 0.07, 0.28, midi(91), midi(91), 0.05, 'sine', bus);
        this.thump(now + 0.07, 0.1, 160, 80, 0.25);
        break;
      case 'evolve': {
        // A weapon evolves: a rising swell, a boom, and a big shimmering chord.
        this.noise(now, 0.6, 300, 0.35, 'bandpass', bus, { f1: 6000, q: 1.5, atk: 0.55 });
        this.tone(now, 0.6, 110, 440, 0.08, 'sawtooth', bus, 0.5);
        const hit = now + 0.6;
        this.thump(hit, 0.6, 120, 35, 1);
        this.noise(hit, 0.5, 900, 0.45, 'lowpass', bus, { f1: 200 });
        this.chord(hit, [52, 59, 64, 68, 71, 76], 1.6, 0.045, bus, 'sawtooth');
        this.chord(hit, [76, 83, 88], 1.8, 0.04, bus, 'triangle');
        [88, 91, 95, 100].forEach((n, i) => this.bell(hit + 0.1 + i * 0.08, midi(n), 0.5, 0.035, bus));
        this.duckMusic(0.8, 2);
        break;
      }
      case 'clear':
        // Wave cleared: a short brassy fanfare.
        [67, 72, 76].forEach((n, i) => this.tone(now + i * 0.09, 0.14, midi(n), midi(n), 0.08, 'sawtooth', bus, 0.01));
        this.chord(now + 0.27, [67, 72, 76, 79], 0.8, 0.045, bus, 'sawtooth');
        this.thump(now + 0.27, 0.2, 160, 60, 0.4);
        this.duckMusic(0.5, 0.9);
        break;
      case 'tick':
        this.tone(now, 0.05, 1050, 1000, 0.1 * v, 'sine', bus, 0.001);
        this.noise(now, 0.015, 4000, 0.08 * v, 'highpass', bus);
        break;
      case 'perk':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(now + i * 0.07, 0.16, f, f, 0.12, 'triangle', bus, 0.004));
        this.bell(now + 0.28, 2093, 0.3, 0.04, bus);
        break;
      case 'power':
        [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(now + i * 0.05, 0.14, f, f, 0.11, 'square', bus, 0.003));
        this.thump(now, 0.12, 180, 80, 0.3);
        this.duckMusic(0.4, 0.5);
        break;
      case 'combo':
        [659, 784, 988].forEach((f, i) => this.tone(now + i * 0.06, 0.1, f, f * 1.01, 0.16, 'sawtooth', bus, 0.003));
        break;
      case 'levelup':
        // Account / shop "big unlock": a triumphant run.
        [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(now + i * 0.08, 0.24, f, f, 0.12, 'triangle', bus, 0.004));
        this.chord(now + 0.4, [72, 76, 79], 0.6, 0.04, bus);
        break;

      // ---- interface
      case 'ui':
        // Menu tap: a soft, dry pop.
        this.tone(now, 0.045, 950, 620, 0.12 * v, 'sine', bus, 0.001);
        this.noise(now, 0.012, 5000, 0.06 * v, 'highpass', bus);
        break;
      case 'buy':
        // Cha-ching.
        this.clack(now, 2200, 0.6, bus);
        this.bell(now + 0.06, 1760, 0.12, 0.08, bus);
        this.bell(now + 0.12, 2637, 0.3, 0.08, bus);
        break;

      // ---- player
      case 'hurt':
        // A body blow and a short grunt (the old one was a buzzer).
        this.thump(now, 0.12, 170, 60, 0.6 * v);
        this.noise(now, 0.08, 900, 0.3 * v, 'lowpass', bus);
        this.growl(now, 0.14, 190, 120, 0.12 * v, bus, [650, 1100]);
        break;
      case 'heart':
        this.thump(now, 0.12, 80, 45, 0.7);
        this.thump(now + 0.16, 0.1, 70, 40, 0.5);
        break;
      case 'reload':
        // Mag out, mag in, slide.
        this.clack(now, 1400, 1.4, bus);
        this.clack(now + 0.13, 2100, 1.8, bus);
        this.thump(now + 0.13, 0.05, 220, 120, 0.2);
        this.noise(now + 0.22, 0.06, 3200, 0.3, 'bandpass', bus, { q: 3, f1: 2000 });
        break;
      case 'empty':
        this.clack(now, 3200, 1.1, bus);
        break;
      case 'dash':
        this.noise(now, 0.18, 600, 0.3 * v, 'bandpass', bus, { f1: 2600, q: 1.2, atk: 0.03 });
        break;
      case 'throw':
        this.noise(now, 0.14, 900, 0.22, 'bandpass', bus, { f1: 2400, atk: 0.02 });
        break;
      case 'heatwarn':
        this.tone(now, 0.07, 1250, 1250, 0.08 * v, 'square', bus);
        break;
      case 'overheat':
        // A hiss of steam, a dying whine, and a hard metallic clank.
        this.noise(now, 0.8, 4200, 0.35 * v, 'highpass', bus, { atk: 0.01 });
        this.tone(now, 0.6, 900, 120, 0.15 * v, 'sawtooth', bus);
        this.clack(now + 0.02, 2400, 1, bus);
        this.thump(now + 0.02, 0.12, 160, 70, 0.4 * v);
        break;
      case 'thud':
        this.thump(now, 0.14, 150, 50, 0.45 * v);
        this.noise(now, 0.08, 900, 0.25 * v, 'lowpass', bus);
        break;

      // ---- explosions & big events
      case 'explode':
        this.noise(now, 0.02, 4000, 0.7 * v, 'highpass', bus);
        this.noise(now, 0.8, 1400, 1.0 * v, 'lowpass', bus, { f1: 160 });
        this.thump(now, 0.55, 110, 28, 0.95 * v);
        this.noise(now + 0.08, 0.9, 300, 0.4 * v, 'lowpass', bus, { atk: 0.05 }); // rumble
        if (v > 0.6) this.duckMusic(0.35, 0.25);
        break;
      case 'nuke':
        this.noise(now, 0.03, 4000, 0.9, 'highpass', bus);
        this.noise(now, 2.4, 900, 1.2, 'lowpass', bus, { f1: 90 });
        this.thump(now, 2, 90, 20, 1);
        this.tone(now, 0.6, 1600, 200, 0.15, 'sawtooth', bus);
        this.duckMusic(0.85, 2);
        break;
      case 'boss':
        // Something huge arrives: sub drop, a dissonant brass swell and a rumble.
        this.thump(now, 1.6, 70, 30, 0.5);
        this.tone(now, 1.5, 120, 72, 0.3, 'sawtooth', bus, 0.2);
        this.tone(now, 1.5, 127, 76, 0.25, 'sawtooth', bus, 0.2);
        this.tone(now, 1.5, 180, 108, 0.18, 'sawtooth', bus, 0.3);
        this.noise(now, 1.6, 250, 0.3, 'lowpass', bus, { atk: 0.3 });
        this.growl(now + 0.2, 1.3, 95, 55, 0.6, bus, [420, 760]);
        this.growl(now + 0.25, 1.2, 142, 80, 0.35, bus, [650, 1150]);
        this.noise(now, 1.2, 900, 0.3, 'bandpass', bus, { atk: 0.4, q: 0.8 });
        this.duckMusic(0.75, 1.6);
        break;
      case 'roar':
        this.growl(now, 1.5, 85, 50, 0.9, bus, [420, 780]);
        this.growl(now, 1.5, 128, 70, 0.55, bus, [600, 1100]);
        this.noise(now, 1.3, 800, 0.6, 'bandpass', bus, { atk: 0.1 });
        this.thump(now, 0.8, 70, 35, 0.4);
        this.duckMusic(0.6, 1.2);
        break;
      case 'wave':
        // War horn: brassy, swelling, with a little vibrato.
        this.horn(now, 110, 0.6, 0.3, bus);
        this.horn(now + 0.35, 82.4, 1.0, 0.3, bus);
        this.thump(now, 0.3, 120, 50, 0.4);
        this.duckMusic(0.5, 1.2);
        break;
      case 'horn':
        this.horn(now, 220, 1.1, 0.22, bus);
        this.horn(now, 277, 1.1, 0.18, bus);
        break;

      // ---- the rest of the cast (zombies, hazards, special guns)
      case 'spit':
        this.noise(now, 0.1, 1200, 0.25 * v, 'bandpass', bus);
        this.tone(now, 0.1, 500, 200, 0.1 * v, 'triangle', bus);
        break;
      case 'pounce':
        this.noise(now, 0.2, 1100, 0.3 * v, 'bandpass', bus);
        this.growl(now, 0.25, 220, 480, 0.15 * v, bus, [700, 1200]);
        break;
      case 'scream':
        this.tone(now, 0.7, 900, 1400, 0.13, 'sawtooth', bus, 0.03);
        this.tone(now, 0.7, 940, 1300, 0.1, 'square', bus, 0.03);
        this.noise(now, 0.6, 3000, 0.18, 'bandpass', bus);
        break;
      case 'raise':
        this.tone(now, 0.9, 110, 220, 0.25, 'triangle', bus, 0.1);
        this.tone(now + 0.1, 0.8, 165, 330, 0.15, 'sine', bus, 0.1);
        break;
      case 'clank':
        this.tone(now, 0.08, 2400, 1900, 0.1 * v, 'square', bus);
        this.bell(now, 1700, 0.1, 0.05 * v, bus);
        this.noise(now, 0.04, 5000, 0.12 * v, 'highpass', bus);
        break;
      case 'tesla':
      case 'zap':
        this.tone(now, 0.12, 1800, 300, 0.12 * v, 'sawtooth', bus);
        this.noise(now, 0.1, 4000, 0.2 * v, 'bandpass', bus);
        this.tone(now, 0.12, 120, 118, 0.06 * v, 'square', bus); // mains hum
        break;
      case 'slam':
        this.noise(now, 0.6, 600, 1.0, 'lowpass', bus, { f1: 120 });
        this.thump(now, 0.5, 80, 25, 0.9);
        this.duckMusic(0.3, 0.3);
        break;
      case 'train':
        this.noise(now, 1.6, 300, 0.9, 'lowpass', bus);
        this.tone(now, 1.4, 60, 45, 0.5, 'sawtooth', bus);
        break;
      case 'fuse':
        this.noise(now, 0.6, 6000, 0.2 * v, 'highpass', bus);
        this.tone(now, 0.5, 1200, 1700, 0.05 * v, 'square', bus);
        break;
      case 'dig':
        this.noise(now, 0.35, 900, 0.5 * v, 'lowpass', bus, { f1: 300 });
        this.thump(now, 0.25, 90, 40, 0.35 * v);
        break;
      case 'blink':
        this.tone(now, 0.35, 700, 180, 0.12 * v, 'sine', bus);
        this.noise(now, 0.3, 2500, 0.12 * v, 'bandpass', bus);
        break;
      case 'scythe':
        this.noise(now, 0.3, 1200, 0.6 * v, 'bandpass', bus, { f1: 3200, atk: 0.04 });
        this.tone(now, 0.25, 400, 90, 0.2 * v, 'sawtooth', bus);
        break;
      case 'acid':
        this.noise(now, 0.14, 700, 0.4 * v, 'lowpass', bus);
        this.tone(now, 0.12, 260, 120, 0.2 * v, 'sine', bus);
        for (let i = 0; i < 3; i++) this.tone(now + 0.05 + i * 0.04, 0.04, rnd(700, 1100), 400, 0.04 * v, 'sine', bus);
        break;
      case 'swarm':
        [0, 0.05, 0.1].forEach((d) => this.noise(now + d, 0.12, 1800, 0.28 * v, 'bandpass', bus));
        this.tone(now, 0.25, 300, 900, 0.08 * v, 'sawtooth', bus);
        break;
      case 'singularity':
        this.thump(now, 0.4, 180, 50, 0.5 * v);
        this.noise(now, 0.2, 900, 0.3 * v, 'lowpass', bus);
        break;
      case 'vortex':
        this.tone(now, 1.4, 90, 400, 0.3 * v, 'sawtooth', bus, 0.1);
        this.tone(now, 1.4, 60, 50, 0.18 * v, 'sine', bus);
        break;
      case 'hiss':
        this.noise(now, 1.1, 5000, 0.18 * v, 'highpass', bus, { atk: 0.05 });
        break;
      case 'vent':
        this.noise(now, 0.9, 1800, 0.7 * v, 'bandpass', bus, { atk: 0.04 });
        this.noise(now, 0.5, 300, 0.5 * v, 'lowpass', bus);
        break;
      case 'web':
        this.noise(now, 0.12, 2600, 0.25 * v, 'bandpass', bus);
        this.tone(now, 0.15, 900, 500, 0.06 * v, 'triangle', bus);
        break;
      case 'mortar':
        this.thump(now, 0.3, 150, 60, 0.5 * v);
        this.noise(now, 0.25, 500, 0.4 * v, 'lowpass', bus);
        break;
      case 'gurgle':
        for (let i = 0; i < 4; i++) this.tone(now + i * 0.08, 0.1, 120 + Math.random() * 80, 60, 0.2 * v, 'sine', bus);
        break;
      case 'sizzle':
        // Skin in acid: a short hiss with a sour edge, clearly not a hit.
        this.noise(now, 0.22, 4200, 0.4 * v, 'bandpass', bus, { atk: 0.02 });
        this.tone(now, 0.16, 520, 300, 0.12 * v, 'triangle', bus);
        break;
      case 'glaive':
        this.tone(now, 0.22, 900, 1400, 0.1 * v, 'triangle', bus);
        this.noise(now, 0.18, 3200, 0.25 * v, 'bandpass', bus, { atk: 0.03 });
        break;
      case 'harpoon':
        this.noise(now, 0.12, 900, 0.55 * v, 'lowpass', bus);
        this.thump(now, 0.12, 160, 60, 0.5 * v);
        this.tone(now, 0.3, 220, 90, 0.18 * v, 'sawtooth', bus);
        this.tone(now + 0.04, 0.35, 1200, 600, 0.05 * v, 'triangle', bus);
        break;
      case 'cluster':
        this.thump(now, 0.15, 170, 70, 0.6 * v);
        this.noise(now, 0.15, 600, 0.45 * v, 'lowpass', bus);
        this.tone(now, 0.2, 320, 160, 0.14 * v, 'square', bus);
        break;
      case 'catch':
        this.tone(now, 0.08, 1500, 1800, 0.08 * v, 'triangle', bus);
        this.clack(now, 2000, 0.3 * v, bus);
        break;
      case 'wind':
        this.noise(now, 3, 700, 0.35 * v, 'bandpass', bus, { atk: 0.8 });
        this.noise(now + 0.8, 2.6, 1400, 0.2 * v, 'bandpass', bus, { atk: 0.6 });
        this.tone(now, 3, 180, 260, 0.04 * v, 'sine', bus, 1);
        break;
      case 'mimic':
        this.tone(now, 0.25, 160, 70, 0.3 * v, 'sawtooth', bus);
        this.noise(now, 0.2, 1200, 0.45 * v, 'bandpass', bus);
        this.growl(now + 0.1, 0.3, 120, 70, 0.2 * v, bus);
        break;
      case 'boulder':
        this.thump(now, 0.45, 110, 40, 0.6 * v);
        this.noise(now, 0.35, 400, 0.6 * v, 'lowpass', bus);
        this.noise(now + 0.03, 0.25, 4000, 0.2 * v, 'highpass', bus);
        break;
      case 'nova':
        this.tone(now, 0.7, 1800, 300, 0.1 * v, 'triangle', bus);
        this.noise(now, 0.6, 5000, 0.35 * v, 'highpass', bus);
        this.thump(now, 0.5, 120, 50, 0.5 * v);
        break;
      case 'roll':
        this.noise(now, 0.6, 250, 0.4 * v, 'lowpass', bus, { atk: 0.1 });
        this.tone(now, 0.6, 70, 110, 0.15 * v, 'sawtooth', bus, 0.1);
        break;
      case 'crack':
        this.noise(now, 0.1, 4500, 0.4 * v, 'highpass', bus);
        this.tone(now, 0.12, 2400, 1600, 0.06 * v, 'triangle', bus);
        break;
      case 'railgun':
        // A sharp electric crack with a deep thump under it.
        this.tone(now, 0.5, 2400, 90, 0.3 * v, 'sawtooth', bus);
        this.noise(now, 0.35, 4200, 0.7 * v, 'bandpass', bus);
        this.thump(now, 0.4, 100, 30, 0.9 * v);
        this.duckMusic(0.3, 0.2);
        break;
      case 'charge':
        this.tone(now, 0.6, 200, 1600, 0.08 * v, 'sawtooth', bus, 0.05);
        this.tone(now, 0.6, 203, 1620, 0.05 * v, 'square', bus, 0.05);
        break;
      case 'plasma':
        this.tone(now, 0.1, 620 + Math.random() * 60, 540, 0.06 * v, 'sawtooth', bus);
        this.tone(now, 0.08, 1240, 900, 0.03 * v, 'sine', bus);
        this.noise(now, 0.07, 3000, 0.08 * v, 'bandpass', bus);
        break;
      case 'mindray':
        this.tone(now, 0.18, 700, 1100, 0.09 * v, 'sine', bus);
        this.tone(now, 0.18, 1050, 1650, 0.05 * v, 'triangle', bus);
        break;
      case 'charm':
        [523, 784, 659, 1046].forEach((f, i) => this.tone(now + i * 0.05, 0.22, f, f * 0.98, 0.08 * v, 'sine', bus));
        break;
      case 'latch':
        this.noise(now, 0.12, 900, 0.4 * v, 'bandpass', bus);
        this.tone(now, 0.18, 1300, 500, 0.1 * v, 'square', bus);
        break;
      case 'psy':
        this.tone(now, 0.9, 140, 600, 0.12 * v, 'sine', bus, 0.1);
        this.tone(now, 0.9, 147, 590, 0.1 * v, 'triangle', bus, 0.1);
        break;
      case 'yank':
        this.tone(now, 0.25, 600, 120, 0.22 * v, 'sawtooth', bus);
        this.noise(now, 0.2, 1500, 0.25 * v, 'bandpass', bus);
        break;
      case 'alarm':
        for (let i = 0; i < 3; i++) this.tone(now + i * 0.22, 0.18, 880, 660, 0.1 * v, 'square', bus);
        break;
      case 'laser':
        this.tone(now, 1.6, 1800, 1500, 0.07 * v, 'sawtooth', bus, 0.05);
        this.tone(now, 1.6, 90, 80, 0.25 * v, 'sawtooth', bus, 0.05);
        this.noise(now, 1.2, 6000, 0.1 * v, 'highpass', bus);
        break;
      case 'powerdown':
        this.tone(now, 1.4, 220, 30, 0.35 * v, 'sawtooth', bus);
        this.tone(now, 1.4, 330, 40, 0.15 * v, 'square', bus);
        break;
      case 'powerup':
        this.tone(now, 0.9, 40, 260, 0.28 * v, 'sawtooth', bus, 0.05);
        this.noise(now + 0.7, 0.1, 3000, 0.2 * v, 'highpass', bus);
        break;
      case 'tendril':
        this.noise(now, 0.3, 500, 0.6 * v, 'lowpass', bus);
        this.tone(now, 0.2, 260, 70, 0.25 * v, 'square', bus);
        break;
      case 'radio':
        this.noise(now, 0.1, 2500, 0.3, 'bandpass', bus, { q: 2 });
        this.tone(now + 0.05, 0.06, 1400, 1400, 0.08, 'square', bus);
        break;
    }
  }

  private horn(t: number, f: number, dur: number, v: number, bus: AudioNode) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f * this.pm;
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.5;
    const vd = ctx.createGain();
    vd.gain.value = f * 0.012;
    vib.connect(vd).connect(o.frequency);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 2;
    lp.frequency.setValueAtTime(250, t);
    lp.frequency.linearRampToValueAtTime(1600, t + dur * 0.35);
    lp.frequency.exponentialRampToValueAtTime(400, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.08);
    g.gain.setValueAtTime(v, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(lp).connect(g).connect(bus);
    this.voice(o, t, dur + 0.03);
    vib.start(t);
    vib.stop(t + dur + 0.03);
  }

  /** Starts a source, stops it later, and counts it against the voice cap while it plays. */
  private voice(src: AudioScheduledSourceNode, t: number, dur: number, offset?: number) {
    this.voices++;
    src.onended = () => this.voices--;
    if (offset !== undefined && src instanceof AudioBufferSourceNode) src.start(t, offset);
    else src.start(t);
    src.stop(t + dur);
  }

  private tone(t: number, dur: number, f0: number, f1: number, vol: number, type: OscillatorType, bus: AudioNode, atk = 0.002) {
    const ctx = this.ctx!;
    const pm = this.inSfx ? this.pm : 1;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0 * pm, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1 * pm), t + dur);
    // A tiny ramp in instead of a hard start: no click artifacts, still snappy.
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(atk, dur * 0.5));
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    // Sub-bass sines in effects go to the punch bus so phones can hear them.
    const dest = this.inSfx && type === 'sine' && f0 < 200 && bus !== this.punch ? this.punch! : bus;
    o.connect(g).connect(dest);
    this.voice(o, t, dur + 0.02);
  }

  private noise(t: number, dur: number, freq: number, vol: number, type: BiquadFilterType, bus: AudioNode, opt: { q?: number; f1?: number; atk?: number } = {}) {
    const ctx = this.ctx!;
    const pm = this.inSfx ? this.pm : 1;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq * pm, t);
    if (opt.f1) f.frequency.exponentialRampToValueAtTime(opt.f1 * pm, t + dur);
    if (opt.q) f.Q.value = opt.q;
    const g = ctx.createGain();
    const atk = opt.atk ?? 0.001;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(atk, dur * 0.8));
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(bus);
    this.voice(s, t, dur + 0.02, Math.random() * 2.5);
  }

  /** Music-side noise hit (no per-play jitter). */
  private noiseBurst(t: number, dur: number, freq: number, vol: number, type: BiquadFilterType, bus: AudioNode) {
    this.noise(t, dur, freq, vol, type, bus);
  }
}
