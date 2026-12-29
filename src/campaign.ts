// Story mode: "Operation Patient Zero". Hand-made missions with their own
// objectives, gear and radio chatter, played in order.

import type { ZombieKind } from './data';
import type { EventKind } from './events';
import type { DeployKind } from './game';

export type Goal =
  | { type: 'survive'; time: number }
  | { type: 'kill'; n: number; kind?: ZombieKind }
  /** Data drives: stand by each one until it is copied, `hold` seconds. */
  | { type: 'collect'; n: number; hold: number }
  /** Nests break out of the floor one after the other (events/nest.ts): burn this many. */
  | { type: 'nests'; n: number }
  | { type: 'defend'; time: number; hp: number }
  | { type: 'evac'; after: number; hold: number }
  /** `hp`: share of the health it would have in Endless at this level. */
  | { type: 'boss'; kind: ZombieKind; hp: number };

/** The third star: beat a par time, or finish without taking many hits. */
export type Star3 = { type: 'time'; s: number } | { type: 'hits'; n: number };

export interface OpDef {
  id: string;
  name: string;
  map: string;
  /** Who sends you and why, on the page before you deploy. */
  by: string;
  brief: string;
  /** What they have to say once it is done, the first time. */
  won: [who: string, line: string];
  goal: Goal;
  /** Who comes and how tough they are (as if it were this wave of Endless). */
  level: number;
  /** How many are after you at once when the mission is in full swing. */
  crowd: number;
  /** Share of their damage that gets through. A mission is short and has no shop, so it can't bite like a wave of Endless. */
  hurt: number;
  /** Field issue: the guns you carry on this op, and what level they are. */
  guns: string[];
  gunLevel: number;
  perks?: string[];
  /** Things to put down. */
  kit?: DeployKind[];
  /** Extra spawn chances on top of the usual mix for this level. */
  mix?: [ZombieKind, number][];
  /** Surprises along the way (src/events), by the second. */
  beats?: [number, EventKind][];
  star3: Star3;
  /** Brains for the first clear. */
  reward: number;
  /** Radio chatter: [seconds into the op, who, line]. */
  radio: [number, string, string][];
}

export const HALE = 'CMDR. HALE';
export const OKAFOR = 'DR. OKAFOR';

export const OPS: OpDef[] = [
  {
    id: 'op1',
    name: 'Lights Out',
    map: 'lab',
    by: HALE,
    brief: 'Hive Labs went dark at 03:00. Something broke out of Zone 0. Hold the glass chamber until the power is back.',
    won: [OKAFOR, 'Power is back! You just saved the only one left who knows what got out. Me.'],
    goal: { type: 'survive', time: 75 },
    level: 3,
    crowd: 20,
    hurt: 0.36,
    guns: ['smg', 'pistol'],
    gunLevel: 1,
    perks: ['tough'],
    star3: { type: 'hits', n: 8 },
    reward: 40,
    radio: [
      [1, HALE, "Sweeper One, you're inside Hive Labs. Hold that chamber."],
      [11, OKAFOR, 'The floor consoles still work! Stand on one to fire the laser grid.'],
      [24, HALE, 'Careful, the grid cuts you too. DASH right through the beam.'],
      [46, OKAFOR, "If the lights die, that's the power. It comes back. Keep moving."],
      [64, OKAFOR, 'Generators are spooling up... almost there!'],
    ],
  },
  {
    id: 'op2',
    name: 'Patient Files',
    map: 'lab',
    by: OKAFOR,
    brief: "My research is on five data drives scattered around the lab. Stand by each one until it has copied. Without them there's no cure.",
    won: [HALE, 'All five drives. Good work, Sweeper. Now we need a way out of this city.'],
    goal: { type: 'collect', n: 5, hold: 2.6 },
    level: 5,
    crowd: 26,
    hurt: 0.28,
    guns: ['plasma', 'rifle'],
    gunLevel: 1,
    perks: ['hollow', 'tough'],
    mix: [['parasite', 0.08]],
    star3: { type: 'time', s: 60 },
    reward: 50,
    radio: [
      [1, OKAFOR, 'The drives blink green. Follow the arrow and stay close until it has copied.'],
      [9, HALE, "You've got the Plasma Cutter. Hold it on one target and it heats up."],
      [26, OKAFOR, 'Those little crawling things are parasites. If one grabs you, DASH to shake it off.'],
    ],
  },
  {
    id: 'op3',
    name: 'Hold the Line',
    map: 'lot',
    by: HALE,
    brief: "We're airlifting a generator into the parking lot to power the evac beacon. Dig in around it and keep the horde off it for 90 seconds.",
    won: [HALE, 'The beacon is lit. Every chopper in range can see us now. So can everything else.'],
    goal: { type: 'defend', time: 90, hp: 1800 },
    level: 6,
    crowd: 36,
    hurt: 0.75,
    guns: ['railgun', 'shotgun'],
    gunLevel: 2,
    perks: ['hollow', 'tough'],
    kit: ['turret', 'barricade', 'turret'],
    mix: [['mutant', 0.06]],
    beats: [[56, 'stampede']],
    star3: { type: 'hits', n: 5 },
    reward: 60,
    radio: [
      [1, HALE, 'Generator is down. Every zombie that reaches it chews on it. Do not let it fall.'],
      [8, HALE, 'You carry two turrets and sandbags. Put them down around it, now.'],
      [19, OKAFOR, 'The Railgun charges while you hold the trigger, then punches through EVERYTHING in a line.'],
      [34, OKAFOR, 'Mutants heal themselves when you stop hurting them. Keep shooting. Fire and ice stop the healing.'],
      [70, HALE, '20 seconds! Hold!'],
    ],
  },
  {
    id: 'op4',
    name: 'The Nest',
    map: 'subway',
    by: OKAFOR,
    brief: 'Parasites are breeding under the subway. Their nests push up through the floor. Burn three before they hatch.',
    won: [OKAFOR, "Three nests, in a perfect circle. Parasites don't plan, Commander. Something thinks for them."],
    goal: { type: 'nests', n: 3 },
    level: 7,
    crowd: 20,
    hurt: 0.4,
    guns: ['flamer', 'autoshotgun'],
    gunLevel: 2,
    perks: ['sprint', 'tough', 'pyre'],
    mix: [['parasite', 0.16]],
    star3: { type: 'time', s: 80 },
    reward: 60,
    radio: [
      [1, HALE, 'Flamethrower and auto shotgun. Light them up.'],
      [16, OKAFOR, 'Remember: if one latches on, DASH. Dashing rips it off and squashes it.'],
      [36, HALE, 'And watch the tracks. Those trains still run.'],
    ],
  },
  {
    id: 'op5',
    name: 'Mind Games',
    map: 'gas',
    by: OKAFOR,
    brief: 'Psykers were our test subjects. They yank you across the room with their minds. I am sorry. Put them down.',
    won: [OKAFOR, 'They all whispered the same name. Elias. He was my partner. He is Patient Zero.'],
    goal: { type: 'kill', n: 14, kind: 'psyker' },
    level: 9,
    crowd: 36,
    hurt: 0.42,
    guns: ['mindray', 'rifle'],
    gunLevel: 3,
    perks: ['hollow', 'tough', 'trigger'],
    mix: [['psyker', 0.07]],
    beats: [[30, 'dark']],
    star3: { type: 'time', s: 75 },
    reward: 70,
    radio: [
      [1, OKAFOR, "That's the Mind Ray. A few hits and a zombie fights for YOU, until its brain fries."],
      [12, HALE, 'When a Psyker glows purple and the line locks on you, dash sideways or get pulled.'],
      [22, OKAFOR, 'Turned zombies hit their friends hard. Turn the big ones!'],
    ],
  },
  {
    id: 'op6',
    name: 'Mitosis',
    map: 'refinery',
    by: HALE,
    brief: 'Our chopper fuel is in the refinery, and so are the Mitosis blobs. Every one you pop splits in two, then two again. Survive 100 seconds.',
    won: [HALE, 'The fuel is ours. One more stop, Sweeper, and you are out of here.'],
    goal: { type: 'survive', time: 100 },
    level: 10,
    crowd: 36,
    hurt: 0.8,
    guns: ['swarm', 'plasma'],
    gunLevel: 3,
    perks: ['hollow', 'hollow', 'tough', 'mags'],
    mix: [['blob', 0.16]],
    beats: [[44, 'supply']],
    star3: { type: 'hits', n: 20 },
    reward: 70,
    radio: [
      [1, HALE, 'Blobs split when they die. Big blob, two medium, four small.'],
      [14, OKAFOR, 'Splash damage is your friend here. Lure them over the steam vents.'],
      [80, HALE, '20 seconds left!'],
    ],
  },
  {
    id: 'op7',
    name: 'Extraction',
    map: 'graveyard',
    by: HALE,
    brief: "The evac chopper can only land in one spot and it won't wait. Fight your way to the landing zone and hold it.",
    won: [OKAFOR, 'You made it out! But look at the scanner, Commander. Elias went home. He is back in Hive Labs.'],
    goal: { type: 'evac', after: 25, hold: 12 },
    level: 12,
    crowd: 23,
    hurt: 0.48,
    guns: ['minigun', 'railgun'],
    gunLevel: 3,
    perks: ['hollow', 'hollow', 'tough', 'tough', 'sprint'],
    kit: ['mine', 'mine'],
    mix: [['mutant', 0.05], ['psyker', 0.03], ['blob', 0.05]],
    beats: [[9, 'stampede']],
    star3: { type: 'time', s: 60 },
    reward: 80,
    radio: [
      [1, HALE, 'Chopper is 25 seconds out. Clear a path.'],
      [25, HALE, 'Landing zone is marked! Get in the circle and STAY there.'],
      [34, OKAFOR, 'The timer only runs while you stand in the circle. Our door gunner covers you there!'],
    ],
  },
  {
    id: 'op8',
    name: 'Patient Zero',
    map: 'lab',
    by: OKAFOR,
    brief: 'Elias is back in Hive Labs, where it all began, and he is still changing: two new forms as he gets hurt. There is no cure for him. End this.',
    won: [OKAFOR, 'It is over. Sleep well, Elias.'],
    goal: { type: 'boss', kind: 'zero', hp: 0.85 },
    level: 14,
    crowd: 9,
    hurt: 0.24,
    guns: ['railgun', 'plasma', 'mindray'],
    gunLevel: 4,
    perks: ['hollow', 'hollow', 'tough', 'tough', 'hands'],
    mix: [['parasite', 0.05]],
    beats: [[42, 'supply']],
    star3: { type: 'time', s: 65 },
    reward: 150,
    radio: [
      [1, OKAFOR, "That's him. That's Patient Zero. Elias, if you can still hear me... I'm sorry."],
      [8, HALE, 'Watch the floor: where it glows, tendrils are about to burst out.'],
      [28, OKAFOR, 'The lab lasers hurt it too! Use the consoles.'],
    ],
  },
];

/** The first three times you come down on the rope, before you know who is who. */
export const WELCOME: [who: string, line: string][] = [
  [HALE, 'Sweeper One, somebody is alive down there. Go get them!'],
  [OKAFOR, 'That one is from my team. Please, get there in time!'],
  [HALE, 'One more survivor, Sweeper. They always know a trick or two.'],
];

/** Lose a mission and command sends better armor along for the next try: the share of the damage that is left after 1, 2, 3... losses. */
export const VEST = [1, 0.85, 0.72, 0.6];

export const opById = (id: string) => OPS.find((o) => o.id === id);

/** One line for the HUD and the result screen. */
export function goalText(g: Goal): string {
  switch (g.type) {
    case 'survive':
      return `Survive ${g.time} seconds`;
    case 'kill':
      return `Kill ${g.n} ${g.kind ? `${g.kind}s` : 'zombies'}`;
    case 'collect':
      return `Copy ${g.n} data drives`;
    case 'nests':
      return `Burn ${g.n} nests before they hatch`;
    case 'defend':
      return `Defend the generator for ${g.time} seconds`;
    case 'evac':
      return `Hold the landing zone for ${g.hold} seconds`;
    case 'boss':
      return 'Kill Patient Zero';
  }
}

export function star3Text(s: Star3): string {
  return s.type === 'time' ? `Finish in under ${s.s} seconds` : `Get hit ${s.n} times or less`;
}
