// The sound effects, and the way from everything that sounds to the speakers. The soundtrack is in music/.
//
// Shots, blasts, voices, gore and metal are recordings (sfx/recorded.ts says what each one is made of). The rest is
// built in here from oscillators and one shared noise buffer, and so is a stand-in for every recording, which plays
// until they have arrived.
//
// Signal flow:
//   per-sound out -> [panner] -> sfx bus ------------------\
//   low thumps    -> punch bus (saturated, so phone speakers  -> glue comp -> makeup -> master -> limiter -> speakers
//                    that can't play sub bass still hear it) /                        /
//   gun weight    -> grit bus (driven hard: the growl and shove of a shot, in the range a phone can play) /
//   send          -> room reverb -----------------------------/                       /
//   music         -> music bus -> filter (menus, slow motion) -> duck (dips under big moments)
//                    (past the glue: gunfire that a phone can't even play used to press the music down)
//
// Every play gets a little random pitch and level so rapid fire never sounds like a stuck sample.
import { Band, bandReady, loadBand } from './music/band';
import { Conductor, type Cue } from './music/conductor';
import type { Speech, Voice } from './radio';
import { babble } from './radioVoice';
import { settings } from './settings';
import { Ambience, floorOf } from './sfx/ambience';
import { kitReady, type Recording, takeOf } from './sfx/kit';
import { RECORDED, RECORDED_LOOPS } from './sfx/recorded';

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
  | 'magout'
  | 'magin'
  | 'cock'
  | 'rack'
  | 'casing'
  | 'mutter'
  | 'step'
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
  | 'howl'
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
  | 'pickup'
  | 'gold'
  | 'goldhit'
  | 'jackpot'
  | 'chute'
  | 'podland'
  | 'unlock'
  | 'podopen'
  | 'relay'
  | 'quake'
  | 'stampede';

/** Sustained sounds the game keeps alive by calling loop() every frame (they fade out when it stops). */
export type LoopKind = 'rotor' | 'spin' | 'flame' | 'frost' | 'rumble';

// Gem pickups climb this ladder while you keep collecting (major pentatonic, semitones).
const GEM_LADDER = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
/** Half steps the short way round: -6 to 5. */
const wrap = (n: number) => ((((n + 6) % 12) + 12) % 12) - 6;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Kinds that always play even when the voice cap is hit (rare, important events). */
const PRIORITY = new Set<SfxKind>(['boss', 'roar', 'hurt', 'heart', 'xplevel', 'evolve', 'pick', 'clear', 'wave', 'nuke', 'overheat', 'heatwarn', 'levelup', 'perk', 'buy', 'ui', 'tick', 'power', 'empty', 'magout', 'magin', 'cock', 'rack', 'gold', 'jackpot', 'podopen', 'relay', 'stampede']);
/** Minimum gap between two plays of the same kind (seconds). */
const GAP: Partial<Record<SfxKind, number>> = {
  hit: 0.03, crit: 0.05, hurt: 0.16, coin: 0.04, gem: 0.028, death: 0.03, clank: 0.05, shatter: 0.04, plasma: 0.045, tendril: 0.06, plate: 0.05, splat: 0.05, explode: 0.04, goldhit: 0.05, casing: 0.09,
};
/** How much random pitch each kind gets (fraction). */
const JITTER: Partial<Record<SfxKind, number>> = {
  hit: 0.14, crit: 0.06, death: 0.12, splat: 0.12, pistol: 0.05, smg: 0.06, rifle: 0.04, minigun: 0.07, shotgun: 0.04, autoshotgun: 0.05, plasma: 0.08, coin: 0.03, plate: 0.08, clank: 0.08, spit: 0.1, explode: 0.06, prism: 0.04,
  ui: 0.04, dash: 0.08, thud: 0.1, hurt: 0.06, gurgle: 0.1, pounce: 0.08, scream: 0.05, tesla: 0.06, zap: 0.08, goldhit: 0.06, relay: 0.08, quake: 0.08, casing: 0.1, mutter: 0.08, roar: 0.04, step: 0.08,
};
/** Reverb send per kind: big things get room, rapid fire stays dry so it doesn't wash out. */
const VERB: Partial<Record<SfxKind, number>> = {
  pistol: 0.18, rifle: 0.14, shotgun: 0.3, autoshotgun: 0.2, sniper: 0.45, rocket: 0.3, launcher: 0.25, explode: 0.45, nuke: 0.7, boss: 0.6, roar: 0.5, railgun: 0.45, cluster: 0.25,
  harpoon: 0.2, crossbow: 0.15, wave: 0.5, xplevel: 0.4, evolve: 0.6, clear: 0.4, perk: 0.3, pick: 0.25, levelup: 0.35, power: 0.3, slam: 0.4, scream: 0.4, howl: 0.7, horn: 0.5, train: 0.3,
  death: 0.08, crit: 0.15, gem: 0.12, scythe: 0.3, nova: 0.4, singularity: 0.3, vortex: 0.4, prism: 0.2, mortar: 0.3, boulder: 0.25, powerdown: 0.4, powerup: 0.4, alarm: 0.3,
  gold: 0.5, goldhit: 0.2, jackpot: 0.5, chute: 0.3, podland: 0.4, podopen: 0.4, relay: 0.6, quake: 0.4, stampede: 0.5,
};
const MASTER = 0.9;
const SFX_LEVEL = 0.56;
const MUSIC_LEVEL = 0.3;
const VOICE_CAP = 90;
/** How fast a shot dies away under the next one (seconds). */
const CHOKE = 0.04;
/** How loud the things are that happen somewhere out there. */
const FAR = 0.16;
/** The music filter wide open, behind a door (a perk or the pause menu in the middle of a fight), and shut for slow motion (Hz). */
const OPEN = 18000;
const BEHIND = 900;
const UNDERWATER = 300;
/** How loud the voices on the radio are: under the guns, over the wind. */
const TALK = 0.2;
/** How far ahead the music is laid out (seconds): long enough for a frame that hangs, short enough to answer at once. */
const AHEAD = 0.2;

export class Sfx {
  private ctx: BaseAudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private punch: GainNode | null = null;
  private verbIn: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicDuck: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private building: Generator<void> | null = null;
  /** What prepare() made, until the first tap puts it to use. */
  private parts: { ctx: BaseAudioContext; noise: AudioBuffer; verb: ConvolverNode } | null = null;
  /** The timer that plays the music. */
  private beat = 0;
  private limiter: DynamicsCompressorNode | null = null;
  private tap: MediaStreamAudioDestinationNode | null = null;
  private last: Partial<Record<SfxKind, number>> = {};
  /** The soundtrack. It joins in when its instruments have arrived. */
  private conductor: Conductor | null = null;
  private cue: Cue = { mood: 'menu', place: 'lot', phase: 0, heat: 0, streak: 0 };
  private slow = false;
  private hushed = false;
  private ambience: Ambience | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private grit: GainNode | null = null;
  /** Counts shots, so an automatic's shots alternate instead of repeating. */
  private shots = 0;
  private loops: Partial<Record<LoopKind, { gain: GainNode; seen: number; taped?: boolean; extra?: (lvl: number, t: number) => void }>> = {};
  /** The shot of every gun that is still ringing: the next one of that gun cuts it short. */
  private ringing: Record<string, { src: AudioBufferSourceNode; gain: AudioParam; end: number }> = {};
  private voices = 0;
  /** Pitch multiplier of the sound being built right now (random per play). */
  private pm = 1;
  private gemStep = 0;
  private gemT = -1;
  muted = false;
  /** Zombie deaths sound like crunching bugs when the Swarm look is on. */
  bugs = false;
  /** What the soldier walks on. */
  floor = floorOf('');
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
    while (this.prepare(offline));
    if (!this.ctx) this.wire();
    if (!this.ctx || offline) return;
    const first = !this.beat;
    if (first) this.beat = window.setInterval(() => this.schedule(), 25);
    if (first || this.ctx.state !== 'running') void (this.ctx as AudioContext).resume().catch(() => {});
  }

  /**
   * One step closer to sound; false when nothing is left to do. All steps together take longer than a few frames,
   * so they are done in quiet moments: the tap that starts a run must not hang. Nothing plays before unlock().
   */
  prepare(offline?: BaseAudioContext): boolean {
    if (this.ctx || this.parts) return false;
    this.building ??= this.assemble(offline);
    try {
      if (!this.building.next().done) return true;
    } catch {
      /* no sound on this device */
    }
    this.building = null;
    return false;
  }

  private *assemble(offline?: BaseAudioContext): Generator<void> {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = offline ?? new Ctx();
    if (!offline) void (ctx as AudioContext).suspend();
    yield;
    const len = ctx.sampleRate * 3;
    const noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    yield;
    const room = Sfx.room(ctx, 1.1);
    yield;
    // A small room so shots and booms have a tail instead of stopping dead.
    const verb = ctx.createConvolver();
    verb.buffer = room;
    this.parts = { ctx, noise, verb };
  }

  /** Everything between a sound and the speaker. */
  private wire() {
    if (!this.parts) return;
    const { ctx, noise, verb } = this.parts;
    this.parts = null;
    this.ctx = ctx;
    this.noiseBuf = noise;
    // Glue compressor for the effects, then makeup gain into a hard-ish limiter: loud on phone speakers, never clips.
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -20;
    glue.knee.value = 8;
    glue.ratio.value = 3.5;
    glue.attack.value = 0.004;
    glue.release.value = 0.18;
    const makeup = ctx.createGain();
    makeup.gain.value = 1.17;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3.5;
    lim.knee.value = 0;
    lim.ratio.value = 20;
    lim.attack.value = 0.001;
    lim.release.value = 0.09;
    this.limiter = lim;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : MASTER;
    this.master.connect(lim).connect(ctx.destination);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = SFX_LEVEL * this.sfxVol;
    this.sfxBus.connect(glue).connect(makeup).connect(this.master);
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
    this.grit = this.drive(5, 3800, 0.62, this.sfxBus);
    const verbOut = ctx.createGain();
    verbOut.gain.value = 0.55;
    this.verbIn = ctx.createGain();
    const verbHp = ctx.createBiquadFilter();
    verbHp.type = 'highpass';
    verbHp.frequency.value = 220;
    this.verbIn.connect(verbHp).connect(verb).connect(verbOut).connect(this.sfxBus);
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.musicLevel();
    this.musicDuck = ctx.createGain();
    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = OPEN;
    this.musicBus.connect(this.musicFilter).connect(this.musicDuck).connect(this.master);
    this.ambience = new Ambience(ctx, this.sfxBus, noise, (name, v, pan) => {
      if (!kitReady() || this.muted) return;
      this.pm = rnd(0.93, 1.07);
      this.tape(name, ctx.currentTime, v * FAR, this.out(pan, 0.2));
    });
    this.strikeUp();
  }

  /** An overdriven input: anything sent in comes out dense and loud, without the fizz on top. */
  private drive(amount: number, top: number, level: number, to: AudioNode) {
    const ctx = this.ctx!;
    const input = ctx.createGain();
    const sat = ctx.createWaveShaper();
    sat.curve = Sfx.curve(amount);
    sat.oversample = '2x';
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = top;
    const out = ctx.createGain();
    out.gain.value = level;
    input.connect(sat).connect(lp).connect(out).connect(to);
    return input;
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
    this.musicBus?.gain.setTargetAtTime(this.musicLevel(), t, 0.05);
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
  duckMusic(depth: number, hold: number) {
    const g = this.musicDuck?.gain;
    if (!g || !this.ctx) return;
    const t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(1 - depth, t, 0.02);
    g.setTargetAtTime(1, t + hold, 0.35);
  }

  /** Slow motion: the music sinks under water and drags, then comes back up. */
  slowMotion(on: boolean) {
    if (on === this.slow) return;
    this.slow = on;
    this.conductor?.setSlow(on);
    this.veil(on ? 0.05 : 0.18);
  }

  /** The fight stands still behind a menu: its song plays on, as if through a door. */
  hush(on: boolean) {
    if (on === this.hushed) return;
    this.hushed = on;
    this.veil(on ? 0.08 : 0.12);
  }

  private veil(fade: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicFilter?.frequency.setTargetAtTime(this.slow ? UNDERWATER : this.hushed ? BEHIND : OPEN, t, fade);
    this.musicBus?.gain.setTargetAtTime(this.musicLevel(), t, fade);
  }

  private musicLevel() {
    return MUSIC_LEVEL * this.musicVol * (this.hushed ? 0.7 : 1);
  }

  /** Fetches the instruments of the soundtrack (1 MB); until they are here the game plays without music. */
  async loadMusic() {
    const ok = await loadBand();
    if (ok) this.strikeUp();
    return ok;
  }

  private strikeUp() {
    if (!this.ctx || !this.musicBus || this.conductor || !bandReady()) return;
    this.conductor = new Conductor(this.ctx, new Band(this.ctx, this.musicBus));
    this.conductor.follow(this.cue);
  }

  /** What the music should go with from now on. */
  setMusic(cue: Cue) {
    this.cue = cue;
    this.conductor?.follow(cue);
  }

  /** The place whose wind, machines and crickets are heard ('' = none), and how hard a storm blows there (0..1). */
  setPlace(place: string, storm = 0) {
    this.floor = floorOf(place);
    this.ambience?.be(place, storm);
  }

  /** Nobody is looking: not a sound until they are back. */
  sleep(on: boolean) {
    if (!this.beat) return;
    const ctx = this.ctx as AudioContext;
    void (on ? ctx.suspend() : ctx.resume()).catch(() => {});
  }

  /**
   * To be called on every touch. A phone call, Siri or a locked screen cuts the sound of an iPhone off for good
   * ("interrupted"), and only a touch may bring it back.
   */
  wake() {
    if (!this.beat || document.hidden) return;
    const ctx = this.ctx as AudioContext;
    if (ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => {});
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
    this.ambience?.tick();
    this.conductor?.play(now + AHEAD);
  }

  /** From the key a jingle is written in to one that suits the song playing: the major that shares its notes. */
  private lift(from: number) {
    return this.conductor ? wrap(this.conductor.key + 3 - from) : 0;
  }

  /**
   * Keeps a sustained sound going at `level` (0..1). Call it every frame while the sound should play;
   * it fades out by itself a moment after the calls stop.
   */
  loop(kind: LoopKind, level: number) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    let l = this.loops[kind];
    const tape = kitReady() ? RECORDED_LOOPS[kind] : undefined;
    if (!l || (tape && !l.taped)) {
      if (level <= 0.01) return;
      l?.gain.gain.setTargetAtTime(0, now, 0.08); // the recording has arrived: its stand-in is done
      l = this.loops[kind] = tape ? this.tapeLoop(...tape) : this.makeLoop(kind);
    }
    l.seen = now;
    const v = Math.max(0, Math.min(1, level));
    l.gain.gain.setTargetAtTime(v, now, 0.06);
    l.extra?.(v, now);
  }

  private tapeLoop(name: Recording, level: number) {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const even = ctx.createGain();
    const { buf, start, length, level: own } = takeOf(name);
    even.gain.value = level * own;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = start;
    src.loopEnd = start + length;
    src.connect(even).connect(gain).connect(this.sfxBus!);
    src.start(ctx.currentTime, start + Math.random() * length);
    return { gain, seen: ctx.currentTime, taped: true, extra: undefined };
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
    if (kind === 'rumble') {
      // A hundred claws on concrete: gravel that gallops, over a floor that shakes.
      const gallop = ctx.createGain();
      gallop.gain.value = 0.55;
      for (const [rate, much] of [[11.3, 0.3], [7.1, 0.2]]) {
        const lfo = ctx.createOscillator();
        lfo.type = 'triangle';
        lfo.frequency.value = rate;
        const depth = ctx.createGain();
        depth.gain.value = much;
        lfo.connect(depth).connect(gallop.gain);
        lfo.start();
      }
      const low = ctx.createGain();
      low.gain.value = 1.3;
      src().connect(filt('lowpass', 480, 0.8)).connect(low).connect(gallop);
      const claws = ctx.createGain();
      claws.gain.value = 0.3;
      src().connect(filt('bandpass', 1500, 0.9)).connect(claws).connect(gallop);
      gallop.connect(gain);
      const floor = ctx.createOscillator();
      floor.frequency.value = 46;
      const fg = ctx.createGain();
      fg.gain.value = 0.4;
      floor.connect(fg).connect(gain);
      floor.start();
    } else if (kind === 'rotor') {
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
   * off to one side of the screen. `wait`: seconds until it sounds. `pitch`: lower is bigger.
   */
  play(kind: SfxKind, volume = 1, pan = 0, wait = 0, pitch = 1) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || this.muted || volume <= 0) return;
    const now = ctx.currentTime + wait;
    // Rate-limit so 40 zombies dying at once doesn't turn to mush.
    if (now - (this.last[kind] ?? -1) < (GAP[kind] ?? 0.015)) return;
    if (this.voices > VOICE_CAP && !PRIORITY.has(kind)) return;
    this.last[kind] = now;
    const j = JITTER[kind] ?? 0.02;
    this.pm = pitch * (1 + rnd(-j, j));
    const v = volume * rnd(0.9, 1.05);
    const bus = this.out(pan, VERB[kind] ?? 0.05);
    const recipe = kitReady() ? RECORDED[kind] : undefined;
    if (recipe) recipe(this, now, v, bus);
    else this.build(kind, now, v, bus);
  }

  private talking: (() => void) | null = null;
  /** Somebody talks on the radio (radio.ts): whoever spoke before is cut off. Nobody: silence. */
  say(who: Voice | null, said?: Speech, volume = 1) {
    this.talking?.();
    this.talking = null;
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuf || this.muted || !who || !said?.sounds.length) return;
    this.play('radio', volume);
    if (!settings.voices) return;
    this.talking = babble(ctx, this.noiseBuf, this.out(0, 0), who, said, ctx.currentTime, TALK * volume);
  }

  /** Plays a take of a recording. With `choke`, whatever still rings under that name makes way for it. */
  tape(name: Recording, t: number, v: number, bus: AudioNode, o: { speed?: number; choke?: string } = {}) {
    const ctx = this.ctx!;
    const { buf, start, length, level } = takeOf(name);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const speed = (o.speed ?? 1) * this.pm;
    src.playbackRate.value = speed;
    const g = ctx.createGain();
    g.gain.value = v * level;
    src.connect(g).connect(bus);
    const end = t + length / speed;
    this.voice(src, t, length / speed, start);
    if (!o.choke) return;
    const old = this.ringing[o.choke];
    const gone = t + CHOKE * 6;
    if (old && old.end > gone) old.src.stop(gone);
    if (old && old.end > t) old.gain.setTargetAtTime(0, t, CHOKE);
    this.ringing[o.choke] = { src, gain: g.gain, end };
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

  // ------------------------------------------------------------------ building blocks (sfx/recorded.ts uses some too)

  /**
   * A gunshot: crack (the edge of it), body (the bang), weight (a driven growl around `low` Hz, which is what
   * makes one gun feel bigger than another), punch (felt), tail (the room) and echo (off the buildings).
   */
  private gun(t: number, v: number, bus: AudioNode, o: { crack: number; body: number; bodyDur: number; low: number; weight: number; lowDur: number; punch: number; punchDur: number; tail: number; tailDur: number; echo?: number }) {
    // Every other shot sits a touch lower, so automatics hammer instead of buzzing.
    const low = o.low * (this.shots++ % 2 ? 0.93 : 1);
    this.noise(t, 0.012, 5200, 0.55 * o.crack * v, 'highpass', bus);
    this.noise(t, o.bodyDur, o.body, 0.85 * v, 'bandpass', bus, { q: 0.9, f1: o.body * 0.4 });
    this.weight(t, o.lowDur, low, o.weight * v);
    this.thump(t, o.punchDur, 150, 45, o.punch * v);
    this.noise(t + 0.01, o.tailDur, 1100, o.tail * v, 'lowpass', bus, { f1: 300, atk: 0.01 });
    if (o.echo) {
      this.noise(t + 0.15, 0.22, 1300, 0.3 * o.echo * v, 'lowpass', bus, { f1: 350, atk: 0.02 });
      this.noise(t + 0.33, 0.35, 800, 0.17 * o.echo * v, 'lowpass', bus, { f1: 220, atk: 0.04 });
    }
  }

  /** The shove of a shot: a falling growl and a burst of low noise, driven until it is solid. */
  weight(t: number, dur: number, low: number, v: number) {
    this.tone(t, dur, low * 2.6, low * 0.8, 0.5 * v, 'sawtooth', this.grit!);
    this.noise(t, dur * 1.2, low * 7, 0.7 * v, 'lowpass', this.grit!, { f1: low * 1.5 });
  }

  /** A low hit that phone speakers can still play (routed through the saturated punch bus). */
  thump(t: number, dur: number, f0: number, f1: number, vol: number) {
    this.tone(t, dur, f0, f1, vol, 'sine', this.punch!);
  }

  /** A short metal-on-metal click (mag, bolt, pump). */
  private clack(t: number, f: number, v: number, bus: AudioNode) {
    this.noise(t, 0.025, f, 0.4 * v, 'bandpass', bus, { q: 4 });
    this.tone(t, 0.03, f * 0.7, f * 0.5, 0.08 * v, 'square', bus);
  }

  /** A bell-like ping (two inharmonic partials), for gems and pickups. */
  bell(t: number, f: number, dur: number, v: number, bus: AudioNode) {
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

  /** The synthesized version of a sound. */
  build(kind: SfxKind, now: number, v: number, bus: AudioNode) {
    switch (kind) {
      // ---- guns
      case 'pistol':
        this.gun(now, v, bus, { crack: 1, body: 1500, bodyDur: 0.07, low: 175, weight: 0.5, lowDur: 0.09, punch: 0.6, punchDur: 0.1, tail: 0.16, tailDur: 0.26, echo: 0.35 });
        this.clack(now + 0.07, 2600, 0.3 * v, bus); // the slide
        break;
      case 'smg':
        this.gun(now, v * 0.8, bus, { crack: 0.9, body: 2100, bodyDur: 0.04, low: 235, weight: 0.32, lowDur: 0.045, punch: 0.35, punchDur: 0.05, tail: 0.06, tailDur: 0.09 });
        this.clack(now + 0.03, 3400, 0.22 * v, bus);
        break;
      case 'minigun':
        this.gun(now, v * 0.7, bus, { crack: 0.9, body: 1700, bodyDur: 0.04, low: 125, weight: 0.5, lowDur: 0.05, punch: 0.42, punchDur: 0.05, tail: 0.06, tailDur: 0.08 });
        break;
      case 'rifle':
        this.gun(now, v, bus, { crack: 1.3, body: 1250, bodyDur: 0.07, low: 140, weight: 0.62, lowDur: 0.085, punch: 0.65, punchDur: 0.08, tail: 0.15, tailDur: 0.22, echo: 0.3 });
        break;
      case 'shotgun':
        this.gun(now, v * 1.1, bus, { crack: 1.2, body: 800, bodyDur: 0.17, low: 78, weight: 1.2, lowDur: 0.24, punch: 1.1, punchDur: 0.28, tail: 0.4, tailDur: 0.6, echo: 0.9 });
        this.noise(now, 0.12, 2400, 0.35 * v, 'bandpass', bus, { q: 0.6 }); // pellet spray
        this.duckMusic(0.25, 0.12);
        break;
      case 'autoshotgun':
        this.gun(now, v, bus, { crack: 1.1, body: 950, bodyDur: 0.12, low: 95, weight: 0.95, lowDur: 0.15, punch: 0.9, punchDur: 0.16, tail: 0.24, tailDur: 0.32, echo: 0.35 });
        this.noise(now, 0.08, 2600, 0.25 * v, 'bandpass', bus, { q: 0.6 });
        this.clack(now + 0.09, 1700, 0.5 * v, bus);
        break;
      case 'sniper':
        this.noise(now, 0.02, 6000, 0.9 * v, 'highpass', bus);
        this.gun(now, v * 1.2, bus, { crack: 1.5, body: 1000, bodyDur: 0.14, low: 66, weight: 1.3, lowDur: 0.32, punch: 1.1, punchDur: 0.35, tail: 0.45, tailDur: 1, echo: 1.3 });
        this.duckMusic(0.4, 0.2);
        break;
      case 'prism':
        this.weight(now, 0.06, 210, 0.22 * v);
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
        this.weight(now, 0.3, 80, 0.8 * v);
        this.thump(now, 0.18, 120, 50, 0.7 * v);
        this.noise(now, 0.5, 700, 0.6 * v, 'bandpass', bus, { f1: 2400, q: 0.7, atk: 0.02 });
        this.tone(now, 0.35, 300, 90, 0.18 * v, 'sawtooth', bus);
        break;
      case 'launcher':
        this.weight(now, 0.12, 105, 0.7 * v);
        // Thoonk.
        this.thump(now, 0.14, 170, 70, 0.8 * v);
        this.noise(now, 0.12, 600, 0.5 * v, 'lowpass', bus);
        this.tone(now, 0.08, 420, 260, 0.08 * v, 'square', bus);
        break;
      case 'crossbow':
        this.weight(now, 0.05, 150, 0.35 * v);
        this.noise(now, 0.06, 1400, 0.4 * v, 'bandpass', bus, { q: 2 });
        this.tone(now, 0.18, 330, 300, 0.12 * v, 'triangle', bus); // string twang
        this.tone(now, 0.1, 520, 140, 0.12 * v, 'triangle', bus);
        this.thump(now, 0.06, 160, 80, 0.3 * v);
        break;
      case 'ripper':
        this.weight(now, 0.09, 130, 0.45 * v);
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
        this.bell(now, midi(81 + n + this.lift(9)), 0.12, 0.09 * Math.min(1, v), bus);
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
        const up = this.lift(0);
        [72, 76, 79, 84].forEach((n, i) => this.tone(now + 0.12 + i * 0.055, 0.16, midi(n + up), midi(n + up), 0.11, 'square', bus, 0.003));
        this.chord(now + 0.34, [72 + up, 76 + up, 79 + up, 84 + up], 0.9, 0.06, bus);
        this.bell(now + 0.34, midi(96 + up), 0.5, 0.05, bus);
        this.thump(now + 0.34, 0.18, 180, 80, 0.35);
        this.duckMusic(0.55, 0.8);
        break;
      }
      case 'pick': {
        // Perk chosen: a confident two-note confirm and a swish.
        const up = this.lift(0);
        this.noise(now, 0.18, 1200, 0.3, 'bandpass', bus, { f1: 4000, q: 1 });
        this.tone(now, 0.1, midi(79 + up), midi(79 + up), 0.18, 'triangle', bus);
        this.tone(now + 0.07, 0.28, midi(84 + up), midi(84 + up), 0.2, 'triangle', bus);
        this.tone(now + 0.07, 0.28, midi(91 + up), midi(91 + up), 0.05, 'sine', bus);
        this.thump(now + 0.07, 0.1, 160, 80, 0.25);
        break;
      }
      case 'evolve': {
        // A weapon evolves: a rising swell, a boom, and a big shimmering chord.
        this.noise(now, 0.6, 300, 0.35, 'bandpass', bus, { f1: 6000, q: 1.5, atk: 0.55 });
        this.tone(now, 0.6, 110, 440, 0.08, 'sawtooth', bus, 0.5);
        const hit = now + 0.6;
        this.thump(hit, 0.6, 120, 35, 1);
        this.noise(hit, 0.5, 900, 0.45, 'lowpass', bus, { f1: 200 });
        const up = this.lift(4);
        this.chord(hit, [52, 59, 64, 68, 71, 76].map((n) => n + up), 1.6, 0.045, bus, 'sawtooth');
        this.chord(hit, [76, 83, 88].map((n) => n + up), 1.8, 0.04, bus, 'triangle');
        [88, 92, 95, 100].forEach((n, i) => this.bell(hit + 0.1 + i * 0.08, midi(n + up), 0.5, 0.035, bus));
        this.duckMusic(0.8, 2);
        break;
      }
      case 'clear': {
        // Wave cleared: a short brassy fanfare.
        const up = this.lift(0);
        [67, 72, 76].forEach((n, i) => this.tone(now + i * 0.09, 0.14, midi(n + up), midi(n + up), 0.08, 'sawtooth', bus, 0.01));
        this.chord(now + 0.27, [67, 72, 76, 79].map((n) => n + up), 0.8, 0.045, bus, 'sawtooth');
        this.thump(now + 0.27, 0.2, 160, 60, 0.4);
        this.duckMusic(0.5, 0.9);
        break;
      }
      case 'tick':
        this.tone(now, 0.05, 1050, 1000, 0.1 * v, 'sine', bus, 0.001);
        this.noise(now, 0.015, 4000, 0.08 * v, 'highpass', bus);
        break;
      case 'perk':
        [72, 76, 79, 84].map((n) => midi(n + this.lift(0))).forEach((f, i) => this.tone(now + i * 0.07, 0.16, f, f, 0.12, 'triangle', bus, 0.004));
        this.bell(now + 0.28, midi(96 + this.lift(0)), 0.3, 0.04, bus);
        break;
      case 'power':
        [67, 72, 76, 79, 84, 88].map((n) => midi(n + this.lift(0))).forEach((f, i) => this.tone(now + i * 0.05, 0.14, f, f, 0.11, 'square', bus, 0.003));
        this.thump(now, 0.12, 180, 80, 0.3);
        this.duckMusic(0.4, 0.5);
        break;
      case 'combo':
        [76, 79, 83].map((n) => midi(n + this.lift(7))).forEach((f, i) => this.tone(now + i * 0.06, 0.1, f, f * 1.01, 0.16, 'sawtooth', bus, 0.003));
        break;
      case 'levelup':
        // Account / shop "big unlock": a triumphant run.
        [72, 76, 79, 84, 88].map((n) => midi(n + this.lift(0))).forEach((f, i) => this.tone(now + i * 0.08, 0.24, f, f, 0.12, 'triangle', bus, 0.004));
        this.chord(now + 0.4, [72, 76, 79].map((n) => n + this.lift(0)), 0.6, 0.04, bus);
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
      case 'magout':
        this.clack(now, 1400, 1.4 * v, bus);
        break;
      case 'magin':
        this.clack(now + 0.12, 2100, 1.8 * v, bus);
        this.thump(now + 0.12, 0.05, 220, 120, 0.2 * v);
        break;
      case 'cock':
        this.clack(now + 0.12, 1500, 0.9 * v, bus);
        this.weight(now + 0.27, 0.04, 170, 0.2 * v);
        this.clack(now + 0.27, 1100, v, bus);
        break;
      case 'rack':
        this.clack(now, 1500, 1.1 * v, bus);
        this.weight(now, 0.03, 210, 0.16 * v);
        this.clack(now + 0.12, 1200, 1.2 * v, bus);
        this.weight(now + 0.13, 0.04, 160, 0.22 * v);
        break;
      case 'casing':
        [0, 0.08, 0.13].forEach((d, i) => this.bell(now + d, 3200, 0.05, (0.06 - i * 0.018) * v, bus));
        break;
      case 'step':
        this.noise(now, 0.05, 700, 0.12 * v, 'lowpass', bus);
        break;
      case 'mutter':
        this.growl(now, rnd(0.3, 0.5), rnd(110, 160), rnd(70, 90), 0.2 * v, bus, this.bugs ? [900, 1700] : [500, 900]);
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
        this.weight(now, 0.5, 58, 0.9 * v);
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
      case 'wave': {
        // War horn: brassy, swelling, with a little vibrato. Its last note is the key of the song.
        const key = this.conductor ? wrap(this.conductor.key - 4) : 0;
        this.horn(now, midi(45 + key), 0.6, 0.3, bus);
        this.horn(now + 0.35, midi(40 + key), 1.0, 0.3, bus);
        this.thump(now, 0.3, 120, 50, 0.4);
        this.duckMusic(0.5, 1.2);
        break;
      }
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
      case 'howl':
        // Two of them, the second a little higher and further away.
        for (const [at, f, k] of [[0, 1, 1], [0.32, 1.19, 0.6]]) {
          this.growl(now + at, 0.34, 250 * f, 470 * f, 0.2 * k * v, bus, [420, 850]);
          this.growl(now + at + 0.26, 1.15, 480 * f, 390 * f, 0.26 * k * v, bus, [460, 900]);
          this.tone(now + at + 0.2, 1.1, 484 * f, 392 * f, 0.09 * k * v, 'triangle', bus, 0.12);
        }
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
        this.weight(now, 0.09, 115, 0.28 * v);
      // falls through
      case 'zap':
        this.tone(now, 0.12, 1800, 300, 0.12 * v, 'sawtooth', bus);
        this.noise(now, 0.1, 4000, 0.2 * v, 'bandpass', bus);
        this.tone(now, 0.12, 120, 118, 0.06 * v, 'square', bus); // mains hum
        break;
      case 'slam':
        this.weight(now, 0.4, 52, 0.9);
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
        this.weight(now, 0.1, 120, 0.35 * v);
        this.noise(now, 0.14, 700, 0.4 * v, 'lowpass', bus);
        this.tone(now, 0.12, 260, 120, 0.2 * v, 'sine', bus);
        for (let i = 0; i < 3; i++) this.tone(now + 0.05 + i * 0.04, 0.04, rnd(700, 1100), 400, 0.04 * v, 'sine', bus);
        break;
      case 'swarm':
        this.weight(now, 0.16, 120, 0.45 * v);
        [0, 0.05, 0.1].forEach((d) => this.noise(now + d, 0.12, 1800, 0.28 * v, 'bandpass', bus));
        this.tone(now, 0.25, 300, 900, 0.08 * v, 'sawtooth', bus);
        break;
      case 'singularity':
        this.weight(now, 0.35, 62, 0.7 * v);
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
        this.weight(now, 0.08, 150, 0.2 * v);
        this.tone(now, 0.22, 900, 1400, 0.1 * v, 'triangle', bus);
        this.noise(now, 0.18, 3200, 0.25 * v, 'bandpass', bus, { atk: 0.03 });
        break;
      case 'harpoon':
        this.weight(now, 0.16, 100, 0.8 * v);
        this.noise(now, 0.12, 900, 0.55 * v, 'lowpass', bus);
        this.thump(now, 0.12, 160, 60, 0.5 * v);
        this.tone(now, 0.3, 220, 90, 0.18 * v, 'sawtooth', bus);
        this.tone(now + 0.04, 0.35, 1200, 600, 0.05 * v, 'triangle', bus);
        break;
      case 'cluster':
        this.weight(now, 0.18, 90, 0.8 * v);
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
        this.weight(now, 0.4, 70, 1.1 * v);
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
        this.weight(now, 0.05, 180, 0.12 * v);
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
      // ---- wave events
      case 'gold':
        // Something shiny just walked in: a glittering run up.
        [83, 88, 92, 95, 100].forEach((n, i) => this.bell(now + i * 0.07, midi(n + this.lift(4)), 0.5, 0.09 * v, bus));
        this.noise(now, 0.6, 7000, 0.08 * v, 'highpass', bus, { atk: 0.3 });
        this.duckMusic(0.4, 0.7);
        break;
      case 'goldhit':
        this.bell(now, 2349, 0.16, 0.12 * v, bus);
        this.bell(now + 0.035, 3136, 0.2, 0.09 * v, bus);
        this.tone(now, 0.05, 1500, 900, 0.1 * v, 'square', bus);
        break;
      case 'jackpot': {
        // It bursts: a boom, coins raining down a scale and a chord that rings.
        this.thump(now, 0.35, 150, 50, 0.7 * v);
        this.noise(now, 0.25, 2500, 0.4 * v, 'bandpass', bus, { f1: 700 });
        const up = this.lift(4);
        [76, 80, 83, 88, 92, 95, 100, 104].forEach((n, i) => this.bell(now + 0.05 + i * 0.05, midi(n + up), 0.35, 0.09 * v, bus));
        for (let i = 0; i < 12; i++) this.bell(now + 0.45 + i * 0.055 + rnd(0, 0.03), rnd(2200, 4200), 0.1, 0.05 * v, bus);
        this.chord(now + 0.45, [76, 80, 83, 88].map((n) => n + up), 1.1, 0.07 * v, bus);
        this.duckMusic(0.6, 1.1);
        break;
      }
      case 'chute':
        // Cloth snaps open and flutters.
        this.noise(now, 0.09, 900, 0.9 * v, 'bandpass', bus, { q: 0.7 });
        this.thump(now, 0.16, 140, 60, 0.4 * v);
        for (let i = 0; i < 5; i++) this.noise(now + 0.14 + i * 0.09, 0.07, 700, (0.3 - i * 0.045) * v, 'bandpass', bus, { q: 0.8 });
        break;
      case 'podland':
        this.weight(now, 0.35, 58, 0.8 * v);
        this.noise(now, 0.45, 800, 0.9 * v, 'lowpass', bus, { f1: 160 });
        this.thump(now, 0.4, 100, 30, 0.8 * v);
        this.bell(now + 0.02, 620, 0.22, 0.12 * v, bus);
        this.tone(now + 0.02, 0.14, 1450, 1100, 0.07 * v, 'square', bus);
        this.duckMusic(0.35, 0.4);
        break;
      case 'unlock':
        this.tone(now, 0.05, 1250, 1250, 0.12 * v, 'square', bus);
        this.noise(now, 0.025, 4200, 0.2 * v, 'highpass', bus);
        break;
      case 'podopen':
        // Bolts let go, air hisses out and the lid runs up.
        [0, 0.07, 0.14].forEach((d) => this.noise(now + d, 0.03, 3000, 0.4 * v, 'bandpass', bus, { q: 1.5 }));
        this.thump(now + 0.16, 0.2, 130, 60, 0.6 * v);
        this.noise(now + 0.16, 0.7, 5200, 0.3 * v, 'bandpass', bus, { f1: 1400, q: 0.8 });
        this.tone(now + 0.18, 0.4, 180, 420, 0.08 * v, 'sawtooth', bus, 0.05);
        this.chord(now + 0.5, [71, 76, 80, 83].map((n) => n + this.lift(4)), 0.7, 0.07 * v, bus);
        this.duckMusic(0.45, 0.8);
        break;
      case 'relay':
        // A big switch falls over somewhere behind a wall.
        this.weight(now, 0.16, 85, 0.6 * v);
        this.noise(now, 0.05, 1600, 0.7 * v, 'bandpass', bus, { q: 1.2 });
        this.tone(now + 0.02, 0.22, 100, 98, 0.12 * v, 'square', bus);
        this.noise(now + 0.05, 0.2, 5200, 0.09 * v, 'highpass', bus);
        break;
      case 'quake':
        this.noise(now, 1.1, 620, 0.9 * v, 'lowpass', bus, { f1: 260, atk: 0.35 });
        this.growl(now + 0.1, 1, 60, 90, 0.4 * v, bus, [380, 700]);
        for (let i = 0; i < 6; i++) this.noise(now + 0.1 + i * 0.15 + rnd(0, 0.05), 0.06, rnd(900, 1900), 0.3 * v, 'bandpass', bus, { q: 1 });
        this.thump(now, 1, 60, 34, 0.5 * v);
        break;
      case 'stampede':
        this.horn(now, 146.8, 0.9, 0.26 * v, bus);
        this.horn(now + 0.04, 155.6, 0.9, 0.2 * v, bus);
        this.growl(now + 0.15, 1.1, 120, 190, 0.5 * v, bus, [600, 1200]);
        this.noise(now, 1.2, 500, 0.6 * v, 'lowpass', bus, { atk: 0.3 });
        this.duckMusic(0.55, 1.2);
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

  tone(t: number, dur: number, f0: number, f1: number, vol: number, type: OscillatorType, bus: AudioNode, atk = 0.002) {
    const ctx = this.ctx!;
    const pm = this.pm;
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
    const dest = type === 'sine' && f0 < 200 && bus !== this.punch ? this.punch! : bus;
    o.connect(g).connect(dest);
    this.voice(o, t, dur + 0.02);
  }

  noise(t: number, dur: number, freq: number, vol: number, type: BiquadFilterType, bus: AudioNode, opt: { q?: number; f1?: number; atk?: number } = {}) {
    const ctx = this.ctx!;
    const pm = this.pm;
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
}
