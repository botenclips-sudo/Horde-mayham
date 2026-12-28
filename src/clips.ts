// Replay clips: the game (plus its sound) is recorded all the time, so whenever something big happens the
// recording already holds what led up to it. Grabbing a clip stops the recorder, keeps its video and starts a new one.
// It films a small copy of the picture: encoding video costs a phone far more than drawing it. For the same reason
// there is a second recorder only for the few seconds in which it takes over from the first.

export interface Clip {
  label: string;
  blob: Blob;
  ext: string;
  url: string;
}

const FILM = 540; // pixels on the short side of a clip, however sharp the game itself is drawn
const FPS = 30;
/** Seconds a clip shows at least. */
const SHORT = 5;
/** From this age on, in seconds, a recording starts over as soon as nothing is going on. */
const STALE = 9;
/** The longest a clip gets, in seconds. */
const LONG = 22;
/** Most phones have a chip for the first two. VP8 is worse than VP9, but takes a processor half the work. */
const TYPES: [string, string][] = [
  ['video/mp4;codecs=avc1', 'mp4'],
  ['video/mp4', 'mp4'],
  ['video/webm;codecs=vp8', 'webm'],
  ['video/webm;codecs=vp9', 'webm'],
  ['video/webm', 'webm'],
];
const KEY = 'horde-clips';
/** How many runs in a row lagged so much that filming had to stop. */
const LAG_KEY = 'horde-clips-lag';
/** After so many it isn't tried again, unless the player turns clips on by hand. */
const ENOUGH = 3;

interface Slot {
  rec: MediaRecorder;
  /** Seconds of play in it. */
  age: number;
  chunks: Blob[];
  want: string | null;
}

const stored = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage unavailable
  }
};
const store = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
};
const halt = (rec: MediaRecorder) => {
  try {
    if (rec.state !== 'inactive') rec.stop();
  } catch {
    /* already stopped */
  }
};

export class ClipRecorder {
  clips: Clip[] = [];
  private stream: MediaStream | null = null;
  /** The one that records, and while they change over, the next one behind it. */
  private slots: Slot[] = [];
  private type: [string, string] | null = null;
  private timer = 0;
  private ending = false;
  private paused = false;
  private pending = false;
  private lastMark = 0;
  private film = document.createElement('canvas');
  private lens = this.film.getContext('2d', { alpha: false })!;
  private shot = 0;
  enabled: boolean;
  onClip: ((c: Clip) => void) | null = null;

  constructor(
    private game: HTMLCanvasElement,
    private audio: () => MediaStream | null,
    /** Is nothing going on that anybody would want to see? */
    private quiet: () => boolean,
  ) {
    this.enabled = (stored(KEY) ?? '1') === '1' && ClipRecorder.supported();
  }

  static supported() {
    return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function';
  }

  /** The player turns clips on or off. */
  setEnabled(on: boolean) {
    this.enabled = on && ClipRecorder.supported();
    store(KEY, this.enabled ? '1' : '0');
    store(LAG_KEY, '0');
    if (!this.enabled) this.stop();
  }

  /** On, but this phone needs all it has for the fight. */
  get resting() {
    return this.enabled && Number(stored(LAG_KEY)) >= ENOUGH;
  }

  /** The fight lags: stops filming for this run. False = it wasn't filming anyway. */
  giveUp(): boolean {
    if (!this.stream) return false;
    store(LAG_KEY, String(Number(stored(LAG_KEY)) + 1));
    this.stop();
    return true;
  }

  /** Starts recording for a new run and forgets the previous run's clips. */
  start() {
    this.stop();
    for (const c of this.clips) URL.revokeObjectURL(c.url);
    this.clips = [];
    if (!this.enabled || this.resting) return;
    try {
      this.type = this.type ?? TYPES.find(([t]) => MediaRecorder.isTypeSupported(t)) ?? null;
      if (!this.type) return;
      const k = Math.min(1, FILM / Math.min(this.game.width, this.game.height));
      // Video wants even sides.
      this.film.width = Math.round((this.game.width * k) / 2) * 2;
      this.film.height = Math.round((this.game.height * k) / 2) * 2;
      const s = this.film.captureStream(FPS);
      const a = this.audio();
      for (const t of a?.getAudioTracks() ?? []) s.addTrack(t);
      this.stream = s;
      this.ending = this.paused = false;
      this.slots = [this.newSlot()];
      this.timer = window.setInterval(() => this.tick(), 500);
    } catch {
      this.stop();
    }
  }

  stop() {
    window.clearInterval(this.timer);
    for (const s of this.slots) this.drop(s);
    this.slots = [];
    for (const t of this.stream?.getVideoTracks() ?? []) t.stop();
    this.stream = null;
    this.pending = false;
  }

  pause(on: boolean) {
    this.paused = on;
    for (const s of this.slots) {
      try {
        if (on && s.rec.state === 'recording') s.rec.pause();
        else if (!on && s.rec.state === 'paused') s.rec.resume();
      } catch {
        /* ignore */
      }
    }
  }

  /** Call this after every picture the game has drawn. */
  shoot(now: number) {
    const past = now - this.shot;
    if (this.slots[0]?.rec.state !== 'recording' || past < 1000 / FPS - 4) return;
    this.shot = now;
    for (const s of this.slots) s.age += Math.min(past, 200) / 1000;
    this.lens.drawImage(this.game, 0, 0, this.film.width, this.film.height);
  }

  /** Something clip-worthy happened: keep recording a moment longer, then save the clip. */
  mark(label: string, delay = 1800) {
    if (!this.stream || this.pending) return;
    const now = performance.now();
    if (now - this.lastMark < 4000) return;
    this.lastMark = now;
    this.pending = true;
    // A recording that has only just begun needs a little longer to be worth watching.
    window.setTimeout(() => this.grab(label), Math.max(delay, (SHORT - (this.slots[0]?.age ?? 0)) * 1000));
  }

  private grab(label: string) {
    this.pending = false;
    const oldest = this.slots[0];
    if (!oldest || oldest.want || oldest.age < SHORT / 2) return null;
    oldest.want = label;
    halt(oldest.rec);
    return oldest;
  }

  /** End of the run: keep the last moments as a clip and stop recording. */
  finish(label: string) {
    if (!this.stream) return;
    window.clearInterval(this.timer);
    // A run without lag: maybe the last one was only a bad day.
    store(LAG_KEY, '0');
    this.ending = true;
    const kept = this.grab(label);
    for (const s of this.slots) if (s !== kept) this.drop(s);
    this.slots = kept ? [kept] : [];
    if (!kept) this.stop();
  }

  /** Throws a recording away. */
  private drop(s: Slot) {
    s.want = null;
    s.rec.onstop = null;
    halt(s.rec);
  }

  private newSlot(): Slot {
    const [mime] = this.type!;
    const rec = new MediaRecorder(this.stream!, { mimeType: mime, videoBitsPerSecond: 3_000_000 });
    const slot: Slot = { rec, age: 0, chunks: [], want: null };
    rec.ondataavailable = (e) => {
      if (e.data.size) slot.chunks.push(e.data);
    };
    rec.onstop = () => {
      if (slot.want && slot.chunks.length) {
        const blob = new Blob(slot.chunks, { type: mime.split(';')[0] });
        const clip = { label: slot.want, blob, ext: this.type![1], url: URL.createObjectURL(blob) };
        this.clips.push(clip);
        // Keep memory in check: the last 4 clips are plenty.
        while (this.clips.length > 4) URL.revokeObjectURL(this.clips.shift()!.url);
        this.onClip?.(clip);
      }
      this.slots = this.slots.filter((s) => s !== slot);
      if (this.ending) this.stop();
      else if (!this.slots.length && this.stream) this.slots.push(this.newSlot());
    };
    rec.start(1000);
    if (this.paused) rec.pause();
    return slot;
  }

  /** Keeps recordings short: starts over in a quiet moment, or hands over to a second one if there is none. */
  private tick() {
    const [now, next] = this.slots;
    if (!now || now.want || this.pending || this.paused) return;
    if (next) {
      if (next.age > SHORT) halt(now.rec);
    } else if (now.age > STALE && this.quiet()) halt(now.rec);
    else if (now.age > LONG - SHORT) this.slots.push(this.newSlot());
  }
}
