// Online co-op plumbing. Players meet in a room on a server (Supabase Realtime broadcast, or a BroadcastChannel between
// tabs when testing with ?local), then the host opens a direct WebRTC link to each guest.
//
// Phones lose connections all the time: a chat app comes in front, the network changes, there is a dead spot. So the line
// to the server comes back by itself, and it carries the game whenever a direct link doesn't work. Messages that must
// arrive have numbers: whoever gets them says how far they are, and what is missing is sent again, over whichever way
// works. A game goes on where it was after minutes of silence.
//
// Phones also close a game that is out of sight. It comes back as the same player (`me`) with a new `born`, and both
// sides start counting from the beginning.

import { SUPABASE_KEY, SUPABASE_URL } from './leaderboard';
import { BUILT } from './version';

export type NetMsg = { t: string; [k: string]: unknown };

const params = new URLSearchParams(location.search);
/** ?local: tabs in one browser find each other without the internet (for testing). */
const LOCAL = params.has('local');
/** ?relay: skip direct connections and send everything through the signaling server. */
const FORCE_RELAY = params.has('relay');

const ICE: RTCIceServer[] = LOCAL ? [] : [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
const MAX_GUESTS = 3;
export const MAX_SQUAD = MAX_GUESTS + 1;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

/** Two versions can't play together: what the messages mean changes between them. */
export const TOO_OLD = 'That game has a newer version than yours. Close yours, open it again, then join.';
const TOO_NEW = 'That game has an older version than yours. The host has to close it and open it again.';
/** Whoever wanted to join changed their mind. */
export const CALLED_OFF = 'called off';
/** A room that is being opened or joined: `off` is there as long as you can still give up. */
export type Call = { off?: () => void };
/** Versions from before they were compared say nothing. */
const older = (theirs: unknown) => String(theirs ?? '') < BUILT;

/** Nothing from somebody for this long: they are away, or their link is broken. */
const QUIET = 2600;
/** And for this long: they are not coming back. Until then nobody waits for them, so there is no hurry. */
const GONE = 300000;
/** They closed the page. If it was only a reload, they are back sooner than this. */
const LEFT = 20000;
/** How long to knock on a door that nobody opens. */
const KNOCK = 180000;
/** How often to look after the links. */
const TICK = 500;
/** What must arrive is sent again after this long without word. */
const AGAIN = 1500;
/** A direct link that doesn't work for this long is replaced by a new one, each try taking twice as long as the last. */
const REDO = 6000;
/** Messages for the server are collected this long, by the number of players who need it: it allows only so many a second. */
const COLLECT = [110, 110, 160, 220];

interface Signal {
  send(m: Record<string, unknown>): void;
  onmsg: (m: Record<string, unknown>) => void;
  /** The line is open again, or broken: it comes back by itself. */
  online: (up: boolean) => void;
  readonly up: boolean;
  /** Something may have happened to the line (back from another app, another network): finds out now, not in half a minute. */
  check(): void;
  close(): void;
}

function localSignal(room: string): Promise<Signal> {
  const bc = new BroadcastChannel(`hm-room-${room}`);
  const s: Signal = { send: (m) => bc.postMessage(m), onmsg: () => {}, online: () => {}, up: true, check: () => {}, close: () => bc.close() };
  bc.onmessage = (e) => s.onmsg(e.data);
  return Promise.resolve(s);
}

/** A tiny Phoenix-protocol client for one Supabase Realtime broadcast channel. Fails only if the first call does. */
async function supabaseSignal(room: string): Promise<Signal> {
  const topic = `realtime:horde-${room}`;
  let ws: WebSocket | null = null;
  let up = false;
  let closed = false;
  let tries = 0;
  let ref = 1;
  let redial = 0;
  let beat = 0;
  /** Runs out when the server doesn't answer. */
  let patience = 0;
  const out = (event: string, payload: unknown, t = topic) => {
    if (ws?.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ topic: t, event, payload, ref: String(++ref), join_ref: t === topic ? '1' : undefined }));
  };

  const dial = () =>
    new Promise<void>((ok, fail) => {
      const mine = new WebSocket(`${SUPABASE_URL.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(SUPABASE_KEY)}&vsn=1.0.0`);
      ws = mine;
      const lost = (why: string) => {
        if (ws !== mine) return;
        ws = null;
        window.clearTimeout(patience);
        mine.onopen = mine.onmessage = mine.onerror = mine.onclose = null;
        mine.close();
        const was = up;
        up = false;
        fail(new Error(why));
        if (!was || closed) return;
        s.online(false);
        again();
      };
      const expect = (ms: number) => {
        window.clearTimeout(patience);
        patience = window.setTimeout(() => lost('no answer'), ms);
      };
      knock = (ms) => {
        out('heartbeat', {}, 'phoenix');
        expect(ms);
      };
      expect(9000);
      mine.onopen = () => mine.send(JSON.stringify({ topic, event: 'phx_join', payload: { config: { broadcast: { self: false, ack: false }, presence: { key: '', enabled: false }, postgres_changes: [], private: false } }, ref: '1', join_ref: '1' }));
      mine.onmessage = (e) => {
        let m: { topic?: string; event?: string; ref?: string; payload?: { status?: string; payload?: Record<string, unknown> } };
        try {
          m = JSON.parse(e.data);
        } catch {
          return;
        }
        // Any word from it will do.
        if (up) window.clearTimeout(patience);
        if (m.topic !== topic) return;
        if (m.event === 'phx_reply' && m.ref === '1') {
          if (m.payload?.status !== 'ok') return lost('join refused');
          window.clearTimeout(patience);
          up = true;
          tries = 0;
          ok();
          s.online(true);
        } else if (m.event === 'broadcast' && m.payload?.payload) s.onmsg(m.payload.payload);
        else if (m.event === 'phx_error' || m.event === 'phx_close') lost('channel closed');
      };
      mine.onerror = () => lost('socket error');
      mine.onclose = () => lost('socket closed');
    });
  let knock = (_ms: number) => {};
  /** Calls again and again, less and less often. */
  const again = (now = false) => {
    window.clearTimeout(redial);
    if (closed) return;
    redial = window.setTimeout(() => dial().catch(() => again()), now ? 0 : Math.min(5000, 400 * 2 ** tries++));
  };

  const s: Signal = {
    send: (m) => up && out('broadcast', { type: 'broadcast', event: 'm', payload: m }),
    onmsg: () => {},
    online: () => {},
    get up() {
      return up;
    },
    check() {
      if (up) return knock(3000);
      tries = 0;
      if (!ws) again(true);
    },
    close() {
      closed = true;
      window.clearInterval(beat);
      window.clearTimeout(redial);
      window.clearTimeout(patience);
      out('phx_leave', {});
      ws?.close();
    },
  };
  await dial();
  beat = window.setInterval(() => up && knock(8000), 20000);
  return s;
}

const connectSignal = (room: string) => (LOCAL ? localSignal(room) : supabaseSignal(room));

/** Somebody else in the room, and the ways to reach them. */
export class Peer {
  /** When they last gave a sign of life. */
  lastSeen = performance.now();
  /** Nothing from them for a while now. */
  quiet = false;
  /** By their own word they are busy: in another app, in the pause menu, or shopping while the others fight. */
  idle = false;
  /** When they said that they are closing the page. */
  left = 0;

  // The direct link: one channel for what must arrive and one for states, of which only the newest counts.
  private pc: RTCPeerConnection | null = null;
  private rel: RTCDataChannel | null = null;
  private fast: RTCDataChannel | null = null;
  private heard = -Infinity;
  /** When they last said that they hear nothing on it from us. */
  private deaf = -Infinity;
  /** Which attempt at a direct link this is, when the next one is due, and how long to wait after that. */
  private attempt = 0;
  private tryAt = 0;
  private pause = REDO;
  private was = false;
  private ice: RTCIceCandidateInit[] = [];

  /** What must arrive and what they haven't confirmed yet. */
  private count = 0;
  private sent: { m: NetMsg; at: number }[] = [];
  /** How far we have what they sent, and what came too early. */
  private got = 0;
  private early = new Map<number, NetMsg>();
  private frame = 0;

  /** Waiting to go over the server. */
  private mail: NetMsg[] = [];
  private nod = false;

  /** `born`: when their page was opened. */
  constructor(
    public id: string,
    public name: string,
    public born: number,
    private room: Room,
  ) {}

  get away() {
    return this.quiet || this.idle;
  }

  /** How long to wait for them. */
  get patience() {
    return this.left ? LEFT : GONE;
  }

  /** Do we hear them over the direct link? */
  get hears() {
    return this.rel?.readyState === 'open' && performance.now() - this.heard < QUIET;
  }

  /** Does the direct link work right now, both ways? */
  get direct() {
    return this.hears && performance.now() - this.deaf > QUIET;
  }

  /** The first attempt at a direct link didn't work out. */
  get slow() {
    return !this.direct && (FORCE_RELAY || this.attempt > 1);
  }

  /** `fast`: a state that is out of date in a moment. Everything else arrives, and in this order. */
  send(m: NetMsg, fast = false) {
    if (fast) {
      if (this.direct) this.put(m, true);
      return;
    }
    const n = { ...m, $n: ++this.count };
    this.sent.push({ m: n, at: performance.now() });
    this.put(n);
  }

  private put(m: NetMsg, fast = false) {
    if (!this.direct) return void this.mail.push(m);
    const way = fast && this.fast?.readyState === 'open' ? this.fast : this.rel!;
    // Leave a state out rather than queue it up behind a slow link.
    if (fast && way.bufferedAmount > 64000) return;
    try {
      way.send(JSON.stringify({ ...m, $a: this.got }));
    } catch {
      /* it closed this very moment: what matters is sent again */
    }
  }

  /** What to post for them, if anything. `anyway`: there is a state for them to go along. */
  collect(anyway: boolean): Letter | null {
    if (!this.mail.length && !this.nod && !anyway) return null;
    this.nod = false;
    return { b: this.born, a: this.got, h: this.hears ? 1 : 0, m: this.mail.splice(0) };
  }

  /** They have everything up to here. */
  confirm(n: unknown) {
    if (typeof n === 'number') this.sent = this.sent.filter((s) => (s.m.$n as number) > n);
  }

  /** A letter from them came over the server. `hears`: they get what we send over the direct link. */
  letter(mine: Letter, state?: NetMsg) {
    if (!mine.h) this.deaf = performance.now();
    this.confirm(mine.a);
    for (const m of mine.m) this.receive(m);
    if (state) this.receive(state);
  }

  receive(m: NetMsg) {
    this.room.hear(this);
    this.confirm(m.$a);
    const { $n: n, $f: f } = m as { $n?: number; $f?: number };
    if (f !== undefined) {
      // Overtaken by a newer one.
      if (f <= this.frame) return;
      this.frame = f;
    }
    if (n === undefined) return this.room.deliver(this.id, m);
    if (n > this.got) this.early.set(n, m);
    for (let next; (next = this.early.get(this.got + 1)); ) {
      this.early.delete(++this.got);
      this.room.deliver(this.id, next);
    }
  }

  /** Once a second. */
  tick(now: number, host: boolean) {
    // Over both ways, or nobody would notice that the direct one works again.
    const ping = JSON.stringify({ t: 'ping', $a: this.got });
    for (const way of [this.fast, this.rel])
      if (way?.readyState === 'open') {
        if (way.bufferedAmount < 64000) way.send(ping);
        break;
      }
    if (this.direct) {
      // If it breaks it may heal by itself, so a new one is not due at once.
      this.pause = REDO;
      this.tryAt = now + REDO;
    } else {
      this.nod = true;
      // What went into a link that just broke is most likely lost.
      if (this.was) for (const s of this.sent) s.at = 0;
      if (host && !this.quiet && now > this.tryAt) this.link();
    }
    this.was = this.direct;
    if (!this.quiet) this.resend(now);
  }

  private resend(now: number) {
    for (const s of this.sent) {
      if (now - s.at < AGAIN) continue;
      s.at = now;
      this.put(s.m);
    }
  }

  /** They are back, or the server is: everything they missed goes out at once, and soon a direct link is worth a try. */
  welcomeBack() {
    this.tryAt = performance.now() + REDO / 2;
    this.pause = REDO;
    for (const s of this.sent) s.at = 0;
    this.resend(performance.now());
  }

  /** Host: tries to open a direct link, again if need be. */
  link() {
    if (FORCE_RELAY) return;
    this.tryAt = performance.now() + this.pause;
    this.pause = Math.min(60000, this.pause * 2);
    const n = this.attempt + 1;
    const pc = this.fresh(n);
    this.wire(pc.createDataChannel('rel'));
    this.wire(pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 }));
    void pc
      .createOffer()
      .then((o) => pc.setLocalDescription(o))
      .then(() => this.room.signal({ k: 'offer', to: this.id, n, sdp: pc.localDescription!.toJSON() }))
      .catch(() => {});
  }

  private fresh(n: number): RTCPeerConnection {
    this.close();
    this.attempt = n;
    this.ice = [];
    const pc = (this.pc = new RTCPeerConnection({ iceServers: ICE }));
    pc.onicecandidate = (e) => {
      if (e.candidate) this.room.signal({ k: 'ice', to: this.id, n, c: e.candidate.toJSON() });
    };
    return pc;
  }

  private wire(ch: RTCDataChannel) {
    if (ch.label === 'rel') this.rel = ch;
    else this.fast = ch;
    ch.onopen = () => (this.heard = performance.now());
    ch.onmessage = (e) => {
      this.heard = performance.now();
      try {
        this.receive(JSON.parse(e.data));
      } catch (err) {
        if (!(err instanceof SyntaxError)) throw err;
      }
    };
  }

  async onSignal(m: Record<string, unknown>) {
    if (FORCE_RELAY) return;
    const n = Number(m.n);
    if (m.k === 'offer' && n > this.attempt) {
      const pc = this.fresh(n);
      pc.ondatachannel = (e) => this.wire(e.channel);
      await pc.setRemoteDescription(m.sdp as RTCSessionDescriptionInit);
      await pc.setLocalDescription(await pc.createAnswer());
      this.room.signal({ k: 'answer', to: this.id, n, sdp: pc.localDescription!.toJSON() });
    } else if (n !== this.attempt || !this.pc) return;
    else if (m.k === 'answer') await this.pc.setRemoteDescription(m.sdp as RTCSessionDescriptionInit);
    else if (m.k === 'ice') this.ice.push(m.c as RTCIceCandidateInit);
    if (this.pc?.remoteDescription) for (const c of this.ice.splice(0)) this.pc.addIceCandidate(c).catch(() => {});
  }

  close() {
    this.pc?.close();
    this.pc = this.rel = this.fast = null;
  }
}

/** For one player: how far we have what they sent, if we hear them over the direct link, and what they must get. */
interface Letter {
  /** The page it is for: not one that was opened after it. */
  b: number;
  a: number;
  h: 0 | 1;
  m: NetMsg[];
}

/** What goes over the server in one piece: the newest state and everybody's letters. */
interface Mail {
  s?: NetMsg;
  to: Record<string, Letter>;
  /** How many players need the server. */
  n: number;
}

/** One co-op room: the host plus up to three guests, each guest talking only to the host. */
export class Room {
  readonly born = Date.now();
  peers = new Map<string, Peer>();
  onmsg: (from: string, m: NetMsg) => void = () => {};
  /** Somebody came or left. */
  onpeers: () => void = () => {};
  /** Somebody's page was closed and opened again: they know nothing any more. */
  onback: (id: string) => void = () => {};
  onclose: (why: string) => void = () => {};
  /** This one can't play right now (busy, asleep, or without network), or is back. */
  onaway: (id: string, away: boolean) => void = () => {};
  /** The line to the server broke, or is back. */
  online: (up: boolean) => void = () => {};
  /** Host: somebody was turned away because their version is older, or newer, than this one. */
  onmismatch: (name: string, older: boolean) => void = () => {};
  private sig: Signal | null = null;
  private alive = 0;
  private closed = false;
  /** What the host knows about us: are we busy? */
  private told = false;
  private ticked = performance.now();
  private pinged = 0;
  private frame = 0;
  /** The newest state for those who need the server, and when the next mail goes out. */
  private state: NetMsg | null = null;
  private postman = 0;
  private needy = 1;

  private constructor(
    public code: string,
    public isHost: boolean,
    public name: string,
    readonly me = Math.random().toString(36).slice(2, 10),
  ) {}

  /** `again`: the room that this phone had before its page was closed, and who was in it. `call.off` gives up. */
  static host(name: string, call: Call, again?: { code: string; me: string; guests: { id: string; name: string }[] }): Promise<Room> {
    let code = again?.code ?? '';
    while (code.length < 4) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    const room = new Room(code, true, name, again?.me);
    for (const g of again?.guests ?? []) room.peers.set(g.id, new Peer(g.id, g.name, 0, room));
    return room.start(call, [() => room.connect(!!again)]);
  }

  /** `slow` runs if nobody answers for a while, and `call.off` gives up. `me`: who you were before your page was closed. */
  static join(code: string, name: string, call: Call, slow: () => void, me?: string): Promise<Room> {
    const room = new Room(code.toUpperCase(), false, name, me);
    return room.start(call, [() => room.connect(!!me), () => room.knock(slow)]);
  }

  private async start(call: Call, steps: (() => Promise<void>)[]): Promise<Room> {
    const off = new Promise<never>((_, no) => (call.off = () => no(new Error(CALLED_OFF))));
    try {
      for (const step of steps) await Promise.race([off, step()]);
      return this;
    } catch (e) {
      this.close();
      throw e;
    } finally {
      call.off = undefined;
    }
  }

  /**
   * Knocks until the host opens the door, for minutes if need be. Their phone may be asleep, because they are still in
   * the app that they sent you the code with.
   */
  private knock(slow: () => void) {
    return new Promise<void>((ok, no) => {
      const hello = () => this.signal({ k: 'hello', name: this.name, v: BUILT });
      hello();
      const again = window.setInterval(hello, 1500);
      const late = window.setTimeout(slow, 6000);
      const enough = window.setTimeout(() => this.welcomed?.('No game with that code. Check it and try again.'), KNOCK);
      this.welcomed = (err) => {
        this.welcomed = null;
        window.clearInterval(again);
        window.clearTimeout(late);
        window.clearTimeout(enough);
        if (err) no(new Error(err));
        else ok();
      };
    });
  }

  /** Set while a guest waits for the host to answer its hello. */
  private welcomed: ((err?: string) => void) | null = null;

  /** `patient`: goes on trying. Somebody is waiting for you, and the network may only be gone for a moment. */
  private async connect(patient: boolean) {
    while (!this.sig) {
      const sig = await connectSignal(this.code).catch((e) => {
        if (!patient) throw e;
      });
      if (this.closed) {
        sig?.close();
        throw new Error(CALLED_OFF);
      }
      if (sig) this.sig = sig;
      else await new Promise((ok) => setTimeout(ok, 2000));
    }
    this.sig.onmsg = (m) => void this.onSignal(m);
    this.sig.online = (up) => {
      this.online(up);
      if (up) for (const p of this.peers.values()) if (!p.direct) p.welcomeBack();
    };
    this.alive = window.setInterval(() => this.tick(), TICK);
  }

  signal(m: Record<string, unknown>) {
    this.sig?.send({ ...m, from: this.me, b: this.born });
  }

  /** A message has arrived, in whatever way. */
  deliver(from: string, m: NetMsg) {
    const p = this.peers.get(from);
    if (m.t === 'ping' || !p) return;
    if (m.t === 'bye') this.drop(from);
    else if (m.t === 'left') p.left = performance.now();
    else if (m.t === 'busy') this.mark(p, 'idle', !!m.on);
    else this.onmsg(from, m);
  }

  private async onSignal(m: Record<string, unknown>) {
    const from = String(m.from ?? '');
    const born = Number(m.b) || 0;
    if (!from || from === this.me || (m.to && typeof m.to === 'string' && m.to !== this.me)) return;
    const mail = m.k === 'mail' ? (m as unknown as Mail) : null;
    const mine = mail?.to[this.me];
    let peer = this.peers.get(from);
    // Still on its way from a page that is gone.
    if (peer && born < peer.born) return;
    if (peer && born > peer.born && (m.k !== 'hello' || m.v === BUILT)) peer = this.renew(peer, born);
    if (this.isHost && m.k === 'hello') return this.answer(from, born, m);
    if (!this.isHost && m.k === 'welcome') {
      // Only a version from before this check lets another one in.
      if (m.v !== BUILT) return this.welcomed?.(TOO_NEW);
      if (!peer) this.peers.set(from, new Peer(from, 'Host', born, this));
      this.welcomed?.();
      return;
    }
    if (!this.isHost && m.k === 'nope') return this.welcomed?.(String(m.why));
    if (!peer) {
      // Somebody who was away for so long that we went on without them.
      if (this.isHost && mine) this.signal({ k: 'gone', to: from });
      return;
    }
    if (m.k === 'gone') return this.close('You were away for too long, so the others went on without you.');
    if (m.k === 'bye') return this.drop(from);
    if (m.k === 'left') return void (peer.left = performance.now());
    // A letter to somebody else is no sign that they reach us.
    if (mail && !mine) return;
    this.hear(peer);
    if (!mail) return peer.onSignal(m).catch(() => {});
    if (!this.isHost) this.needy = mail.n;
    // Not for the page that was open here before.
    if (mine!.b === this.born) peer.letter(mine!, mail.s);
  }

  /** Their page is a new one: everything between us starts from the beginning. */
  private renew(old: Peer, born: number): Peer {
    old.close();
    const p = new Peer(old.id, old.name, born, this);
    this.peers.set(p.id, p);
    this.told = false;
    if (old.away) this.onaway(p.id, false);
    if (this.isHost) p.link();
    this.onback(p.id);
    return p;
  }

  /** A sign of life. */
  hear(p: Peer) {
    p.lastSeen = performance.now();
    // Still there, or there again: they didn't leave after all.
    if (p.left && p.lastSeen - p.left > QUIET) p.left = 0;
    if (!p.quiet) return;
    this.mark(p, 'quiet', false);
    p.welcomeBack();
  }

  private mark(p: Peer, what: 'quiet' | 'idle', on: boolean) {
    const was = p.away;
    p[what] = on;
    if (p.away !== was) this.onaway(p.id, p.away);
  }

  /** Guests: tells the host that you are busy with something else, or back. */
  busy(on: boolean) {
    if (this.isHost || on === this.told || !this.peers.size) return;
    this.told = on;
    this.broadcast({ t: 'busy', on });
  }

  /** Host: somebody knocks. */
  private answer(from: string, born: number, m: Record<string, unknown>) {
    if (this.peers.get(from)?.born === born) {
      // A guest we already let in: they are back, or our answer got lost.
      this.signal({ k: 'welcome', to: from, v: BUILT });
      return;
    }
    if (m.v !== BUILT) {
      this.signal({ k: 'nope', to: from, why: older(m.v) ? TOO_OLD : TOO_NEW });
      this.onmismatch(String(m.name ?? 'Player').slice(0, 16), older(m.v));
      return;
    }
    if (this.peers.size >= MAX_GUESTS) return this.signal({ k: 'nope', to: from, why: 'That game is full (4 players).' });
    const p = new Peer(from, String(m.name ?? 'Player').slice(0, 16), born, this);
    this.peers.set(from, p);
    this.signal({ k: 'welcome', to: from, v: BUILT });
    p.link();
    this.onpeers();
  }

  private tick() {
    const now = performance.now();
    // This phone was asleep until a moment ago. What the others sent is still on its way, so nobody counts as gone.
    if (now - this.ticked > 6 * TICK) for (const p of this.peers.values()) p.lastSeen = now;
    this.ticked = now;
    const ping = now - this.pinged >= 2 * TICK - 50;
    if (ping) this.pinged = now;
    for (const p of [...this.peers.values()]) {
      if (now - p.lastSeen > QUIET) this.mark(p, 'quiet', true);
      if (ping) p.tick(now, this.isHost);
      if (now - p.lastSeen > p.patience) this.drop(p.id, p.left ? undefined : 'No word from the host for too long.');
    }
    this.post();
  }

  private drop(id: string, why = 'The host left the game.') {
    const p = this.peers.get(id);
    if (!p) return;
    p.close();
    this.peers.delete(id);
    if (!this.isHost) this.close(why);
    else this.onpeers();
  }

  /** How each guest is connected, for the lobby list. */
  linkOf(id: string) {
    const p = this.peers.get(id);
    return p?.away ? 'away' : p?.slow ? 'slow link' : '';
  }

  send(to: string, m: NetMsg, fast = false) {
    const p = this.peers.get(to);
    if (p) this.give([p], m, fast);
  }

  broadcast(m: NetMsg, fast = false) {
    this.give([...this.peers.values()], m, fast);
  }

  private give(to: Peer[], m: NetMsg, fast: boolean) {
    const x = fast ? { ...m, $f: ++this.frame } : m;
    for (const p of to) p.send(x, fast);
    if (to.every((p) => p.direct)) return;
    // The newest state replaces the one before, but not what happened in it, nor who died.
    if (fast) {
      const was = this.state;
      this.state = { ...x };
      for (const k of ['ev', 'end']) if (was?.[k]) this.state[k] = [...(was[k] as unknown[]), ...(x[k] as unknown[])];
    }
    // A moment later, with whatever else comes up until then.
    this.postman ||= window.setTimeout(() => this.post(), COLLECT[Math.min(3, this.isHost ? this.indirect().length : this.needy)]);
  }

  private indirect() {
    return [...this.peers.values()].filter((p) => !p.direct);
  }

  /** Everything for the server goes out in one message. */
  post() {
    window.clearTimeout(this.postman);
    this.postman = 0;
    const needy = this.indirect();
    const mail: Mail = { to: {}, n: needy.length };
    for (const p of this.peers.values()) {
      const some = p.collect(!!this.state && needy.includes(p));
      if (some) mail.to[p.id] = some;
    }
    if (this.state) mail.s = this.state;
    this.state = null;
    // With the line down this is lost. What matters is sent again later.
    if (Object.keys(mail.to).length) this.signal({ k: 'mail', ...mail });
  }

  /** This page is closing, or loading again. */
  leaving() {
    this.broadcast({ t: 'left' });
    this.post();
    this.signal({ k: 'left' });
  }

  /** Back on this screen, or on another network. */
  wake() {
    this.sig?.check();
  }

  close(why = '') {
    if (this.closed) return;
    this.closed = true;
    window.clearInterval(this.alive);
    this.welcomed?.(CALLED_OFF);
    this.broadcast({ t: 'bye' });
    this.post();
    this.signal({ k: 'bye' });
    // Give the last words a moment to get out.
    const { sig } = this;
    const all = [...this.peers.values()];
    this.peers.clear();
    window.setTimeout(() => {
      for (const p of all) p.close();
      sig?.close();
    }, 200);
    this.onclose(why);
  }
}
