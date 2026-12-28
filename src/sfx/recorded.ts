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
  tesla(s, t, v, bus) {
    s.tape('arc', t, 0.6 * v, bus);
    s.tone(t, 0.14, 120, 118, 0.05 * v, 'square', bus); // The hum of the mains.
  },
  railgun(s, t, v, bus) {
    s.tape('arc', t, 1.1 * v, bus, { speed: 0.6 });
    shot('sniper', 1.3, 1.2)(s, t, v, bus);
    s.tape('boom', t, 0.8 * v, bus, { speed: 1.2 });
    s.tone(t, 0.5, 2400, 90, 0.08 * v, 'sawtooth', bus);
    s.duckMusic(0.3, 0.2);
  },
  ripper(s, t, v, bus) {
    s.tape('saw', t, 0.6 * v, bus, { speed: 0.8 });
    s.tape('plate', t, 0.55 * v, bus, { speed: 0.8 });
    s.tape('clang', t, 0.15 * v, bus, { speed: 1.9, choke: 'blade' });
  },
  glaive(s, t, v, bus) {
    s.tape('swish', t, 0.7 * v, bus, { speed: 1.9 });
    s.tape('bow', t, 0.6 * v, bus, { speed: 0.65 });
  },
  acid(s, t, v, bus) {
    s.tape('splat', t, 0.36 * v, bus, { speed: 0.65 });
    s.tape('gloop', t + 0.02, 0.25 * v, bus, { speed: 1.5 });
    s.tape('steam', t + 0.02, 0.28 * v, bus, { speed: 1.25, choke: 'acid' });
  },
  singularity(s, t, v, bus) {
    s.tape('thunk', t, 1.2 * v, bus, { speed: 0.6 });
    s.tape('boom', t, 0.5 * v, bus, { speed: 1.4 });
    s.tone(t, 0.4, 180, 50, 0.25 * v, 'sine', bus);
  },
  plasma(s, t, v, bus) {
    s.build('plasma', t, 1.4 * v, bus);
    if (Math.random() < 0.4) s.tape('arc', t, 0.28 * v, bus, { speed: 1.4 });
  },
  mindray: (s, t, v, bus) => s.build('mindray', t, 1.8 * v, bus),
  vortex: plain('void', 1.1),
  zap: plain('arc', 0.45, 1.25),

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

  throw: plain('swish', 0.3, 1.6),
  overheat(s, t, v, bus) {
    s.tape('steam', t, 0.8 * v, bus, { speed: 1.1 });
    s.tape('plate', t, 0.4 * v, bus, { speed: 0.8 });
  },
  heart: plain('heart', 0.9),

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
    s.tape('boom', t, 1 * v, bus, { speed: 1.5 });
    s.tape('slam', t, 0.8 * v, bus, { speed: 1.25 });
    s.tape('glass', t + 0.02, 0.5 * v, bus, { speed: 0.7 });
  },
  podland(s, t, v, bus) {
    s.tape('slam', t, 1.5 * v, bus, { speed: 1.1 });
    s.tape('plate', t, 0.6 * v, bus, { speed: 0.55 });
    s.duckMusic(0.35, 0.4);
  },

  nova(s, t, v, bus) {
    s.tape('glass', t, 0.7 * v, bus, { speed: 1.2 });
    s.tape('steam', t, 0.5 * v, bus, { speed: 1.5 });
    s.tape('slam', t, 0.6 * v, bus, { speed: 1.4 });
  },
  quake(s, t, v, bus) {
    s.tape('nuke', t, 1.1 * v, bus, { speed: 0.6 });
    s.tape('glass', t + 0.1, 0.3 * v, bus, { speed: 0.5 });
    s.duckMusic(0.3, 0.8);
  },

  // ---- the city
  vent: plain('steam', 0.55),
  hiss: plain('steam', 0.35, 1.35),
  sizzle(s, t, v, bus) {
    s.tape('steam', t, 0.3 * v, bus, { speed: 1.5 });
    s.tape('arc', t, 0.2 * v, bus, { speed: 1.5 });
  },
  train(s, t, v, bus) {
    // Three wagons over the same joint.
    for (let i = 0; i < 3; i++) s.tape('wagon', t + i * 0.55, (1 - i * 0.2) * v, bus, { speed: 0.9 });
    s.tape('slam', t, 0.6 * v, bus, { speed: 0.7 });
  },
  horn: plain('train', 0.7, 1.05),
  chute(s, t, v, bus) {
    s.tape('swish', t, 0.8 * v, bus, { speed: 0.8 });
    for (let i = 0; i < 4; i++) s.tape('swish', t + 0.2 + i * 0.12, (0.3 - i * 0.06) * v, bus, { speed: 2 });
  },
  podopen(s, t, v, bus) {
    s.build('podopen', t, 0.6 * v, bus);
    s.tape('steam', t, 0.6 * v, bus, { speed: 1.2 });
    s.tape('plate', t, 0.5 * v, bus, { speed: 0.6 });
  },
  dig(s, t, v, bus) {
    s.tape('slam', t, 0.6 * v, bus, { speed: 1.9 });
    s.tape('saw', t + 0.05, 0.5 * v, bus, { speed: 0.6 });
    s.tape('glass', t + 0.05, 0.25 * v, bus, { speed: 0.8 });
  },
  wind(s, t, v, bus) {
    s.tape('gust', t, 0.8 * v, bus, { speed: 0.7 });
    s.tape('gust', t + 1, 0.5 * v, bus, { speed: 0.85 });
  },

  // ---- slime and blades
  spit(s, t, v, bus) {
    s.tape('splat', t, 0.35 * v, bus, { speed: 1.6 });
    s.tape('swish', t, 0.2 * v, bus, { speed: 1.7 });
  },
  gurgle: plain('gloop', 0.6, 0.75),
  web(s, t, v, bus) {
    s.tape('swish', t, 0.3 * v, bus, { speed: 1.9 });
    s.tape('splat', t + 0.03, 0.3 * v, bus, { speed: 1.9 });
  },
  tendril(s, t, v, bus) {
    s.tape('splat', t, 0.8 * v, bus, { speed: 0.6 });
    s.tape('bow', t, 0.5 * v, bus, { speed: 0.7 });
  },
  scythe(s, t, v, bus) {
    s.tape('swish', t, 1.1 * v, bus, { speed: 0.9 });
    s.tape('saw', t, 0.3 * v, bus, { speed: 1.4 });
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
  stampede(s, t, v, bus) {
    // Feet, more and more of them, and somewhere in front the one that leads.
    for (let i = 0; i < 26; i++) s.tape('grass', t + i * 0.055 + Math.random() * 0.04, 0.55 * Math.min(1, 0.3 + i / 14) * v, bus, { speed: 0.5 + Math.random() * 0.2 });
    s.tape('nuke', t, 0.7 * v, bus, { speed: 0.5 });
    s.tape('roar', t + 0.45, 0.9 * v, bus, { speed: 1.3 });
    s.duckMusic(0.5, 1.4);
  },
  mutter(s, t, v, bus) {
    s.tape(s.bugs ? 'chitter' : 'moan', t, 0.3 * v, bus);
  },
};

export const RECORDED_LOOPS: Partial<Record<LoopKind, [name: Recording, level: number]>> = {
  rotor: ['rotor', 1],
  flame: ['flame', 1],
};
