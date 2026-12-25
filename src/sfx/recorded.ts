// What the recorded sounds are made of: which recording, how loud, how fast, and what the synthesizer adds.
//
// Everything that is not in this list (bells, magic, machines, the interface) is synthesized in audio.ts, which also has
// a version of its own of everything in here, for the moments until the recordings have arrived.
import type { LoopKind, Sfx, SfxKind } from '../audio';
import type { Recording } from './kit';

type Recipe = (s: Sfx, t: number, v: number, bus: AudioNode) => void;

/** A recording as it is. Slower is also deeper: bigger. */
const plain =
  (name: Recording, level = 1, speed = 1): Recipe =>
  (s, t, v, bus) =>
    s.tape(name, t, level * v, bus, { speed });

/** A shot: the one before it stops ringing, as it does behind a louder one. A teammate's gun doesn't cut into yours. */
const shot =
  (name: Recording, level = 1, speed = 1): Recipe =>
  (s, t, v, bus) =>
    s.tape(name, t, level * v, bus, { speed, choke: v < 0.5 ? `${name}, far` : name });

export const RECORDED: Partial<Record<SfxKind, Recipe>> = {
  // ---- guns
  pistol: shot('pistol', 0.95),
  smg: shot('smg', 0.52),
  rifle: shot('rifle', 0.75),
  minigun: shot('minigun', 0.5),
  autoshotgun: shot('autoshotgun', 1.05),
  shotgun(s, t, v, bus) {
    shot('shotgun', 2)(s, t, v, bus);
    shot('boom', 0.8, 1.45)(s, t, v, bus);
    s.duckMusic(0.25, 0.12);
  },
  sniper(s, t, v, bus) {
    shot('sniper', 2)(s, t, v, bus);
    shot('boom', 0.8, 1.2)(s, t, v, bus);
    s.duckMusic(0.4, 0.2);
  },
  rocket: plain('rocket', 0.75),
  swarm: plain('rocket', 0.5, 1.6),
  launcher: plain('thunk', 1.4, 1.15),
  cluster: plain('thunk', 1.4, 0.95),
  mortar: plain('thunk', 1.3, 0.8),
  crossbow: plain('bow', 0.65),
  harpoon(s, t, v, bus) {
    s.tape('bow', t, 0.75 * v, bus, { speed: 0.75 });
    s.tape('thunk', t, 0.6 * v, bus, { speed: 1.1 });
  },

  // ---- the gun in your hands
  magout: plain('magout', 0.8),
  magin: plain('magin', 0.6),
  cock: plain('bolt', 0.45),
  rack: plain('pump', 0.55),
  empty: plain('dry', 0.6),
  casing: plain('casing', 0.18),
  step(s, t, v, bus) {
    s.tape(s.floor, t, 0.12 * v, bus);
  },

  // ---- hits and kills
  hit: plain('hit', 0.6),
  crit(s, t, v, bus) {
    s.tape('hit', t, 0.75 * v, bus, { speed: 0.9 });
    s.bell(t, 1900, 0.14, 0.07 * v, bus);
  },
  death(s, t, v, bus) {
    if (s.bugs) s.tape('bug', t, 0.65 * v, bus);
    else {
      s.tape('splat', t, 0.6 * v, bus);
      if (Math.random() < 0.45) s.tape('moan', t, 0.4 * v, bus, { speed: 1.25 });
    }
    if (v < 1.4) return;
    // A boss going down.
    s.tape('boom', t, 1.2 * v, bus, { speed: 0.75 });
    s.duckMusic(0.6, 1);
  },
  hurt(s, t, v, bus) {
    // The blow is recorded, the gasp after it is not.
    s.build('hurt', t, v, bus);
    s.tape('hit', t, 1.2 * v, bus, { speed: 0.72 });
  },
  splat: plain('splat', 0.7),
  plate: plain('plate'),
  clank: plain('plate', 0.4, 1.7),
  shatter: plain('glass', 0.7),
  crack: plain('glass', 0.5, 0.8),

  // ---- blasts
  explode(s, t, v, bus) {
    s.tape('boom', t, 1.9 * v, bus);
    if (v > 0.6) s.duckMusic(0.35, 0.25);
  },
  nuke(s, t, v, bus) {
    s.tape('nuke', t, 2.4 * v, bus);
    s.duckMusic(0.85, 2);
  },
  slam(s, t, v, bus) {
    s.tape('slam', t, 1.5 * v, bus);
    s.duckMusic(0.3, 0.3);
  },
  boulder(s, t, v, bus) {
    s.tape('slam', t, 1.4 * v, bus, { speed: 1.25 });
    s.tape('glass', t + 0.02, 0.4 * v, bus, { speed: 0.7 });
  },
  podland(s, t, v, bus) {
    s.tape('slam', t, 1.5 * v, bus, { speed: 1.1 });
    s.tape('plate', t, 0.6 * v, bus, { speed: 0.55 });
    s.duckMusic(0.35, 0.4);
  },

  // ---- voices
  roar(s, t, v, bus) {
    s.tape('roar', t, v, bus);
    s.duckMusic(0.6, 1.2);
  },
  boss(s, t, v, bus) {
    s.tape('arrive', t, 1.1 * v, bus);
    s.duckMusic(0.75, 2.4);
  },
  howl(s, t, v, bus) {
    // Two of them, the second a little higher and further away.
    s.tape('howl', t, 0.35 * v, bus);
    s.tape('howl', t + 0.4, 0.18 * v, bus, { speed: 1.18 });
  },
  scream: plain('screech', 0.4),
  pounce: plain('snarl', 0.4, 1.2),
  latch: plain('snarl', 0.4, 1.45),
  mimic(s, t, v, bus) {
    s.tape('snarl', t, 0.5 * v, bus, { speed: 0.8 });
    s.tape('slam', t, 0.4 * v, bus, { speed: 1.7 });
  },
  mutter(s, t, v, bus) {
    s.tape(s.bugs ? 'chitter' : 'moan', t, 0.3 * v, bus);
  },
};

export const RECORDED_LOOPS: Partial<Record<LoopKind, [name: Recording, level: number]>> = {
  rotor: ['rotor', 1],
  flame: ['flame', 1],
};
