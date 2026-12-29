import { place, under } from './affine';
import { Sfx, SfxKind } from './audio';
import { bySize, Murmur, throatOf } from './sfx/horde';
import { crackFloor, cueCall, cueSouls, cueSpit, Entrance, Finale, type Kit, stageOf, STAGES, type Warn, warnCircle, warnCone, warnLane } from './bossShow';
import { baseStats, BOSS_KINDS, BOSS_NAMES, CARRY_OVER, COMBO_TIERS, DMG_UP, GUN_LEVELS, gunPower, EliteKind, ELITES, firesAs, multishot, PERKS, PerkDef, PIERCE, POWERUPS, PowerKind, RARITY_WEIGHT, RATE_UP, Stats, upgradeCost, upgradePrice, WEAPONS, WeaponDef, ZOMBIES, ZombieDef, ZombieKind } from './data';
import { Coach, type CoachSight } from './coach';
import type { Cue } from './music/conductor';
import { danger } from './danger';
import { Challenge, dailySetup, meta, RunReport, today } from './meta';
import { BossPlan } from './bossPlan';
import { diceOf } from './dice';
import { type Cast, castById, Casting, faces, FIRST_WAVE, specials, voiceOf } from './casts';
import { bossesOn, DRAFT, PURSE, ROUND, rushGrade, RUSH_HURT, SPOILS, waveAfter, waveName } from './rush';
import { bossAdds, BOSS_CROWD, SPECIAL_SHARE, STOP_GAP, STOP_PATIENCE, crowdSize, dmgScale, FIRST_BOSS, FIRST_SHOP, fodderHp, hpScale, KILL_CASH, HEALTH_DROP, LEVEL_HEAL, MISSION_HEALTH, MISSION_STOP, KILLS_PER_BRAIN, LIFESTEAL_BANK, MINI_CROWD, PERK_SLOTS, POOL_GRACE, POWER_DROP, ROOKIE, surge, waveSize, xpForLevel } from './pacing';
import { BORDER, isInnerGate, mapById, MapDef, WORLD_H, WORLD_W } from './maps';
import { World } from './world';
import { bake, type Recipe } from './bakery';
import { castBy, drawShape, falls, round, type Shine, STANDING, standing } from './world/cast';
import { drawTorches, type Torch, wantTorch } from './world/light';
import { Storm } from './world/storm';
import type { View } from './world/scene';
import { dried, GORE, splat, wantBlood } from './world/blood';
import { drawPools, type Liquid, wantPools } from './world/pools';
import { emptyBonus, GearBonus, gearDef, GearItem, gearValue, RARITY_COLOR, rollGear } from './gear';

export { WORLD_H, WORLD_W };

import { Input, STICK_RADIUS, type Stick, stickVec, type TouchButton } from './input';
import { tuneWeapon } from './upgrades';
import { EDGE, guide } from './guide';
import { FLASH_H, FLASH_OX, FLASH_W, flashSprite, type FlashStyle, fxFor, glintSprite, lightSprite, PRISM, RING_BOX, RING_R, ringSprite, TRACER_HEAD, tracerSprite, wantFlash } from './vfx';
import { BUTTON_SCALE, settings } from './settings';
import { COLORS, drawFace, mouthAt, type Said, speakerOf, speech } from './radio';
import { DANGER, floorRgb, goalRgb, helpRgb, hexOf, mapLight } from './readability';
import { BIG_BLAST, CameraRig } from './camera';
import { Haptics } from './haptics';
import { type Death, drawWreck, makeWreck, updateWreck, type Wreck } from './gore';
import { bar, dim, evenLines, FONT, HUD_AMBER, label, labelWidth, lifeBar, line, MONO, TEXT, topShade, trailing, warningStrip, widthOf } from './hud';
import { badge, disc, faceBadge, guideStick, gunPlate, hudPic, hudPixels, keyCap, mateBadge, plate, pointer, stick, timeRing } from './hudArt';
import type { NetMsg } from './net';
import { type Goal, type OpDef, WELCOME } from './campaign';
import { ballBit, bitsReady, drawBit, drawBitGlow, drawEliteRing, drawStars, drawSwayed, eggBit, moundBit, SCUTES, shieldBit } from './bugBits';
import { bloodOf, chipPic, dropPic, Shed, wantGibs } from './gibs';
import { chase, COIN_ROUND, type Drop, drawLoot, drawLootShadow, eachCoin, heapUp, type Loot, lootBeam, lootGlint, lootHeight } from './loot';
import { safeArea, shrink } from './safeArea';
import { Sharpness } from './sharpness';
import { speed } from './speed';
import { drawShot, type Shot } from './shots';
import { EYE_HALO, hasSwarm, loadSwarm, rawFrame, swarmDetail, swarmEyes, swarmEyeSpot, swarmFrame, swarmGlow, swarmOn, swarmShade, swarmSpan, swarmVis, swarmWalk, SWARM_WALK, wantSwarm } from './swarmArt';
import { drawRig, drawRigGlow, hasRig, hitRig, loadRig, newRig, RIG_GOO, rigEyes, rigReady, rigShade, RigState, updateRig, wantRig } from './bossRig';
import { LATER } from './load';
import { arriving, drawBeam, drawChopper, drawChopperGround, drawPool, drawRope, hoistOf, hovering, leaving, loadChopper, ROPE, type Chopper } from './chopper';
import { type Act, type Body, drawDowned, drawRunner, drawSoldier, ghostOf, GHOST_UNITS, IDLE, loadSoldier, type Look, MAG_OUT, newBody, soldierDetail, soldierReady, walk, wantLit, wantSoldier } from './soldier';
import { type EventKind, type Field, heavyGun, makeEvent, mirrorEvent, packEvent, Planner, standHere, type WaveEvent } from './events';
import { loadPieces } from './events/art';
import { drawStrip } from './events/strip';
import { drawGunSide, drawGunRim, drawGunTop, wantGunRim } from './gunArt';
import { type Award, News } from './news';
import { drawTool, drawToolShadow, healField, type Tool } from './toolArt';
import { BOOM_LIFE, boomReady, drawBoom, drawBurn } from './boom';
import { drawFire, drawPuff, fireReady, wantFire, wantPuffs } from './fire';
import { boneRow, drawBubble, fxDetail, drawBeamOf, drawBolt, drawCore, drawCrack, drawPiece, drawPieceShadow, drawRime, drawShock, drawSwirl, drawThrown, drawZap, iceRing, iceWave, type Piece, wantShocks } from './fx';
import { drawIcon } from './icons';
import { PERK_LIGHT } from './perkAtlas';
import { Paths } from './paths';
import { bend, freeWay, gaitOf, smooth, type Gait } from './steer';
import { crowdShare, shareLight } from './crowd';
import { othersThan, type Rule, spinGun, thisWeek } from './weekly';
import { Wheel } from './wheel';
import { ARM_FRAMES, armsSprite, bodySprite, eggSprite, eyeSpot, hasFeet, stamp, Tint, VARIANTS, warmZombieArt } from './zombieArt';

/** The painted floor of a map, for as long as its HD one is not there. */
let stopgap: { map: string; floor: HTMLCanvasElement } | null = null;

const PLAYER_R = 16;
const DASH_TIME = 0.18;
const DASH_COOLDOWN = 2.2;
/** A boss's blow sends you flying this long, and this fast at first. */
const FLING_T = 0.3;
const FLING_V = 900;
const COMBO_TIME = 2.5;
const FLASHLIGHT = 560;
/** Small bosses hit this much softer, and take this much longer between attacks. */
const MINI_DMG = 0.6;
const MINI_REST = 1.3;
const restOf = (z: Zombie) => (z.mini ? MINI_REST : 1);
const BLACKOUT = 0.955; // the wave event: only your torch, your shots and their eyes
const DARK_MUTATOR = 0.84; // "Lights out" stays properly dark; every other run uses the map's own level (readability.ts)
/** The most light that explosions, muzzle flashes and the like may add up to on one spot. */
const MOST_LIGHT = 0.8;
/** The soldier is drawn bigger than the hit circle so your eye finds them first. Hits are unchanged. */
const HERO_SCALE = 1.28;

interface Bullet {
  kind: 'bullet' | 'flame' | 'rocket' | 'frost';
  x: number;
  y: number;
  /** A fresh shot: the body it was fired from. Whoever is between that and the muzzle gets hit too. */
  from?: { x: number; y: number };
  /** And how long ago it left the gun, within the frame it was fired in. */
  late?: number;
  vx: number;
  vy: number;
  dmg: number;
  life: number;
  max: number;
  pierce: number;
  ricochet: number;
  hits: number[];
  color: string;
  width: number;
  canExplode: boolean;
  /** Payload perk: this round explodes on its first hit. */
  payload?: boolean;
  /** Rockets: what Lucky Shot, Explosive Rounds and Payload made of it when it was fired. */
  crit?: boolean;
  twice?: boolean;
  /** Saw discs: wall bounces left (drawn as a spinning blade). */
  bounce?: number;
  /** Acid Cannon: bursts into a pool of acid that eats zombies. */
  goo?: boolean;
  /** Swarm Launcher: steers toward the nearest zombie. */
  homing?: boolean;
  /** Rocket blast radius. */
  blast?: number;
  /** Glaive: flies out, then curves back to whoever threw it. */
  boomerang?: boolean;
  back?: boolean;
  /** Harpoon: skewers zombies and shoves them hard (into walls, for bonus damage). */
  harpoon?: boolean;
  /** A teammate's shot drawn for show; their own game does the damage. */
  ghost?: boolean;
  /** Mind Ray: hits soak a zombie's will until it turns. */
  charm?: boolean;
  /** The gun that fired it (picks its tracer and impact look, see vfx.ts). */
  fx?: string;
  /** From a friend's turret. */
  by?: string;
}

/** Patient Zero's three forms and the attack timers for each. */
interface ZeroState {
  phase: 1 | 2 | 3;
  /** Seconds left in a transformation (it can't be hurt meanwhile). */
  trans: number;
  tendril: number;
  summon: number;
  yank: number;
  /** Psychic pull wind-up. */
  yankT: number;
  laser: number;
  /** Eye laser: aiming (warn) then sweeping. */
  laserW: number;
  laserT: number;
  laserA: number;
  laserDir: number;
  laserHit: object[];
}

interface Zombie {
  id: number;
  def: ZombieDef;
  x: number;
  y: number;
  kx: number;
  ky: number;
  hp: number;
  maxHp: number;
  speed: number;
  dmg: number;
  r: number;
  flash: number;
  /** Looks only: how far the last hit knocked the body off its feet, and which way. Springs back. */
  jolt?: number;
  joltA?: number;
  /** What hit it last, for the death effect. */
  how?: Death;
  /** Looks only: its life bar. The share of life last seen, the pale part behind it and the seconds it stays up. */
  bar?: { now: number; was: number; t: number };
  slow: number;
  burn: number;
  attackCd: number;
  bladeCd: number;
  phase: number;
  /** How it comes at you (see steer.ts). */
  gait: Gait;
  /** Seconds since it came in, for as long as nobody has seen it: it runs until then. */
  hid?: number;
  /** A boss: how hard it is running to get back in front of you, 0 to 1, and seconds to its next step. */
  run?: number;
  stepT?: number;
  /** Push from neighbours that stand too close, added to its next step. */
  sx: number;
  sy: number;
  /** Swarm frame drawn this tick (for the glow pass). */
  bugF?: number;
  /** Swarm bosses: the animated Blender part rig (drawn this tick if rigOn). */
  rig?: RigState;
  rigOn?: boolean;
  /** Bosses: how many of its health marks it has passed (looks only), and that its end has been staged. */
  stage?: number;
  gone?: boolean;
  /** Co-op guests: when the warnings they see now began. */
  cues?: Record<string, { at: number; seen: number }>;
  face: number;
  dead: boolean;
  spitCd: number;
  tx?: number;
  ty?: number;
  /** `holes`: where the ones it calls are about to climb out. */
  boss?: { state: 'walk' | 'windup' | 'charge'; t: number; dx: number; dy: number; summon: number; holes?: { x: number; y: number }[] };
  brood?: { lay: number; spit: number };
  leap?: { state: 'walk' | 'crouch' | 'leap'; t: number; dx: number; dy: number };
  elite?: EliteKind;
  mini?: boolean;
  buff: number; // seconds of screamer rage left
  abilityCd: number; // screamer scream / necromancer raise / egg hatch / electric zap timer
  chill: number; // freeze-ray hits soaked up; enough of them freeze the zombie solid
  frozenT: number;
  plates: number; // armored soldier plates left
  plateHp: number;
  zapT: number; // electric zombie charging a zap
  jug?: { slam: number; windup: number; spent: number; told?: boolean }; // spent: out of breath after a charge, its back wide open
  dig?: { state: 'walk' | 'under' | 'rise'; t: number }; // burrower
  ghostT: number; // wraith: seconds left passing through walls (can't be hit)
  fuse: number; // bomber, or a bloater a blast got to: seconds until it goes off (0 = not lit)
  reap?: { sweep: number; windup: number; aim: number; blink: number; orbs: number; summoned: boolean };
  sludge?: { mortar: number; drip: number; splits: number }; // The Sludge King
  titan?: { boulder: number; nova: number; windup: number; enraged: boolean }; // The Frost Titan
  lurk?: boolean; // mimic: still pretending to be a supply crate
  stun?: number; // roller: dizzy after rolling into a wall (takes extra damage)
  pin?: number; // harpooned: seconds left in which a wall slam hurts
  pinDmg?: number;
  /** Pinball: seconds until it can be sent flying again. */
  flung?: number;
  /** Co-op: who hit it last ('' = you). When a fire, a wall or a train finishes it, the kill is theirs. */
  by?: string;
  gen?: number; // Mitosis blob: 0 = full size, splits twice
  /** It belongs to the wave event (see src/events): whose it is, where that sends it, and that it dug itself in. */
  role?: EventKind;
  will?: { x: number; y: number };
  sunk?: boolean;
  /** Eggs: seconds from laid to hatched. */
  brew?: number;
  latch?: number; // parasite: seconds left clinging to you
  guard?: number; // shield brute: damage the riot shield can still soak before it breaks (0 = broken)
  latchA?: number;
  psi: number; // Mind Ray hits soaked up
  charm: number; // seconds left fighting for you
  prey?: number; // who a turned zombie is going for
  regenT: number; // mutant: seconds since it last got hurt
  healing?: boolean;
  yank?: { cd: number; windup: number; tx: number; ty: number }; // psyker
  zero?: ZeroState;
  /** Co-op guests: where the host last saw this zombie (we glide toward it). */
  nx?: number;
  ny?: number;
}

interface Train {
  y: number; // track center
  dir: 1 | -1;
  phase: 'idle' | 'warn' | 'go';
  t: number;
  x: number; // left edge
  hitPlayer: boolean;
  hitBoss: number[];
}

const TRAIN_LEN = 1100;
const TRAIN_SPEED = 1600;

interface Bolt {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  color: string;
}

/** Something the host tells its friends: a number, a word or a spot. */
type Told = string | number | boolean | undefined | { x: number; y: number };
/** What a surprise shows and plays through its field goes to friends in co-op by these names, in as few digits as will do. */
const SHOWN = ['say', 'banner', 'warn', 'text', 'sfx', 'buzz', 'jolt', 'flash', 'light', 'puff', 'chip', 'spark', 'dirt', 'crack', 'highlight'] as const;
const short = (v: Told): Told => (typeof v === 'number' ? Math.round(v * 100) / 100 : v && typeof v === 'object' ? { x: Math.round(v.x), y: Math.round(v.y) } : v);

/** '#rrggbb' as the open 'rgba(r,g,b,' that rings take. */
const rgbOf = (hex: string) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},`;
const isBoss = (z: Zombie) => BOSS_KINDS.has(z.def.kind);
/** Burrowed or ghostly: bullets, blasts and blades pass right through. */
const intangible = (z: Zombie) => z.ghostT > 0 || z.dig?.state === 'under' || !!z.sunk;
/** Not something your guns should hit: intangible, or turned to your side. */
const offLimits = (z: Zombie) => intangible(z) || z.charm > 0;

/** The line under a big banner. */
const BANNER_SUB = '#ffcdbd';

/** Patient Zero's tendrils: a red line on the floor, then spikes burst out along it. */
interface Spike {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Warning time left; below zero it's erupting. */
  t: number;
  hit: object[];
  soft: number;
}
const SPIKE_WARN = 0.85;
const SPIKE_LIFE = 0.45;
const SPIKE_W = 26;

/** Hive Lab consoles: stand on one to arm a laser sweep across the whole map. */
interface Console {
  x: number;
  y: number;
  axis: 'x' | 'y';
  hold: number;
  cd: number;
  phase: 'idle' | 'warn' | 'sweep';
  t: number;
  pos: number;
  dir: number;
  hit: object[];
}
const CONSOLE_R = 48;
/** Story: how many seconds before the landing zone is held the chopper shows up. */
const CHOPPER_IN = 3;
const CONSOLE_CD = 32;
const SWEEP_TIME = 2.6;

/** Railgun and Plasma Cutter beams. */
interface Beam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  max: number;
  color: string;
  width: number;
  /** Sniper vapor trail: a faint line that hangs in the air instead of a hot beam. */
  soft?: boolean;
  /** Plasma Cutter: 0 (cold) to 1 (melting through). Drawn as twisting strands around a core. */
  plasma?: number;
  /** A round from the chopper's door gun: a streak on its way from one end to the other. */
  round?: boolean;
}

/** Story mode: where an op stands. */
interface OpState {
  t: number;
  n: number;
  hits: number;
  done: boolean;
  /** Once it is won: seconds until the results, and until the last word on the radio (0: none). */
  end: number;
  last: number;
  radio: number;
  /** How many of the mission's surprises have come up, and when the next nest does. */
  beat: number;
  next: number;
  /** `got`: seconds of it copied. */
  drives: { x: number; y: number; got: number }[];
  gen: { x: number; y: number; vx: number; vy: number; hp: number; max: number; hurt: number } | null;
  /** `gunT`, `round`: when the door gunner fires next, and which round of the burst that is. */
  zone: { x: number; y: number; r: number; hold: number; gunT: number; round: number } | null;
}

export interface OpResult {
  op: OpDef;
  won: boolean;
  time: number;
  hits: number;
  hpFrac: number;
  summary: RunSummary;
}
const SWEEP_R = 215;
const SWEEP_ARC = 1.05;
/** The Juggernaut's ground slam: a small one shakes less ground. */
const slamReach = (z: Zombie) => (z.mini ? 180 : 240);
/** Its warning: just long enough to run out of the circle. */
const SLAM_T = 1.15;
/** How fast a boss charges, and how far. The Juggernaut stops a little behind you, so its back stays in view. */
const CHARGE_V = 540;
const chargeReach = (z: Zombie, d: number) => (z.jug ? Math.min(432, d + 150) : 432);
/** Seconds of notice before the brood spits, the Reaper lets go of his souls and the Abomination calls runners. */
const SPIT_CUE = 0.5;
const ORB_CUE = 0.6;
const CALL_CUE = 0.8;
/** While this much is left until its next bite, a zombie still shows the last one. */
const BITING = 0.45;
/** Below this share of its health the Frost Titan gets angry. */
const TITAN_RAGE = 0.5;
/** Radians a second of Patient Zero's laser. */
const LASER_V = 1.3;

/** A boss's timers. Friends in co-op draw its warnings and its moves from them. */
const timersOf = (z: Zombie) => [z.brood?.spit, z.brood?.lay, z.reap?.orbs, z.boss?.summon, z.sludge?.mortar, z.titan?.boulder, z.zero?.tendril].map((t) => t ?? 0);

/** The same on the friend's side: the timers in hundredths, then the places where the ones it calls climb out. */
function setTimers(z: Zombie, row: number[]) {
  const [spit, lay, orbs, summon, mortar, boulder, tendril] = row.map((t) => t / 100);
  if (z.brood) Object.assign(z.brood, { spit, lay });
  if (z.reap) z.reap.orbs = orbs;
  if (z.sludge) z.sludge.mortar = mortar;
  if (z.titan) z.titan.boulder = boulder;
  if (z.zero) z.zero.tendril = tendril;
  if (!z.boss) return;
  const at = row.slice(7);
  z.boss.summon = summon;
  z.boss.holes = at.length ? at.flatMap((x, i) => (i % 2 ? [] : [{ x, y: at[i + 1] }])) : undefined;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  grow: number;
  color: string;
  drag: number;
  decal: boolean;
  glow: boolean;
  /** Drawn as a motion streak this many seconds of travel long (sparks). */
  streak?: number;
  /** A spent casing: tumbles, then stays on the floor. */
  casing?: { w: number; h: number; a: number; spin: number; rim?: string; lands: [SfxKind, vol: number, pitch: number] };
  /** Something wet. Everything else that is solid is a splinter. */
  drop?: boolean;
}

/** A muzzle flash or impact flare: a cached sprite drawn for a few frames. */
interface Flash {
  x: number;
  y: number;
  a: number;
  life: number;
  max: number;
  size: number;
  style: FlashStyle | 'glint';
  color: string;
  variant: number;
}

/** An explosion's fireball and shockwave (the sparks and smoke are particles). */
interface Boom {
  x: number;
  y: number;
  r: number;
  life: number;
  max: number;
  toxic: boolean;
  turn: number;
  flip: boolean;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  life: number;
  /** Running total of damage you took (the one number that keeps counting). */
  hurt?: number;
  /** Running total on one zombie: quick hits add up instead of piling up. */
  zid?: number;
  sum?: number;
  crit?: boolean;
  /** Seconds since it last grew (it pops when it does). */
  pop?: number;
  /** The running total of a poison pool you're standing in. */
  pool?: boolean;
}

/** Whoever is out there: you, a friend, or the generator. */
interface Someone {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
}

interface Pickup extends Drop {
  /** Still under a boss that is coming apart, and how long it flies free once that has blown. */
  held?: boolean;
  fly?: number;
  /** Left lying since the wave before. */
  old?: boolean;
  /** Only for show: when it dropped, and where its spin started (0 to 1). */
  born?: number;
  seed?: number;
}

export type DeployKind = 'turret' | 'mine' | 'barricade' | 'medic';

interface Deployable {
  kind: DeployKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  t: number; // fire cooldown / mine arming / heal pulse
  life: number; // seconds left (Infinity for barricades and mines)
  angle: number;
  r: number;
  /** The friend who put it down. */
  by?: string;
  // Only for show: seconds since it was put down, where a turret's gun points, its recoil and its shot count.
  age?: number;
  look?: number;
  kick?: number;
  shots?: number;
}

export const DEPLOYS: Record<DeployKind, { name: string; desc: string; price: (wave: number) => number }> = {
  turret: { name: 'Auto-turret', desc: 'Shoots the nearest zombie for 60s', price: (w) => 200 + w * 8 },
  mine: { name: 'Land mines (x3)', desc: 'Blow up whatever steps on them', price: (w) => 90 + w * 3 },
  barricade: { name: 'Sandbag wall', desc: 'Blocks zombies until they chew through', price: (w) => 110 + w * 4 },
  medic: { name: 'Healing station', desc: 'Heals you while you stand near it, 40s', price: (w) => 160 + w * 5 },
};

const KINDS = Object.keys(ZOMBIES) as ZombieKind[];
const WEAPON_BY_ID = new Map(WEAPONS.map((w) => [w.id, w]));
const POWER_KINDS: PowerKind[] = ['nuke', 'rage', 'freeze', 'ammo', 'cash'];
const DEPLOY_KINDS = Object.keys(DEPLOYS) as DeployKind[];
const SNAP_EVERY = 1 / 15;
const STATE_EVERY = 1 / 20;
const REVIVE_TIME = 3;
const REVIVE_RANGE = 70;

/** Suit colors per co-op slot: body, backpack, helmet. Slot 0 is the solo look. */
export const SUITS = [
  ['#3d5a3a', '#2e4430', '#56784f'],
  ['#34507a', '#253a5a', '#5a7ab0'],
  ['#7a5a2a', '#5a401c', '#b08a4a'],
  ['#5e3a70', '#432a50', '#9064aa'],
];

/** The same as light as names have to be over a dark floor. */
const SUIT_NAMES = ['#c3ecab', '#a6cbff', '#ffd18a', '#e2b8ff'];

/** Another player in a co-op run. The host aims the horde at them; everyone draws them. */
export interface Ally {
  id: string;
  name: string;
  slot: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  down: boolean;
  revive: number;
  weapon: string;
  firing: boolean;
  dashing: boolean;
  fireT: number;
  /** Host: ignore "I'm down" from this guest for a moment after reviving them (it's stale). */
  grace: number;
  /** Busy with something else, asleep or without network. */
  away: boolean;
  /** On the field already? Newcomers pick their things first. */
  landed: boolean;
  /** Since when they are one or the other (Game.clock). */
  since: number;
  boons: Boons;
  /** Looks only: when one of their drones shoots next, how many shots that makes, and where each one points. */
  droneT: number;
  droneN: number;
  droneLook: number[];
}

/**
 * What a player's perks do outside of their own phone: how hard their turrets and fires hit, how much a kill of theirs
 * pays, from how far coins come to them, what their hits and kills leave behind, and what circles around them.
 */
const BOONS = ['power', 'pay', 'magnet', 'frost', 'pyre', 'blades', 'halo', 'drones', 'droneRate'] as const;
type Boons = Record<(typeof BOONS)[number], number>;
/** How fast saw blades turn, in radians a second, and how far out. The Ice Halo swings them wider. */
const BLADE_SPIN = 3.4;
/** What an Assault Rifle does to one target in a second, reloads included: everything in `power` is measured against it. */
const RIFLE = 150;
/** Flames and beams hit so often that not every one of their bounces can be a Chain Bomb. */
const MANY = 0.15;
/** How hard a blast is that has bounced on. */
const HOP = 0.4;
/** Frost Rounds: how far around a hit it gets cold. */
const FROST_R = 60;
/** Ice Halo: hits of the Freeze Ray that a touch of its blades counts for (ten freeze), how far the splinters fly, and for how long. */
const HALO_CHILL = 10;
const SHATTER_R = 100;
const SHATTER_T = 0.09;
/** Railstorm: seconds between two strikes at least, and how much of what the gun did in the meantime each one does. */
const STRIKE_T = 0.35;
const STRIKE = 0.5;
const bladeRadius = (halo: number) => (halo ? 92 : 78);
const boonRow = (boons: Boons) => BOONS.map((name) => Math.round(boons[name] * 100) / 100);
const boonsOf = (row: number[]) => Object.fromEntries(BOONS.map((name, i) => [name, Number(row?.[i]) || 0])) as Boons;

/** Not playing right now. The horde leaves them alone, and nobody waits for them. */
const absent = (a: Ally) => a.away || !a.landed;

/** Ways to die as numbers, for the messages between phones. 0 = nothing special. */
const DEATHS: Death[] = ['drop', 'throw', 'burn', 'freeze', 'blast', 'shred', 'slice', 'shock', 'acid', 'melt', 'void'];
const deathNo = (how?: Death) => (how ? DEATHS.indexOf(how) + 1 : 0);
/** What a guest did that the others should see: what it is, then its numbers. */
type Doing = (string | number)[];
/** A grenade on its way, as numbers and back. */
const grenadeRow = (g: Grenade) => [g.x, g.y, g.vx, g.vy, g.z, g.vz, g.fuse * 100, g.radius ?? 135, (g.vortex ? 1 : 0) | (g.cluster ? 2 : 0) | (g.bomblet ? 4 : 0) | (g.impact ? 8 : 0)].map(Math.round);
const grenadeOf = ([x, y, vx, vy, z, vz, fuse, radius, f]: number[]): Grenade => ({ x, y, vx, vy, z, vz, fuse: fuse / 100, radius, vortex: !!(f & 1), cluster: !!(f & 2), bomblet: !!(f & 4), impact: !!(f & 8), remote: true });
/** How long a black hole of the Singularity lasts. */
const HOLE_T = 1.5;
/** Flag of a hit that only landed on a riot shield. */
const ON_GUARD = 32;

type Mate = { id: string; name: string; slot: number };

/** What somebody has to know who comes into a co-op run that is going on. */
export interface Briefing {
  /** The last wave that was cleared. */
  cleared: number;
  /** The one that is on right now, as it was announced, or who leads the next one. */
  on: NetMsg | null;
  next: string;
  /** What a newcomer gets to keep up with the others. */
  cash: number;
}

interface PowerDrop {
  x: number;
  y: number;
  kind: PowerKind;
  life: number;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  max: number;
  life: number;
  color: string;
}

interface Light {
  x: number;
  y: number;
  r: number;
  life: number;
  max: number;
  color: string;
}

interface Grenade {
  x: number;
  y: number;
  /** A fresh one from a launcher: the body it was fired from, like Bullet.from. */
  from?: { x: number; y: number };
  vx: number;
  vy: number;
  z: number;
  vz: number;
  fuse: number;
  dmg?: number; // launcher shells carry their own damage and go off on contact
  radius?: number;
  impact?: boolean;
  /** Singularity: opens a black hole instead of exploding right away. */
  vortex?: boolean;
  /** Cluster Bomb: bursts into bomblets. */
  cluster?: boolean;
  bomblet?: boolean;
  crit?: boolean;
  twice?: boolean;
  /** How often its blast bounces on to somebody else. */
  ricochet?: number;
  /** Somebody else's, shown in flight only. */
  remote?: boolean;
  /** Whose it is, '' = the host's. */
  by?: string;
}

interface Spit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  /** The Reaper's soul orbs: no acid puddle, just a hit. */
  soul?: boolean;
  /** Webber globs: no damage to speak of, but they stick you in place. */
  web?: boolean;
  /** Icer shards: chill whoever they hit. */
  shard?: boolean;
  /** A boss's: see Game.softness. */
  soft?: number;
  /** Let go of in one breath with others: whoever one of them has already hit. */
  volley?: unknown[];
}
/** The first shot of a volley hurts in full. Right in front of a boss all of them hit, so the rest only do this much. */
const VOLLEY_REST = 0.25;

const spitDanger = (s: Spit) => (s.soul || s.web ? 'mind' : s.shard ? 'ice' : 'poison');
/** Solid spark and glow colors for enemy shots, matching DANGER. */
const SPIT_HEX = { mind: '#e15fff', ice: '#78d7ff', poison: '#96ff32' };
const shotOf = (s: Spit): Shot => (s.soul ? 'soul' : s.web ? 'web' : s.shard ? 'shard' : 'acid');

interface Puddle {
  x: number;
  y: number;
  r: number;
  life: number;
  max: number;
  kind: 'acid' | 'toxic' | 'sludge' | 'ice';
}

const PUDDLE_KINDS: Puddle['kind'][] = ['acid', 'toxic', 'sludge', 'ice'];

/** Everything that burns you: a bright rim around a dark middle. */
const POISON: Liquid = { rim: `rgb(${DANGER.poison})`, deep: '#0c1f05', shine: '#a5e04e', bubble: '#dcff9c', alpha: 1 };
/** Your own acid: see-through yellow without the bright rim. */
const OWN_ACID: Liquid = { rim: '#8d8420', deep: '#5c5610', shine: '#fff3a0', bubble: '#fffbd0', tint: '#ffe92e', alpha: 0.72 };

/** Acid Cannon pools: yours, they only hurt zombies. Each player's own game owns its pools. */
interface Goo {
  x: number;
  y: number;
  r: number;
  life: number;
  max: number;
  dps: number;
  tick: number;
  /** A teammate's pool, drawn for show. */
  ghost?: boolean;
}

/** Singularity black hole: drags zombies in, then pops. */
interface Vortex {
  x: number;
  y: number;
  t: number;
  max: number;
  dmg: number;
  tick: number;
  /** The shell it came out of. */
  shell?: Grenade;
  /** Somebody else's, drawn for show. */
  remote?: boolean;
  by?: string;
}

/** The Sludge King's lobbed globs: a landing mark first, then a splash. */
interface Mortar {
  x: number;
  y: number;
  sx: number;
  sy: number;
  t: number;
  max: number;
  /** The Frost Titan's ice boulders: bigger, and they leave a sheet of ice. */
  ice?: boolean;
  /** See Game.softness. */
  soft: number;
}

/** The Frost Titan's frost nova: a ring of cold that rolls outward. Dash through it. */
interface Nova {
  x: number;
  y: number;
  r: number;
  max: number;
  hit: object[];
  soft: number;
}

/** Blizzards on the Frozen Outpost (and when the Titan rages): calm, a warning, then wind and snow. */
interface Blizzard {
  phase: 'calm' | 'warn' | 'blow';
  t: number;
  dir: number;
}

/** Refinery steam vents: hiss as a warning, then blast whatever stands on them. */
interface Vent {
  x: number;
  y: number;
  phase: 'idle' | 'warn' | 'blast';
  t: number;
  hit: object[];
}

const VENT_R = 62;
const MORTAR_R = 72;
/** How close you have to stay to a data drive for it to copy. */
const DRIVE_R = 96;
const VORTEX_R = 240;
const WEB_TIME = 2.2;
const BOULDER_R = 84;
const NOVA_W = 26;
const WIND = 100;

interface Barrel {
  x: number;
  y: number;
  hp: number;
  fuse: number;
  dead: boolean;
  big: boolean; // gas pump: bigger and a much bigger blast
  by?: string; // who set it off
}

interface OwnedWeapon {
  def: WeaponDef;
  level: number;
  ammo: number;
  reloadT: number;
  /** Not yours: the Hot Drop's minigun gets thrown away when it overheats, a supply drop's gun when it is empty. */
  loaner?: 'heat' | 'shots';
}

/** A gun thrown on the floor (a spent loaner): flies, bounces, then lies there steaming. */
interface TossedGun {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Height off the floor and its vertical speed. */
  h: number;
  vh: number;
  rot: number;
  vr: number;
  /** Seconds since it left your hands (it cools off and fades over time). */
  t: number;
  bounces: number;
}

/** The most shots a second that are fired one by one: with perks a minigun wants 90, and a phone has enough to draw. */
const MOST_SHOTS = 40;
/** Shots the loaner minigun takes to overheat, how fast it cools off, and the sidearm draw time. */
const HEAT_SHOTS = 150;
const HEAT_COOL = 0.035;
const SWAP_T = 0.65;
/** What a reload sounds like: the share of it at which the hand is there (HANDS in soldier.ts), and how far into the sound its loudest moment is. */
const RELOAD: [SfxKind, at: number, lead: number][] = [['magout', 0.13, 0], ['magin', 0.715, 0.12], ['cock', 0.93, 0.28]];
/** The parts of a long gun are heavier. */
const gunPitch = (def: WeaponDef) => clamp(1.3 - def.length / 110, 0.85, 1.12);
/** How far from your middle a zombie's edge stops: near enough to claw at you, but not on top of you. */
const ARM = 10;
/** With hardly anyone on your screen, whoever is still out of sight runs in at least this fast. */
const RUN_IN = 200;
/** How much room a boss needs between walls. Its legs reach over them, or half the gaps on the maps would stop it. */
const BOSS_BODY = 44;
/** Pinball: how hard a hit sends them off, how long before it can happen to them again, and what a wall or another body does to them, as a share of their health. */
const FLUNG = 800;
const FLUNG_REST = 1.1;
const BONK = 0.3;
/** What the small boss of a parade wave pays next to a real one: there are five times as many of them. */
const SIDE_PAY = 0.2;
/** The widest body that gets everywhere walkers do: an elite Tank. */
const WIDEST = 31;
/** How fast the Juggernaut turns, radians a second: it is heavy, and slower at it than you are at running round it. */
const JUG_TURN = 0.9;
/** What a rocket adds to its blast for the one it hits head on. */
const WARHEAD = 0.8;
/** A mind too strong for the Mind Ray burns instead. */
const MIND_BURN = 2.2;
/** Frozen solid, everything hurts more. */
const BRITTLE = 1.5;
/** After a charge it stands there gasping this long, with its back to whoever stepped aside. */
const SPENT_T = 2;
/** A boss that charges into a wall sees stars. */
const CRASH_T = 1.5;
/** A blast sets off the bombs around it this much later. */
const RIPPLE: [number, number] = [0.08, 0.26];
/** Blasts this close together count as one string. */
const STRING_T = 0.6;
/** A boss you have lost sight of comes after you this fast: a little slower than you can run. */
const BOSS_RUN = 190;
const hardlyAnyone = (wave: number) => 3.5 + 0.6 * wave;
/** The beat after the last kill of a wave. */
const CLEAR_T = 1.2;
/** A medkit further than an arm's length away stays there until you miss this much health. */
const SCRATCH = 10;
/** Multi kills: how many at once, the shout, its color, and how long time slows down for it. */
const BURSTS: [number, string, string, number][] = [
  [8, 'MULTI KILL!', '#ffd23f', 0.3],
  [15, 'MEGA KILL!', '#ff8a3a', 0.45],
  [25, 'MONSTER KILL!', '#ff3b3b', 0.6],
  [40, 'WIPEOUT!!', '#ff3bd0', 0.8],
];
/** Seconds until one of the same size or smaller is worth a shout again. */
const BURST_REST = 14;
/** What to press on a keyboard. */
const KEYS: Record<string, string> = { dash: 'SPACE', nade: 'G', deploy: 'F' };
/** This close, an enemy is more urgent than anything you are after. */
const CLAWS = 62;

export interface ShopItem {
  id: string;
  label: string;
  sub: string;
  price: number;
  enabled: boolean;
  /** The level a new gun comes at, or the one yours is at. */
  level?: number;
}

export interface RunSummary {
  wave: number;
  kills: number;
  cash: number;
  time: number;
  bestCombo: number;
  report: RunReport;
  perks: string[];
  weapons: string[];
}

/** A solo run frozen at a wave boundary, so it can be continued later (see Game.runSave / loadRun). */
export interface RunSave {
  v: 1;
  /** When it was saved (ms). */
  at: number;
  mode: string;
  label: string;
  challenge: Challenge | null;
  map: string;
  muts: string[];
  /** Waves cleared so far; the run continues with wave + 1. */
  wave: number;
  /** The perk for the cleared wave has not been picked yet. */
  perkPending: boolean;
  stats: Stats;
  perks: [string, number][];
  guns: { id: string; level: number }[];
  wi: number;
  cash: number;
  armor: number;
  nadesMax: number;
  hp: number;
  reviveLeft: number;
  reviveOffered: boolean;
  report: RunReport;
  kills: number;
  earned: number;
  time: number;
  bestCombo: number;
  gear: GearBonus;
  loot: GearItem[];
  kit: DeployKind[];
  /** Flow runs: run XP, level and level-up picks still owed (missing in older saves). */
  xp?: number;
  lv?: number;
  lq?: number;
  rr?: number;
  xs?: number;
  xw?: number;
}

/** Modes that are played in one sitting: they can't be continued, and they leave the run alone that waits to be. */
export const ONE_SITTING = ['campaign', 'daily', 'weekly'];

/** The modes where brains are only safe on the chopper. */
export const carriesHaul = (mode: string, challenge: Challenge | null) => (mode === 'endless' || mode === 'hardcore') && !challenge;
/** No chopper: half of the brains stay behind. */
export function halveHaul(r: RunReport) {
  if (r.brains <= 0 || r.haulLost) return;
  r.haulLost = Math.ceil(r.brains / 2);
  r.brains -= r.haulLost;
}

export interface Hooks {
  /** A menu lies over the fight: nothing to read may shine through it. */
  covered: () => boolean;
  /** A wave just began (solo, or co-op host). For analytics. */
  onWaveStart?: (wave: number) => void;
  onWaveCleared: (wave: number) => void;
  onGameOver: (s: RunSummary) => void;
  onPause: () => void;
  /** A moment worth clipping just happened (boss kill, massacre, big combo). */
  onHighlight?: (label: string) => void;
  /** The kill that makes you a better hunter of this kind. */
  onHunt?: (kind: ZombieKind, rank: number) => void;
  /** The fight lags. Returns true if there was something to switch off that the fight doesn't need. */
  onLag?: () => boolean;
  /** Solo death with no Second Wind left: offer a revive (free, or an ad, a token, diamonds). Call reviveNow() or endRun(). */
  onReviveOffer?: () => void;
  /** Story mode: an op was won. The picture stays for a moment before it ends. */
  onOpWon?: (r: OpResult) => void;
  /** Story mode: an op ended, won or lost. */
  onOpEnd?: (r: OpResult) => void;
  /** Hot Drop: the survivor made it to you. */
  onRescue?: () => void;
  /** On a mission: time for the perks you have saved up. Offer them, then set state back to 'playing'. */
  onPicks?: () => void;
  /** A surprise in the middle of a wave began or ended. For analytics. */
  onWaveEvent?: (kind: string, how: 'start' | 'won' | 'lost') => void;
}

/** Hot Drop: the civilian fleeing the horde when your chopper arrives. */
interface Survivor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  state: 'run' | 'safe' | 'dead';
  /** Seconds left sprawled on the floor after a stumble, and time until the next one. */
  trip: number;
  tripT: number;
  help: number;
}

/** Hot Drop: the chopper insertion that opens a solo survival run. */
interface HotDrop {
  phase: 'off' | 'heli' | 'live';
  t: number;
  dur: number;
  survivor: Survivor | null;
  /** Your real loadout, handed back when wave 1 ends. */
  borrowed: { weapons: OwnedWeapon[]; wi: number } | null;
  /** Where you came down, and seconds since (the chopper peels away). */
  at: { x: number; y: number };
  out: number;
  /** The chopper coming back to winch the rescued survivor out. */
  lift: { x: number; y: number; t: number } | null;
  /** Borrowed minigun heat, 0..1; at 1 it overheats and you throw it away. */
  heat: number;
  /** Countdown to the next overheating warning beep. */
  warnT: number;
}

const SURVIVOR_HP = 60;
/** Seconds after touchdown the survivor shrugs off most hits (a first-time player is still reading the screen). */
const SURVIVOR_GRACE = 1.2;
const SURVIVOR_SPEED = 100;
/** How wide a chopper's searchlight is on the floor. */
const SPOT = 105;
/** Seconds a picked perk's card takes to fly from the screen into you. */
export const PERK_FLIGHT = 0.3;
/** The ride home, in seconds: how long it takes to get here, then after you say yes: clip on, up the rope, away. */
const CALL = 1.5;
const CLIP_ON = 0.3;
const ABOARD = 1.35;
const HOME = 2.7;

/** The chopper that comes for you between waves (extraction runs). */
interface Ride {
  /** Seconds since it was called. */
  t: number;
  /** Seconds since you took the rope, or since you waved it off; -1 until then. */
  up: number;
  off: number;
}

export type State = 'menu' | 'playing' | 'between' | 'paused' | 'over';

export const WEAPON_BLURB: Record<string, string> = {
  pistol: 'Small and quick',
  smg: 'Good on the run',
  shotgun: 'Deadly up close',
  rifle: 'Good at everything',
  prism: '💎 Exclusive: a laser that slices through 10 zombies in a line',
  flamer: 'Sets the horde on fire',
  rocket: 'Big blast, bigger still for whoever it hits head on',
  minigun: 'Spins up, then shreds whole rows',
  launcher: 'Explodes on contact',
  sniper: 'Punches through 6 zombies',
  freeze: 'Freezes them solid, and ice makes them brittle',
  tesla: 'Lightning chains between zombies',
  crossbow: 'Bolts punch through 3 zombies',
  autoshotgun: 'Full-auto buckshot',
  ripper: 'Saw discs bounce off walls',
  railgun: 'Hold to charge, pierces everything in a line',
  plasma: 'A beam that heats up the longer it stays on target',
  mindray: 'Turns zombies to fight for you, burns bosses',
  acid: 'Leaves pools of acid that eat zombies',
  swarm: 'Three rockets that hunt zombies down',
  singularity: 'A black hole drags the horde in, then pops',
  glaive: 'A blade that flies out and comes back',
  harpoon: 'Skewers zombies; slam them into walls',
  cluster: 'Bursts into a ring of bomblets',
};

const BOSS_COLORS: Partial<Record<ZombieKind, string>> = { boss: '#c065ff', brood: '#ffcf5a', juggernaut: '#ff6a3a', reaper: '#7affea', sludge: '#c8ff3a', titan: '#bfe8ff', zero: '#ff5adc' };

const ELITE_KINDS = Object.keys(ELITES) as EliteKind[];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** How much of a flash is left when the player asked for soft ones. */
const soften = (left = 0.35) => (settings.flashes ? 1 : left);
/** Turns an angle toward another the short way round, at most `step`. */
const swing = (from: number, to: number, step: number) => from + clamp(Math.atan2(Math.sin(to - from), Math.cos(to - from)), -step, step);
/** Where on its way from (x0, y0) to (x1, y1) something first touches a circle, 0 to 1. Infinity if it doesn't, or only flies out of it. */
function touches(c: { x: number; y: number }, r: number, x0: number, y0: number, x1: number, y1: number) {
  const ox = x0 - c.x;
  const oy = y0 - c.y;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const near = ox * dx + oy * dy;
  if (near >= 0) return Infinity;
  const out = ox * ox + oy * oy - r * r;
  if (out <= 0) return 0;
  const len = dx * dx + dy * dy;
  const root = near * near - len * out;
  const t = root < 0 ? Infinity : (-near - Math.sqrt(root)) / len;
  return t <= 1 ? t : Infinity;
}

/** Distance from a point to a line segment. */
function segDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

const spriteCache = new Map<string, HTMLCanvasElement>();
/** A soft radial blob in one color, cached so glows cost one drawImage instead of a gradient. */
type GlowDot = (x: number, y: number, r: number, color: string, a: number) => void;

function glowSprite(color: string): HTMLCanvasElement {
  let c = spriteCache.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, color);
  g.addColorStop(0.5, color.startsWith('#') ? color + '99' : color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  spriteCache.set(color, c);
  return c;
}

/** Your jacket without a skin: white like on the title, a shade below the hair and the muzzle flash. */
const DEFAULT_JACKET = '#c9d2d8';
/** Hair of the squad, by slot: you know who is who even when the jackets are muddy. */
const HAIR = ['', '#4a4240', '#c0622a', '#e0b86a'];
/** The line of light around you. Nobody else on the field has a white one. */
const HERO_RIM = '225,242,255';
/** The ring around your feet, and what it blinks to when you are nearly dead. */
const RING = '90,225,255';
const RING_LOW = '255,255,255';
/** The trails of crystals and coins that fly to you. */
const XP_TRAIL = '#3ab4ff';
const XP_BLUE = '#5ae6ff';
const CASH_TRAIL = '#ffc03a';
/** The shock waves of the first waves: crits, the rescue, a new level, explosions. */
const FIRST_SHOCKS = ['rgba(255,230,140,1)', 'rgba(93,255,122,1)', 'rgba(69,196,255,1)', 'rgba(255,170,60,1)'];
const SURVIVOR: Look = { jacket: '#ff8a2b', rim: '255,206,160', civ: true };
/** How long the left arm needs for a throw. */
const TOSS_T = 0.42;
/** How long a shot lights up the one who fired it. */
const FLASH_T = 0.075;
/** Room between the shapes a dash leaves behind, and how long they stay. */
const GHOST_GAP = 44;
const GHOST_T = 0.32;
/** How long the fight takes to get back to full speed after a menu. */
const BACK_T = 0.7;
/** How much of the blood is gone when the next wave starts. */
const WASH = 0.35;

/** Who doesn't bleed red. The floor gets a dull shade of it: bright colors down there mean danger. */
const BLEEDS: Partial<Record<ZombieKind, keyof typeof GORE>> = { bloater: 'toxic', spitter: 'toxic', sludger: 'toxic', sludge: 'toxic', blob: 'slime', wraith: 'slime', reaper: 'slime', icer: 'chill', roller: 'chill', titan: 'chill', bomber: 'ember', juggernaut: 'ember', brood: 'amber', electric: 'amber', goldback: 'amber', psyker: 'violet', zero: 'violet' };
/** What color of blood a zombie leaves on the floor. */
const goreOf = (kind: ZombieKind) => GORE[BLEEDS[kind] ?? 'red'];

/** Swarm bugs with something on top of their sprite that moves or breaks off: shields, plates, rubble, bubbles. */
const LIVE_PARTS = new Set<string>(['shield', 'soldier', 'psyker', 'sludger']);

export class Game {
  state: State = 'menu';
  /** How the run ended: you got out, or finished the mission. */
  private won = false;
  /** The end of the story is on the screen (ending.ts): the song for it, and the helicopter that hangs there. */
  epilogue = false;
  private ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private zoom = 1;
  private zoomKick = 0;
  /** Set when the device can't hold ~45 fps in a big fight: zombies drop their animated arms and feet. */
  liteZombies = false;
  readonly sharp = new Sharpness();
  private cam = { x: WORLD_W / 2, y: WORLD_H / 2 };
  private ground!: HTMLCanvasElement;
  /** The HD map: floor, props, walls and lamps. */
  private world = new World(() => {
    this.ground = this.buildGround(this.map, true);
  });
  private view: View = { x: 0, y: 0, hw: 0, hh: 0, px: 1, lite: false };
  /** How the world lands on the screen this frame: canvas pixels per unit, and where (0, 0) falls. */
  private base = { k: 1, e: 0, f: 0 };
  /** The canvas is turned for a sprite right now (see turnTo). */
  private turned = false;
  /** The flashlight beam with the shadows walls cut out of it. */
  private beam: HTMLCanvasElement;
  private bctx: CanvasRenderingContext2D;
  map: MapDef = mapById('lot');
  private decals: HTMLCanvasElement;
  private dctx: CanvasRenderingContext2D;
  private light: HTMLCanvasElement;
  private lctx: CanvasRenderingContext2D;
  private vignette: HTMLCanvasElement | null = null;

  // Run state
  stats: Stats = baseStats();
  perkCounts = new Map<string, number>();
  /** Flow runs: XP gems fill a bar and every level is a perk pick on the spot (see gainXp). */
  xp = 0;
  xpLevel = 0;
  /** Extraction: choppers you waved off this run (each adds +25% to the haul if you get out). */
  choppersPassed = 0;
  /** Perk rerolls left this run. */
  rerolls = 2;
  private payloadN = 0;
  /** Multishot, for guns that fire something bigger than bullets: the part of a shot that is still owed. */
  private moreShots = 0;
  /** Seconds since the last lightning of a Railstorm. */
  private strikeT = 0;
  private prismN = 0;
  /** Level-up picks earned but not taken yet (several can land from one big blast). */
  levelsQueued = 0;
  /** Perks you may pick for something else than a level: saving the survivor. */
  bonusPicks = 0;
  /** Seconds of fighting since a screen last came up by itself. */
  sinceStop = 0;
  /** A level-up that nobody has been told about yet. */
  private levelled = false;
  private xpPulse = 0;
  /** Auto-fire's current target, kept while it stays valid so the aim doesn't flicker between zombies. */
  private autoTarget: Zombie | null = null;
  weapons: OwnedWeapon[] = [];
  wi = 0;
  cash = 0;
  armor = 0;
  wave = 0;
  grenadesMax = 2;
  private grenadeCount = 2;
  private p = { x: 0, y: 0, hp: 100, angle: 0, vx: 0, vy: 0 };
  /** Touch aim assist (see assistAim). Saved per device by the pause menu toggle. */
  aimAssist = true;
  /** First-run coach tips: which step is showing (-1 = off) and progress toward finishing it. */
  /** First solo run only: tips that show up when they help. */
  private coach: Coach | null = null;
  private drop: HotDrop = Game.emptyDrop();
  private ride: Ride | null = null;
  private fireCd = 0;
  /** Parts of a round that shots worth more than one have used up (see `fire`). */
  private spent = 0;
  private spin = 0;
  private dashT = 0;
  private dashCd = 0;
  private dashDir = { x: 0, y: 0 };
  private novaCd = 0;
  private hurtFlash = 0;
  /** Red arcs at the screen edge pointing at whatever just hurt you (angle from the player, time left). */
  private hitMarks: { a: number; t: number }[] = [];
  private zombies: Zombie[] = [];
  private bullets: Bullet[] = [];
  private particles: Particle[] = [];
  private flashes: Flash[] = [];
  private booms: Boom[] = [];
  private wrecks: Wreck[] = [];
  /** What is dealing damage right now, for hit and death effects. */
  private how: Death | undefined;
  private texts: FloatText[] = [];
  private pickups: Pickup[] = [];
  private heapT = 0;
  private powers: PowerDrop[] = [];
  private active: Record<PowerKind, number> = { nuke: 0, rage: 0, freeze: 0, ammo: 0, cash: 0 };
  private rings: Ring[] = [];
  private lights: Light[] = [];
  private grenades: Grenade[] = [];
  private spits: Spit[] = [];
  private puddles: Puddle[] = [];
  /** The outline of all poison on screen this frame. */
  private poison: Path2D | null = null;
  private goos: Goo[] = [];
  private vortexes: Vortex[] = [];
  private mortars: Mortar[] = [];
  /** Ice Halo: splinters in the air. */
  private shards: { x: number; y: number; dmg: number; t: number; by: string }[] = [];
  private vents: Vent[] = [];
  private ventWarned = false;
  private webT = 0;
  /** Chilled by icers, shards and the Titan: slower until it wears off. */
  private chillT = 0;
  private chillK = 1;
  private novas: Nova[] = [];
  private blizzard: Blizzard = { phase: 'calm', t: 30, dir: 0 };
  private blizzardWarned = false;
  private storm = new Storm();
  private spikes: Spike[] = [];
  private consoles: Console[] = [];
  private consoleWarned = false;
  /** Lab power: seconds until the next cut, and seconds left in a cut. */
  private power = { t: 45, out: 0 };
  private charge = 0;
  private beams: Beam[] = [];
  private heat = { id: -1, n: 0 };
  /** Psyker / Patient Zero pull: you're dragged toward (x, y) for t seconds. */
  private pull = { x: 0, y: 0, t: 0 };
  /** Which way a boss's blow is sending you (see fling). */
  private flung = { x: 0, y: 0, t: 0 };
  private latchWarned = false;
  /** Who is on the radio with what: `t` seconds are left of `all`. */
  private subtitle = { who: '', text: '', t: 0, all: 0 };
  /** Where that is on the screen, while somebody talks. */
  private radioBox: { x: number; y: number; w: number; h: number } | null = null;
  /** Story mode op being played (null in every other mode). */
  op: OpDef | null = null;
  /** Share of the mission's damage that is left once command has sent better armor (campaign.ts VEST). */
  private vest = 1;
  /** What last hurt the player (zombie kind, or 'hazard'), for the death analytics. */
  lastHitBy = '';
  /** The boss on the field, if there is one: some of the things that hit you are its work. */
  bossHere(): ZombieKind | undefined {
    return this.zombies.find((z) => BOSS_KINDS.has(z.def.kind))?.def.kind;
  }
  private opS: OpState = Game.emptyOp();
  private barrels: Barrel[] = [];
  private toSpawn = 0;
  private spawnT = 0;
  private clearT = -1;
  private kills = 0;
  private earned = 0;
  private runTime = 0;
  private clock = 0;
  private rig = new CameraRig();
  private slowT = 0;
  private hitstop = 0;
  /** Light over the whole screen, from a spot in the world or in from the edges. */
  private glare: { t: number; max: number; color: string; at: { x: number; y: number } | null; power: number } = { t: 0, max: 1, color: '#ffffff', at: null, power: 0 };
  /** A picked perk whose card is still on its way to you. `evo` = the name of an evolution. */
  private perkFx = { t: 0, color: '', evo: '' };
  private nextId = 1;
  private bladeAngle = 0;
  private droneT: number[] = [];
  /** Where each drone looks, for show. */
  private droneLook: number[] = [];
  private banner = { text: '', sub: '', t: 0, color: '#fff', subColor: BANNER_SUB };
  private shout = { text: '', t: 0, color: '#ffd23f', warn: false };
  /** Bottom of the readouts at the top middle: messages start below it and damage numbers fade out under it. */
  private hudTop = 32;
  /** How far the small news at the lower edge has moved up to make room. */
  private newsUp = 0;
  /** The same, plus the message that is showing: damage numbers fade out under this line. */
  private textTop = 32;
  private cashPulse = 0;
  /** How long the coin beside your money has been turning. */
  private coinTurn = 0;
  /** The most enemies this wave ever had left, for its progress bar. */
  private waveSeen = { wave: 0, most: 1 };
  private combo = 0;
  private comboT = 0;
  private comboPop = 0;
  private bestCombo = 0;
  private heartT = 0;
  private ghosts: { x: number; y: number; life: number; pic?: HTMLCanvasElement }[] = [];
  /** How everybody moves: you = -1, allies by slot, the survivor = -50. */
  private bodies = new Map<number, Body>();
  /** When (on this.clock) you last fired and last threw something. */
  private shotAt = -9;
  private tossAt = -9;
  /** Recoil kick on the player's arms, set on each shot and eased back. */
  private kick = 0;
  private kickTwist = 0;
  /** A pump or bolt gun's casing, waiting for the action to cycle. */
  private eject: { t: number; def: WeaponDef } | null = null;
  /** The way to you, for walkers and for bosses, and seconds until it is worked out again. */
  private paths!: Paths;
  private bossPaths!: Paths;
  private pathT = 0;
  /** Seconds since the last kill; drives the straggler rescue. */
  private quietT = 0;
  /** What the band was told last. */
  private cueKey = '';
  private bossGear = 0;
  private report: RunReport = Game.emptyReport();
  private reviveLeft = 0;
  /** The one revive per run has been offered. */
  private reviveOffered = false;
  /** Waiting on the revive offer screen. */
  awaitingRevive = false;
  /** Diamond-shop skin for this player (null = the slot's normal suit). */
  skin: string[] | null = null;
  private corpses: { x: number; y: number }[] = [];
  /** Guns thrown on the floor, and the time left drawing your sidearm after a throw. */
  tossed: TossedGun[] = [];
  /** The break between two waves: nothing hunts you, but the world goes on and you walk around in it. */
  calm = false;
  /** Bone armor that was shot off enemies. */
  /** Armor, shell and legs that came off. */
  private murmur = new Murmur();
  private shed = new Shed({
    solid: (x, y) => this.pointInWall(x, y),
    drip: (x, y, blood) => this.spawnParticle(x, y, rand(-14, 14), rand(-14, 14), rand(0.15, 0.35), rand(1.5, 3), blood, 3, true, false, 0, true),
    lands: (x, y, size, blood) => splat(this.dctx, 'drop', x, y, size * rand(1.1, 1.9), 0, blood, 0.7),
  });
  swapT = 0;
  private nadeBlast = false;
  private cause: '' | 'train' | 'barrel' | 'vent' | 'pin' | 'laser' = '';
  private burst = 0;
  private burstT = 0;
  /** When each size of multi kill may be celebrated again, and the next combo to call out in this wave. */
  private burstRest = BURSTS.map(() => 0);
  private comboNext = 0;
  private hitThisWave = false;
  readonly haptics = new Haptics();
  private news = new News();
  private killCam = { x: 0, y: 0, t: 0 };
  /** A boss walking in while the game is held (solo only), and the bosses you've met since the page opened. */
  private entrance: Entrance | null = null;
  private met = new Set<ZombieKind>();
  /** Bosses coming apart. */
  private finales: { f: Finale; z: Zombie; angle: number }[] = [];
  challenge: Challenge | null = null;
  private gear: GearBonus = emptyBonus();
  /** Gear found this run (already added to the stash). */
  loot: GearItem[] = [];
  kit: DeployKind[] = [];
  private deploys: Deployable[] = [];
  private bolts: Bolt[] = [];
  private trains: Train[] = [];
  mode = 'endless';
  /** The day the run was started on: a daily run may well go on past midnight. */
  day = today();
  mutators = new Set<string>();
  private trainWarned = false;
  modeLabel = '';
  brainsPulse = 0;
  private clean = false;

  // Co-op
  net: '' | 'host' | 'client' = '';
  myId = '';
  slot = 0;
  allies: Ally[] = [];
  /** Sends to one player by id, or to everyone with null. Set by main.ts while in a room. */
  netSend: ((to: string | null, m: NetMsg, fast?: boolean) => void) | null = null;
  down = false;
  reviveProg = 0;
  hostPaused = false;
  /** Guests: nothing from the host for a moment. */
  hostAway = false;
  /** Guests: comes in late, beside a friend. */
  private landing = false;
  /** Host: how the wave that is on was announced. */
  private announced: NetMsg | null = null;
  private invT = 0;
  private firing = false;
  /** Seconds since the trigger was last held (touch auto-reload). */
  private idleFire = 0;
  /** Width of the weapon plate in the HUD, which doubles as the swap / reload tap zone. */
  private plateW = 0;
  /** The guest whose shot, turret or fire is being worked out right now (host only). */
  private killer = '';
  /** How much harder you hit each kind, as far as it has come up in this run (guide.ts). */
  private edges: Partial<Record<ZombieKind, number>> = {};
  /** The guest who has already seen the next explosion: it was their rocket. */
  private seenBy = '';
  private netT = 0;
  private netHits: number[][] = [];
  private hitT = 0;
  private netEv: Told[][] = [];
  /** Co-op host: who died since the last snapshot, how, and which way they fell. */
  private netEnds: number[][] = [];
  /** Co-op host: what every friend has earned since they last heard of it. */
  private due = 0;
  /** Co-op guests: what you did that the others would like to see: rings of your perks, grenades, black holes. */
  private doings: Doing[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private input: Input,
    private sfx: Sfx,
    private hooks: Hooks,
  ) {
    // Nothing behind the game shines through, so the browser need not blend it with the page.
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.decals = document.createElement('canvas');
    // Everything paints on it in half world units; on normal and high graphics it holds twice the detail.
    const dk = settings.quality === 'low' ? 1 : 2;
    this.decals.width = (WORLD_W / 2) * dk;
    this.decals.height = (WORLD_H / 2) * dk;
    this.dctx = this.decals.getContext('2d')!;
    this.dctx.scale(dk, dk);
    this.light = document.createElement('canvas');
    this.lctx = this.light.getContext('2d')!;
    this.beam = document.createElement('canvas');
    this.bctx = this.beam.getContext('2d')!;
    this.setMap(meta.data.map);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.newRun();
    this.state = 'menu';
    loadSoldier();
    loadChopper();
    // Paint the detailed zombie sprites a kind at a time while the title screen is up,
    // so the first wave doesn't hitch painting them mid-fight.
    const defs = Object.values(ZOMBIES);
    const warm = () => {
      const d = defs.shift();
      if (!d) return;
      if (swarmOn()) {
        loadSwarm(d.kind, LATER);
        loadRig(d.kind, LATER);
      } else warmZombieArt([d]);
      setTimeout(warm, 30);
    };
    setTimeout(warm, 500);
  }

  // ---------------------------------------------------------------- setup

  resize() {
    this.vignette = null;
    const { innerWidth, innerHeight } = window;
    // The game's own pixels: the size of the page's on a phone, larger on a tablet or computer, or the readouts would be tiny there.
    const unit = shrink < 1 ? shrink : clamp(Math.min(innerWidth / 920, innerHeight / 440), 1, 1.9);
    this.input.unit = unit;
    this.dpr = this.sharp.ratio * unit;
    this.w = innerWidth / unit;
    this.h = innerHeight / unit;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.light.width = Math.ceil(this.w / 2);
    this.light.height = Math.ceil(this.h / 2);
    this.beam.width = this.light.width;
    this.beam.height = this.light.height;
    // Show roughly 410 world units across the short side of the screen (460 made zombies tiny on phones).
    const zoomFor = (short: number) => clamp(short / 410, 0.4, 1.8) / unit;
    const short = Math.min(innerWidth, innerHeight);
    this.zoom = zoomFor(short);
    // START takes a phone to full screen. Pictures get that size right away, or the tap would throw out all that are made already.
    const later = document.fullscreenEnabled && matchMedia('(pointer: coarse)').matches ? Math.max(short, Math.min(screen.width, screen.height)) : short;
    swarmDetail(zoomFor(later) * this.dpr);
    soldierDetail(zoomFor(later) * this.dpr * HERO_SCALE);
    hudPixels(this.dpr);
  }

  /** What to keep clear at the edges of the screen (notch, round corners, home bar), in the game's own pixels. */
  private get edge() {
    const u = this.input.unit;
    return { l: safeArea.left / u, t: safeArea.top / u, r: safeArea.right / u, b: safeArea.bottom / u };
  }

  /** Bakes the floor of a map into one big canvas. With `later` the HD one comes when it is ready. */
  private buildGround(map: MapDef, later = false): HTMLCanvasElement {
    const hd = this.world.floor(map, settings.quality === 'low' ? 1 : 1.5, later);
    if (hd) {
      stopgap = null;
      return hd;
    }
    if (stopgap?.map === map.id) return stopgap.floor;
    const g = document.createElement('canvas');
    g.width = WORLD_W / 2;
    g.height = WORLD_H / 2;
    const c = g.getContext('2d')!;
    c.scale(0.5, 0.5);
    map.ground(c);
    const { floor } = mapLight(map.id);
    c.globalCompositeOperation = floor.op;
    c.fillStyle = floor.color;
    c.fillRect(0, 0, WORLD_W, WORLD_H);
    c.globalCompositeOperation = 'source-over';
    stopgap = { map: map.id, floor: g };
    return g;
  }

  /** The rule of a weekly run (weekly.ts). */
  rule: Rule | null = null;

  /** Picks the mode (and with it the map and mutators) for the next run. */
  configure(mode: string, challenge: Challenge | null = null) {
    this.mode = mode;
    this.challenge = challenge;
    this.op = null;
    this.rule = null;
    if (challenge) {
      this.mutators = new Set(challenge.muts);
      this.setMap(challenge.map);
    } else if (mode === 'daily') {
      this.day = today();
      const d = dailySetup(this.day);
      this.mutators = new Set(d.mutators);
      this.setMap(d.map);
    } else if (mode === 'weekly') {
      const { rule, map } = thisWeek();
      this.rule = rule;
      this.mutators = new Set();
      this.setMap(map);
    } else {
      this.mutators = new Set(mode === 'endless' ? danger.muts(danger.pick) : []);
      this.setMap(meta.data.map);
    }
  }

  has(m: string) {
    return this.mutators.has(m);
  }

  /** Is there anything here to patch you up with? */
  get medkits() {
    return this.mode !== 'hardcore' && this.rule?.id !== 'blood';
  }

  /** Danger level of this run (0 to 5). */
  get danger() {
    return danger.of(this.mutators);
  }

  /** Story mode: set up an op (its map, guns and perks apply on the next newRun). */
  configureOp(op: OpDef, vest = 1) {
    this.mode = 'campaign';
    this.vest = vest;
    this.challenge = null;
    this.rule = null;
    this.mutators = new Set();
    this.op = op;
    this.setMap(op.map);
  }

  static emptyOp(): OpState {
    return { t: 0, n: 0, hits: 0, done: false, end: 0, last: 0, radio: 0, beat: 0, next: 5, drives: [], gen: null, zone: null };
  }

  /** Can a run on this map start at once: is it the current one, with its floor painted? */
  ready(id: string) {
    return this.map.id === id && this.world.hd && !this.sharp.waiting;
  }

  /** Is the floor of the map still being painted? */
  get painting() {
    return this.world.painting;
  }

  /** Behind the loading card: if the last fights ran smoothly, draw the next one a step sharper. */
  sharpen() {
    if (!this.sharp.waiting) return;
    this.sharp.step();
    this.resize();
  }

  /** Switches the arena; takes effect for the next run and the title screen. */
  /** Switches to a map. With `later` its floor is painted in small steps instead of all at once. */
  setMap(id: string, later = false) {
    const map = mapById(id);
    // What stood on the old one goes with it, and so do its pictures (world.floor).
    if (map !== this.map) this.consoles = this.vents = [];
    this.map = map;
    this.paths = new Paths(this.map);
    this.bossPaths = new Paths(this.map, BOSS_BODY);
    this.ground = this.buildGround(this.map, later);
    this.resetBarrels();
  }

  static emptyReport(): RunReport {
    return { wave: 0, kills: 0, killsByKind: {}, killsByWeapon: {}, bosses: 0, elites: 0, bestCombo: 0, grenadeKills: 0, brains: 0, trainKills: 0, ventKills: 0, pinKills: 0, barrelKills: 0, laserKills: 0, turned: 0, shaken: 0, hitsTaken: 0, revives: 0, bestBurst: 0, flawlessWaves: 0, time: 0, teamRevives: 0, coop: false };
  }

  /** Re-applies the graphics quality setting (also mid-run, from the pause menu). */
  applyQuality() {
    this.liteZombies = settings.quality === 'low';
    this.sfx.bugs = swarmOn();
    this.sharp.rest();
    this.resize();
    // The floor is baked sharper on High than on Low.
    if (this.world.hd) this.ground = this.buildGround(this.map);
  }

  newRun() {
    if (this.mode !== 'daily') this.day = today();
    this.callOffEvent();
    // The Daily Run throws the same dice for everyone.
    const dice = (what: string) => (this.mode === 'daily' ? diceOf(`${this.day} ${what}`) : Math.random);
    this.planner = new Planner(dice('surprises'));
    this.casting = new Casting(dice('line-ups'));
    this.casts.clear();
    this.bossPlan = new BossPlan(this.map.boss, dice('bosses'));
    this.bosses.clear();
    this.lastHitBy = '';
    this.coach = null;
    this.drop = Game.emptyDrop();
    this.ride = null;
    this.tossed = [];
    this.shed.clear();
    this.swapT = 0;
    this.liteZombies = settings.quality === 'low';
    this.sfx.bugs = swarmOn();
    this.sharp.rest();
    speed.reset();
    // Permanent training from the base screen.
    const t = (id: string) => meta.train(id);
    this.stats = baseStats();
    this.stats.maxHp += 10 * t('hp');
    this.stats.damage += 0.05 * t('dmg');
    this.stats.speed += 0.03 * t('speed');
    this.stats.crit += 0.02 * t('crit');
    this.stats.cash += 0.08 * t('greed');
    this.perkCounts.clear();
    this.xp = 0;
    this.xpLevel = 0;
    this.levelsQueued = 0;
    this.bonusPicks = 0;
    this.levelled = false;
    // The first wave may end in a stop however short it was.
    this.sinceStop = this.op ? STOP_GAP - MISSION_STOP : STOP_GAP;
    this.autoTarget = null;
    this.rerolls = 2;
    this.payloadN = this.moreShots = this.strikeT = 0;
    this.choppersPassed = 0;
    this.chopperAt = 0;
    // Equipped gear from the base screen.
    const g = (this.gear = meta.gearBonus());
    this.stats.maxHp += g.hp;
    this.stats.damage += g.dmg;
    this.stats.speed += g.speed;
    this.stats.crit += g.crit;
    this.stats.cash += g.cash;
    this.loot = [];
    this.kit = [];
    this.deploys = [];
    // Story ops hand out their own field kit, and some weeks there is only one gun.
    const loadout = this.op ? this.op.guns : this.rule?.gun ? [this.rule.gun] : meta.data.loadout.slice(0, meta.slots());
    this.weapons = loadout.map((id) => this.makeWeapon(WEAPONS.find((w) => w.id === id) ?? WEAPONS[0]));
    for (const w of this.weapons) w.ammo = this.weaponMag(w);
    this.wi = 0;
    this.luck = this.respins = this.blood = 0;
    this.spun = [];
    this.wheel = null;
    if (this.rule?.id === 'roulette') this.rollGun(1);
    this.cash = 75 * t('cash');
    this.armor = 0.03 * t('armor') + g.dr;
    this.wave = 0;
    this.grenadesMax = 2 + t('nades') + g.nades;
    this.grenadeCount = this.grenadesMax;
    this.reviveLeft = this.mode === 'hardcore' ? 0 : t('revive');
    this.reviveOffered = false;
    this.awaitingRevive = false;
    this.skin = meta.skinColors();
    this.wantBasics();
    this.getReady(this.op?.level ?? this.nextWave());
    wantPools();
    if (this.has('glass')) {
      this.stats.damage *= 2;
      this.stats.maxHp = Math.round(this.stats.maxHp * 0.5);
    }
    if (this.has('rich')) this.stats.cash *= 2;
    if (this.op) {
      this.kit = [...(this.op.kit ?? [])];
      for (const w of this.weapons) w.level = this.op.gunLevel;
      this.givePerks(this.op.perks);
      this.cash = 0;
    }
    this.givePerks(this.rule?.perks);
    // Boss Rush opens on a draft and the shop, so you never meet a boss with a bare pistol.
    if (this.rush) {
      this.cash += PURSE;
      this.xpLevel = this.levelsQueued = DRAFT;
      this.state = 'between';
    }
    this.opS = Game.emptyOp();
    this.consoles = (this.map.consoles ?? []).map((c) => ({ x: c.x, y: c.y, axis: c.axis, hold: 0, cd: 6, phase: 'idle', t: 0, pos: 0, dir: 1, hit: [] }));
    this.consoleWarned = false;
    this.power = { t: rand(40, 55), out: 0 };
    this.spikes = [];
    this.beams = [];
    this.charge = 0;
    this.heat = { id: -1, n: 0 };
    this.pull.t = 0;
    this.flung.t = 0;
    this.latchWarned = false;
    this.subtitle.t = 0;
    this.trains = (this.map.tracks ?? []).map((y, i) => ({ y, dir: i % 2 ? -1 : 1, phase: 'idle', t: rand(9, 14) + i * 5, x: 0, hitPlayer: false, hitBoss: [] }));
    this.trainWarned = false;
    this.vents = (this.map.vents ?? []).map((v, i) => ({ x: v.x, y: v.y, phase: 'idle', t: 4 + i * 1.7 + rand(0, 2), hit: [] }));
    this.ventWarned = false;
    this.webT = 0;
    this.chillT = 0;
    this.novas = [];
    this.blizzard = { phase: 'calm', t: rand(18, 26), dir: 0 };
    this.blizzardWarned = false;
    this.report = Game.emptyReport();
    this.edges = {};
    this.report.coop = !!this.net;
    this.corpses = [];
    this.bolts = [];
    this.p = { x: WORLD_W / 2, y: WORLD_H / 2, hp: this.stats.maxHp, angle: -Math.PI / 2, vx: 0, vy: 0 };
    if (this.net) {
      // Co-op squads start side by side.
      this.p.x += [-40, 40, 0, 0][this.slot] ?? 0;
      this.p.y += [0, 0, -40, 40][this.slot] ?? 0;
    }
    this.down = false;
    this.reviveProg = 0;
    this.invT = 0;
    this.hostPaused = this.hostAway = this.landing = false;
    this.netHits = [];
    this.netEv = [];
    this.netEnds = [];
    this.doings = [];
    this.due = 0;
    for (const a of this.allies) {
      a.down = false;
      a.revive = 0;
      a.firing = false;
    }
    this.cam = { x: this.p.x, y: this.p.y };
    this.zombies = [];
    this.bullets = [];
    this.particles = [];
    this.flashes = [];
    this.booms = [];
    this.wrecks = [];
    this.texts = [];
    this.pickups = [];
    this.powers = [];
    this.active = { nuke: 0, rage: 0, freeze: 0, ammo: 0, cash: 0 };
    this.rings = [];
    this.lights = [];
    this.grenades = [];
    this.spits = [];
    this.puddles = [];
    this.goos = [];
    this.vortexes = [];
    this.mortars = [];
    this.shards = [];
    this.ghosts = [];
    this.kills = 0;
    this.earned = 0;
    this.runTime = 0;
    this.dashCd = 0;
    this.dashT = 0;
    this.droneT = [];
    this.slowT = 0;
    this.rig.reset();
    this.haptics.reset();
    this.kick = 0;
    this.eject = null;
    this.combo = 0;
    this.comboT = 0;
    this.bestCombo = 0;
    this.burst = 0;
    this.burstT = 0;
    this.burstRest.fill(0);
    this.comboNext = 0;
    this.news.clear();
    this.hitMarks = [];
    this.killCam.t = 0;
    this.entrance = null;
    this.finales = [];
    this.spin = 0;
    this.resetBarrels();
    this.dctx.clearRect(0, 0, this.decals.width, this.decals.height);
  }

  /** Perks you have from the start. */
  private givePerks(ids: string[] = []) {
    for (const id of ids) {
      const perk = PERKS.find((x) => x.id === id);
      if (!perk) continue;
      perk.apply(this.stats);
      this.perkCounts.set(id, (this.perkCounts.get(id) ?? 0) + 1);
    }
    for (const w of this.weapons) w.ammo = this.weaponMag(w);
  }

  private resetBarrels() {
    this.barrels = this.map.barrels.map((b) => ({ x: b.x, y: b.y, hp: b.big ? 60 : 30, fuse: 0, dead: false, big: !!b.big }));
  }

  private makeWeapon(def: WeaponDef): OwnedWeapon {
    // Permanent Armory upgrades ride on a tuned copy of the gun.
    const tuned = tuneWeapon(def, meta.data.upgrades[def.id]);
    this.wantGun(def);
    return { def: tuned, level: 1, ammo: tuned.mag, reloadT: 0 };
  }

  /** The run level you are on, the one your badge shows. */
  get level() {
    return this.xpLevel + 1;
  }
  /** Perks you have earned and not picked yet. */
  get picks() {
    return this.levelsQueued + this.bonusPicks;
  }
  /** One of them is picked. */
  picked() {
    if (this.bonusPicks > 0) this.bonusPicks--;
    else this.levelsQueued--;
  }
  /**
   * May a screen come up by itself after this wave? If not, what you have earned waits for the next one, so that you get
   * to fight for a while in between. The shop and the chopper come when they come, and then the perks come along.
   */
  get stopDue() {
    return this.shopWave() || this.chopperWaiting() || this.bonusPicks > 0 || this.sinceStop >= STOP_GAP;
  }

  /**
   * Flow runs (solo, not story): perks come from XP level-ups, which are saved up and picked together after
   * some of the waves (stopDue), and the shop only opens by itself now and then (shopWave). Co-op keeps the old between-wave picks
   * because the host can't pause everyone's game for one player's level-up.
   */
  get flowRun() {
    return !this.net && !this.op;
  }
  /** Nothing is going on that anybody would want to see again. */
  get quiet() {
    return this.calm || (!this.zombies.some(isBoss) && this.zombies.filter((z) => !z.dead && !z.lurk && this.onScreen(z.x, z.y, -12)).length < 4);
  }
  /** You are in control of the soldier: in a wave, or in the break after it. */
  get live() {
    return this.state === 'playing' || (this.state === 'between' && this.calm);
  }
  /** XP for the next level: the first comes fast (wave 1), then a bit more than one level per wave. */
  xpNeed(level = this.xpLevel) {
    return xpForLevel(level);
  }
  /** The shop opens by itself after this wave (flow runs; between other waves it's a button). */
  shopWave(wave = this.wave) {
    return wave === FIRST_SHOP || wave % 5 === 0;
  }
  /** What the wave is called on screen. */
  private waveTitle() {
    const no = this.wave / 10;
    return this.rush && no <= ROUND ? `BOSS ${no} OF ${ROUND}` : waveName(this.mode, this.wave).toUpperCase();
  }
  /** The wave after the break: the boss in it, or who leads it and what they look like. */
  ahead() {
    const wave = this.nextWave();
    const boss = this.bossOf(wave);
    const cast = this.castOf(wave);
    return { wave, kind: boss, boss: boss && BOSS_NAMES[boss]!, mini: !!boss && wave % 10 > 0, cast, faces: boss ? [boss] : cast ? faces(cast, wave, this.map.natives) : [] };
  }
  /** Who leads a wave, or null when everyone comes. Settled the first time anybody asks. */
  castOf(wave: number): Cast | null {
    if (this.op || this.rush) return null;
    let cast = this.casts.get(wave);
    // In co-op the host decides. The daily and the weekly run introduce nobody: their waves are the same for beginners and veterans.
    if (cast === undefined) this.casts.set(wave, (cast = this.net === 'client' ? null : this.casting.next(wave, this.mode === 'daily' || this.rule ? Infinity : meta.data.best, this.map.natives)));
    return cast;
  }
  /** The boss or mini-boss of a wave, if it has one. Settled the first time anybody asks, too. */
  private bossOf(wave: number): ZombieKind | '' {
    if (wave % 5 && !this.parade) return '';
    if (this.rush) return bossesOn(this.map.boss)[(wave / 10 - 1) % ROUND];
    let kind = this.bosses.get(wave);
    if (!kind && this.net !== 'client') this.bosses.set(wave, (kind = this.bossPlan.next(wave)));
    return kind ?? '';
  }
  /** Co-op: the host says who comes in a wave, a boss or a cast. */
  private told(wave: number, who: string) {
    if (BOSS_KINDS.has(who as ZombieKind)) this.bosses.set(wave, who as ZombieKind);
    else this.casts.set(wave, castById(who, wave));
  }
  /** How many more waves until it does. */
  wavesToShop() {
    let n = 1;
    while (!this.shopWave(this.wave + n)) n++;
    return n;
  }
  /**
   * Extraction runs (solo Endless / Hardcore): every 5th wave the chopper comes back. Get on and
   * bank the haul (brains) with a bonus, or wave it off for a bigger bonus next time; die first
   * and half the haul is lost. In Boss Rush it comes once every boss is down, and after each one from then on.
   */
  extractable() {
    const champion = this.rush && (this.wave > ROUND * 10 || (this.wave === ROUND * 10 && this.state === 'between'));
    return this.flowRun && (carriesHaul(this.mode, this.challenge) || (champion && !this.challenge));
  }
  /** Haul multiplier if you extract now. */
  haulMult() {
    return 1 + 0.25 * this.choppersPassed;
  }
  /** Brains carried right now (the HUD 🧠 number). */
  haul() {
    return this.report.brains;
  }
  /** The chopper comes over and hangs above you while you decide. */
  callChopper() {
    this.ride ??= { t: 0, up: -1, off: -1 };
  }
  /** Wave the chopper off: the next one pays more. */
  passChopper() {
    this.choppersPassed++;
    this.chopperAt = this.wave;
    if (this.ride) this.ride.off = 0;
  }
  /** The wave whose chopper was already answered (so a continued save doesn't ask twice). */
  chopperAt = 0;
  /** The chopper still waits for an answer after this wave. */
  chopperWaiting() {
    return this.extractable() && this.wave % 5 === 0 && this.chopperAt !== this.wave;
  }
  /** Leaving without the chopper (quit): half the haul stays behind, like dying. */
  forfeitHaul(r = this.report) {
    if (this.extractable()) halveHaul(r);
  }
  /** Get on the chopper: up the rope and home. The run ends as a win when it has left (or on a tap). */
  extract() {
    if (this.state !== 'between' || (this.ride && this.ride.up >= 0)) return;
    this.callChopper();
    this.ride!.up = 0;
    this.input.reset();
    this.sfx.play('levelup');
    this.haptics.play('reward');
  }

  private updateRide(dt: number) {
    const R = this.ride;
    if (!R) return;
    R.t += dt;
    if (R.off >= 0) R.off += dt;
    this.updateEffects(dt, dt);
    this.rotorSound();
    if (R.up < 0) return;
    // Yes before it was even here: it hurries.
    if (R.t < CALL) R.t = Math.min(CALL, R.t + dt * 2);
    else R.up += dt;
    const inp = this.input;
    if (R.up >= HOME || (R.up > 0.25 && inp.anything())) this.goHome();
  }

  /** The haul, multiplied, is yours. */
  private goHome() {
    this.report.brains = Math.round(this.report.brains * this.haulMult());
    this.report.extracted = true;
    this.won = true;
    this.state = 'over';
    this.input.reset();
    this.returnBorrowed();
    this.hooks.onGameOver(this.summary());
  }

  /** A level-up with nothing left to pick: cash and a heal instead. */
  maxedLevel() {
    const cash = 40 + 10 * this.grade;
    this.gainCash(cash);
    this.heal(this.stats.maxHp * 0.2);
    this.addText(this.p.x, this.p.y - 36, `MAX LEVEL +${cash} 🪙`, XP_BLUE, 14);
    this.sfx.play('levelup');
  }
  private gainXp(v: number) {
    this.xp += v;
    this.xpPulse = 0.25;
    while (this.xp >= this.xpNeed()) {
      this.xp -= this.xpNeed();
      this.xpLevel++;
      this.levelsQueued++;
      this.levelled = true;
    }
  }

  /** A level in the middle of a fight: you see, hear and feel it, and fight on. The perk is saved for later. */
  private levelUp() {
    this.levelled = false;
    // Every perk maxed out: nothing to save up for, so the level pays out on the spot instead.
    if (!this.rollPerks(1).length) {
      for (; this.levelsQueued > 0; this.levelsQueued--) this.maxedLevel();
      return;
    }
    const { x, y } = this.p;
    if (this.medkits && this.p.hp < this.stats.maxHp) this.heal(this.stats.maxHp * LEVEL_HEAL);
    this.addText(x, y - 46, `LEVEL ${this.level}! +1 PERK`, XP_BLUE, 16);
    this.ring({ x, y, r: 10, max: 90, life: 0.45, color: 'rgba(90,230,255,' });
    this.sfx.play('xplevel');
    this.haptics.play('reward');
    if (this.coach && this.xpLevel === 1) this.toast(this.op ? '⬆ Perk saved: you pick it in a moment' : '⬆ Perk saved: you pick it after the wave');
  }

  /** Kills give XP and XP gives perks: every run but co-op, where nobody can stop to pick a card. */
  get levels() {
    return !this.net;
  }

  /** Can this run be saved and continued? */
  get savable() {
    return !this.net && !ONE_SITTING.includes(this.mode);
  }
  canSave() {
    return this.savable && this.wave > 0 && this.state !== 'over' && this.state !== 'menu';
  }

  /** The run as it stands right now (call between waves). */
  runSave(perkPending = false): RunSave {
    return JSON.parse(
      JSON.stringify({
        v: 1, at: Date.now(), mode: this.mode, label: this.modeLabel, challenge: this.challenge, map: this.map.id, muts: [...this.mutators],
        wave: this.wave, perkPending, stats: this.stats, perks: [...this.perkCounts], guns: this.weapons.map((w) => ({ id: w.def.id, level: w.level })),
        wi: this.wi, cash: this.cash, armor: this.armor, nadesMax: this.grenadesMax, hp: this.p.hp, reviveLeft: this.reviveLeft, reviveOffered: this.reviveOffered,
        report: this.summary().report, kills: this.kills, earned: this.earned, time: this.runTime, bestCombo: this.bestCombo, gear: this.gear, loot: this.loot, kit: this.kit, xp: this.xp, lv: this.xpLevel, lq: this.levelsQueued, rr: this.rerolls, xs: this.choppersPassed, xw: this.chopperAt,
      } satisfies RunSave),
    );
  }

  /** Taken as each wave starts: quitting mid-wave saves this, so the wave replays from the top. */
  waveSave: RunSave | null = null;

  /** Puts a saved run back, between waves (the caller shows the perk or shop screen). */
  loadRun(s: RunSave) {
    this.configure(s.mode, s.challenge);
    this.setMap(s.map);
    this.mutators = new Set(s.muts);
    this.modeLabel = s.label;
    this.newRun();
    this.restore(s);
  }

  /** Gives you everything back that you had in this run. */
  restore(s: RunSave) {
    this.stats = { ...baseStats(), ...s.stats };
    this.perkCounts = new Map(s.perks);
    this.gear = s.gear;
    this.weapons = s.guns.map((g) => {
      const w = this.makeWeapon(WEAPONS.find((x) => x.id === g.id) ?? WEAPONS[0]);
      w.level = g.level;
      w.ammo = this.weaponMag(w);
      return w;
    });
    this.wi = Math.min(s.wi, this.weapons.length - 1);
    this.cash = s.cash;
    this.armor = s.armor;
    this.grenadesMax = s.nadesMax;
    this.grenadeCount = s.nadesMax;
    this.p.hp = Math.min(Math.max(1, s.hp), this.stats.maxHp);
    this.reviveLeft = s.reviveLeft;
    this.reviveOffered = s.reviveOffered;
    this.report = { ...Game.emptyReport(), ...s.report };
    this.edges = {};
    this.bossPlan = new BossPlan(this.map.boss, Math.random, Object.keys(this.report.killsByKind));
    this.kills = s.kills;
    this.earned = s.earned;
    this.runTime = s.time;
    this.bestCombo = s.bestCombo;
    this.loot = s.loot;
    this.kit = s.kit;
    this.wave = s.wave;
    this.xp = s.xp ?? 0;
    this.xpLevel = s.lv ?? 0;
    this.levelsQueued = s.lq ?? 0;
    this.rerolls = s.rr ?? 2;
    this.choppersPassed = s.xs ?? 0;
    this.chopperAt = s.xw ?? 0;
    this.waveSave = null;
    this.state = 'between';
    this.getReady(this.nextWave());
    this.input.reset();
  }

  /** Boss Rush jumps straight from boss wave to boss wave. */
  private nextWave() {
    return waveAfter(this.mode, this.wave);
  }

  private get rush() {
    return this.mode === 'bossrush';
  }

  /** A week with a small boss in every wave. */
  private get parade() {
    return this.rule?.id === 'parade';
  }

  /** A solo run's first full boss (see FIRST_BOSS). */
  private get firstBoss() {
    return this.flowRun && this.wave === FIRST_BOSS.wave;
  }

  /** A boss of the parade, who comes on top of the ones there always are. */
  private get sideBoss() {
    return this.parade && this.wave % 5 > 0;
  }

  /** This week's horde next to a normal one, by heads. Each of them pays that much less, or more. */
  private get many() {
    return this.rule?.many ?? 1;
  }

  /** How hard a wave is, as the wave of a normal run it compares to: `wave` only says which one it is. */
  private gradeOf(wave: number) {
    return this.rush ? rushGrade(wave) : wave;
  }
  private get grade() {
    return this.gradeOf(this.wave);
  }

  startWave() {
    this.waveSave = this.canSave() ? this.runSave() : null;
    this.ride = null;
    this.wave = this.nextWave();
    const boss = this.wave % 10 === 0;
    // Halfway between two bosses: a smaller one.
    const miniBoss = !boss && (this.wave % 10 === 5 || this.parade);
    this.toSpawn = waveSize(this.grade);
    if (boss) this.toSpawn = Math.round(this.toSpawn * (this.rush ? 0.3 : BOSS_CROWD));
    // The first mini-boss is most players' first boss fight: keep the crowd thin so it's a duel, not a pile-on.
    if (miniBoss) this.toSpawn = Math.round(this.toSpawn * (this.wave === 5 && !this.parade ? 0.45 : MINI_CROWD));
    if (this.has('horde')) this.toSpawn = Math.round(this.toSpawn * 1.5);
    if (this.has('d-crowd')) this.toSpawn = Math.round(this.toSpawn * 1.3);
    const cast = this.castOf(this.wave);
    this.toSpawn = Math.round(this.toSpawn * (cast?.crowd ?? 1) * this.many);
    // More players, more zombies.
    if (this.net === 'host') this.toSpawn = Math.round(this.toSpawn * (1 + 0.6 * this.mates));
    this.beginWave();
    const kind = this.bossOf(this.wave);
    if (kind) {
      const g = this.farthestGate();
      this.spawnZombie(kind, g.x, g.y + (g.y < WORLD_H / 2 ? 60 : -60), miniBoss ? { mini: true } : undefined);
    }
    this.getReady(this.nextWave());
    this.hideMimics();
    this.planEvent();
    // Solo survival runs open with the Hot Drop; its banner shows on touchdown.
    if (this.wave === 1 && this.hotDropOn()) this.startHotDrop();
    else this.waveIntro(kind, miniBoss);
    if (this.net === 'host') this.netSend?.(null, (this.announced = { t: 'wave', w: this.wave, b: kind, m: miniBoss ? 1 : 0, c: cast?.id ?? '' }));
    this.hooks.onWaveStart?.(this.wave);
    const ch = this.challenge;
    if (ch && this.wave > ch.wave && this.wave - (this.rush ? 10 : 1) <= ch.wave) {
      this.showShout('CHALLENGE BEATEN!', '#ffd23f');
      this.flare('#ffd23f', 0.4);
      this.sfx.play('levelup');
      this.haptics.play('reward');
    }
  }

  /** Mimics: a supply crate or two on the floor is really a zombie waiting for you to walk up. */
  private hideMimics() {
    // Not before wave 4: a 150 HP ambusher on a pistol-only player was an early run-killer.
    if (this.wave < 4 || this.rush) return;
    let n = this.wave === 4 ? 1 : Math.random() < 0.55 ? 1 : 0;
    if (this.wave >= 12 && Math.random() < 0.5) n++;
    if (this.wave >= 25) n++;
    const ts = this.targets();
    for (let i = 0; i < n; i++) {
      for (let tries = 0; tries < 40; tries++) {
        const x = rand(220, WORLD_W - 220);
        const y = rand(200, WORLD_H - 200);
        if (this.pointInWall(x, y) || this.pointInWall(x + 20, y) || this.pointInWall(x - 20, y) || this.pointInWall(x, y + 20) || this.pointInWall(x, y - 20)) continue;
        if (ts.some((t) => Math.hypot(t.x - x, t.y - y) < 420)) continue;
        const z = this.spawnZombie('mimic', x, y);
        z.lurk = true;
        z.face = -Math.PI / 2;
        break;
      }
    }
  }

  /** The mimic drops the act: lid flies open and it comes for you. */
  private wakeMimic(z: Zombie) {
    if (!z.lurk) return;
    z.lurk = false;
    z.attackCd = 0.4;
    this.addText(z.x, z.y - 30, 'MIMIC!', '#ff4a3a', 18);
    this.ring({ x: z.x, y: z.y, r: 6, max: 70, life: 0.3, color: 'rgba(255,90,60,' });
    for (let i = 0; i < 8; i++) this.spawnParticle(z.x, z.y, rand(-200, 200), rand(-200, 200), rand(0.3, 0.5), rand(3, 6), i % 2 ? '#8a5a20' : '#ffd23f', 5, true, false);
    this.wsfx('mimic');
  }

  /** Resets the arena for a new wave (shared by the host and co-op guests). */
  private beginWave() {
    this.wheel?.stop();
    this.callOffEvent();
    this.spawnT = this.op ? 1.2 : 0;
    this.addsLeft = this.wave % 5 === 0 ? waveSize(this.grade) * this.many : this.parade ? waveSize(this.grade) * 0.2 : 0;
    this.quietT = 0;
    this.mortars = [];
    this.shards = [];
    this.spikes = [];
    this.vortexes = [];
    this.novas = [];
    this.clearT = -1;
    this.hitThisWave = false;
    this.state = 'playing';
    this.grenadeCount = this.grenadesMax;
    this.input.reset();
    this.zombies = [];
    // Fade old blood so the floor doesn't turn solid red: what the break hasn't washed off already.
    this.fadeDecals(Math.max(0, WASH - this.washed));
    this.washed = 0;
    this.resetBarrels();
  }

  private dryT = 0;
  private backT = 0;
  private washT = 0;
  private washed = 0;

  /** Wipes a share of everything on the floor's decal layer. */
  /** During a break the floor clears up little by little, not in one blink when the wave starts. */
  private washFloor(dt: number) {
    this.washT -= dt;
    if (this.washT > 0 || this.washed >= WASH) return;
    this.washT = 0.3;
    this.fadeDecals(0.035);
    this.washed += 0.035;
  }

  private fadeDecals(a: number) {
    const d = this.dctx;
    d.globalCompositeOperation = 'destination-out';
    d.fillStyle = `rgba(0,0,0,${a})`;
    d.fillRect(0, 0, WORLD_W / 2, WORLD_H / 2);
    d.globalCompositeOperation = 'source-over';
  }

  private waveIntro(boss: ZombieKind | '', mini = false) {
    if (boss) {
      if (!this.bossEnters(mini ? 'MINI-BOSS' : 'BOSS')) this.showBanner(`WAVE ${this.wave}`, mini ? `MINI-BOSS: ${BOSS_NAMES[boss]}` : `${BOSS_NAMES[boss]} IS COMING`, BOSS_COLORS[boss]!);
      this.sfx.play('boss', 1, 0, 0, throatOf(boss));
    } else {
      const cast = this.castOf(this.wave);
      const voice = cast && voiceOf(cast);
      // Behind the horn, somewhere out there: three times, closer and closer.
      if (voice) for (const [i, vol] of (voice === 'howl' ? [1] : [0.45, 0.7, 1]).entries()) this.sfx.play(voice, vol, i % 2 ? 0.5 : -0.5, 0.95 + i * 0.3);
      if (cast) this.showBanner(cast.name, cast.tip, '#ffffff');
      else this.showBanner(`WAVE ${this.wave}`, this.wave === 1 ? (this.net ? 'STICK TOGETHER' : 'SURVIVE THE NIGHT') : '', '#ffffff');
      this.sfx.play('wave');
    }
  }

  /** Holds the game while the boss on the field makes its entrance. Co-op can't stop, so it keeps the banner. */
  private bossEnters(title: string): boolean {
    const z = this.zombies.find(isBoss);
    if (!z || this.net) return false;
    const { kind } = z.def;
    this.banner.t = 0;
    this.entrance = new Entrance({ kind, x: z.x, y: z.y, r: z.r }, { x: this.cam.x, y: this.cam.y }, !!z.mini, this.op ? title : this.rush ? this.waveTitle() : `WAVE ${this.wave}  ·  ${title}`, BOSS_NAMES[kind]!, BOSS_COLORS[kind]!, this.met.has(kind));
    this.met.add(kind);
    return true;
  }

  private updateEntrance(dt: number) {
    const E = this.entrance!;
    const z = this.zombies.find(isBoss);
    if (!z) {
      this.entrance = null;
      return;
    }
    // Any button skips it, but not the one you were already mashing.
    if (E.t > 0.5 && this.input.anyPressed()) E.skip();
    this.input.clearPressed();
    z.face = Math.atan2(this.p.y - z.y, this.p.x - z.x);
    if (E.tick(dt, this.bossKit, this.liteZombies)) {
      this.sfx.play('roar', 1, 0, 0, throatOf(z.def.kind));
      this.sfx.play('slam');
      this.haptics.play('boss');
      if (settings.shake) this.rig.push(Math.PI / 2, 9);
      if (z.def.kind !== 'reaper' && z.def.kind !== 'sludge') this.crack(z.x, z.y, z.r * 3);
    }
    this.updateEffects(dt, dt);
    if (E.done) this.entrance = null;
  }

  /** What boss moments throw around. Local only: every player's game makes its own. */
  private readonly bossKit: Kit = {
    puff: (x, y, vx, vy, life, size, color, grow) => this.spawnParticle(x, y, vx, vy, life, size, color, 3, false, false, grow),
    chunk: (x, y, a, speed, size, color) => this.spawnParticle(x, y, Math.cos(a) * speed, Math.sin(a) * speed, rand(0.4, 0.8), size, color, 4, false, false),
    spark: (x, y, a, speed, life, size, color) => this.spark(x, y, a, speed, life, size, color),
    light: (x, y, r, life, color) => this.addLight(x, y, r, life, color),
    ring: (x, y, max, life, color) => this.rings.push({ x, y, r: 0, max, life, color: rgbOf(color) }),
  };

  // ---------------------------------------------------------------- surprises in the middle of a wave (src/events)

  private planner = new Planner();
  private casting = new Casting();
  private casts = new Map<number, Cast | null>();
  private bossPlan = new BossPlan('boss');
  private bosses = new Map<number, ZombieKind>();
  private event: WaveEvent | null = null;
  /** What this wave still has up its sleeve, how many it began with, and how long it has been going. */
  private nextUp: EventKind | '' = '';
  private waveN = 1;
  private waveT = 0;
  /** Extra fodder the event may still bring once the wave itself has run dry. */
  private extras = 0;
  private extraT = 0;
  /** What the event's line said last, and since when it is up. */
  private stripIs = '';
  private stripAt = 0;

  private planEvent() {
    this.nextUp = this.net !== 'client' && !this.op && !this.rush ? this.planner.next(this.wave, this.mode === 'daily' ? Infinity : meta.data.totals.runs) : '';
    this.waveN = Math.max(1, this.toSpawn + this.zombies.length);
    this.waveT = 0;
    if (this.nextUp) loadPieces();
    if (this.nextUp === 'gold') this.getKind('goldback');
    if (this.nextUp === 'nest') this.getKind('egg');
  }

  /** No event, and none on the way. */
  private callOffEvent() {
    this.event = null;
    this.nextUp = '';
    this.stripIs = '';
  }

  /** Starts it now (tests and films use this too). */
  startEvent(kind: EventKind): WaveEvent {
    this.nextUp = '';
    this.extras = Math.round((6 + waveSize(this.wave) * 0.35) * this.mercy());
    this.hooks.onWaveEvent?.(kind, 'start');
    return (this.event = makeEvent(kind, this.field));
  }

  private updateEvent(dt: number) {
    this.waveT += dt;
    const E = this.event;
    if (!E) {
      if (!this.nextUp || this.waveT < 2.5 || this.down) return;
      // Once the wave has got going: some of it is gone, or it has had its time.
      let left = this.toSpawn;
      for (const z of this.zombies) if (!z.dead && !z.lurk) left++;
      if (left < this.waveN * 0.74 || this.waveT > 9) this.startEvent(this.nextUp);
      return;
    }
    E.update(dt);
    if (E.hum) this.sfx.loop(...E.hum);
    if (E.done) {
      this.hooks.onWaveEvent?.(E.kind, E.won ? 'won' : 'lost');
      this.event = null;
      if (E.kind === 'nest' && this.op?.goal.type === 'nests') {
        // The next one is already on its way up.
        if (E.won) this.opS.n++;
        this.opS.next = this.opS.t + 4;
      }
      return;
    }
    // Nobody left but the event itself: a few more drift in, so it never plays out on an empty floor.
    this.extraT -= dt;
    if (this.toSpawn > 0 || this.extras <= 0 || this.extraT > 0) return;
    this.extraT = 0.9;
    let alive = 0;
    for (const z of this.zombies) if (!z.dead && !z.lurk && !z.role) alive++;
    if (alive >= 4 + this.grade / 2) return;
    const n = Math.min(3, this.extras);
    this.extras -= n;
    const at = this.spawnPoint();
    for (let i = 0; i < n; i++) this.spawnZombie(Math.random() < 0.3 ? 'runner' : 'walker', at.x + rand(-20, 20), at.y + rand(-20, 20));
  }

  /** Whoever belongs to an event goes where that sends it. It doesn't look for you, and it can't touch you by itself. */
  private runErrand(z: Zombie, dt: number) {
    const w = z.will!;
    const k = z.slow > 0 ? 0.6 : 1;
    const ox = z.x;
    const oy = z.y;
    z.kx *= Math.exp(-dt * 9);
    z.ky *= Math.exp(-dt * 9);
    z.x += (w.x * k + z.kx) * dt;
    z.y += (w.y * k + z.ky) * dt;
    if (!z.sunk) this.collideWalls(z, z.r);
    z.x = clamp(z.x, BORDER + z.r, WORLD_W - BORDER - z.r);
    z.y = clamp(z.y, BORDER + z.r, WORLD_H - BORDER - z.r);
    if (Math.hypot(w.x, w.y) > 20) {
      const want = Math.atan2(w.y, w.x);
      z.face += Math.atan2(Math.sin(want - z.face), Math.cos(want - z.face)) * Math.min(1, dt * 11);
    }
    z.phase += Math.hypot(z.x - ox, z.y - oy) * 0.08;
    z.hid = undefined;
    z.sx = z.sy = 0;
    if (z.slow > 0) z.slow -= dt;
    if (z.bladeCd > 0) z.bladeCd -= dt;
    if (z.attackCd > 0) z.attackCd -= dt;
  }

  /** What an event may do to the world. */
  private readonly field: Field = this.lendField();

  private lendField(): Field {
    const g = this as Game;
    const fling = (kind: 'cash' | 'xp', x: number, y: number, n: number, total: number) => {
      if (kind === 'cash' ? g.op : !g.levels) return;
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2);
        const v = rand(70, 260);
        g.pickups.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind, value: total / n, pulled: false });
      }
    };
    const field: Field = {
      get p() {
        return g.p;
      },
      get players() {
        return g.playing();
      },
      closest: (at) => g.nearest(g.playing(), at.x, at.y),
      get levels() {
        return g.levels;
      },
      get wave() {
        return g.wave;
      },
      get clock() {
        return g.clock;
      },
      get shop() {
        return !g.op;
      },
      get lite() {
        return g.liteZombies || settings.quality === 'low';
      },
      get view() {
        const z = g.zoom || 1;
        return { x: g.cam.x, y: g.cam.y, hw: g.w / 2 / z, hh: g.h / 2 / z };
      },
      near: (x, y, r) => g.zombies.filter((z) => !z.dead && !z.lurk && !offLimits(z) && Math.hypot(z.x - x, z.y - y) < r + z.r),
      get punch() {
        return Math.max(...(g.drop.borrowed?.weapons ?? g.weapons).map((w) => g.firepower(w))) * (1 + 0.6 * g.mates);
      },
      wall: (x, y) => g.pointInWall(x, y),
      clearing: (x, y, r) => g.openCircle(x, y, r),
      walk: (x, y) => g.paths.far(x, y),
      wayIn: () => g.spawnPoint(),
      spawn: (kind, x, y, role, elite) => {
        const z = g.spawnZombie(kind, x, y, { elite });
        z.role = role;
        return z;
      },
      gone: (z) => void (z.dead = true),
      take: (n) => {
        const k = Math.min(n, g.toSpawn);
        g.toSpawn -= k;
        return k;
      },
      rush: (many) => {
        const n = Math.round(many * g.mercy());
        for (let i = 0; i < n; i += 6) {
          const at = g.spawnPoint();
          for (let k = i; k < Math.min(n, i + 6) && g.zombies.length < 95; k++) g.spawnZombie(Math.random() < 0.35 && g.wave > 2 ? 'runner' : 'walker', at.x + rand(-34, 34), at.y + rand(-34, 34));
        }
      },
      arm: (who) => (who === g.p ? g.goHeavy() : g.netSend?.((who as Ally).id, { t: 'arm' })),
      say: (who, text) => g.onAir(who, text, 4),
      banner: (text, sub, color, subColor) => g.showBanner(text, sub, color, false, subColor),
      warn: (text, color) => g.showShout(text, color, false, true),
      text: (x, y, text, color, size) => void g.addText(x, y, text, color, size),
      sfx: (kind, vol = 1, at) => (at ? g.sfxAt(kind, at.x, at.y, vol) : g.sfx.play(kind, vol)),
      buzz: (kind) => g.haptics.play(kind),
      jolt: (angle, px) => {
        if (settings.shake) g.rig.push(angle, px);
      },
      flash: (color, life, power, at) => g.flare(color, life, at ?? null, power),
      // In co-op one of you can't slow down the other.
      slow: (secs) => void (g.net || (g.slowT = Math.max(g.slowT, secs))),
      light: (x, y, r, life, color) => g.addLight(x, y, r, life, color),
      ring: (x, y, r, max, life, color) => g.ring({ x, y, r, max, life, color }),
      puff: (x, y, vx, vy, life, size, color, grow) => g.spawnParticle(x, y, vx, vy, life, size, color, 2, false, false, grow),
      chip: (x, y, a, speed, life, size, color) => g.spawnParticle(x, y, Math.cos(a) * speed, Math.sin(a) * speed, life, size, color, 4, false, false),
      spark: (x, y, a, speed, life, size, color) => g.spark(x, y, a, speed, life, size, color),
      dirt: (x, y, n) => g.dirt(x, y, n),
      crack: (x, y, r) => g.crack(x, y, r),
      coins: (x, y, n, total) => fling('cash', x, y, n, total * g.playing().length),
      gems: (x, y, n, total) => fling('xp', x, y, n, total),
      brains: (n, x, y) => {
        g.gainBrains(n, x, y);
        if (g.net) g.netSend?.(null, { t: 'brains', v: n, x: Math.round(x), y: Math.round(y) });
      },
      power: (x, y) => void g.powers.push({ x, y, kind: POWER_KINDS[Math.floor(Math.random() * POWER_KINDS.length)], life: 14 }),
      hit: (z, dmg, angle, knock) => g.as(g.whose(z as Zombie), () => g.damageZombie(z as Zombie, dmg, angle, false, knock, true)),
      hurt: (who, amount, from, knock) => g.hurtPlayer(amount, from, who, knock),
      highlight: (text) => g.hooks.onHighlight?.(text),
    };
    // Co-op host: friends see and hear it too.
    const calls = field as unknown as Record<string, (...args: Told[]) => void>;
    for (const name of SHOWN) {
      const own = calls[name];
      calls[name] = (...args) => {
        own(...args);
        g.netEvent('f', name, ...args.map(short));
      };
    }
    return field;
  }

  /** A heavy gun out of a supply drop, until it runs dry. */
  private goHeavy({ gun, shots, power } = heavyGun((id) => this.weapons.some((w) => w.def.id === id))) {
    this.returnBorrowed();
    const def = WEAPON_BY_ID.get(gun)!;
    const w = this.lend({ ...def, mag: shots, damage: def.damage * power, ...(def.spinup ? { spinup: 0.3, moveSlow: 0.85 } : {}) }, 'shots');
    w.level = 1 + Math.floor(this.wave / 5);
    this.swapT = SWAP_T;
    this.showBanner(def.name.toUpperCase(), 'HEAVY GUN · FIRE IT UNTIL IT RUNS DRY', '#ffc84a', false, '#ffffff');
    this.sfx.play('perk');
    this.addLight(this.p.x, this.p.y, 220, 0.4, '#ffc84a');
    this.hooks.onHighlight?.(`${def.name} from the sky`);
  }

  /** Roughly the damage this gun does to one target every second, reloads included: what was measured, and what your perks add. */
  private firepower(w: OwnedWeapon) {
    const { def, level } = w;
    const { crit, critMult, extraShots, reload } = this.stats;
    const shots = (rate: number, mag: number, reload: number) => mag / (mag / rate + (def.charge ?? 0) * mag + reload);
    const quicker = shots(this.weaponRate(w), this.weaponMag(w), def.reload * reload) / shots(def.fireRate * RATE_UP(level), def.mag, def.reload);
    const harder = (this.weaponDamage(w) / (def.damage * DMG_UP(level))) * (1 + crit * (critMult - 1));
    return RIFLE * gunPower(def, level)[1] * quicker * harder * (1 + (extraShots * multishot(def)) / def.pellets);
  }

  /** Breaks the floor open around a spot. */
  private crack(x: number, y: number, r: number) {
    this.dctx.save();
    this.dctx.scale(0.5, 0.5);
    crackFloor(this.dctx, x, y, r);
    this.dctx.restore();
  }

  /** Bosses change where you can see it as their health passes each mark: shell bursts off and light leaks out. */
  private updateStages(dt: number) {
    for (const z of this.zombies) {
      if (!isBoss(z)) continue;
      const kind = z.def.kind;
      const color = BOSS_COLORS[kind]!;
      const now = stageOf(kind, z.hp / z.maxHp);
      if (z.stage === undefined) z.stage = now;
      if (now > z.stage) {
        z.stage = now;
        this.bossBreaks(z, color);
      }
      if (z.stage && this.sees(z.x, z.y, z.r * 2) && Math.random() < dt * (this.liteZombies ? 4 : 11) * z.stage) {
        const a = rand(0, Math.PI * 2);
        this.spark(z.x + Math.cos(a) * z.r * 0.7, z.y + Math.sin(a) * z.r * 0.7, -Math.PI / 2 + rand(-0.5, 0.5), rand(40, 120), rand(0.5, 1), rand(1.6, 2.8), color, 1.2, 0.06);
        if (Math.random() < 0.35) this.spawnParticle(z.x + Math.cos(a) * z.r * 0.5, z.y + Math.sin(a) * z.r * 0.5, rand(-20, 20), rand(-70, -30), rand(0.6, 1), 9, 'rgba(26,24,28,0.45)', 1.5, false, false, 24);
      }
    }
  }

  private bossBreaks(z: Zombie, color: string) {
    const lite = this.liteZombies;
    for (let i = 0; i < (lite ? 12 : 28); i++) {
      const a = rand(0, Math.PI * 2);
      const x = z.x + Math.cos(a) * z.r * 0.6;
      const y = z.y + Math.sin(a) * z.r * 0.6;
      if (i % 3) this.bossKit.chunk(x, y, a, rand(180, 560), rand(6, 15), i % 2 ? z.def.dark : z.def.body);
      else this.bossKit.spark(x, y, a, rand(300, 700), rand(0.3, 0.6), 3, color);
    }
    this.bossKit.ring(z.x, z.y, z.r * 5, 0.5, color);
    this.bossKit.light(z.x, z.y, z.r * 9, 0.5, color);
    this.zoomKick = Math.max(this.zoomKick, 0.08);
    this.haptics.play('bigKill');
    // Patient Zero roars on its own when it evolves.
    if (z.zero) return;
    this.sfxAt('roar', z.x, z.y, 0.8, throatOf(z.def.kind));
    // A held breath. In co-op the host's clock is everybody's, so there it stays as it was.
    if (!this.net) this.slowT = Math.max(this.slowT, 0.4);
  }

  /** The last seconds of a boss, in real time while the game runs slow. */
  private updateFinales(dt: number) {
    this.finales = this.finales.filter(({ f, z, angle }) => {
      const cue = f.tick(dt, this.bossKit, this.liteZombies);
      if (cue === 'pop') {
        this.sfxAt('splat', f.x, f.y);
        this.sfxAt('crack', f.x, f.y, 0.7);
        this.haptics.play('hit');
      } else if (cue === 'blast') {
        this.finalBlast(f, z.r);
        this.deathFx(z, angle);
        this.bossKit.ring(f.x, f.y, z.r * 8, 0.6, f.color);
        this.flare(f.color, 0.45, z);
        this.zoomKick = Math.max(this.zoomKick, 0.14);
        if (this.net !== 'client' && !this.opS.done) this.bossDown(z);
      } else if (cue === 'rest') {
        this.layToRest(f);
        return false;
      }
      return true;
    });
  }

  /** The pieces of a boss become part of the floor, darker than anything alive. */
  private layToRest(f: Finale) {
    // The floor keeps its marks at half size.
    const k = this.decals.width / WORLD_W;
    const R = 520;
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(R * 2 * k);
    const g = c.getContext('2d')!;
    g.scale(k, k);
    g.translate(R - f.x, R - f.y);
    f.stamp(g);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(f.x - R, f.y - R, R * 2, R * 2);
    this.dctx.drawImage(c, (f.x - R) / 2, (f.y - R) / 2, R, R);
  }

  /** Every boss goes its own way: slime, frost and souls, and fire for the rest. */
  private finalBlast(f: Finale, r: number) {
    const { x, y, kind } = f;
    if (kind !== 'titan' && kind !== 'reaper') return this.explodeFx(x, y, 170, kind === 'sludge');
    const souls = kind === 'reaper';
    for (let i = 0; i < (this.liteZombies ? 24 : 60); i++) {
      const a = rand(0, Math.PI * 2);
      this.spark(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, a, rand(200, 900), rand(0.4, 0.9), rand(2, 4), i % 3 ? f.color : '#ffffff', 2.6, 0.05);
      if (i % 3 === 0) this.spawnParticle(x, y, Math.cos(a) * rand(60, 300), Math.sin(a) * rand(60, 300), rand(0.8, 1.5), rand(18, 30), souls ? 'rgba(18,26,34,0.6)' : 'rgba(215,240,255,0.35)', 2, false, false, 34);
    }
    this.addLight(x, y, 460, 0.6, f.color);
    this.sfxAt('explode', x, y);
    this.sfxAt(souls ? 'raise' : 'nova', x, y);
    this.bigBlast(x, y, 0.7);
  }

  /** Under a boss that is about to blow: what it dropped shows once it has. */
  private covered(o: { x: number; y: number }) {
    return this.finales.some(({ f }) => f.covers(o.x, o.y));
  }

  private bossDown(z: Zombie) {
    const kind = z.def.kind;
    // It was the last one: keep the wave's bonus on the same banner.
    const sub = this.clearT >= 0 && this.banner.t > 0 ? this.banner.sub : `${BOSS_NAMES[kind]} SLAIN`;
    this.showBanner('BOSS DOWN', sub, BOSS_COLORS[kind] ?? '#c065ff', true);
  }

  /** How close a boss's hit is, 0 to 1. Guests aren't told the timers, so they count from when they saw it start. */
  private warnQ(z: Zombie, name: string, left: number, total: number): number {
    if (this.net !== 'client') return clamp(1 - left / total, 0, 1);
    const cues = (z.cues ??= {});
    if (!cues[name] || this.clock - cues[name].seen > 0.25) cues[name] = { at: this.clock, seen: 0 };
    cues[name].seen = this.clock;
    return clamp((this.clock - cues[name].at) / total, 0, 1);
  }

  /** A boss stands on its own warning: what it is about to do must not hide what it is. */
  private bossOver(z: Zombie) {
    if (!z.rigOn || !z.rig) return;
    const { ctx } = this;
    const { tint, hurt } = this.lookOf(z);
    ctx.globalAlpha = 0.85;
    drawRig(ctx, z.rig, z.r * swarmVis(z.def.kind), tint === Tint.Hit ? Tint.None : tint, hurt);
    ctx.globalCompositeOperation = 'lighter';
    if (!this.liteZombies) this.glowRig(z);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  /** Warnings on the floor for everything a boss is about to do. */
  private drawBossWarnings() {
    const ctx = this.ctx;
    const p = this.p;
    if (this.entrance) return;
    for (const z of this.zombies) {
      if (!isBoss(z)) continue;
      const d = Math.hypot(p.x - z.x, p.y - z.y);
      const to = Math.atan2(p.y - z.y, p.x - z.x);
      const off = (a: number) => Math.abs(Math.atan2(Math.sin(to - a), Math.cos(to - a)));
      const w = (rgb: string, q: number, inside: boolean): Warn => ({ rgb, q, inside: inside && !this.down });
      if (z.boss?.state === 'windup') {
        const len = chargeReach(z, d) + z.r;
        const side = Math.abs(Math.sin(to - z.face)) * d;
        warnLane(ctx, z.x, z.y, z.face, len, z.r, w(DANGER.impact, this.warnQ(z, 'charge', z.boss.t, 0.8), side < z.r + PLAYER_R && d < len && off(z.face) < 1.5));
        this.bossOver(z);
      }
      if (z.jug && z.jug.windup > 0) {
        warnCircle(ctx, z.x, z.y, slamReach(z), w(DANGER.impact, this.warnQ(z, 'slam', z.jug.windup, SLAM_T), d < slamReach(z)));
        this.bossOver(z);
      }
      const R = z.reap;
      if (R && R.windup > 0) {
        warnCone(ctx, z.x, z.y, SWEEP_R, R.aim - SWEEP_ARC, R.aim + SWEEP_ARC, w(DANGER.impact, this.warnQ(z, 'sweep', R.windup, 0.7), d < SWEEP_R && off(R.aim) < SWEEP_ARC));
        this.bossOver(z);
      }
      const T = z.titan;
      if (T && T.windup > 0) {
        const reach = T.enraged ? 560 : 460;
        warnCircle(ctx, z.x, z.y, reach, { ...w(floorRgb('ice'), this.warnQ(z, 'nova', T.windup, 1), d < reach), dim: 0.34 });
        this.bossOver(z);
      }
      const Z = z.zero;
      if (Z && Z.laserW > 0) {
        const end = Z.laserA + Z.laserDir * 1.95;
        const [a, b] = [Math.min(Z.laserA, end), Math.max(Z.laserA, end)];
        warnCone(ctx, z.x, z.y, 700, a, b, w(DANGER.impact, this.warnQ(z, 'laser', Z.laserW, 0.9), d < 700 && off((a + b) / 2) < 0.98));
        this.bossOver(z);
      }
      // From here on: attacks that used to come out of nowhere. They go for whoever is closest.
      const q = this.nearest(this.targets(), z.x, z.y);
      const far = Math.hypot(q.x - z.x, q.y - z.y);
      const aim = Math.atan2(q.y - z.y, q.x - z.x);
      const B = z.brood;
      if (B && B.spit < SPIT_CUE && far < 580) cueSpit(ctx, z, this.warnQ(z, 'spit', Math.max(0, B.spit), SPIT_CUE), aim, this.clock);
      if (R && R.windup <= 0 && R.orbs < ORB_CUE && far < 770) cueSouls(ctx, z, this.warnQ(z, 'souls', Math.max(0, R.orbs), ORB_CUE), this.soulsOf(), aim, this.clock);
      if (z.boss?.holes) cueCall(ctx, z.boss.holes, this.warnQ(z, 'call', Math.max(0, z.boss.summon), CALL_CUE), this.clock);
    }
  }

  // ---------------------------------------------------------------- hot drop

  static emptyDrop(): HotDrop {
    return { phase: 'off', t: 0, dur: 0, survivor: null, borrowed: null, at: { x: 0, y: 0 }, out: 9, lift: null, heat: 0, warnT: 0 };
  }

  /** Solo survival runs open with the chopper drop (not story ops, co-op or Boss Rush). */
  private hotDropOn() {
    return !this.net && !this.op && !this.rush;
  }

  /** The survivor still needs you, or the rescue perk pick is about to open: the wave can't end yet. */
  private dropBusy() {
    return this.drop.survivor?.state === 'run';
  }

  /** Everyone the horde chases: the players, plus a fleeing survivor. */
  private huntTargets() {
    const ts = this.targets();
    const s = this.drop.survivor;
    if (s && s.state === 'run') ts.push(s);
    return ts;
  }

  private startHotDrop() {
    const D = (this.drop = Game.emptyDrop());
    D.phase = 'heli';
    // The full fly-in for the first few runs; after that a quick drop that gets out of the way.
    D.dur = meta.data.totals.runs >= 3 ? 1.2 : 3.6;
    // A loaner for wave 1: start the run feeling powerful.
    const mg = WEAPONS.find((w) => w.id === 'minigun');
    if (mg) this.lend({ ...mg, name: 'Borrowed Minigun', spinup: 0.3, moveSlow: 0.85 }, 'heat');
    this.placeSurvivor();
    const word = D.dur > 2 && WELCOME[meta.data.totals.runs];
    if (word) this.onAir(...word, D.dur - 0.1);
    const f = this.heliCam();
    this.cam = { x: f.x, y: f.y };
  }

  /** Puts a survivor 500ish units out with a pack of the horde on their heels, on a clear path to you. */
  private placeSurvivor() {
    const p = this.p;
    this.findPaths();
    const m = BORDER + 70;
    const open = (x: number, y: number) =>
      x > m && y > m && x < WORLD_W - m && y < WORLD_H - m && !this.pointInWall(x, y) && !this.pointInWall(x + 18, y) && !this.pointInWall(x - 18, y) && !this.pointInWall(x, y + 18) && !this.pointInWall(x, y - 18);
    let spot: { x: number; y: number; a: number } | null = null;
    for (let i = 0; i < 120 && !spot; i++) {
      const a = rand(0, Math.PI * 2);
      const d = rand(460, 580) - i * 2;
      const x = p.x + Math.cos(a) * d;
      const y = p.y + Math.sin(a) * d;
      if (!open(x, y) || !open(x + Math.cos(a) * 150, y + Math.sin(a) * 150)) continue;
      // A clear run to you, not a maze around cover.
      const walk = this.paths.far(x, y);
      if (walk < 0 || walk > d * 1.4) continue;
      spot = { x, y, a };
    }
    if (!spot) return;
    const { x, y, a } = spot;
    this.drop.survivor = { x, y, vx: 0, vy: 0, angle: a + Math.PI, hp: SURVIVOR_HP, state: 'run', trip: 0, tripT: rand(1.6, 2.2), help: 0 };
    // The pack: walkers right behind, two runners further back that close the gap.
    for (let i = 0; i < 8; i++) {
      const runner = i < 2;
      const back = runner ? rand(200, 240) : rand(55, 150);
      const side = rand(-60, 60);
      let zx = x + Math.cos(a) * back - Math.sin(a) * side;
      let zy = y + Math.sin(a) * back + Math.cos(a) * side;
      if (!open(zx, zy)) {
        zx = x + Math.cos(a) * (60 + i * 8);
        zy = y + Math.sin(a) * (60 + i * 8);
      }
      this.spawnZombie(runner ? 'runner' : 'walker', zx, zy);
    }
  }

  /** The cinematic part: the chopper flies in and you fast-rope down while the chase plays out. Any touch skips. */
  private updateHeli(dt: number) {
    const D = this.drop;
    D.t += dt;
    const inp = this.input;
    // You come down with your eyes on the survivor.
    const s = D.survivor;
    if (s) this.p.angle = Math.atan2(s.y - this.p.y, s.x - this.p.x);
    if (D.t > 0.25 && inp.anything()) D.t = D.dur;
    this.updateZombies(dt);
    this.updateSurvivor(dt);
    this.updateEffects(dt, dt);
    if (D.t >= D.dur) this.landDrop();
  }

  private landDrop() {
    const D = this.drop;
    const p = this.p;
    D.phase = 'live';
    D.at = { x: p.x, y: p.y };
    D.out = 0;
    if (this.subtitle.t > 0) {
      // You did not wait for the rest of it.
      this.subtitle.t = 0;
      this.sfx.say(null);
    }
    this.invT = Math.max(this.invT, 1);
    this.haptics.play('blast');
    this.sfx.play('slam');
    this.ring({ x: p.x, y: p.y, r: 10, max: 150, life: 0.4, color: 'rgba(255,230,160,' });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      this.spawnParticle(p.x, p.y, Math.cos(a) * rand(160, 260), Math.sin(a) * rand(160, 260), rand(0.3, 0.6), rand(4, 8), '#8a7f6a', 4, false, false, 6);
    }
    // Touchdown shoves back anything already on the drop zone.
    for (const z of this.zombies) if (!z.dead && Math.hypot(z.x - p.x, z.y - p.y) < 150) this.damageZombie(z, 40, Math.atan2(z.y - p.y, z.x - p.x), false, 420);
    if (this.rule) this.toast(`${this.rule.icon} ${this.rule.desc}`);
    this.showBanner(this.rule?.name.toUpperCase() ?? 'HOT DROP', D.survivor ? 'SAVE THE SURVIVOR' : 'SURVIVE THE NIGHT', '#ffd23f', false, '#ff8a2b');
    this.sfx.play('wave');
  }

  /** After touchdown: the chase, the rescue, and the choppers coming and going. */
  private updateDrop(dt: number) {
    const D = this.drop;
    if (D.phase === 'off') return;
    D.out += dt;
    if (D.lift) D.lift.t += dt;
    this.updateSurvivor(dt);
    // Never let a survivor wedged somewhere hold the wave open: once the horde is gone (or after
    // 40s) the chopper swings by and picks them up wherever they are.
    const s = D.survivor;
    if (s && s.state === 'run' && (D.out > 40 || (this.toSpawn <= 0 && !this.zombies.some((z) => !z.dead && !z.lurk)))) this.rescueSurvivor();
  }

  /** The chopper is heard as long as it's in the air nearby. */
  private rotorSound() {
    let lvl = 0;
    for (const { c } of this.choppers()) lvl = Math.max(lvl, c.alpha * clamp(1.2 - Math.hypot(c.x - this.cam.x, c.y - this.cam.y) / 1100, 0, 1));
    // Quieter while you think it over.
    if (lvl > 0.01) this.sfx.loop('rotor', lvl * (this.ride && this.ride.up < 0 ? 0.45 : 0.9));
  }

  private updateSurvivor(dt: number) {
    const s = this.drop.survivor;
    if (!s || s.state !== 'run') return;
    const p = this.p;
    if (s.help > 0) s.help -= dt;
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    if (this.drop.phase === 'live' && !this.down && d < 70) {
      this.rescueSurvivor();
      return;
    }
    if (s.trip > 0) {
      s.trip -= dt;
      return;
    }
    s.tripT -= dt;
    if (s.tripT <= 0) {
      // Panic: a stumble now and then lets the horde catch up.
      s.trip = 0.5;
      s.tripT = rand(1.8, 2.8);
      return;
    }
    // Run for you around cover.
    const dir = d > 60 ? this.paths.way(s.x, s.y) : null;
    const ux = dir ? dir.x : dx / d;
    const uy = dir ? dir.y : dy / d;
    s.vx = ux * SURVIVOR_SPEED;
    s.vy = uy * SURVIVOR_SPEED;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    this.collideWalls(s, 12);
    s.angle = Math.atan2(uy, ux);
  }

  private hurtSurvivor(amount: number, from: { x: number; y: number } | null) {
    const s = this.drop.survivor;
    if (!s || s.state !== 'run' || amount <= 0) return;
    // They can't get badly hurt before you've even landed, and the first second on the ground is for
    // finding your thumbs, so the pack only scratches them. A slow first-timer still gets a fair shot.
    if (this.drop.phase === 'heli') amount = Math.min(amount, Math.max(0, s.hp - SURVIVOR_HP * 0.7));
    else if (this.drop.out < SURVIVOR_GRACE) amount *= 0.4;
    s.hp -= amount;
    this.spawnBlood(s.x, s.y, from ? Math.atan2(s.y - from.y, s.x - from.x) : rand(0, Math.PI * 2), '#a0201a', 0.6);
    if (s.help <= 0) {
      this.addText(s.x, s.y - 30, 'HELP!', '#ff8a2b', 16);
      s.help = 1.4;
    }
    if (s.hp > 0) return;
    s.state = 'dead';
    for (let i = 0; i < 14; i++) this.spawnBlood(s.x, s.y, rand(0, Math.PI * 2), '#a0201a', 1);
    this.showShout('SURVIVOR LOST', '#e0483e');
    this.sfx.play('splat');
    this.sfx.play('hurt');
  }

  private rescueSurvivor() {
    const D = this.drop;
    const s = D.survivor!;
    s.state = 'safe';
    D.lift = { x: s.x, y: s.y, t: 0 };
    this.bonusPicks++;
    this.invT = Math.max(this.invT, 1.5);
    this.showShout('SURVIVOR RESCUED!', '#5dff7a');
    this.addText(s.x, s.y - 30, '+1 PERK', '#5dff7a', 18);
    this.flare('#5dff7a', 0.35, s);
    this.sfx.play('levelup');
    this.haptics.play('reward');
    this.ring({ x: s.x, y: s.y, r: 10, max: 90, life: 0.45, color: 'rgba(93,255,122,' });
    this.hooks.onHighlight?.('Survivor rescued');
    this.hooks.onRescue?.();
  }

  /** Hands your own guns back once the loaner's wave is over (or the run ends). */
  private returnBorrowed() {
    const B = this.drop.borrowed;
    if (!B) return;
    this.drop.borrowed = null;
    this.drop.heat = 0;
    this.weapons = B.weapons;
    this.wi = Math.min(B.wi, this.weapons.length - 1);
    for (const w of this.weapons) w.ammo = this.weaponMag(w);
  }

  /** Loaner minigun heat: cools slowly, smokes and beeps when it's close, and overheats at full. */
  private updateHeat(w: OwnedWeapon, firing: boolean, dt: number) {
    const D = this.drop;
    if (w.loaner !== 'heat' || !D.borrowed) return;
    if (!firing || w.reloadT > 0) D.heat = Math.max(0, D.heat - HEAT_COOL * dt);
    if (D.heat >= 1) {
      this.overheat();
      return;
    }
    if (D.heat < 0.7) return;
    const p = this.p;
    const k = (D.heat - 0.7) / 0.3;
    // Smoke pours off the barrels and the warning beep speeds up.
    if (Math.random() < 0.25 + k * 0.6) {
      const l = w.def.length * rand(0.4, 1);
      this.spawnParticle(p.x + Math.cos(p.angle) * l, p.y + Math.sin(p.angle) * l, rand(-20, 20), rand(-50, -20), rand(0.5, 0.9), rand(3, 6), k > 0.6 ? '#7a6a62' : '#9a948c', 1.5, false, false, 10);
    }
    D.warnT -= dt;
    if (D.warnT <= 0) {
      D.warnT = 0.55 - k * 0.4;
      this.sfx.play('heatwarn', 0.5 + k * 0.5);
    }
  }

  /** The loaner cooks off: you throw it on the floor and pull your own gun. */
  private overheat() {
    const p = this.p;
    this.tossLoaner();
    for (let i = 0; i < 14; i++) this.spawnParticle(p.x + Math.cos(p.angle) * 24, p.y + Math.sin(p.angle) * 24, rand(-120, 120), rand(-120, 120), rand(0.2, 0.45), rand(2, 4), i % 2 ? '#ffb347' : '#ff5a2a', 4, false, true);
    this.addLight(p.x, p.y, 160, 0.25, '#ff6a3a');
    this.sfx.play('overheat');
    this.haptics.play('blast');
    this.addText(p.x, p.y - 36, 'OVERHEATED!', '#ff6a3a', 18);
    this.toast('🔥 Minigun overheated: sidearm out!');
  }

  /** The supply drop's gun is out of rounds. */
  private spentLoaner(w: OwnedWeapon) {
    this.tossLoaner();
    this.sfx.play('empty');
    this.haptics.play('grab');
    this.addText(this.p.x, this.p.y - 36, 'EMPTY!', '#ffd23f', 18);
    this.toast(`🔫 ${w.def.name} is empty. Back to your own gun`);
  }

  private tossLoaner() {
    const p = this.p;
    const side = Math.random() < 0.5 ? -1 : 1;
    // Flung out to the side and a bit behind, so it lands where you can watch it smoke.
    const a = p.angle + side * 2;
    const sp = rand(170, 210);
    this.tossed.push({
      id: this.weapons[this.wi].def.id,
      x: p.x + Math.cos(p.angle) * 10,
      y: p.y + Math.sin(p.angle) * 10,
      vx: Math.cos(a) * sp + p.vx * 0.4,
      vy: Math.sin(a) * sp + p.vy * 0.4,
      h: 16,
      vh: 260,
      rot: p.angle,
      vr: side * rand(9, 13),
      t: 0,
      bounces: 0,
    });
    this.returnBorrowed();
    this.swapT = SWAP_T;
    this.fireCd = Math.max(this.fireCd, SWAP_T);
    this.spin = this.charge = 0;
  }

  /** Puts somebody else's gun in your hands. Yours come back when it is spent, or when the wave is over. */
  private lend(def: WeaponDef, how: 'heat' | 'shots'): OwnedWeapon {
    const w = this.makeWeapon(def);
    w.ammo = this.weaponMag(w);
    w.loaner = how;
    this.drop.borrowed = { weapons: this.weapons, wi: this.wi };
    this.weapons = [w];
    this.wi = 0;
    this.charge = 0;
    return w;
  }

  /** Thrown guns: arc through the air, bounce and clatter, then steam on the floor. */
  private updateTossed(dt: number) {
    for (const g of this.tossed) {
      g.t += dt;
      if (g.h > 0 || g.vh > 0) {
        g.vh -= 1100 * dt;
        g.h += g.vh * dt;
        if (g.h <= 0) {
          g.h = 0;
          g.bounces++;
          this.sfx.play('clank', g.bounces === 1 ? 2 : 1);
          this.sfx.play('thud', g.bounces === 1 ? 1 : 0.5);
          for (let i = 0; i < 6; i++) this.spawnParticle(g.x, g.y, rand(-90, 90), rand(-90, 90), rand(0.25, 0.5), rand(3, 6), '#8a7f6a', 4, false, false, 5);
          if (g.bounces < 3) g.vh = 200 / g.bounces ** 1.5;
          else g.vh = 0;
          g.vx *= 0.55;
          g.vy *= 0.55;
          g.vr *= 0.5;
        }
      } else {
        const k = Math.exp(-dt * 6);
        g.vx *= k;
        g.vy *= k;
        g.vr *= k;
      }
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.rot += g.vr * dt;
      this.collideWalls(g, 10);
      // It stays hot for a while: steam and a dull glow.
      const hot = 1 - g.t / 9;
      if (hot > 0 && g.h <= 0 && Math.random() < hot * 0.5) this.spawnParticle(g.x + rand(-14, 14), g.y + rand(-6, 6), rand(-10, 10), rand(-40, -20), rand(0.6, 1.1), rand(3, 6), '#8f8a84', 1, false, false, 9);
    }
    if (this.tossed.length) this.tossed = this.tossed.filter((g) => g.t < 60);
  }

  private drawTossed() {
    const ctx = this.ctx;
    for (const g of this.tossed) {
      const hot = clamp(1 - g.t / 9, 0, 1);
      const fade = clamp((60 - g.t) / 4, 0, 1);
      if (hot > 0) this.addLight(g.x, g.y, 50 + 40 * hot, 0.05, '#ff5a2a');
      ctx.save();
      ctx.globalAlpha = fade * 0.4;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(g.x + 3 + g.h * 0.2, g.y + 4, 34, 9, g.rot, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = fade;
      ctx.translate(g.x, g.y - g.h * 0.7);
      ctx.rotate(g.rot);
      const s = HERO_SCALE * (1 + g.h / 160);
      ctx.scale(s, s);
      ctx.translate(-26, 0);
      const def = WEAPONS.find((w) => w.id === g.id)!;
      const mini = g.id === 'minigun';
      if (mini) this.drawBelt();
      drawGunTop(ctx, def.id, def.length);
      drawGunRim(ctx, def.id, HERO_RIM);
      // The barrels glow from orange back to steel as they cool.
      if (mini) this.drawSpin(def, 0, 0.3 + 0.7 * hot);
      ctx.restore();
    }
  }

  /** The ammo belt trails off the drum, round by round. */
  private drawBelt() {
    const ctx = this.ctx;
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      const x = 15 - 30 * u;
      const y = 7 + 13 * Math.sin(u * 2.4);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(31.2 * Math.cos(u * 2.4), -30) + Math.PI / 2);
      ctx.fillStyle = '#3a2c14';
      ctx.fillRect(-3.4, -1.7, 6.8, 3.4);
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(-2.9, -1.2, 4.2, 2.4);
      ctx.fillStyle = '#f7dc93';
      ctx.fillRect(-2.9, -0.9, 4.2, 0.7);
      ctx.fillStyle = '#b8632c';
      ctx.fillRect(1.3, -0.9, 1.7, 1.8);
      ctx.restore();
    }
  }

  /** During the fly-in: open on the chase, then pan to the drop zone, with the chopper above it in the picture. */
  private heliCam() {
    const D = this.drop;
    const p = this.p;
    const s = D.survivor;
    const k = D.t / D.dur;
    const w = !s || D.dur < 2 ? 0 : k < 0.3 ? 0.85 : 0.85 * Math.max(0, 1 - (k - 0.3) / 0.4);
    const up = p.y - 80;
    return { x: p.x + ((s?.x ?? p.x) - p.x) * w, y: up + ((s?.y ?? up) - up) * w };
  }

  /** Pulled-back camera while a chopper is part of the scene: easing in to the normal view by touchdown, and out when it comes for you. */
  private dropZoom() {
    const D = this.drop;
    const R = this.ride;
    if (R) return 1 - 0.2 * (smooth(R.t / 1.2) - smooth(R.off / 1.2));
    if (D.phase !== 'heli') return 1;
    const k = clamp(D.t / D.dur, 0, 1);
    const e = k * k * (3 - 2 * k);
    return 0.62 + 0.38 * e;
  }

  /**
   * Every chopper in the air: the one that drops you off (flying in, hovering, peeling away), the one that
   * picks the survivor up, and the one that takes you home. `spot` is what its searchlight is on, `load`
   * where its rope ends.
   */
  private choppers(): { c: Chopper; spot: { x: number; y: number }; load: { x: number; y: number } | null }[] {
    const D = this.drop;
    const R = this.ride;
    const goal = this.op?.goal;
    const Z = this.opS.zone;
    const guest = this.event?.chopper();
    if (D.phase === 'off' && !R && !Z && !guest) return [];
    const out: { c: Chopper; spot: { x: number; y: number }; load: { x: number; y: number } | null }[] = guest ? [{ ...guest, load: null }] : [];
    const t = this.clock;
    if (Z && goal?.type === 'evac') {
      // Story: it comes in while you hold the landing zone for the last seconds, and waits there for you.
      const k = 1 - (goal.hold - Z.hold) / CHOPPER_IN;
      if (k > 0) out.push({ c: arriving(Z.x, Z.y, t, Math.min(1, k)), spot: Z, load: k >= 1 ? Z : null });
      return out;
    }
    const p = this.p;
    /** Its light leaves the spot it was on for the way ahead. */
    const ahead = (c: Chopper, x: number, y: number, k: number) => {
      const e = smooth(k);
      return { x: x + (c.x + 230 - x) * e, y: y + (c.y + c.high + 90 - y) * e };
    };
    if (R) {
      const away = Math.max(R.off / 2.4, (R.up - ABOARD) / (HOME - ABOARD));
      if (away >= 1) return out;
      if (away > 0) {
        const c = leaving(p.x, p.y, t, away);
        out.push({ c, spot: ahead(c, p.x, p.y, away * 2), load: null });
      } else {
        const k = Math.min(1, R.t / CALL);
        const h = this.ropeHeight();
        // The rope runs out once it hangs still.
        const down = smooth((R.t - CALL) / 0.5);
        out.push({ c: arriving(p.x, p.y, t, k), spot: p, load: h > 0 ? { x: p.x, y: p.y - ROPE * h } : down > 0 ? { x: p.x + 3, y: p.y - ROPE * (1 - down) } : null });
      }
      return out;
    }
    const s = D.survivor;
    if (D.phase === 'heli') {
      const k = clamp(D.t / D.dur, 0, 1);
      // The light finds the survivor first, then swings over to where you come down.
      const w = s && D.dur > 2 ? 1 - smooth((k - 0.22) / 0.3) : 0;
      const spot = { x: p.x + ((s?.x ?? p.x) - p.x) * w + Math.sin(t * 2.3) * 14 * w, y: p.y + ((s?.y ?? p.y) - p.y) * w + Math.cos(t * 1.9) * 10 * w };
      out.push({ c: arriving(p.x, p.y, t, Math.min(1, k / 0.45)), spot, load: k >= 0.45 ? { x: p.x, y: p.y - ROPE * this.ropeHeight() } : null });
    } else if (D.out < 2.4) {
      const c = leaving(D.at.x, D.at.y, t, D.out / 2.4);
      out.push({ c, spot: ahead(c, D.at.x, D.at.y, D.out / 1.1), load: null });
    }
    const L = D.lift;
    if (L && L.t < 2.8) {
      if (L.t < 0.9) out.push({ c: arriving(L.x, L.y, t, L.t / 0.9), spot: L, load: null });
      else if (L.t < 1.7) out.push({ c: hovering(L.x, L.y, t), spot: L, load: { x: L.x, y: L.y - ROPE * clamp((L.t - 0.9) / 0.8, 0, 1) } });
      else {
        const c = leaving(L.x, L.y, t, (L.t - 1.7) / 1.1);
        out.push({ c, spot: ahead(c, L.x, L.y, (L.t - 1.7) / 0.6), load: null });
      }
    }
    return out;
  }

  private drawChoppers() {
    const ctx = this.ctx;
    this.drawOnRope();
    for (const { c, load } of this.choppers()) {
      if (load) drawRope(ctx, hoistOf(c), load, this.clock);
      drawChopper(ctx, c, this.clock);
    }
  }

  /** How far up the rope you are, on the way in and on the way home: 0 with your feet on the floor, 1 in the cabin. */
  private ropeHeight() {
    const D = this.drop;
    if (D.phase === 'heli') return Math.min(1, 1 - (D.t / D.dur - 0.45) / 0.55);
    return this.ride ? smooth((this.ride.up - CLIP_ON) / (ABOARD - CLIP_ON)) : 0;
  }

  /** The rest of the rope under you and your shadow, waiting on the floor. */
  private drawRopeFoot() {
    const a = this.ropeHeight();
    if (a <= 0 || a >= 1) return;
    const p = this.p;
    const ctx = this.ctx;
    ctx.fillStyle = `rgba(0,0,0,${0.5 - a * 0.25})`;
    ctx.beginPath();
    ctx.ellipse(p.x + 4 + a * 14, p.y + 6 + a * 18, 17, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    // It hangs down to the floor and lies in a loop there.
    drawRope(ctx, { x: p.x, y: p.y - ROPE * a }, { x: p.x, y: p.y + 2 }, this.clock);
    ctx.beginPath();
    ctx.ellipse(p.x + 5, p.y + 5, 8, 5, 0.3, 0, Math.PI * 1.7);
    ctx.stroke();
  }

  /** You on that rope, a little closer to the camera the higher you hang. */
  private drawOnRope() {
    const a = this.ropeHeight();
    if (a <= 0 || a >= 1) return;
    const p = this.p;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(p.x, p.y - ROPE * a);
    ctx.scale(1 + 0.2 * a, 1 + 0.2 * a);
    ctx.translate(-p.x, -p.y);
    this.drawPlayer();
    ctx.restore();
  }

  /** Rescued: how far the survivor is up on the way into the chopper, 0 to 1. */
  private hauled(): number {
    const { survivor, lift } = this.drop;
    if (survivor?.state !== 'safe') return 0;
    return lift ? clamp((lift.t - 0.9) / 0.8, 0, 1) : 1;
  }

  private drawSurvivor() {
    const D = this.drop;
    const s = D.survivor;
    if (!s) return;
    const ctx = this.ctx;
    if (s.state === 'dead' || s.trip > 0) {
      // Flat on the floor: for good, or only until they are back on their feet.
      const dead = s.state === 'dead';
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      if (dead) this.bloodPool();
      ctx.scale(0.9, 0.9);
      if (soldierReady()) drawDowned(ctx, SURVIVOR, dead ? 0 : this.clock);
      ctx.restore();
      return;
    }
    const lift = this.hauled();
    if (lift >= 1) return;
    const body = this.bodyOf(-50, s.x, s.y, s.angle);
    ctx.save();
    ctx.translate(s.x, s.y - ROPE * lift);
    if (lift) ctx.globalAlpha = Math.min(1, (1 - lift) * 5);
    ctx.scale(1.12 + lift * 0.2, 1.12 + lift * 0.2);
    if (soldierReady()) drawRunner(ctx, body, SURVIVOR, this.clock, this.liteZombies);
    else this.plainSoldier(s.angle, [SURVIVOR.jacket, '#8a3f16', '#c9a27e'], false);
    ctx.restore();
  }

  private bloodPool() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(90,20,14,0.8)';
    ctx.beginPath();
    ctx.ellipse(-2, 3, 32, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Cinematic letterbox and captions while the chopper flies in. */
  /** A film scene: black bars (`open` 0..1) with a title, a line under the picture, and how to skip it. */
  private drawBars(open: number, title: string, color: string, note: string, noteColor: string, skip: boolean) {
    const ctx = this.ctx;
    const bar = Math.round(this.h * 0.11 * clamp(open, 0, 1));
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, this.w, bar);
    ctx.fillRect(0, this.h - bar, this.w, bar);
    // The words fade with the bars instead of riding out of the picture.
    const y = this.h * 0.055;
    const seen = clamp(open * 2.75 - 1.75, 0, 1);
    ctx.globalAlpha = seen;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const { l, r } = this.edge;
    ctx.font = `600 14px ${MONO}`;
    ctx.fillStyle = color;
    ctx.fillText(title, l + 18, y);
    ctx.textAlign = 'center';
    ctx.font = `600 15px ${MONO}`;
    ctx.fillStyle = noteColor;
    ctx.fillText(note, this.w / 2, this.h - y);
    if (skip) {
      ctx.textAlign = 'right';
      ctx.font = `13px ${MONO}`;
      ctx.globalAlpha = seen * (0.7 + 0.3 * Math.sin(this.clock * 5));
      ctx.fillStyle = '#f2f2e8';
      ctx.fillText('TAP TO SKIP ▸', this.w - r - 18, y);
    }
    ctx.globalAlpha = 1;
  }

  private drawDropOverlay() {
    const D = this.drop;
    const k = clamp(D.t / D.dur, 0, 1);
    const long = D.dur > 2;
    this.drawBars(Math.min((1 - k) * 6, D.t * 6), long ? 'HOT DROP // INSERTION' : 'HOT DROP', '#ffd23f', D.survivor && k < 0.55 ? 'SURVIVOR SPOTTED · HORDE ON THEIR HEELS' : '', '#ff8a2b', long);
    this.drawRadio(true);
  }

  /** The way home: bars once you said yes, and a fade to black as the chopper disappears. */
  private drawRideOverlay() {
    const up = this.ride!.up;
    if (up < 0) return;
    this.drawBars(up * 5, 'EXFIL // GOING HOME', '#5dff7a', up > ABOARD ? `WAVE ${this.wave} · HAUL SECURED` : '', '#ffd23f', true);
    const dark = smooth((up - HOME + 0.5) / 0.45);
    if (dark <= 0) return;
    this.ctx.fillStyle = `rgba(0,0,0,${dark})`;
    this.ctx.fillRect(0, 0, this.w, this.h);
  }

  /** While the survivor runs: their health over their head, or an arrow at the screen edge pointing to them. */
  private drawSurvivorMarker() {
    const s = this.drop.survivor;
    if (!s || s.state !== 'run' || this.state !== 'playing') return;
    const ctx = this.ctx;
    const sp = this.toScreen(s.x, s.y);
    const pad = 44;
    // The same distance to both sides, so the arrow points the right way.
    const { l, r } = this.edge;
    const side = pad + Math.max(l, r);
    const onScreen = sp.x > side && sp.y > pad && sp.x < this.w - side && sp.y < this.h - pad;
    const frac = clamp(s.hp / SURVIVOR_HP, 0, 1);
    ctx.save();
    if (onScreen) {
      const w = 44;
      // Above the floating HELP! shouts, or under their feet when a banner is up there.
      const over = sp.y - 58 * this.zoom - 8;
      const y = over < this.textTop + 14 ? sp.y + 30 * this.zoom + 14 : over;
      bar(ctx, sp.x - w / 2, y, w, 5, frac, frac > 0.5 ? '#5dff7a' : frac > 0.25 ? '#ffd23f' : '#e0483e', trailing('survivor', frac, this.clock));
      ctx.font = `600 11px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#ff8a2b';
      ctx.fillText('SURVIVOR', sp.x, y - 3);
    } else {
      // Arrow pinned to the screen edge, pointing the way.
      const cx = this.w / 2;
      const cy = this.h / 2;
      const a = Math.atan2(sp.y - cy, sp.x - cx);
      const t = Math.min((this.w / 2 - side) / Math.abs(Math.cos(a) || 1e-6), (this.h / 2 - pad) / Math.abs(Math.sin(a) || 1e-6));
      const x = cx + Math.cos(a) * t;
      const pulse = 1 + 0.12 * Math.sin(this.clock * 8);
      ctx.translate(x, this.clearY(x, cy + Math.sin(a) * t, 28));
      disc(ctx, 0, 0, 22);
      timeRing(ctx, 0, 0, 20.5, frac, frac > 0.25 ? '#ff8a2b' : '#e0483e');
      ctx.rotate(a);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ff8a2b';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-6, -9);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-6, 9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- story ops

  /** Starts the configured op (instead of startWave). */
  startOp() {
    const op = this.op;
    if (!op) return;
    this.wave = op.level;
    this.toSpawn = 1e6;
    this.beginWave();
    this.spawnT = 2;
    const S = (this.opS = Game.emptyOp());
    const g = op.goal;
    if (g.type === 'collect') S.drives = this.openSpots(g.n, 260).map((o) => ({ ...o, got: 0 }));
    if (g.type === 'defend') S.gen = { x: WORLD_W / 2, y: WORLD_H / 2 - 110, vx: 0, vy: 0, hp: g.hp, max: g.hp, hurt: 0 };
    if (g.type === 'boss') {
      const gate = this.farthestGate();
      this.spawnZombie(g.kind, gate.x, gate.y + (gate.y < WORLD_H / 2 ? 60 : -60));
      this.sfx.play('boss', 1, 0, 0, throatOf(g.kind));
    }
    if (this.map.powercut) this.power.t = 46;
    if (g.type !== 'boss' || !this.bossEnters('FINAL BOSS')) this.showBanner(op.name.toUpperCase(), this.opGoalLine(), '#ffd23f');
    this.sfx.play('wave');
  }

  /** Spread-out open floor spots, away from the player and each other. */
  private openSpots(n: number, gap: number): { x: number; y: number }[] {
    const out: { x: number; y: number }[] = [];
    for (let tries = 0; out.length < n && tries < 4000; tries++) {
      const x = rand(BORDER + 90, WORLD_W - BORDER - 90);
      const y = rand(BORDER + 90, WORLD_H - BORDER - 90);
      if (Math.hypot(x - this.p.x, y - this.p.y) < 300) continue;
      if (this.pointInWall(x, y) || this.map.walls.some((w) => x > w.x - 40 && x < w.x + w.w + 40 && y > w.y - 40 && y < w.y + w.h + 40)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.y - y) < (tries < 2000 ? gap : gap / 2))) continue;
      out.push({ x, y });
    }
    return out;
  }

  /** The spot closest to (x, y) with no wall or cover within `r`. */
  private openCircle(x: number, y: number, r: number): { x: number; y: number } {
    const free = (cx: number, cy: number) =>
      cx > BORDER + r && cx < WORLD_W - BORDER - r && cy > BORDER + r && cy < WORLD_H - BORDER - r
      && !this.map.walls.some((w) => Math.hypot(clamp(cx, w.x, w.x + w.w) - cx, clamp(cy, w.y, w.y + w.h) - cy) < r);
    for (let d = 0; d < 700; d += 20)
      for (let i = 0; i < Math.max(1, d / 10); i++) {
        const a = (i / Math.max(1, d / 10)) * Math.PI * 2;
        if (free(x + Math.cos(a) * d, y + Math.sin(a) * d)) return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d };
      }
    return { x, y };
  }

  private opGoalLine() {
    const g = this.op!.goal;
    switch (g.type) {
      case 'survive':
        return `SURVIVE ${g.time} SECONDS`;
      case 'kill':
        return `KILL ${g.n} ${(g.kind ?? 'zombie').toUpperCase()}S`;
      case 'collect':
        return `COPY ${g.n} DATA DRIVES`;
      case 'nests':
        return `BURN ${g.n} NESTS`;
      case 'defend':
        return `DEFEND THE GENERATOR FOR ${g.time}s`;
      case 'evac':
        return 'GET TO THE LANDING ZONE';
      case 'boss':
        return `KILL ${BOSS_NAMES[g.kind] ?? 'THE BOSS'}`;
    }
  }

  /** Somebody comes on the radio for so many seconds. */
  private onAir(who: string, text: string, secs: number) {
    this.subtitle = { who, text, t: secs, all: secs };
    this.sfx.say(speakerOf(who), speech(text));
  }

  /** Story mode: objective timers, pickups, radio chatter, and winning. */
  private updateOp(dt: number) {
    const op = this.op!;
    const S = this.opS;
    const g = op.goal;
    if (S.done) {
      // The first time, somebody has something to say about it.
      if (S.last > 0 && (S.last -= dt) <= 0) this.onAir(...op.won, S.end);
      S.end -= dt;
      if (S.end <= 0 && this.state === 'playing') this.finishOp(true);
      return;
    }
    S.t += dt;
    // Radio
    while (S.radio < op.radio.length && op.radio[S.radio][0] <= S.t) {
      const [, who, text] = op.radio[S.radio++];
      this.onAir(who, text, 5.5);
    }
    const beat = op.beats?.[S.beat];
    if (beat && beat[0] <= S.t && !this.event && !this.down) {
      S.beat++;
      this.startEvent(beat[1]);
    }
    if (g.type === 'survive' && S.t >= g.time) this.winOp();
    else if (g.type === 'defend') {
      const G = S.gen!;
      if (G.hurt > 0) G.hurt -= dt;
      if (G.hp <= 0) {
        this.explode(G.x, G.y, 0, 160, 0);
        this.showBanner('GENERATOR DESTROYED', '', '#ff5a4a');
        this.finishOp(false);
        return;
      }
      if (S.t >= g.time) this.winOp();
    } else if (g.type === 'nests') {
      if (S.n >= g.n) this.winOp();
      else if (!this.event && S.t >= S.next) this.startEvent('nest');
    } else if (g.type === 'collect') {
      for (let i = S.drives.length - 1; i >= 0; i--) {
        const dv = S.drives[i];
        const near = !this.down && Math.hypot(dv.x - this.p.x, dv.y - this.p.y) < DRIVE_R;
        const was = dv.got;
        dv.got = clamp(dv.got + (near ? dt : -dt * 0.4), 0, g.hold);
        // It ticks along while it copies.
        if (near && Math.floor(was * 4) !== Math.floor(dv.got * 4)) this.sfxAt('unlock', dv.x, dv.y, 0.4 + 0.5 * (dv.got / g.hold));
        if (dv.got < g.hold) continue;
        S.drives.splice(i, 1);
        S.n++;
        this.addText(dv.x, dv.y - 20, `DATA DRIVE ${S.n}/${g.n}`, '#5dff7a', 15);
        this.ring({ x: dv.x, y: dv.y, r: 0, max: 70, life: 0.4, color: 'rgba(93,255,122,' });
        this.sfx.play('pickup');
        this.haptics.play('pickup');
      }
      if (S.n >= g.n) this.winOp();
    } else if (g.type === 'evac') {
      if (!S.zone && S.t >= g.after) {
        // The landing zone is near the far corner from wherever you are, where a chopper has room to come down.
        const spots = [
          { x: 330, y: 300 },
          { x: WORLD_W - 330, y: 300 },
          { x: 330, y: WORLD_H - 300 },
          { x: WORLD_W - 330, y: WORLD_H - 300 },
        ].map((c) => this.openCircle(c.x, c.y, 132));
        spots.sort((a, b) => Math.hypot(b.x - this.p.x, b.y - this.p.y) - Math.hypot(a.x - this.p.x, a.y - this.p.y));
        S.zone = { x: spots[0].x, y: spots[0].y, r: 128, hold: 0, gunT: 0.8, round: 0 };
        this.showShout('LANDING ZONE MARKED!', '#5dff7a');
        this.sfx.play('alarm');
      }
      const Z = S.zone;
      if (Z && !this.down && Math.hypot(this.p.x - Z.x, this.p.y - Z.y) < Z.r) {
        Z.hold += dt;
        if (Z.hold >= g.hold) this.winOp();
        else this.doorGun(Z, Z.hold / g.hold, dt);
      }
    } else if (g.type === 'kill' && S.n >= g.n) this.winOp();
    // Boss ops are won in killZombie.
  }

  /** Where the chopper circles above the landing zone, lower and lower the longer you hold it. */
  private circling(Z: { x: number; y: number }, held: number): Chopper {
    const a = this.clock * 0.7;
    const high = 420 - 220 * held;
    const far = 250 - 90 * held;
    return { x: Z.x + Math.cos(a) * far - high * 0.2, y: Z.y + Math.sin(a) * far - high * 1.25, angle: a + Math.PI / 2, high, scale: 1, lean: 0, alpha: 1 };
  }

  /** Its door gunner works the crowd around you in bursts, for as long as you stand in the zone. */
  private doorGun(Z: NonNullable<OpState['zone']>, held: number, dt: number) {
    Z.gunT -= dt;
    if (Z.gunT > 0) return;
    const { p } = this;
    const near = this.zombies.filter((z) => !z.dead && !offLimits(z) && !z.latch && Math.hypot(z.x - p.x, z.y - p.y) < 300);
    if (!near.length) return;
    Z.round = (Z.round + 1) % 8;
    Z.gunT = Z.round ? 0.08 : 0.9;
    const t = near[Math.floor(Math.random() * near.length)];
    const c = this.choppers()[0]?.c ?? this.circling(Z, held);
    const a = Math.atan2(t.y - c.y, t.x - c.x);
    const x2 = t.x + rand(-6, 6);
    const y2 = t.y + rand(-6, 6);
    this.beams.push({ x1: c.x, y1: c.y, x2, y2, life: 0.12, max: 0.12, color: '#ffd080', width: 4, round: true });
    this.dirt(x2, y2, 2);
    this.addLight(x2, y2, 90, 0.08, '#ffd080');
    this.sfxAt('minigun', t.x, t.y, 0.6);
    this.damageZombie(t, 24 * fodderHp(this.wave), a, false, 160);
  }

  private winOp() {
    const S = this.opS;
    if (S.done) return;
    S.done = true;
    S.last = meta.data.campaign[this.op!.id] ? 0 : 1.4;
    S.end = S.last ? S.last + speech(this.op!.won[1]).len + 1.2 : 2.4;
    this.subtitle.t = 0;
    this.toSpawn = 0;
    // Area secured: the rest of the horde drops where it stands.
    for (const z of this.zombies) {
      if (z.dead) continue;
      z.dead = true;
      this.deathFx(z, rand(0, Math.PI * 2));
    }
    this.spits = [];
    this.spikes = [];
    this.mortars = [];
    this.flare('#ffffff', 0.5, this.p);
    this.slowT = 1;
    this.showBanner('MISSION COMPLETE', this.op!.goal.type === 'evac' ? 'THE CHOPPER IS HERE' : 'AREA SECURED', '#5dff7a');
    this.sfx.play('levelup');
    this.haptics.play('reward');
    this.hooks.onHighlight?.(`${this.op!.name} complete`);
    this.hooks.onOpWon?.(this.opResult(true));
  }

  /** Hands the op's result to the menus. Losing by death goes through endRun instead. */
  private finishOp(won: boolean) {
    if (this.state === 'over') return;
    this.won = won;
    this.state = 'over';
    this.input.reset();
    this.hooks.onOpEnd?.(this.opResult(won));
  }

  /** Story mode: how the mission has gone so far. */
  opResult(won: boolean): OpResult {
    return { op: this.op!, won, time: this.opS.t, hits: this.report.hitsTaken, hpFrac: clamp(this.p.hp / this.stats.maxHp, 0, 1), summary: this.summary() };
  }

  /** A short line at the top of the screen (badges, clips). */
  toast(text: string) {
    this.news.say(text);
  }

  /** You got something: it comes up on its medal. */
  award(a: Award) {
    this.news.award(a);
  }

  /** share: on the co-op host, show it to the whole squad too. */
  private showBanner(text: string, sub: string, color: string, share = false, subColor = BANNER_SUB) {
    this.banner = { text, sub, t: 2.4, color, subColor };
    if (share) this.netEvent('b', text, sub, color, subColor);
  }

  /** `warn` = you must react to it. A warning is never replaced by praise. */
  private showShout(text: string, color: string, share = false, warn = share) {
    if (!warn && this.shout.warn && this.shout.t > 0) return;
    this.shout = { text, t: 1.6, color, warn };
    if (share) this.netEvent('h', text, color);
  }

  /** A sound everyone in the squad should hear (zombie attacks, trains). */
  private wsfx(kind: SfxKind, vol = 1) {
    this.sfx.play(kind, vol);
    this.netEvent('a', kind, vol);
  }

  /** A sound placed in the world: panned by where it is on screen, quieter the further it is from you. */
  private sfxAt(kind: SfxKind, x: number, y: number, vol = 1, pitch = 1) {
    const halfW = this.w / 2 / (this.zoom || 1) || 400;
    const pan = clamp((x - this.cam.x) / halfW, -1, 1) * 0.7;
    const d = Math.hypot(x - this.p.x, y - this.p.y);
    this.sfx.play(kind, vol * clamp(1.15 - d / 1100, 0.3, 1), pan, 0, pitch);
  }

  private ring(r: Ring, whose = '') {
    this.rings.push(r);
    this.netEvent('r', Math.round(r.x), Math.round(r.y), Math.round(r.r), Math.round(r.max), r.life, r.color, whose);
  }

  /** Around you, from a perk of yours: friends see it, also from a guest. */
  private ownRing(r: Ring) {
    this.ring(r, this.myId);
    if (this.net === 'client') this.doings.push(['r', Math.round(r.x), Math.round(r.y), Math.round(r.max), r.life, r.color]);
  }

  /** Up in the air, for everybody to see. */
  private toss(g: Grenade, into = this.grenades) {
    into.push(g);
    if (this.net === 'client') this.doings.push(['g', ...grenadeRow(g)]);
  }

  /** What a friend did, for the eye only. Their hits and blasts come by themselves. */
  private show([what, ...a]: Doing, by: string) {
    const n = a as number[];
    if (what === 'r') this.ring({ x: n[0], y: n[1], r: 0, max: n[2], life: n[3], color: String(a[4]) }, by);
    else if (what === 'g') this.grenades.push({ ...grenadeOf(n), by });
    else if (what === 'v') this.vortexes.push({ x: n[0], y: n[1], t: HOLE_T, max: HOLE_T, dmg: 0, tick: 0, remote: true, by });
    else if (what === 's') this.skyBolt(n, by);
    else if (what === 'l') this.slug(n[0], n[1], n[2], n[3], by);
  }

  private bolt(b: Bolt, whose = '') {
    this.bolts.push(b);
    this.netEvent('z', Math.round(b.x1), Math.round(b.y1), Math.round(b.x2), Math.round(b.y2), b.life, b.color, whose);
  }

  /** Queues a world event for the next co-op snapshot (host only). */
  private netEvent(...e: Told[]) {
    if (this.net === 'host' && this.netEv.length < 60) this.netEv.push(e);
  }

  // ---------------------------------------------------------------- the weekly rules (weekly.ts)

  /** Gun Roulette: levels you have bought for every gun to come, the last guns there were, and how often you spun again in this break. */
  private luck = 0;
  private spun: string[] = [];
  private respins = 0;
  /** It turns over your head after a wave. */
  wheel: Wheel | null = null;

  /** Puts the gun for a wave in your hands. */
  private rollGun(wave: number) {
    const { def, level } = spinGun(wave, this.luck, this.spun);
    this.wheel = this.wave ? new Wheel([...othersThan(def, 11), def], level) : null;
    this.spun = [def.id, ...this.spun].slice(0, 7);
    const w = this.makeWeapon(def);
    w.level = level;
    w.ammo = this.weaponMag(w);
    this.weapons = [w];
    this.wi = this.charge = this.spin = 0;
  }

  /** Once the big words are gone: they would stand in each other's way. */
  private turnWheel(dt: number) {
    const { wheel, p } = this;
    if (!wheel || (wheel.waiting && this.banner.t > 0)) return;
    const came = wheel.tick(dt);
    if (came === 'next') this.sfx.play('tick', 0.5);
    if (came === 'yours') {
      this.sfx.play('pick');
      this.rings.push({ x: p.x, y: p.y, r: 0, max: 90, life: 0.45, color: rgbOf('#ffd45a') });
    }
    if (wheel.done) this.wheel = null;
  }

  /** Over your head, or under your feet where there is no room for it. */
  private drawWheel() {
    if (this.hooks.covered()) return;
    const { x, y } = this.p;
    const over = this.toScreen(x, y - 118).y > this.edge.t + 58;
    this.wheel?.draw(this.ctx, x, y + (over ? -74 : 96));
  }

  /** Bloodthirst: how much blood is there to drink right now, as a share of your health. */
  private blood = 0;

  /** You run dry while there is a fight. It never kills you by itself. */
  private thirst(dt: number) {
    if (this.rule?.id !== 'blood') return;
    this.blood = Math.min(0.3, this.blood + 0.065 * dt);
    if (this.down || this.drop.phase === 'heli') return;
    this.p.hp = Math.max(Math.min(1, this.p.hp), this.p.hp - this.stats.maxHp * 0.028 * dt);
  }

  /** A kill, or a hit on a boss, gives some of it back. */
  private feed(share: number) {
    if (this.rule?.id !== 'blood' || this.down) return;
    const sip = Math.min(share, this.blood);
    this.blood -= sip;
    this.p.hp = Math.min(this.stats.maxHp, this.p.hp + sip * this.stats.maxHp);
  }

  private get pinball() {
    return this.rule?.id === 'pinball';
  }

  /** Off the wall it goes, with most of its speed. `nx, ny`: how far the wall pushed it back. */
  private bounceOff(z: Zombie, nx: number, ny: number) {
    const l = Math.hypot(nx, ny);
    if (l > 0) {
      const into = (z.kx * nx + z.ky * ny) / l;
      if (into < 0) {
        z.kx -= (1.75 * into * nx) / l;
        z.ky -= (1.75 * into * ny) / l;
      }
    }
    // The next wall hurts less.
    z.pinDmg = (z.pinDmg ?? 0) * 0.5;
    this.addFlash(z.x - (nx / (l || 1)) * z.r, z.y - (ny / (l || 1)) * z.r, rand(0, 6), 'glint', '#ffe08a', 0.8 + z.r / 30, 0.14);
    this.wsfx('crack', 0.5);
  }

  /** A body in flight tumbles, and knocks over whoever is in its way: they fly on with some of its speed. */
  private bowl(z: Zombie, dt: number) {
    const v = Math.hypot(z.kx, z.ky);
    if (v < 220) return;
    z.face += dt * 13;
    for (const o of this.zombies) {
      if (o === z || o.dead || o.lurk || isBoss(o) || (o.flung ?? 0) > 0 || intangible(o)) continue;
      const dx = o.x - z.x;
      const dy = o.y - z.y;
      if (dx * dx + dy * dy > (z.r + o.r) ** 2) continue;
      this.cause = 'pin';
      this.damageZombie(o, o.maxHp * BONK, Math.atan2(dy, dx), false, v * 0.8);
      this.cause = '';
      z.kx *= 0.75;
      z.ky *= 0.75;
    }
  }

  // ---------------------------------------------------------------- perks & shop

  /** What a gun's level makes of its damage and of its fire rate. */
  weaponDamage(w: OwnedWeapon) {
    return w.def.damage * DMG_UP(w.level) * this.stats.damage * (this.active.rage > 0 ? 2 : 1);
  }
  private weaponRate(w: OwnedWeapon) {
    return w.def.fireRate * RATE_UP(w.level) * this.stats.fireRate * (this.active.rage > 0 ? 1.5 : 1);
  }
  private weaponMag(w: OwnedWeapon) {
    return Math.max(1, Math.round(w.def.mag * this.stats.mag));
  }

  /** Evolutions whose recipe is complete (first perk maxed, second owned) and not taken yet. */
  evolutionsReady(): PerkDef[] {
    const n = (id: string) => this.perkCounts.get(id) ?? 0;
    return PERKS.filter((p) => {
      if (!p.recipe || n(p.id) > 0) return false;
      const a = PERKS.find((x) => x.id === p.recipe![0])!;
      return n(a.id) >= a.max && n(p.recipe[1]) > 0;
    });
  }

  /** The perks this run is built from, in the order they were picked (evolutions ride on top of these). */
  build(): PerkDef[] {
    return [...this.perkCounts.keys()].map((id) => PERKS.find((p) => p.id === id)!).filter((p) => p && !p.recipe);
  }

  rollPerks(n = 3): PerkDef[] {
    const own = (id: string) => this.perkCounts.get(id) ?? 0;
    const full = this.levels && this.build().length >= PERK_SLOTS;
    // There is nothing to buy on a mission.
    const pool = PERKS.filter((p) => !p.recipe && own(p.id) < p.max && meta.perkUnlocked(p.id) && (!full || own(p.id) > 0) && !(this.op && p.id === 'greed'));
    // The missing half of an evolution you've started turns up three times as often: chasing one should pay off.
    const partner = (p: PerkDef) => PERKS.some((e) => e.recipe && e.recipe.includes(p.id) && e.recipe.some((r) => r !== p.id && own(r) > 0));
    const weight = (p: PerkDef) => RARITY_WEIGHT[p.rarity] * (this.levels && partner(p) ? 3 : 1);
    // A ready evolution always takes the first slot: that's the moment the build comes together.
    const out: PerkDef[] = this.evolutionsReady().slice(0, 1);
    while (out.length < n && pool.length) {
      const total = pool.reduce((s, p) => s + weight(p), 0);
      let r = Math.random() * total;
      let idx = 0;
      for (; idx < pool.length; idx++) {
        r -= weight(pool[idx]);
        if (r <= 0) break;
      }
      out.push(pool.splice(Math.min(idx, pool.length - 1), 1)[0]);
    }
    return out;
  }

  /** How many levels of a perk one pick is worth. */
  dose(p: PerkDef) {
    return Math.min(this.rule?.id === 'double' ? 2 : 1, p.max - (this.perkCounts.get(p.id) ?? 0));
  }

  pickPerk(p: PerkDef) {
    const oldMax = this.stats.maxHp;
    for (let n = this.dose(p); n > 0; n--) {
      p.apply(this.stats);
      this.perkCounts.set(p.id, (this.perkCounts.get(p.id) ?? 0) + 1);
    }
    this.p.hp += this.stats.maxHp - oldMax;
    for (const w of this.weapons) w.ammo = this.weaponMag(w);
    this.sfx.play(p.rarity === 'evolution' ? 'evolve' : 'pick');
    this.perkFx = { t: PERK_FLIGHT, color: PERK_LIGHT[p.id] ?? '#ffffff', evo: p.rarity === 'evolution' ? p.name : '' };
  }

  /** The card you picked reaches you and goes off in its own light. */
  private perkLands() {
    const { color, evo } = this.perkFx;
    const { x, y } = this.p;
    this.rings.push({ x, y, r: 8, max: evo ? 260 : 100, life: evo ? 0.6 : 0.4, color: `rgba(${[1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)).join()},` });
    this.addLight(x, y, evo ? 420 : 220, 0.4, color);
    for (let i = 0; i < (evo ? 28 : 12); i++) this.spark(x, y, rand(0, Math.PI * 2), rand(160, evo ? 560 : 340), rand(0.2, 0.5), rand(1.4, 2.4), color);
    if (evo) this.showShout(`${evo.toUpperCase()}!`, '#ffb020');
  }

  shopItems(): ShopItem[] {
    const items: ShopItem[] = [];
    const heal = 30 + this.grade * 6;
    const missing = this.stats.maxHp - this.p.hp;
    if (this.medkits) items.push({ id: 'heal', label: 'Medkit', sub: `Heal to full (${Math.ceil(this.p.hp)}/${this.stats.maxHp})`, price: heal, enabled: missing > 0.5 && this.cash >= heal });
    const armorLvl = Math.round((this.armor - 0.03 * meta.train('armor') - this.gear.dr) / 0.08);
    if (armorLvl < 5) {
      const price = 150 * (armorLvl + 1);
      items.push({ id: 'armor', label: 'Armor plate', sub: `Take ${Math.round((this.armor + 0.08) * 100)}% less damage`, price, enabled: this.cash >= price });
    }
    if (this.grenadesMax < 6 + meta.train('nades') + this.gear.nades) {
      const price = 120 * (this.grenadesMax - 1 - meta.train('nades') - this.gear.nades);
      items.push({ id: 'nade', label: 'Grenade belt', sub: `Carry ${this.grenadesMax + 1} grenades per wave`, price, enabled: this.cash >= price });
    }
    if (this.kit.length < 4)
      for (const [k, d] of Object.entries(DEPLOYS) as [DeployKind, (typeof DEPLOYS)[DeployKind]][]) {
        const price = d.price(this.grade);
        const have = this.kit.filter((x) => x === k).length;
        items.push({ id: `kit:${k}`, label: d.name, sub: `${d.desc}${have ? ` · ${have} in kit` : ''}`, price, enabled: this.cash >= price });
      }
    if (this.rule?.id === 'roulette') {
      const [again, luck] = [Math.round((40 + 20 * this.grade) * 1.5 ** this.respins), Math.round(160 * 1.45 ** this.luck)];
      items.push({ id: 'spin', label: 'Spin again', sub: 'Swap your gun for another one', price: again, enabled: this.cash >= again });
      items.push({ id: 'luck', label: this.luck ? `Luck ${this.luck}` : 'Luck', sub: 'Every gun comes one level higher', price: luck, enabled: this.cash >= luck });
      return items;
    }
    for (const def of WEAPONS) {
      const owned = this.weapons.find((w) => w.def.id === def.id);
      if (!owned && this.rule?.gun) continue;
      if (!owned && (!def.price || (def.exclusive && !meta.data.unlocked.includes(def.id)))) continue;
      if (!owned) {
        items.push({ id: `buy:${def.id}`, label: def.name, sub: WEAPON_BLURB[def.id], price: def.price, enabled: this.cash >= def.price, level: this.startLevel(def) });
      } else if (owned.level < GUN_LEVELS) {
        const price = upgradePrice(def, owned.level);
        items.push({ id: `up:${def.id}`, label: def.name, sub: `Level ${owned.level + 1}: +25% damage, +8% fire rate`, price, enabled: this.cash >= price, level: owned.level });
      }
    }
    return items;
  }

  /**
   * The level a gun comes at when you buy it: what you paid for the upgrades of your best gun counts for it too. A dear
   * gun used to start from nothing, weaker than the upgraded one in your hands, so nobody who did the sums bought one.
   * It never comes at a higher level than that best gun.
   */
  startLevel(def: WeaponDef): number {
    const mine = this.weapons.filter((w) => !w.loaner);
    const most = Math.max(1, ...mine.map((w) => w.level));
    let credit = CARRY_OVER * Math.max(0, ...mine.map((w) => upgradeCost(w.def, w.level)));
    let level = 1;
    while (level < most && (credit -= upgradePrice(def, level)) >= 0) level++;
    return level;
  }

  /** The most your guns do to a crowd and to a boss, to compare a new one with. */
  bestPower(): [crowd: number, boss: number] {
    const all = this.weapons.filter((w) => !w.loaner).map((w) => gunPower(w.def, w.level));
    return [Math.max(0.1, ...all.map((p) => p[0])), Math.max(0.1, ...all.map((p) => p[1]))];
  }

  buy(id: string): boolean {
    const item = this.shopItems().find((i) => i.id === id);
    if (!item || !item.enabled) return false;
    this.cash -= item.price;
    if (id === 'heal') this.p.hp = this.stats.maxHp;
    else if (id === 'armor') this.armor = Math.round((this.armor + 0.08) * 100) / 100;
    else if (id === 'nade') this.grenadesMax++;
    else if (id === 'spin') {
      this.respins++;
      this.rollGun(this.nextWave());
    } else if (id === 'luck') {
      this.luck++;
      const [w] = this.weapons;
      w.level = Math.min(GUN_LEVELS, w.level + 1);
    }
    else if (id.startsWith('kit:')) this.kit.push(id.slice(4) as DeployKind);
    else if (id.startsWith('buy:')) {
      const def = WEAPONS.find((w) => w.id === id.slice(4))!;
      const w = this.makeWeapon(def);
      w.level = this.startLevel(def);
      w.ammo = this.weaponMag(w);
      this.weapons.push(w);
      this.wi = this.weapons.length - 1;
    } else if (id.startsWith('up:')) {
      const w = this.weapons.find((x) => x.def.id === id.slice(3))!;
      w.level++;
      w.ammo = this.weaponMag(w);
    }
    this.sfx.play('buy');
    return true;
  }

  // ---------------------------------------------------------------- update

  /** Back from a perk or the pause menu. The fight picks up speed over a moment, so you can find yourself in it. */
  resume() {
    this.state = 'playing';
    if (!this.net) this.backT = BACK_T;
    // For a guest the fight never stopped.
    else if (this.net === 'client') this.invT = Math.max(this.invT, 1.5);
  }

  /** Stops the fight, or the break after it, and opens the pause menu. */
  pause() {
    if (!this.live) return;
    // A break stays a break: that is what gets saved, and where Resume goes back to.
    if (this.state === 'playing') this.state = 'paused';
    this.input.reset();
    this.hooks.onPause();
  }

  update(rawDt: number) {
    this.clock += rawDt;
    this.updateButtons();
    this.updateMusic();
    if (this.state === 'menu') {
      this.updateAttract(rawDt);
      this.updateEffects(rawDt, rawDt);
      this.input.clearPressed();
      return;
    }
    if (!this.live) {
      if (this.state === 'between') this.updateRide(rawDt);
      this.input.clearPressed();
      return;
    }
    this.turnWheel(rawDt);
    const calm = this.state === 'between';
    const client = this.net === 'client';
    if (client && (this.hostPaused || this.hostAway)) {
      if (this.input.consume('p') || this.input.consume('escape') || this.input.consume('pause')) this.pause();
      this.input.clearPressed();
      return;
    }
    if (this.entrance) {
      this.updateEntrance(rawDt);
      return;
    }
    if (this.hitstop > 0) {
      this.hitstop -= rawDt;
      if (this.hitstop >= 0) return;
      // It ended in the middle of this picture, and the rest of it goes on.
      rawDt = -this.hitstop;
    }
    // In co-op a slow moment on one phone would leave its soldier behind, or hold up everybody else's fight.
    this.slowT = this.net ? 0 : Math.max(0, this.slowT - rawDt);
    this.backT = Math.max(0, this.backT - rawDt);
    const dt = rawDt * (this.slowT > 0 ? 0.3 : 1) * (1 - 0.75 * (this.backT / BACK_T) ** 1.5);
    if (!calm) this.runTime += rawDt;

    const inp = this.input;
    inp.regrip();
    if (inp.consume('p') || inp.consume('escape') || inp.consume('pause')) {
      this.pause();
      return;
    }
    if (this.drop.phase === 'heli') {
      this.updateHeli(rawDt);
      inp.clearPressed();
      return;
    }
    if (!this.down) {
      if (inp.consume('q') || inp.consume('swap') || inp.consume('wheeldown')) this.switchWeapon(1);
      if (inp.consume('wheelup')) this.switchWeapon(-1);
      for (let i = 0; i < 9; i++) if (inp.consume(String(i + 1)) && this.weapons[i]) this.setWeapon(i);
      if (inp.consume('r') || inp.consume('reload')) this.startReload();
      if (inp.consume('g') || inp.consume('e') || inp.consume('nade')) this.throwGrenade();
      if (inp.consume('f') || inp.consume('deploy')) this.deploy();
    }

    // Powers don't run out during a break.
    if (!calm) for (const k of Object.keys(this.active) as PowerKind[]) if (this.active[k] > 0) this.active[k] -= dt;
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 0;
    }
    if (this.invT > 0) this.invT -= dt;

    if (this.down) this.updateDowned(dt);
    else this.updatePlayer(dt);
    if (client) this.updateMirror(dt);
    else {
      if (calm) this.washFloor(dt);
      else {
        this.updateSpawning(dt);
        this.updateEvent(dt);
        this.rescueStragglers(dt);
        this.updateZombies(dt);
      }
      this.updateDrop(dt);
    }
    this.rotorSound();
    this.updateTossed(dt);
    this.shed.update(dt);
    this.updateBullets(dt);
    this.updateGrenades(dt);
    this.updateHazards(dt);
    this.updateTrains(dt);
    this.updateVents(dt);
    this.updateBlizzard(dt);
    this.updateConsoles(dt);
    this.updatePower(dt);
    this.updateSpikes(dt);
    this.updateOrbitals(dt);
    if (!client) this.updatePickups(dt);
    this.updateDeploys(dt);
    this.updateAllies(dt);
    if (this.net === 'host') this.updateRevives(dt);
    this.updateEffects(dt, rawDt);

    if (!client) this.zombies = this.zombies.filter((z) => !z.dead);
    inp.clearPressed();
    if (client || this.state !== 'playing') return;
    if (this.op) this.updateOp(dt);
    if (this.state !== 'playing' || this.opS.done) return;

    if (this.levelled) this.levelUp();
    this.sinceStop += dt;
    if (this.op) {
      // No waves here, so the perks come in the fight: seldom, together, and never in slow motion.
      const due = this.sinceStop >= STOP_GAP && (this.quiet || this.sinceStop >= STOP_GAP + STOP_PATIENCE);
      if (due && this.picks > 0 && this.slowT <= 0 && this.hooks.onPicks) {
        this.state = 'paused';
        this.input.reset();
        this.hooks.onPicks();
      }
      return;
    }
    if (this.clearT < 0 && this.toSpawn <= 0 && this.zombies.length === 0 && !this.dropBusy() && !this.event) {
      // The last one was a boss: give it the time to blow first.
      this.clearT = CLEAR_T + Math.max(0, ...this.finales.map(({ f }) => f.fuse));
      this.showBanner(this.rush ? 'BOSS DOWN' : 'WAVE CLEARED', `+${this.clearBonus()} 🪙 ${this.hitThisWave ? 'CLEAR BONUS' : 'FLAWLESS BONUS'}`, '#5dff7a', true, '#ffd23f');
      this.wsfx('clear');
      // Vacuum up any cash left on the floor.
      for (const pk of this.pickups) if (pk.kind !== 'health') pk.pulled = true;
    }
    if (this.clearT >= 0) {
      this.clearT -= rawDt;
      if (this.clearT < 0) {
        // Cash left on the floor is split between the squad.
        let left = 0;
        for (const pk of this.pickups) {
          if (pk.kind === 'cash') left += pk.value;
          else if (pk.kind === 'crate') this.openCrates(pk);
          else if (pk.kind === 'xp') this.gainXp(pk.value);
        }
        // Everyone gets the full clear bonus on top of their share of the floor cash.
        const share = left / (1 + this.allies.length) + this.clearBonus();
        this.gainCash(share);
        this.payOut();
        if (this.net === 'host') this.netSend?.(null, { t: 'clear', w: this.wave, c: Math.round(share), n: this.leader() });
        // A medkit you didn't need yet stays for one more wave.
        this.pickups = this.pickups.filter((pk) => pk.kind === 'health' && !pk.old);
        for (const pk of this.pickups) pk.old = true;
        this.waveCleared();
      }
    }
  }

  /**
   * Cash for clearing a wave (x1.5 without taking a hit). Kill cash alone left the first shop visits a wall
   * of greyed-out items: a pistol player couldn't afford a second gun until wave 4.
   */
  private clearBonus() {
    return Math.round((30 + 15 * this.wave) * (this.hitThisWave ? 1 : 1.5));
  }

  /** Who leads the next wave, for told(). */
  private leader() {
    return this.bossOf(this.nextWave()) || (this.castOf(this.nextWave())?.id ?? '');
  }

  /** The fight is over: nothing stays in the air or on the floor that could hurt anybody. */
  private sweep() {
    if (this.down) this.getUp(0.3);
    this.callOffEvent();
    this.bullets = [];
    this.spits = [];
    this.puddles = [];
    this.goos = [];
    this.vortexes = [];
    this.mortars = [];
    this.shards = [];
    this.novas = [];
    this.spikes = [];
    this.pull.t = 0;
    this.webT = 0;
    this.chillT = 0;
    this.grenades = [];
    this.combo = 0;
    this.comboT = 0;
    this.comboNext = 0;
  }

  /** Between-waves bookkeeping, run by the host and (on the host's word) by each guest. */
  private waveCleared() {
    if (!this.hitThisWave) this.report.flawlessWaves++;
    this.gainBrains(1 + Math.floor(this.grade / 3));
    this.sweep();
    if (this.drop.borrowed) this.toast(`🔫 The ${this.weapons[0].def.name.replace('Borrowed ', '')} was a loan. Back to your own gun`);
    this.returnBorrowed();
    if (this.rule?.id === 'roulette') {
      this.respins = 0;
      this.rollGun(this.nextWave());
    }
    // Flow runs skip the shop (and its medkit) most waves: patch the player up a bit instead.
    if (this.flowRun && this.wave % 5 && this.medkits) this.heal(this.stats.maxHp * 0.25);
    if (this.rush) {
      this.heal(this.stats.maxHp);
      this.xpLevel += SPOILS;
      this.levelsQueued += SPOILS;
    }
    this.state = 'between';
    if (this.coach && (this.coach.finished || this.wave >= 3)) this.finishTutorial();
    this.input.reset();
    this.hooks.onWaveCleared(this.wave);
  }

  /** Tells the band what is going on. A perk or the pause menu in the middle of a fight only closes a door on it. */
  private updateMusic() {
    this.sfx.slowMotion(this.state === 'playing' && this.slowT > 0 && !this.net);
    this.sfx.hush(this.state === 'paused');
    if (this.epilogue) this.sfx.loop('rotor', 0.2);
    this.sfx.setPlace(this.state === 'menu' || this.state === 'over' ? '' : this.map.id, { calm: 0, warn: 0.3, blow: 1 }[this.blizzard.phase]);
    if (this.state === 'paused') return;
    const cue = this.musicCue();
    const key = [cue.mood, cue.place, cue.boss, cue.phase, cue.heat, cue.streak].join();
    if (key === this.cueKey) return;
    this.cueKey = key;
    this.bossGear = cue.phase;
    this.sfx.setMusic(cue);
  }

  private musicCue(): Cue {
    const cue: Cue = { mood: 'menu', place: this.map.id, phase: 0, heat: 0, streak: 0 };
    if (this.epilogue) cue.mood = 'win';
    else if (this.state === 'over') cue.mood = this.won ? 'win' : 'lose';
    else if (this.state === 'between') cue.mood = 'calm';
    if (this.state !== 'playing') return cue;
    cue.mood = 'fight';
    if (this.drop.phase === 'heli') return { ...cue, phase: -1, soon: this.drop.dur };
    cue.streak = Math.min(4, COMBO_TIERS.filter(([at]) => this.combo >= at).length);
    const boss = this.zombies.find(isBoss);
    const dying = this.finales.find(({ f }) => f.fuse > 0);
    if (boss || dying) {
      cue.mood = 'boss';
      cue.boss = (boss ?? dying!.z).def.kind;
      if (this.entrance && !this.entrance.landed) Object.assign(cue, { phase: -1, soon: this.entrance.land - this.entrance.t });
      // Most bosses have one mark, so their last fifth counts as the last gear.
      else if (boss) cue.phase = boss.hp < boss.maxHp * 0.2 ? 2 : Math.min(2, boss.stage ?? 0);
      // Its last gear plays on, slowed down, until the boss blows up.
      else cue.phase = this.bossGear;
    } else if (this.clearT >= 0) return { ...cue, mood: 'calm', streak: 0 };
    else cue.heat = Math.min(1, Math.floor(this.zombies.length / 15) / 2);
    return cue;
  }

  /** Title screen: zombies shamble around the dark lot under a sweeping searchlight. */
  private updateAttract(dt: number) {
    if (this.zombies.length < 26) {
      const kinds: ZombieKind[] = ['walker', 'walker', 'walker', 'runner', 'bloater', 'tank', 'spitter', 'shield', 'leaper', 'screamer', 'necro', 'dog', 'soldier', 'electric', 'bomber', 'wraith', 'webber', 'medic', 'sludger', 'icer', 'roller', 'mutant', 'blob', 'psyker', 'parasite'];
      const z = this.spawnZombie(kinds[Math.floor(Math.random() * kinds.length)], rand(150, WORLD_W - 150), rand(150, WORLD_H - 150));
      z.tx = rand(150, WORLD_W - 150);
      z.ty = rand(150, WORLD_H - 150);
    }
    for (const z of this.zombies) {
      const dx = (z.tx ?? z.x) - z.x;
      const dy = (z.ty ?? z.y) - z.y;
      const d = Math.hypot(dx, dy);
      if (d < 30) {
        z.tx = rand(150, WORLD_W - 150);
        z.ty = rand(150, WORLD_H - 150);
        continue;
      }
      const sp = z.speed * 0.45;
      z.face = Math.atan2(dy, dx);
      z.x += (dx / d) * sp * dt;
      z.y += (dy / d) * sp * dt;
      z.phase += sp * dt * 0.08;
      this.collideWalls(z, z.r);
    }
    const t = this.clock * 0.07;
    this.cam.x = WORLD_W / 2 + Math.cos(t) * 520;
    this.cam.y = WORLD_H / 2 + Math.sin(t * 1.3) * 300;
    this.p.x = this.cam.x;
    this.p.y = this.cam.y;
  }

  private updateButtons() {
    const inp = this.input;
    const { l, t, b } = this.edge;
    /** From here to the left. */
    const right = this.w - this.edge.r;
    const btns: TouchButton[] = [{ id: 'pause', x: right - 32, y: t + 32, r: 24, label: 'II' }];
    if (inp.touchMode && this.live) {
      // Sized for thumbs: every button is at least 56px across, with clear gaps between them.
      // Settings scale the cluster, and left-handed mode mirrors it onto the left edge.
      const k = BUTTON_SCALE[settings.buttonSize];
      // Keep the top button (swap) clear of the HUD rows in the top corners.
      const cy = clamp(this.h * 0.5, 76 + 100 * k, this.h - 100 * k);
      const add = (id: string, dx: number, dy: number, r: number, label: string) =>
        btns.push({ id, x: settings.leftHanded ? l + dx * k : right - dx * k, y: cy + dy * k, r: r * k, label });
      add('dash', 58, 18, 36, 'DASH');
      add('nade', 142, 34, 31, 'NADE');
      // Deployables sit alone on the other edge, under the combo, so the thumb side only ever has two buttons.
      if (this.kit.length) btns.push({ id: 'deploy', x: settings.leftHanded ? right - 40 : l + 40, y: t + 122 + this.allies.length * 18, r: 26, label: '' });
      // Two thumb buttons only: reloads happen by themselves, and the weapon plate (top right) is the
      // swap button (or a manual reload when you carry one gun).
      const plateW = this.plateW || 120;
      btns.push({ id: this.weapons.length > 1 ? 'swap' : 'reload', x: right - 58 - plateW / 2, y: t + 30, r: Math.max(30, plateW / 2 - 6), label: '', hidden: true });
    }
    else if (this.live) {
      // Nothing to tap here, but you want to see when the dash is back.
      const at = (i: number) => ({ x: right - 38 - 62 * i, y: this.h - b - 42, r: 25, label: '' });
      const key = inp.pad?.key ?? ((what: string) => KEYS[what]);
      btns.push({ id: 'dash', key: key('dash'), ...at(0) }, { id: 'nade', key: key('nade'), ...at(1) });
      if (this.kit.length) btns.push({ id: 'deploy', key: key('deploy'), ...at(2) });
    }
    if (this.state === 'menu') btns.length = 0;
    inp.buttons = btns;
  }

  /** From the middle of the screen sideways to the nearest thumb button. */
  elbowRoom() {
    this.updateButtons();
    return Math.min(...this.input.buttons.map((b) => (b.id === 'pause' || b.hidden ? this.w : Math.abs(b.x - this.w / 2) - b.r)));
  }

  private switchWeapon(dir: number) {
    if (this.weapons.length < 2) return;
    this.setWeapon((this.wi + dir + this.weapons.length) % this.weapons.length);
  }

  private setWeapon(i: number) {
    if (i === this.wi) return;
    this.wi = i;
    this.spin = 0;
    this.charge = 0;
    this.fireCd = Math.max(this.fireCd, 0.15);
    this.sfx.play('cock', 1, 0, 0, gunPitch(this.weapons[i].def));
  }

  /** How far a reload has come, 0 to 1. */
  private reloaded(w: OwnedWeapon) {
    return clamp(1 - w.reloadT / (w.def.reload * this.stats.reload), 0, 1);
  }

  private startReload() {
    const w = this.weapons[this.wi];
    if (w.loaner === 'shots') {
      if (w.ammo <= 0) this.spentLoaner(w);
      return;
    }
    if (w.reloadT > 0 || w.ammo >= this.weaponMag(w)) return;
    w.reloadT = w.def.reload * this.stats.reload;
  }

  /** Magazine out, magazine in, ready to fire: each is heard when the hand does it. */
  private reloadSounds({ def }: OwnedWeapon, was: number, is: number) {
    const total = def.reload * this.stats.reload;
    for (const [kind, at, lead] of RELOAD) {
      const k = Math.max(0.001, at - lead / total);
      if (was >= k || is < k) continue;
      const energy = kind === 'cock' && fxFor(def.id).flash === 'energy';
      if (energy) this.sfx.play('charge', 0.5, 0, 0, 1.5);
      else this.sfx.play(kind === 'cock' && def.id === 'shotgun' ? 'rack' : kind, 1, 0, 0, gunPitch(def));
    }
  }

  private throwGrenade() {
    if (this.grenadeCount <= 0) {
      this.sfx.play('empty');
      return;
    }
    this.grenadeCount--;
    this.coach?.learned('nade');
    const a = this.p.angle;
    this.toss({ x: this.p.x + Math.cos(a) * 20, y: this.p.y + Math.sin(a) * 20, vx: Math.cos(a) * 560 + this.p.vx * 0.5, vy: Math.sin(a) * 560 + this.p.vy * 0.5, z: 10, vz: 260, fuse: 1.05 });
    this.sfx.play('throw');
    this.tossAt = this.clock;
  }

  /** HP that kills may still heal right now (Vampire). */
  private lifeBank = 0;

  private updatePlayer(dt: number) {
    this.strikeT += dt;
    if (this.state === 'playing') this.thirst(dt);
    this.lifeBank = Math.min(this.stats.lifesteal * LIFESTEAL_BANK, this.lifeBank + this.stats.lifesteal * dt * (this.has('d-heal') ? 0.5 : 1));
    const p = this.p;
    const inp = this.input;
    const mv = inp.moveVec();
    this.updateCoach(dt);

    // Aim
    let firing = false;
    const { pad } = inp;
    const aim = inp.aim ? stickVec(inp.aim) : pad && (pad.aim.x || pad.aim.y) ? pad.aim : null;
    if (aim) {
      const m = Math.hypot(aim.x, aim.y);
      if (m > 0.2) {
        p.angle = this.assistAim(Math.atan2(aim.y, aim.x));
        firing = m > 0.35 || !!pad?.fire;
      }
    } else if (inp.touchMode || pad) {
      // Auto-fire: with the aim thumb free, the gun turns to the nearest zombie in sight and shoots.
      firing = !!pad?.fire;
      const t = settings.autoFire || firing ? this.pickAutoTarget() : null;
      if (t) {
        const want = Math.atan2(t.y - p.y, t.x - p.x);
        let diff = want - p.angle;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        const turn = clamp(diff, -dt * 14, dt * 14);
        p.angle += turn;
        // What counts is where it points after the turn: a slow phone turns further in one picture.
        firing = Math.abs(diff - turn) < 0.07;
      } else if (Math.hypot(mv.x, mv.y) > 0.2) p.angle = Math.atan2(mv.y, mv.x);
    } else {
      const s = this.toScreen(p.x, p.y);
      p.angle = Math.atan2(inp.mouse.y - s.y, inp.mouse.x - s.x);
      firing = inp.mouse.down;
    }

    const w = this.weapons[this.wi];
    this.firing = firing;

    // Dash
    this.dashCd -= dt;
    if ((inp.consume(' ') || inp.consume('shift') || inp.consume('dash')) && this.dashCd <= 0) {
      const m = Math.hypot(mv.x, mv.y);
      this.dashDir = m > 0.1 ? { x: mv.x / m, y: mv.y / m } : { x: Math.cos(p.angle), y: Math.sin(p.angle) };
      this.dashT = DASH_TIME;
      if (this.stats.dashNova) this.dashBlast();
      this.coach?.learned('dash');
      this.dashCd = DASH_COOLDOWN;
      this.sfx.play('dash');
      this.pull.t = 0;
      this.shakeOff();
    }

    const slow = firing && w.def.moveSlow ? w.def.moveSlow : 1;
    if (this.webT > 0) this.webT -= dt;
    if (this.chillT > 0) this.chillT -= dt;
    const slip = this.onIce(p.x, p.y);
    const riders = this.net === 'client' ? 0 : this.latchedCount();
    const speed = 230 * this.stats.speed * slow * (this.webT > 0 ? 0.5 : 1) * (this.chillT > 0 ? this.chillK : 1) * (slip ? 1.12 : 1) * (riders ? Math.max(0.55, 1 - 0.15 * riders) : 1);
    if (this.pull.t > 0) {
      // Dragged by a psychic: you slide toward it unless you dash.
      this.pull.t -= dt;
      const dx = this.pull.x - p.x;
      const dy = this.pull.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const sp = d > 70 ? 720 : 0;
      p.vx = (dx / d) * sp + mv.x * speed * 0.25;
      p.vy = (dy / d) * sp + mv.y * speed * 0.25;
      if (Math.random() < 0.6) this.spawnParticle(p.x + rand(-10, 10), p.y + rand(-10, 10), 0, 0, 0.25, 4, '#e08aff', 2, false, true);
    } else if (this.flung.t > 0 && this.dashT <= 0) {
      const v = FLING_V * (this.flung.t / FLING_T);
      this.flung.t -= dt;
      p.vx = this.flung.x * v;
      p.vy = this.flung.y * v;
      this.dirt(p.x, p.y, 1);
    } else if (this.dashT > 0) {
      this.dashT -= dt;
      p.vx = this.dashDir.x * 230 * this.stats.speed * 3.6;
      p.vy = this.dashDir.y * 230 * this.stats.speed * 3.6;
      const last = this.ghosts[this.ghosts.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > GHOST_GAP) this.ghosts.push({ x: p.x, y: p.y, life: GHOST_T });
    } else {
      // Slight acceleration for a weightier feel (and very little grip on ice).
      const k = 1 - Math.exp(-dt * (slip ? 2.4 : 18));
      p.vx += (mv.x * speed - p.vx) * k;
      p.vy += (mv.y * speed - p.vy) * k;
    }
    let mx = p.vx * dt;
    let my = p.vy * dt;
    if (this.blizzard.phase === 'blow') {
      mx += Math.cos(this.blizzard.dir) * WIND * dt;
      my += Math.sin(this.blizzard.dir) * WIND * dt;
    }
    // Never further than your own size at once: when a picture is late, a dash goes further than a wall is thick.
    const steps = Math.ceil(Math.hypot(mx, my) / PLAYER_R) || 1;
    for (let i = 0; i < steps; i++) {
      p.x += mx / steps;
      p.y += my / steps;
      this.collideWalls(p, PLAYER_R);
    }
    for (const d of this.deploys) if (d.kind === 'barricade') this.pushOut(p, PLAYER_R, d);
    const block = this.event?.solid();
    if (block) this.pushOut(p, PLAYER_R, block);
    for (const b of this.barrels) {
      if (b.dead) continue;
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const d = Math.hypot(dx, dy);
      const br = PLAYER_R + (b.big ? 20 : 14);
      if (d < br && d > 0) {
        p.x = b.x + (dx / d) * br;
        p.y = b.y + (dy / d) * br;
      }
    }

    // Weapon
    this.fireCd -= dt;
    this.updateHeat(w, firing, dt);
    if (this.swapT > 0) {
      const was = this.swapT;
      this.swapT = Math.max(0, this.swapT - dt);
      // The sidearm racks as it comes up.
      if (was > SWAP_T * 0.35 && this.swapT <= SWAP_T * 0.35) this.sfx.play('cock', 1, 0, 0, gunPitch(w.def));
    }
    if (w.def.spinup) {
      this.spin = clamp(this.spin + (firing && w.reloadT <= 0 ? dt / w.def.spinup : -dt * 2), 0, 1);
      if (this.spin > 0.02) this.sfx.loop('spin', this.spin * 0.8);
    }
    if (w.reloadT > 0) {
      const was = this.reloaded(w);
      w.reloadT -= dt;
      const is = this.reloaded(w);
      this.reloadSounds(w, was, is);
      if (was < MAG_OUT && is >= MAG_OUT) this.dropMag();
      if (w.reloadT <= 0) w.ammo = this.weaponMag(w);
    } else if (w.def.charge) this.chargeRail(w, firing, dt);
    else if (firing) {
      // What a frame is late counts for the next shot, and a slow phone fires two in one frame: the same gun for everyone.
      for (let n = 0; n < 4 && this.fireCd <= 0 && w.reloadT <= 0 && this.weapons[this.wi] === w; n++) {
        if (w.ammo > 0 || this.active.ammo > 0) this.fire(w);
        else this.startReload();
      }
    }
    // Only a gun that keeps firing is owed anything.
    this.fireCd = Math.max(0, this.fireCd);
    // Touch: top up a part-empty magazine once you've stopped shooting for a moment (no R button).
    this.idleFire = firing ? 0 : this.idleFire + dt;
    if ((inp.touchMode || pad) && this.idleFire > 0.7 && w.reloadT <= 0 && !w.loaner && w.ammo < this.weaponMag(w) && this.active.ammo <= 0) this.startReload();

    this.novaCd -= dt;
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
    if (this.hitMarks.length) this.hitMarks = this.hitMarks.filter((m) => (m.t -= dt) > 0);
    if (p.hp < this.stats.maxHp * 0.3) {
      this.heartT -= dt;
      if (this.heartT <= 0) {
        this.heartT = 0.85;
        this.sfx.play('heart');
      }
    }
  }

  /** Railgun: holding the trigger charges it; it fires itself at full charge. */
  private chargeRail(w: OwnedWeapon, firing: boolean, dt: number) {
    if (!firing || this.fireCd > 0) {
      this.charge = Math.max(0, this.charge - dt * 2.5);
      return;
    }
    if (w.ammo <= 0 && this.active.ammo <= 0) {
      this.startReload();
      return;
    }
    if (this.charge === 0) this.sfx.play('charge');
    this.charge = Math.min(1, this.charge + (dt / w.def.charge!) * (this.active.rage > 0 ? 1.5 : 1) * Math.sqrt(this.stats.fireRate));
    const p = this.p;
    const mx = p.x + Math.cos(p.angle) * (w.def.length + 4);
    const my = p.y + Math.sin(p.angle) * (w.def.length + 4);
    // Sparks get sucked into the muzzle while it charges.
    if (Math.random() < 0.7) {
      const a = rand(0, Math.PI * 2);
      const r = rand(20, 46);
      this.spawnParticle(mx + Math.cos(a) * r, my + Math.sin(a) * r, -Math.cos(a) * r * 6, -Math.sin(a) * r * 6, 0.14, 2.5, this.charge > 0.9 ? '#ffffff' : '#7ae8ff', 1, false, true);
    }
    this.addLight(mx, my, 60 + this.charge * 120, 0.05, '#7ae8ff');
    if (this.charge >= 1) {
      this.fire(w);
      this.charge = 0;
    }
  }

  /** Dashing tears off every parasite riding you. */
  private shakeOff() {
    let n = 0;
    for (const z of this.zombies) {
      if (z.dead || !z.latch) continue;
      z.latch = 0;
      n++;
      this.killZombie(z, Math.atan2(z.y - this.p.y, z.x - this.p.x));
    }
    if (!n) return;
    this.report.shaken += n;
    this.addText(this.p.x, this.p.y - 30, n > 1 ? `SHOOK OFF ${n}!` : 'SHAKEN OFF!', '#ffd23f', 15);
  }

  private latchedCount() {
    let n = 0;
    for (const z of this.zombies) if (z.latch && !z.dead) n++;
    return n;
  }

  /** Psyker yank: drags a player toward (x, y). */
  private pullPlayer(who: { x: number; y: number }, x: number, y: number) {
    if (who !== this.p) {
      const a = who as Ally;
      if (this.allies.includes(a) && !a.down) this.netSend?.(a.id, { t: 'yank', x: Math.round(x), y: Math.round(y) });
      return;
    }
    if (this.dashT > 0 || this.down || this.invT > 0) return;
    this.pull = { x, y, t: 0.38 };
    this.addText(this.p.x, this.p.y - 28, 'YANKED!', '#e08aff', 14);
    this.sfx.play('yank');
    this.haptics.play('grab');
  }

  /** Knocked down in co-op: you lie there until a teammate stands next to you long enough. */
  private updateDowned(dt: number) {
    const p = this.p;
    const k = Math.exp(-dt * 8);
    p.vx *= k;
    p.vy *= k;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    this.collideWalls(p, PLAYER_R);
    this.firing = false;
    this.spin = 0;
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
  }

  private getUp(frac: number) {
    this.down = false;
    this.reviveProg = 0;
    this.p.hp = Math.max(1, Math.round(this.stats.maxHp * frac));
    this.invT = 2;
    this.showBanner('BACK UP!', '', '#5dff7a');
    this.sfx.play('power');
  }

  /** The tip of a gun held at this angle. With your nose to a wall it stays on your side of it. */
  private muzzle(p: { x: number; y: number }, a: number, length: number) {
    const x = Math.cos(a) * length;
    const y = Math.sin(a) * length;
    const free = freeWay(this.map.walls, p.x, p.y, p.x + x, p.y + y);
    const k = free < 1 ? Math.max(0, free - 1 / length) : 1;
    return { x: p.x + x * k, y: p.y + y * k };
  }

  private fire(w: OwnedWeapon) {
    const p = this.p;
    const rate = this.weaponRate(w) * (w.def.spinup ? 0.25 + 0.75 * this.spin : 1);
    /** Beyond the most shots a second, each one stands for more than one. */
    const worth = Math.max(1, rate / MOST_SHOTS);
    const late = Math.max(0, -this.fireCd);
    this.fireCd += worth / rate;
    if (this.active.ammo <= 0) {
      this.spent += worth;
      const rounds = Math.floor(this.spent + 1e-6);
      this.spent -= rounds;
      w.ammo = Math.max(0, w.ammo - rounds);
    }
    if (w.loaner === 'heat') this.drop.heat = Math.min(1, this.drop.heat + worth / HEAT_SHOTS);
    const kind = w.def.kind;
    const shot = firesAs(w.def);
    const dmg = this.weaponDamage(w) * worth * (shot === 'lance' ? 1 + PIERCE.lance * this.through : 1);
    // Half a rocket more is one more every second time.
    const more = Math.floor((this.moreShots += this.stats.extraShots * multishot(w.def)) + 1e-6);
    this.moreShots -= more;
    const n = w.def.pellets + more;
    const { x: mx, y: my } = this.muzzle(p, p.angle, w.def.length + 4);
    const rage = this.active.rage > 0;
    this.kickGun(w.def);
    if (w.def.charge) {
      for (let i = 0; i < n; i++) this.railShot(mx, my, p.angle + (i - (n - 1) / 2) * 0.07, dmg, this.loaded(), i > 0);
      p.vx -= Math.cos(p.angle) * 260;
      p.vy -= Math.sin(p.angle) * 260;
      if (w.ammo <= 0 && this.active.ammo <= 0) this.startReload();
      return;
    }
    if (w.def.beam) {
      this.plasmaBeam(mx, my, p.angle + rand(-0.015, 0.015), dmg, w.def.beam, this.loaded());
      for (let i = 0; i < this.stats.extraShots; i++) this.plasmaBeam(mx, my, p.angle + (i % 2 ? -0.16 : 0.16) * (1 + (i >> 1)), dmg / 2, w.def.beam, false, true);
      if (w.ammo <= 0 && this.active.ammo <= 0) this.startReload();
      return;
    }
    if (kind === 'tesla') {
      for (let i = 0; i < n; i++) this.teslaArc(mx, my, p.angle + (i - (n - 1) / 2) * 0.35, dmg, this.loaded());
      this.muzzleFx(mx, my, p.angle, w.def, rage, p);
      this.sfx.play('tesla');
      if (w.ammo <= 0 && this.active.ammo <= 0) this.startReload();
      return;
    }
    if (kind === 'grenade') {
      for (let i = 0; i < n; i++) {
        const a = p.angle + rand(-w.def.spread / 2, w.def.spread / 2) + (i - (n - 1) / 2) * 0.15;
        // A black hole goes over the heads of whoever is on top of you, and pulls them off.
        const from = w.def.vortex ? undefined : { x: p.x, y: p.y };
        const { dmg: d, r, crit, twice } = this.blastOf(dmg, w.def.blast ?? (w.def.vortex ? 150 : w.def.cluster ? 95 : 110));
        this.toss({ x: mx, y: my, from, vx: Math.cos(a) * w.def.speed, vy: Math.sin(a) * w.def.speed, z: 8, vz: 160, fuse: w.def.life, dmg: d, radius: r, impact: true, vortex: w.def.vortex, cluster: w.def.cluster, crit, twice, ricochet: this.stats.ricochet });
      }
      this.muzzleFx(mx, my, p.angle, w.def, rage, p);
      this.sfx.play(w.def.vortex ? 'singularity' : w.def.cluster ? 'cluster' : 'launcher');
      if (w.ammo <= 0 && this.active.ammo <= 0) this.startReload();
      return;
    }
    for (let i = 0; i < n; i++) {
      let a = p.angle + rand(-w.def.spread / 2, w.def.spread / 2);
      if (w.def.pellets === 1 && n > 1) a += (i - (n - 1) / 2) * 0.1;
      if (w.def.homing) a = p.angle + (i - (n - 1) / 2) * 0.32 + rand(-0.08, 0.08);
      const jet = shot === 'jet';
      const sp = w.def.speed * rand(0.92, 1.05) * (jet ? 1 + PIERCE.jet * this.through : 1);
      const big = shot === 'blast' ? this.blastOf(dmg, w.def.blast ?? 115) : undefined;
      const payload = !big && this.loaded();
      this.bullets.push({
        kind,
        payload,
        crit: big?.crit,
        twice: big?.twice,
        x: mx,
        y: my,
        from: { x: p.x, y: p.y },
        late,
        vx: Math.cos(a) * sp + (jet ? p.vx * 0.5 : 0),
        vy: Math.sin(a) * sp + (jet ? p.vy * 0.5 : 0),
        dmg: big?.dmg ?? dmg,
        life: w.def.life * (jet ? rand(0.8, 1.1) : 1),
        max: w.def.life,
        pierce: jet ? 99 : big ? 0 : this.stats.pierce + (w.def.pierce ?? 0),
        ricochet: this.stats.ricochet + (w.def.ricochet ?? 0),
        hits: [],
        color: payload ? '#ff8a3a' : rage ? '#ff9a3a' : w.def.id === 'prism' ? PRISM[this.prismN++ % PRISM.length] : w.def.color,
        fx: w.def.id,
        width: payload ? 5.5 : w.def.width ?? (w.def.id === 'shotgun' ? 2.5 : w.def.id === 'minigun' ? 2.5 : w.def.id === 'sniper' ? 4 : 3),
        canExplode: !big,
        charm: w.def.charm,
        bounce: w.def.bounce,
        goo: w.def.goo,
        homing: w.def.homing,
        blast: big?.r ?? w.def.blast,
        boomerang: w.def.boomerang,
        harpoon: w.def.harpoon,
      });
    }
    if (shot === 'jet') {
      if (Math.random() < 0.4) this.addLight(mx, my, 150, 0.12, kind === 'flame' ? '#ff7a20' : '#7fd8ff');
      this.nozzleFx(p, p.angle, w.def);
      this.sfx.loop(kind === 'flame' ? 'flame' : 'frost', 1);
      return;
    }
    // Muzzle flash, light, smoke and brass.
    this.muzzleFx(mx, my, p.angle, w.def, rage, p);
    if (w.def.id === 'sniper') this.vaporTrail(mx, my, p.angle, w.def);
    // Recoil
    p.vx -= Math.cos(p.angle) * 40 * w.def.shake;
    p.vy -= Math.sin(p.angle) * 40 * w.def.shake;
    this.sfx.play(w.def.id as SfxKind);
    const cycle = fxFor(w.def.id).ejectT;
    if (cycle && w.ammo > 0) this.sfx.play(w.def.id === 'shotgun' ? 'rack' : 'cock', 0.8, 0, cycle, gunPitch(w.def));
    if (w.ammo <= 0 && this.active.ammo <= 0) this.startReload();
  }

  /**
   * The end of a wave shouldn't be a hunt, and must never hang: when only a few zombies are left and
   * nobody has died for a while, whoever is out of sight (or can't find a way to you) comes back in
   * just off screen.
   */
  private rescueStragglers(dt: number) {
    this.quietT += dt;
    if (this.toSpawn > 0 || this.quietT < 0.8) return;
    const live = this.zombies.filter((z) => !z.dead);
    if (!live.length || live.length > 8) return;
    // With someone in view there is no hurry.
    if (this.quietT < 1.8 && live.some((z) => this.onScreen(z.x, z.y, -12))) return;
    const hidden = live.filter((z) => !isBoss(z) && z.def.kind !== 'egg' && !z.latch && !z.will && !(z.charm > 0)
      // Someone who is running in already gets a few seconds to arrive.
      && (this.quietT > 30 || (!this.onScreen(z.x, z.y, 60) && !((z.hid ?? 9) < 3.5))));
    if (!hidden.length) return;
    // In front of you, so you run into them instead of away from them.
    if (Math.hypot(this.p.vx, this.p.vy) > 60) this.front = Math.atan2(this.p.vy, this.p.vx);
    if (this.quietT > 30) this.quietT = 0;
    for (const z of hidden) {
      const s = this.spawnPoint();
      z.x = s.x;
      z.y = s.y;
      z.kx = z.ky = 0;
      z.hid = 0;
      z.gait.flank = 0;
    }
  }

  private farthestGate() {
    let best = this.map.gates[0];
    let bd = -1;
    for (const g of this.map.gates) {
      const d = Math.hypot(g.x - this.p.x, g.y - this.p.y);
      if (d > bd) {
        bd = d;
        best = g;
      }
    }
    return best;
  }

  /** The side the crowd is coming from right now; it drifts, so you always have a way out. */
  private front = 0;

  /** Is this spot on anyone's screen? (Teammates' screens are guessed at a phone's usual size.) */
  private onScreen(x: number, y: number, pad: number) {
    const z = this.zoom || 1;
    if (Math.abs(x - this.cam.x) < this.w / 2 / z + pad && Math.abs(y - this.cam.y) < this.h / 2 / z + pad) return true;
    return this.allies.some((a) => !a.down && Math.abs(x - a.x) < 460 + pad && Math.abs(y - a.y) < 240 + pad);
  }

  /**
   * Where the next group comes in: just out of sight, mostly on one side of you, so the horde is on you in
   * seconds instead of trickling across the map. A gate close by is used first.
   */
  private spawnPoint(): { x: number; y: number } {
    const ts = this.targets();
    const t = ts[Math.floor(Math.random() * ts.length)];
    if (Math.random() < 0.3) this.front = rand(0, Math.PI * 2);
    const near = this.map.gates.filter((g) => {
      const d = Math.hypot(g.x - t.x, g.y - t.y);
      return d < 700 && d > 260 && !this.onScreen(g.x, g.y, 30);
    });
    if (near.length && Math.random() < 0.4) return near[Math.floor(Math.random() * near.length)];
    const m = BORDER + 40;
    for (let i = 0; i < 28; i++) {
      // Widen the search as tries fail (you may have your back to a wall).
      const a = this.front + rand(-0.7, 0.7) * (1 + i / 7);
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const z = this.zoom || 1;
      const edge = Math.min((this.w / 2 / z + 45) / Math.max(0.01, Math.abs(dx)), (this.h / 2 / z + 45) / Math.max(0.01, Math.abs(dy)));
      const d = edge + rand(0, 80);
      const x = t.x + dx * d;
      const y = t.y + dy * d;
      if (x < m || y < m || x > WORLD_W - m || y > WORLD_H - m || this.onScreen(x, y, 34) || this.pointInWall(x, y)) continue;
      // Has to have a short walk to you, not a trek around half the map.
      const walk = this.paths.far(x, y);
      if (walk < 0 || walk > d * 1.9) continue;
      return { x, y };
    }
    const far = this.map.gates.filter((g) => !this.onScreen(g.x, g.y, 30) && Math.hypot(g.x - t.x, g.y - t.y) > 300);
    return far.length ? far[Math.floor(Math.random() * far.length)] : this.farthestGate();
  }

  /** Extra fodder this boss wave may still send in (a cap, so a boss can't be farmed forever). */
  private addsLeft = 0;

  private trickleAdds(dt: number) {
    if (!this.flowRun || this.addsLeft <= 0) return;
    this.spawnT -= dt;
    if (this.spawnT > 0 || !this.zombies.some((z) => !z.dead && isBoss(z))) return;
    this.spawnT = 0.7;
    let alive = 0;
    for (const z of this.zombies) if (!z.dead && !z.lurk) alive++;
    const n = Math.min(3, Math.ceil(this.addsLeft), Math.floor(bossAdds(this.grade) * this.many * surge(this.runTime)) - alive);
    if (n <= 0) return;
    const at = this.spawnPoint();
    for (let i = 0; i < n; i++) this.spawnZombie(this.grade > 10 && Math.random() < 0.3 ? 'runner' : 'walker', at.x + rand(-14, 14), at.y + rand(-14, 14));
    this.addsLeft -= n;
  }

  private updateSpawning(dt: number) {
    if (this.toSpawn <= 0) {
      this.trickleAdds(dt);
      return;
    }
    this.spawnT -= dt;
    if (this.spawnT > 0) return;
    const bossUp = this.zombies.some((z) => !z.dead && isBoss(z));
    // How many should be after you right now.
    const cast = this.castOf(this.wave);
    let want = (this.op ? this.opCrowd(this.op) : crowdSize(this.grade) * (bossUp ? BOSS_CROWD : (cast?.crowd ?? 1))) * surge(this.runTime) * (1 + 0.35 * this.mates);
    if (this.has('horde')) want *= 1.4;
    if (this.has('d-crowd')) want *= 1.3;
    const cap = Math.min(want * this.many, 95);
    let alive = 0;
    for (const z of this.zombies) if (!z.dead && !z.lurk) alive++;
    if (alive >= cap) return;
    this.spawnT = 0.35 * (this.op?.goal.type === 'boss' ? 2.4 : this.op ? 1.5 : 1);
    const group = Math.min(this.toSpawn, Math.ceil(cap - alive), 2 + Math.floor(Math.random() * (2 + this.grade / 3)));
    // Defending a generator needs a warning: that horde still walks in from the gates.
    const far = this.map.gates.filter((g) => Math.hypot(g.x - this.p.x, g.y - this.p.y) > 520);
    const gate = this.op?.goal.type === 'defend' && far.length ? far[Math.floor(Math.random() * far.length)] : this.spawnPoint();
    const w = this.grade;
    const chances = this.chances(w, this.op, cast);
    let eliteChance = w >= 15 ? Math.min(0.15, 0.04 + (w - 15) * 0.006) : 0;
    if (this.has('d-elite') && w >= 6) eliteChance = Math.max(eliteChance, 0.06) + 0.02;
    if (this.has('elites')) eliteChance = Math.max(eliteChance, 0.12);
    eliteChance = Math.max(eliteChance, cast?.elites ?? 0);
    // Out in the open a group comes on a wide front. Through a door it comes one by one.
    const door = this.map.gates.includes(gate);
    const facing = Math.atan2(this.p.y - gate.y, this.p.x - gate.x);
    const front = door ? 0 : Math.min(170, 26 * group);
    const side = Math.random() < 0.5 ? -1 : 1;
    for (let i = 0; i < group; i++) {
      let roll = Math.random();
      let kind: ZombieKind = 'walker';
      for (const [k, c] of chances) {
        if (roll < c) {
          kind = k;
          break;
        }
        roll -= c;
      }
      const inward = { x: WORLD_W / 2 - gate.x, y: WORLD_H / 2 - gate.y };
      const d = Math.hypot(inward.x, inward.y);
      const slot = rand(-front, front);
      const elite = Math.random() < eliteChance ? ELITE_KINDS[Math.floor(Math.random() * ELITE_KINDS.length)] : undefined;
      // Dogs always arrive as a pack, parasites as a swarm. Some casts have their kinds walk side by side.
      const row = cast?.rows?.[kind] ?? 0;
      const pack = row || (kind === 'dog' ? 4 + Math.floor(Math.random() * 3) : kind === 'parasite' ? 3 + Math.floor(Math.random() * 2) : 1);
      let first: Zombie | null = null;
      for (let k = 0; k < pack; k++) {
        // Spread the group out, but never into a wall.
        let x = gate.x + (door ? (inward.x / d) * 30 : 0);
        let y = gate.y + (door ? (inward.y / d) * 30 : 0);
        const at = row ? slot + (k - (row - 1) / 2) * (ZOMBIES[kind].radius * 2 + 9) : slot;
        const loose = row ? 6 : 50;
        const jx = x + rand(-loose, loose) - Math.sin(facing) * at;
        const jy = y + rand(-loose, loose) + Math.cos(facing) * at;
        if (!this.pointInWall(jx, jy) && (door || !this.onScreen(jx, jy, 20))) (x = clamp(jx, BORDER + 24, WORLD_W - BORDER - 24)), (y = clamp(jy, BORDER + 24, WORLD_H - BORDER - 24));
        const z = this.spawnZombie(kind, x, y, { elite: k === 0 ? elite : undefined });
        // A pack goes round the same side together. A row keeps in line.
        if (pack > 1) z.gait.flank = side * Math.abs(z.gait.flank);
        first ??= z;
        if (row) (z.gait = first.gait), (z.speed = first.speed);
      }
      this.toSpawn = Math.max(0, this.toSpawn - pack);
    }
  }

  /** A mission starts with a few, fills up over the first quarter minute, and is at its worst just before the end. */
  private opCrowd(op: OpDef) {
    return op.crowd * (0.45 + 0.55 * clamp(this.opS.t / 15, 0, 1)) * (1 + 0.3 * clamp((this.goalShare(op.goal) - 0.78) / 0.1, 0, 1));
  }

  /** How much of the mission is done, 0 to 1. */
  goalShare(g: Goal = this.op!.goal): number {
    const S = this.opS;
    switch (g.type) {
      case 'survive':
      case 'defend':
        return clamp(S.t / g.time, 0, 1);
      case 'kill':
      case 'nests':
        return clamp(S.n / g.n, 0, 1);
      case 'collect':
        return clamp((S.n + Math.max(0, ...S.drives.map((d) => d.got / g.hold))) / g.n, 0, 1);
      case 'evac':
        return S.zone ? 0.4 + 0.6 * clamp(S.zone.hold / g.hold, 0, 1) : 0.4 * clamp(S.t / g.after, 0, 1);
      case 'boss': {
        const z = this.zombies.find(isBoss);
        return z ? 1 - clamp(z.hp / z.maxHp, 0, 1) : 0;
      }
    }
  }

  /** How likely each kind is to be the next one in, in this wave. The rest are walkers. */
  private chances(w: number, op = this.op, cast: Cast | null = null): [ZombieKind, number][] {
    return [
      ...specials(w, SPECIAL_SHARE * (this.has('d-special') ? 1.5 : 1), cast, this.map.natives)
        .filter((o) => !o.cap || this.countKind(o.kind) < o.cap)
        .map((o): [ZombieKind, number] => [o.kind, o.p]),
      ...(op?.mix ?? []),
      ['runner', w >= FIRST_WAVE.runner! ? Math.min(0.36, 0.12 + (w - 2) * 0.04) * (cast?.runners ?? 1) : 0],
    ];
  }

  /** Makes the pictures of everyone who can show up in a wave, in quiet moments before it starts (see bakery.ts). */
  getReady(wave: number, op = this.op) {
    const kinds = this.chances(op ? wave : this.gradeOf(wave), op, op ? null : this.castOf(wave)).filter((c) => c[1] > 0).sort((a, b) => b[1] - a[1]).map((c) => c[0]);
    for (const kind of ['walker' as const, ...kinds]) this.getKind(kind);
    // Two of them are on the survivor's heels.
    if (wave === 1 && !op && this.hotDropOn()) this.getKind('runner');
    if (!swarmOn()) return;
    const goal = op?.goal;
    if (op?.beats || goal?.type === 'nests') loadPieces();
    if (goal?.type === 'nests') this.getKind('egg');
    const boss = goal ? (goal.type === 'boss' ? goal.kind : '') : this.bossOf(wave);
    if (boss) wantRig(boss, this.zombies.map((z) => z.def.kind));
  }

  /** What the first seconds of every run show. */
  private wantBasics() {
    wantSoldier(this.clothesOf(-1));
    if (this.hotDropOn()) {
      this.wantGun(WEAPON_BY_ID.get('minigun')!);
      wantSoldier(SURVIVOR);
    }
    wantTorch();
    bake('basics', function* (): Recipe {
      for (const rgb of [RING, RING_LOW]) yield ringSprite(rgb);
      for (const color of [XP_TRAIL, CASH_TRAIL]) yield tracerSprite(color);
    });
    wantShocks(FIRST_SHOCKS);
    wantFire();
  }

  /** A gun is about to be in your hands: its flash, its line of light, and its light on you. */
  private wantGun(def: WeaponDef) {
    wantFlash(def);
    wantGunRim(def.id, HERO_RIM);
    wantLit(fxFor(def.id).glow);
    if (def.id === 'flamer' || def.id === 'freeze') wantPuffs(def.id === 'freeze');
  }

  private getKind(kind: ZombieKind) {
    wantBlood(goreOf(kind));
    wantGibs(kind, ZOMBIES[kind].body);
    if (swarmOn(kind)) wantSwarm(kind);
  }

  private countKind(kind: ZombieKind) {
    let n = 0;
    for (const z of this.zombies) if (z.def.kind === kind && !z.dead) n++;
    return n;
  }

  private spawnZombie(kind: ZombieKind, x: number, y: number, opts: { elite?: EliteKind; mini?: boolean; gen?: number } = {}): Zombie {
    // Start loading a Swarm boss's Blender part rig as soon as it spawns.
    if (BOSS_KINDS.has(kind) && swarmOn()) rigReady(kind);
    const def = ZOMBIES[kind];
    const wv = Math.max(1, this.grade);
    const fodder = kind === 'walker' || kind === 'runner';
    const spScale = Math.min(1.35, 1 + 0.02 * (wv - 1));
    const { elite, mini } = opts;
    let hp = def.hp * (fodder ? fodderHp(wv) : hpScale(wv)) * (kind === 'boss' || kind === 'brood' || kind === 'reaper' || kind === 'sludge' || kind === 'titan' || kind === 'zero' ? 1 + wv / 20 : 1);
    if (elite) hp *= elite === 'armored' ? 3 : 1.6;
    if (mini) hp *= 0.4;
    else if (BOSS_KINDS.has(kind) && this.firstBoss && !this.rush) hp *= FIRST_BOSS.ease[kind][0];
    else if (this.op?.goal.type === 'boss' && this.op.goal.kind === kind) hp *= this.op.goal.hp;
    // Mitosis blobs: each split is smaller, weaker and quicker.
    const gen = opts.gen ?? 0;
    if (gen) hp *= [1, 0.45, 0.22][gen];
    let r = def.radius * (elite ? 1.15 : 1) * (mini ? 0.72 : 1) * [1, 0.72, 0.52][gen];
    // The horde of a week with its own size. Bosses, eggs and the one with the gold stay as they are.
    const as = BOSS_KINDS.has(kind) || !def.speed ? null : this.rule;
    if (as?.hp) hp *= as.hp;
    if (as?.size) r = Math.min(r * as.size, Math.max(r, WIDEST));
    const z: Zombie = {
      id: this.nextId++,
      def,
      x: clamp(x, BORDER + r, WORLD_W - BORDER - r),
      y: clamp(y, BORDER + r, WORLD_H - BORDER - r),
      kx: 0,
      ky: 0,
      hp,
      maxHp: hp,
      speed: def.speed * spScale * rand(0.9, 1.1) * (elite === 'fast' ? 1.55 : 1) * (mini ? 1.15 : 1) * (this.has('fast') ? 1.25 : 1) * (this.has('d-speed') ? 1.12 : 1) * [1, 1.2, 1.45][gen] * (as?.speed ?? 1),
      dmg: def.damage * dmgScale(wv) * (elite ? 1.25 : 1) * (as?.dmg ?? 1),
      r,
      flash: 0,
      slow: 0,
      burn: 0,
      attackCd: 0,
      bladeCd: 0,
      phase: Math.random() * 10,
      gait: gaitOf(kind, BOSS_KINDS.has(kind), this.grade),
      hid: this.op ? undefined : 0,
      sx: 0,
      sy: 0,
      face: Math.atan2(this.p.y - y, this.p.x - x),
      dead: false,
      spitCd: rand(1, 2.5),
      buff: 0,
      abilityCd: kind === 'egg' ? 3.6 : rand(2, 4),
      chill: 0,
      frozenT: 0,
      plates: kind === 'soldier' ? 3 : 0,
      plateHp: hp * 0.25,
      zapT: 0,
      ghostT: 0,
      fuse: 0,
      psi: 0,
      charm: 0,
      regenT: 0,
      elite,
      mini,
    };
    if (kind === 'blob') z.gen = gen;
    if (kind === 'psyker') z.yank = { cd: rand(2.5, 4), windup: 0, tx: 0, ty: 0 };
    if (kind === 'zero') z.zero = { phase: 1, trans: 0, tendril: 2.5, summon: 6, yank: 4, yankT: 0, laser: 3, laserW: 0, laserT: 0, laserA: 0, laserDir: 1, laserHit: [] };
    if (kind === 'burrower') z.dig = { state: 'walk', t: rand(1.5, 3) };
    if (kind === 'reaper') z.reap = { sweep: 2, windup: 0, aim: 0, blink: 5, orbs: 3.5, summoned: false };
    if (kind === 'sludge') z.sludge = { mortar: 3, drip: 0, splits: 0 };
    if (kind === 'sludger') z.abilityCd = 0.5;
    if (kind === 'titan') z.titan = { boulder: 2.5, nova: 4, windup: 0, enraged: false };
    if (kind === 'roller') z.leap = { state: 'walk', t: rand(1.5, 2.5), dx: 0, dy: 0 };
    if (kind === 'boss') z.boss = { state: 'walk', t: 3, dx: 0, dy: 0, summon: 6 };
    if (kind === 'brood') z.brood = { lay: 4, spit: 2.5 };
    if (kind === 'juggernaut') {
      z.boss = { state: 'walk', t: 4, dx: 0, dy: 0, summon: 0 };
      z.jug = { slam: 3, windup: 0, spent: 0 };
    }
    if (kind === 'leaper') z.leap = { state: 'walk', t: rand(1, 2), dx: 0, dy: 0 };
    if (kind === 'shield') {
      z.face = Math.atan2(this.p.y - z.y, this.p.x - z.x);
      z.guard = z.maxHp * 0.8;
    }
    this.zombies.push(z);
    return z;
  }

  /** Every player is a goal, so each zombie heads for whoever is closest around the walls. */
  private findPaths() {
    const to = this.targets();
    this.paths.spread(to);
    if (this.zombies.some(isBoss)) this.bossPaths.spread(to, this.paths);
  }

  /** Which way a zombie walks: straight at its target if nothing is in between, else around cover, bent to its own side. */
  private heading(z: Zombie, p: { x: number; y: number; vx: number; vy: number }, d: number): { x: number; y: number } | null {
    const { flank, lead } = z.gait;
    // Some head you off: they go for where you will be by the time they arrive.
    const ahead = lead * Math.min(0.9, d / 360);
    let tx = p.x + p.vx * ahead;
    let ty = p.y + p.vy * ahead;
    const paths = isBoss(z) ? this.bossPaths : this.paths;
    let seen = paths.clear(z.x, z.y, tx, ty);
    if (!seen && ahead) {
      tx = p.x;
      ty = p.y;
      seen = paths.clear(z.x, z.y, tx, ty);
    }
    let dir: { x: number; y: number } | null;
    if (seen) {
      const l = Math.hypot(tx - z.x, ty - z.y) || 1;
      dir = { x: (tx - z.x) / l, y: (ty - z.y) / l };
    } else dir = paths.way(z.x, z.y);
    if (!dir || !flank) return dir;
    const turn = flank * bend(d) * (seen ? 1 : 0.4);
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const x = dir.x * c - dir.y * s;
    const y = dir.x * s + dir.y * c;
    if (!paths.open(z.x + x * 52, z.y + y * 52)) return dir;
    return { x, y };
  }

  /** Everyone the horde can go for: the host and any co-op guests still on their feet. */
  private playing(): Someone[] {
    const ts: Someone[] = this.allies.filter((a) => !a.down && !absent(a));
    if (!this.down || !ts.length) ts.unshift(this.p);
    return ts;
  }

  private targets() {
    const ts = this.playing();
    // Story mode: the horde goes for the generator too.
    if (this.opS.gen && this.opS.gen.hp > 0) ts.push(this.opS.gen);
    return ts;
  }

  private nearest<T extends { x: number; y: number }>(ts: T[], x: number, y: number): T {
    let best = ts[0];
    let bd = Infinity;
    for (const t of ts) {
      const d = (t.x - x) ** 2 + (t.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    return best;
  }

  /** Damage soaked by a shield brute's riot shield; it shatters when it runs out. */
  private hitGuard(z: Zombie, dmg: number) {
    if (!z.guard) return;
    if (this.net === 'client') {
      this.netHits.push([z.id, Math.round(dmg * 10) / 10, 0, 0, ON_GUARD]);
      return;
    }
    z.guard -= dmg;
    if (z.guard > 0) return;
    z.guard = 0;
    this.addText(z.x, z.y - z.r - 8, 'SHIELD BROKEN', '#ffd23f', 15);
    this.shatterGuard(z);
    this.sfx.play('clank');
  }

  /** The shield bursts: slabs of bone fly off its front, with splinters in between. */
  private shatterGuard(z: Zombie) {
    const bone = swarmOn();
    for (let i = 0; i < 14; i++) this.spawnParticle(z.x + Math.cos(z.face) * z.r, z.y + Math.sin(z.face) * z.r, rand(-260, 260), rand(-260, 260), rand(0.3, 0.6), rand(3, 6), bone ? (i % 2 ? '#e8d8b4' : '#8a7350') : i % 2 ? '#c8dce8' : '#7a8a98', 5, true, false);
    if (!bone) return;
    for (let i = 0; i < 7; i++) {
      const a = z.face + (i - 3) * 0.32;
      this.shed.add(i % 2 ? 'slab0' : 'slab1', z.r, z.x + Math.cos(a) * z.r * 1.3, z.y + Math.sin(a) * z.r * 1.3, a + rand(-0.4, 0.4), rand(90, 230));
    }
  }

  /** One of the Guard's plates comes off. */
  private dropScute(z: Zombie) {
    if (!swarmOn()) return;
    const s = SCUTES[Math.min(z.plates, SCUTES.length - 1)];
    const [c, q] = [Math.cos(z.face), Math.sin(z.face)];
    this.shed.add(s.bit, z.r, z.x + (s.x * c - s.y * q) * z.r, z.y + (s.x * q + s.y * c) * z.r, rand(0, Math.PI * 2), rand(110, 210));
  }

  /** A boss out of your sight runs until you have it in front of you again. How much faster than it walks that is. */
  private chase(z: Zombie, dt: number) {
    const seen = this.onScreen(z.x, z.y, 0);
    const run = (z.run = clamp((z.run ?? 0) + (seen ? -dt / 0.3 : dt / 0.6), 0, 1));
    if (!run || z.speed >= BOSS_RUN) return 1;
    z.stepT = (z.stepT ?? 0) - dt;
    if (z.stepT <= 0 && z.boss?.state === 'walk') {
      z.stepT = 0.26;
      this.sfxAt('thud', z.x, z.y, 1.2 * run);
      this.dirt(z.x, z.y, 3);
    }
    return z.speed ? 1 + (BOSS_RUN / z.speed - 1) * run : 1;
  }

  /** One of those around you growls now and then. */
  private mutter(dt: number) {
    const z = this.murmur.tick(dt, this.zombies, this.p, (q) => !q.dead && !q.lurk && !offLimits(q) && q.def.kind !== 'egg');
    if (z) this.sfxAt('mutter', z.x, z.y, 1, bySize(z.r));
  }

  private updateZombies(dt: number) {
    this.mutter(dt);
    const ts = this.huntTargets();
    const zs = this.zombies;
    const frozen = this.active.freeze > 0;
    this.pathT -= dt;
    if (this.pathT <= 0) {
      this.pathT = 0.2;
      this.findPaths();
    }
    const onlyMimics = this.toSpawn <= 0 && zs.every((z) => z.dead || z.lurk);
    const blow = this.blizzard.phase === 'blow';
    const block = this.event?.solid();
    let shown = 0;
    for (const z of zs) if (!z.dead && !z.lurk && this.onScreen(z.x, z.y, -12)) shown++;
    const lonely = shown < hardlyAnyone(this.grade) * this.mercy();
    for (const z of zs) {
      if (z.dead) continue;
      if (z.flash > 0) z.flash -= dt;
      if (z.lurk) {
        // Sits still until someone walks up (or it's the last one left).
        if (onlyMimics || ts.some((t) => Math.hypot(t.x - z.x, t.y - z.y) < 150)) this.wakeMimic(z);
        else continue;
      }
      if (z.burn > 0) {
        z.burn -= dt;
        z.hp -= 12 * this.boonsFor(z.by).power * dt;
        if (Math.random() < dt * 14) this.spawnParticle(z.x + rand(-z.r, z.r) * 0.6, z.y + rand(-z.r, z.r) * 0.6, rand(-20, 20), rand(-60, -20), rand(0.3, 0.5), fireReady() ? rand(1.2, 2.6) : rand(4, 8), Math.random() < 0.5 ? '#ff8a2b' : '#ffd23f', 2, false, true, fireReady() ? 0 : -8);
        if (Math.random() < dt * 4) this.addLight(z.x, z.y, 90, 0.2, '#ff7a20');
        if (z.hp <= 0) {
          z.how = 'burn';
          this.as(this.whose(z), () => this.killZombie(z, z.face + Math.PI));
          continue;
        }
      }
      if (frozen) continue;
      if (z.frozenT > 0) {
        z.frozenT -= dt;
        continue;
      }
      if (z.chill > 0) z.chill = Math.max(0, z.chill - dt * 3);
      if (z.charm > 0) {
        this.updateTurned(z, dt);
        continue;
      }
      if (z.latch) {
        this.updateLatched(z, dt);
        continue;
      }
      if (z.will) {
        this.runErrand(z, dt);
        continue;
      }
      const p = ts.length > 1 ? this.nearest(ts, z.x, z.y) : ts[0];
      const dx = p.x - z.x;
      const dy = p.y - z.y;
      const d = Math.hypot(dx, dy) || 1;
      // Whoever you haven't seen yet runs when the screen is almost empty, so you never stand and look at
      // the floor. So does the one an event is about.
      if (z.hid !== undefined) z.hid = this.onScreen(z.x, z.y, -12) ? undefined : z.hid + dt;
      const catchUp = isBoss(z) ? this.chase(z, dt) : (lonely || z.role) && z.hid !== undefined && z.speed && z.speed < RUN_IN ? RUN_IN / z.speed : d > 650 ? 1.7 : 1;
      const sp = z.speed * (z.slow > 0 ? 0.5 : 1) * catchUp;
      const dir = d > 90 && !intangible(z) ? this.heading(z, p, d) : null;
      let vx = (dir ? dir.x : dx / d) * sp;
      let vy = (dir ? dir.y : dy / d) * sp;
      const wx = vx;
      const wy = vy;

      if (z.def.kind === 'spitter' || z.def.kind === 'webber') {
        const web = z.def.kind === 'webber';
        z.spitCd -= dt;
        if (d < 330) {
          // Keep a bit of distance and lob acid.
          const back = d < 220 ? -0.6 : 0;
          vx = (dx / d) * sp * back;
          vy = (dy / d) * sp * back;
          if (z.spitCd <= 0) {
            z.spitCd = web ? rand(2.4, 3.2) : rand(1.8, 2.6);
            const sp2 = web ? 380 : 300;
            const lead = d / sp2;
            const ax = p.x + p.vx * lead * 0.5 - z.x;
            const ay = p.y + p.vy * lead * 0.5 - z.y;
            const ad = Math.hypot(ax, ay) || 1;
            this.spits.push({ x: z.x, y: z.y, vx: (ax / ad) * sp2, vy: (ay / ad) * sp2, life: Math.min(1.4, ad / sp2) + (web ? 0.15 : 0), web });
            this.wsfx(web ? 'web' : 'spit');
          }
        }
      }

      const kind = z.def.kind;
      if (z.buff > 0) {
        z.buff -= dt;
        vx *= 1.45;
        vy *= 1.45;
      }
      if (z.elite === 'vampiric' && z.hp < z.maxHp) z.hp = Math.min(z.maxHp, z.hp + z.maxHp * 0.03 * dt);

      if (kind === 'egg') {
        vx = vy = 0;
        z.abilityCd -= dt;
        if (z.abilityCd <= 0) {
          this.hatchEgg(z);
          continue;
        }
      }

      if (kind === 'screamer' || kind === 'necro' || kind === 'medic') {
        // Hang back behind the horde.
        z.abilityCd -= dt;
        const near = kind === 'necro' ? 300 : kind === 'medic' ? 230 : 250;
        if (d < near + 100) {
          const back = d < near ? -0.55 : 0;
          vx = (dx / d) * sp * back;
          vy = (dy / d) * sp * back;
        }
        if (z.abilityCd <= 0 && d < 650) {
          if (kind === 'screamer') this.scream(z);
          else if (kind === 'medic') this.healPulse(z);
          else this.raiseDead(z);
        }
      }

      if (z.leap) {
        const L = z.leap;
        const roll = kind === 'roller';
        L.t -= dt;
        if (L.state === 'walk' && L.t <= 0) {
          if (d < (roll ? 460 : 330) && d > 70) {
            L.state = 'crouch';
            L.t = roll ? 0.75 : 0.55;
          } else L.t = 0.25;
        }
        if (L.state === 'crouch') {
          vx = vy = 0;
          // Locks its aim just before it jumps, so a late sidestep dodges it.
          if (L.t > 0.18) {
            L.dx = dx / d;
            L.dy = dy / d;
          }
          if (L.t <= 0) {
            L.state = 'leap';
            L.t = roll ? 1.4 : 0.42;
            this.wsfx(roll ? 'roll' : 'pounce');
          }
        } else if (L.state === 'leap') {
          vx = L.dx * (roll ? 600 : 720);
          vy = L.dy * (roll ? 600 : 720);
          if (Math.random() < 0.6) this.spawnParticle(z.x, z.y, rand(-30, 30), rand(-30, 30), 0.3, 6, roll ? 'rgba(230,240,250,0.4)' : 'rgba(140,110,60,0.3)', 3, false, false, 10);
          if (L.t <= 0) {
            L.state = 'walk';
            L.t = rand(1.8, 2.8);
          }
        }
      }

      if (kind === 'electric') {
        z.abilityCd -= dt;
        if (z.zapT > 0) {
          // Charging: stands still and crackles, then zaps.
          vx *= 0.2;
          vy *= 0.2;
          z.zapT -= dt;
          if (Math.random() < 0.5) this.spawnParticle(z.x + rand(-z.r, z.r), z.y + rand(-z.r, z.r), 0, 0, 0.12, 3, '#a0f0ff', 1, false, true);
          if (z.zapT <= 0) this.zap(z, d, p);
        } else if (z.abilityCd <= 0 && d < 250) {
          z.zapT = 0.6;
          z.abilityCd = rand(2.6, 3.4);
        }
      }

      if (kind === 'bloater' && z.fuse > 0) {
        // A blast got to it: it swells up and bursts.
        vx = vy = 0;
        z.fuse -= dt;
        if (z.fuse <= 0) {
          this.as(this.whose(z), () => this.killZombie(z, z.face));
          continue;
        }
      }

      if (kind === 'bomber') {
        if (z.fuse > 0) {
          // Lit: sprints the last few steps, then goes off.
          vx *= 1.3;
          vy *= 1.3;
          z.fuse -= dt;
          if (Math.random() < 0.6) this.spawnParticle(z.x + Math.cos(z.face) * z.r * 0.6, z.y + Math.sin(z.face) * z.r * 0.6, rand(-40, 40), rand(-80, -20), 0.25, 3, '#ffd23f', 3, false, true);
          if (z.fuse <= 0) {
            this.as(this.whose(z), () => this.killZombie(z, z.face));
            continue;
          }
        } else if (d < 130) {
          z.fuse = 0.85;
          this.wsfx('fuse');
        }
      }

      if (z.dig) {
        const D = z.dig;
        D.t -= dt;
        if (D.state === 'walk' && D.t <= 0) {
          if (d > 230) {
            D.state = 'under';
            D.t = 3.5;
            this.dirt(z.x, z.y, 14);
            this.wsfx('dig');
          } else D.t = 0.5;
        } else if (D.state === 'under') {
          // Tunnels straight at you, under walls and all.
          vx = (dx / d) * sp * 2.3;
          vy = (dy / d) * sp * 2.3;
          if (Math.random() < dt * 30) this.spawnParticle(z.x + rand(-12, 12), z.y + rand(-12, 12), rand(-50, 50), rand(-50, 50), 0.4, rand(3, 6), Math.random() < 0.5 ? '#5a4632' : '#3a2c1e', 4, false, false);
          if ((d < 40 || D.t <= 0) && !this.pointInWall(z.x, z.y)) {
            D.state = 'rise';
            D.t = 0.5;
            this.wsfx('dig', 0.6);
          }
        } else if (D.state === 'rise') {
          vx = vy = 0;
          if (D.t <= 0) {
            D.state = 'walk';
            D.t = rand(4, 6);
            this.dirt(z.x, z.y, 22);
            this.ring({ x: z.x, y: z.y, r: 10, max: 80, life: 0.35, color: 'rgba(170,130,80,' });
            for (const t of ts) if (Math.hypot(t.x - z.x, t.y - z.y) < 80) this.hurtPlayer(z.dmg * 1.3, z, t);
            z.attackCd = 0.6;
          }
        }
      }

      if (kind === 'wraith') {
        if (z.ghostT > 0) {
          vx = (dx / d) * sp * 1.4;
          vy = (dy / d) * sp * 1.4;
          z.ghostT -= dt;
          // Never turn solid inside a wall.
          if (z.ghostT <= 0 && this.pointInWall(z.x, z.y)) z.ghostT = 0.1;
        } else {
          z.abilityCd -= dt;
          if (z.abilityCd <= 0 && d > 110) {
            z.ghostT = 1.8;
            z.abilityCd = rand(2.6, 3.8);
            this.wsfx('blink', 0.4);
          }
        }
      }

      if (z.reap) {
        const R = z.reap;
        R.sweep -= dt;
        R.blink -= dt;
        R.orbs -= dt;
        if (R.windup > 0) {
          vx = vy = 0;
          R.windup -= dt;
          if (R.windup <= 0) this.scytheSweep(z);
        } else if (R.sweep <= 0 && d < SWEEP_R - 20) {
          R.windup = 0.7;
          R.aim = Math.atan2(dy, dx);
          R.sweep = rand(2.2, 3) * restOf(z);
          this.wsfx('pounce', 0.7);
        } else if (R.blink <= 0 && d > 380) {
          this.reaperBlink(z, p);
          R.blink = rand(6, 8);
          R.sweep = Math.min(R.sweep, 0.35);
        } else if (R.orbs <= 0 && d < 750) {
          R.orbs = rand(5, 6.5) * restOf(z);
          const n = this.soulsOf();
          const base = Math.atan2(dy, dx);
          const volley: unknown[] = [];
          for (let i = 0; i < n; i++) {
            const a = base + (i / n) * Math.PI * 2;
            this.spits.push({ x: z.x + Math.cos(a) * z.r, y: z.y + Math.sin(a) * z.r, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, life: 2, soul: true, soft: this.softness(z), volley });
          }
          this.ring({ x: z.x, y: z.y, r: 0, max: 110, life: 0.45, color: 'rgba(122,255,234,' });
          this.wsfx('raise', 0.7);
        }
        if (!R.summoned && z.hp < z.maxHp * 0.5) {
          R.summoned = true;
          for (let i = 0; i < 4 + Math.floor(this.grade / 20); i++) {
            const a = (i / 4) * Math.PI * 2;
            const x = z.x + Math.cos(a) * 110;
            const y = z.y + Math.sin(a) * 110;
            if (this.pointInWall(x, y)) continue;
            this.spawnZombie('wraith', x, y).flash = 0.3;
          }
          this.showShout('THE DEAD ANSWER HIM!', '#7affea', true);
          this.ring({ x: z.x, y: z.y, r: 0, max: 200, life: 0.6, color: 'rgba(122,255,234,' });
        }
      }

      if (kind === 'sludger') {
        z.abilityCd -= dt;
        if (z.abilityCd <= 0) {
          z.abilityCd = 0.7;
          this.puddles.push({ x: z.x, y: z.y, r: 26, life: 3.2, max: 3.2, kind: 'sludge' });
        }
      }

      if (kind === 'parasite' && p === this.p && d < 64 && z.attackCd <= 0 && this.dashT <= 0 && !this.down && this.invT <= 0 && this.state === 'playing') {
        // Jumps on and clings.
        z.latch = 6;
        z.latchA = Math.atan2(z.y - p.y, z.x - p.x);
        this.sfx.play('latch');
        if (!this.latchWarned) {
          this.latchWarned = true;
          this.showShout('PARASITE! DASH TO SHAKE IT OFF', '#ff4a6a', false, true);
        }
        continue;
      }

      if (kind === 'mutant') {
        z.regenT += dt;
        z.healing = z.regenT > 1.4 && z.hp < z.maxHp && z.burn <= 0 && z.slow <= 0 && !this.inGoo(z);
        if (z.healing) {
          z.hp = Math.min(z.maxHp, z.hp + z.maxHp * 0.08 * dt);
          if (Math.random() < dt * 12) this.spawnParticle(z.x + rand(-z.r, z.r) * 0.7, z.y + rand(-z.r, z.r) * 0.7, 0, rand(-60, -25), 0.5, 3.5, '#7aff5a', 1, false, true);
        }
        // Badly hurt mutants go berserk.
        if (z.hp < z.maxHp * 0.35) {
          vx *= 1.35;
          vy *= 1.35;
        }
      }

      if (z.yank) {
        // Psyker: hangs back, then locks on and yanks you into the horde.
        const Y = z.yank;
        Y.cd -= dt;
        if (d < 330) {
          const back = d < 250 ? -0.6 : 0;
          vx = (dx / d) * sp * back;
          vy = (dy / d) * sp * back;
        }
        if (Y.windup > 0) {
          vx = vy = 0;
          Y.windup -= dt;
          Y.tx = p.x;
          Y.ty = p.y;
          if (Math.random() < 0.6) this.spawnParticle(z.x + rand(-z.r, z.r), z.y + rand(-z.r, z.r), 0, rand(-50, -20), 0.3, 3, '#e08aff', 1, false, true);
          if (Y.windup <= 0 && d < 520) {
            this.pullPlayer(p, z.x, z.y);
            this.bolt({ x1: z.x, y1: z.y, x2: p.x, y2: p.y, life: 0.25, color: '#e08aff' });
          }
        } else if (Y.cd <= 0 && d < 440 && d > 140) {
          Y.windup = 0.9;
          Y.cd = rand(5, 6.5);
          Y.tx = p.x;
          Y.ty = p.y;
          this.wsfx('psy');
        }
      }

      if (z.zero) {
        const v = this.updateZero(z, dt, d, dx, dy, ts);
        if (v) {
          vx = v.x;
          vy = v.y;
        }
      }

      if (z.sludge) {
        const S = z.sludge;
        S.drip -= dt;
        S.mortar -= dt;
        if (S.drip <= 0) {
          S.drip = 0.35;
          this.puddles.push({ x: z.x + rand(-10, 10), y: z.y + rand(-10, 10), r: z.r * 0.8, life: 3.5, max: 3.5, kind: 'sludge' });
        }
        if (S.mortar <= 0 && d < 900) {
          S.mortar = rand(4.2, 5.2) * restOf(z);
          // One glob at each player's feet (a little ahead of them), plus strays around them.
          for (const t of ts) {
            const tx = t.x + t.vx * 0.6;
            const ty = t.y + t.vy * 0.6;
            const spots = [{ x: tx, y: ty }, ...[0, 1].map(() => ({ x: t.x + rand(-170, 170), y: t.y + rand(-170, 170) }))];
            for (const sp2 of spots) {
              const x = clamp(sp2.x, BORDER + 30, WORLD_W - BORDER - 30);
              const y = clamp(sp2.y, BORDER + 30, WORLD_H - BORDER - 30);
              const fl = rand(1.05, 1.3);
              this.mortars.push({ x, y, sx: z.x, sy: z.y, t: fl, max: fl, soft: this.softness(z) });
            }
          }
          this.wsfx('mortar');
        }
        const nextSplit = S.splits === 0 ? 2 / 3 : S.splits === 1 ? 1 / 3 : -1;
        if (z.hp < z.maxHp * nextSplit) {
          S.splits++;
          for (let i = 0; i < 3; i++) {
            const a = rand(0, Math.PI * 2);
            const x = z.x + Math.cos(a) * z.r * 1.4;
            const y = z.y + Math.sin(a) * z.r * 1.4;
            if (this.pointInWall(x, y)) continue;
            this.spawnZombie('sludger', x, y, { mini: true }).flash = 0.3;
          }
          this.puddles.push({ x: z.x, y: z.y, r: 110, life: 5, max: 5, kind: 'sludge' });
          this.showShout('THE KING SPLITS!', '#c8ff3a', true);
          this.ring({ x: z.x, y: z.y, r: 0, max: 180, life: 0.5, color: 'rgba(200,255,60,' });
          this.wsfx('gurgle');
        }
      }

      if (z.titan) {
        const T = z.titan;
        const mk = restOf(z);
        T.boulder -= dt;
        T.nova -= dt;
        if (T.windup > 0) {
          // Rearing up for a frost nova: stands still, frost gathering around it.
          vx = vy = 0;
          T.windup -= dt;
          if (Math.random() < 0.7) {
            const a = rand(0, Math.PI * 2);
            this.spawnParticle(z.x + Math.cos(a) * z.r * 2, z.y + Math.sin(a) * z.r * 2, -Math.cos(a) * 160, -Math.sin(a) * 160, 0.35, rand(3, 5), '#dff6ff', 1, false, true);
          }
          if (T.windup <= 0) {
            this.novas.push({ x: z.x, y: z.y, r: z.r, max: T.enraged ? 560 : 460, hit: [], soft: this.softness(z) });
            this.wsfx('nova');
            this.addLight(z.x, z.y, 320, 0.4, '#bfe8ff');
          }
        } else if (T.nova <= 0 && d < 380) {
          T.windup = 1;
          T.nova = rand(6.5, 8) * mk;
          this.wsfx('crack');
        } else if (T.boulder <= 0 && d < 950) {
          T.boulder = rand(3.4, 4.4) * mk * (T.enraged ? 0.7 : 1);
          for (const t of ts) {
            const spots = [{ x: t.x + t.vx * 0.7, y: t.y + t.vy * 0.7 }];
            if (T.enraged) for (let i = 0; i < 2; i++) spots.push({ x: t.x + rand(-220, 220), y: t.y + rand(-220, 220) });
            for (const sp2 of spots) {
              const fl = rand(1.2, 1.45);
              this.mortars.push({ x: clamp(sp2.x, BORDER + 40, WORLD_W - BORDER - 40), y: clamp(sp2.y, BORDER + 40, WORLD_H - BORDER - 40), sx: z.x, sy: z.y, t: fl, max: fl, ice: true, soft: this.softness(z) });
            }
          }
          this.wsfx('mortar');
        }
        if (!T.enraged && z.hp < z.maxHp * TITAN_RAGE) {
          T.enraged = true;
          z.speed *= 1.3;
          for (let i = 0; i < 3 + Math.floor(this.grade / 20); i++) {
            const a = (i / 3) * Math.PI * 2 + rand(-0.3, 0.3);
            const x = z.x + Math.cos(a) * (z.r + 50);
            const y = z.y + Math.sin(a) * (z.r + 50);
            if (this.pointInWall(x, y)) continue;
            this.spawnZombie('icer', x, y).flash = 0.3;
          }
          this.startBlizzard(9);
          this.showShout('THE TITAN CALLS THE BLIZZARD!', '#bfe8ff', true);
          this.ring({ x: z.x, y: z.y, r: 0, max: 220, life: 0.6, color: 'rgba(190,232,255,' });
        }
      }

      if (z.jug) {
        const J = z.jug;
        J.slam -= dt;
        if (J.spent > 0) {
          vx = vy = 0;
          J.spent -= dt;
          J.slam = Math.max(J.slam, 0.8);
          this.steam(z, dt);
        } else if (J.windup > 0) {
          vx = vy = 0;
          J.windup -= dt;
          if (J.windup <= 0) this.groundSlam(z);
        } else if (J.slam <= 0 && d < slamReach(z) + 40 && z.boss?.state === 'walk' && !((z.stun ?? 0) > 0)) {
          J.windup = SLAM_T;
          J.slam = rand(4.5, 6.5) * restOf(z);
        }
      }

      if (z.brood) {
        const B = z.brood;
        B.lay -= dt;
        B.spit -= dt;
        if (B.lay <= 0) {
          B.lay = 8 * restOf(z);
          const n = 3 + Math.floor(this.grade / 20);
          for (let i = 0; i < n; i++) {
            const a = z.face + Math.PI + rand(-1.4, 1.4);
            this.spawnZombie('egg', z.x + Math.cos(a) * (z.r + 30), z.y + Math.sin(a) * (z.r + 30));
          }
          this.showShout('SHOOT THE EGGS!', '#ffcf5a', true);
          this.wsfx('splat');
          this.ring({ x: z.x, y: z.y, r: 0, max: 120, life: 0.45, color: 'rgba(255,220,120,' });
        }
        if (B.spit <= 0 && d < 560) {
          B.spit = rand(2.2, 3) * restOf(z);
          const base = Math.atan2(dy, dx);
          const volley: unknown[] = [];
          for (let i = -2; i <= 2; i++) {
            const a = base + i * 0.22;
            this.spits.push({ x: z.x + Math.cos(a) * z.r, y: z.y + Math.sin(a) * z.r, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320, life: 1.5, soft: this.softness(z), volley });
          }
          this.wsfx('spit');
        }
      }

      if (z.boss) {
        const b = z.boss;
        b.t -= dt;
        b.summon -= dt;
        if (kind === 'boss' && b.summon < CALL_CUE) b.holes ??= this.holesAround(z, 3 + Math.floor(this.grade / 10));
        if (kind === 'boss' && b.summon <= 0) {
          b.summon = 7;
          for (const { x, y } of b.holes ?? []) {
            this.dirt(x, y, 14);
            this.spawnZombie(Math.random() < 0.3 ? 'bloater' : 'runner', x, y).flash = 0.2;
          }
          b.holes = undefined;
          this.ring({ x: z.x, y: z.y, r: 0, max: 130, life: 0.5, color: 'rgba(190,90,255,' });
        }
        if ((z.stun ?? 0) > 0 || (z.jug && (z.jug.windup > 0 || z.jug.spent > 0))) b.t = Math.max(b.t, 0.5);
        if (z.zero && (z.zero.laserW > 0 || z.zero.laserT > 0 || z.zero.yankT > 0 || z.zero.trans > 0)) b.t = Math.max(b.t, 0.5);
        if (b.state === 'walk' && b.t <= 0) {
          b.state = 'windup';
          b.t = 0.8;
        } else if (b.state === 'windup') {
          vx = vy = 0;
          b.dx = z.jug ? Math.cos(z.face) : dx / d;
          b.dy = z.jug ? Math.sin(z.face) : dy / d;
          if (b.t <= 0) {
            b.state = 'charge';
            b.t = chargeReach(z, d) / CHARGE_V;
            this.wsfx('dash');
          }
        } else if (b.state === 'charge') {
          vx = b.dx * CHARGE_V;
          vy = b.dy * CHARGE_V;
          if (Math.random() < 0.5) this.spawnParticle(z.x, z.y, rand(-40, 40), rand(-40, 40), 0.5, 10, 'rgba(120,100,90,0.3)', 3, false, false, 20);
          if (b.t <= 0) this.endCharge(z);
        }
      }

      if ((z.stun ?? 0) > 0) {
        z.stun! -= dt;
        vx = vy = 0;
        if (Math.random() < dt * 6) this.spawnParticle(z.x + rand(-z.r, z.r), z.y - z.r, 0, -30, 0.4, 3, '#ffd23f', 1, false, true);
      }
      // Nothing above took over: it is simply on its way, until it can reach you.
      const onItsWay = vx === wx && vy === wy;
      if (onItsWay && d < z.r + ARM) vx = vy = 0;
      const walking = onItsWay && !isBoss(z);
      if (walking) {
        // Neighbours push it sideways only: a crowd behind must not make the front run faster.
        const v2 = vx * vx + vy * vy;
        if (v2 > 1) {
          const side = clamp((z.sy * vx - z.sx * vy) / Math.sqrt(v2), -1, 1) * 0.7;
          const [ax, ay] = [vx, vy];
          vx -= ay * side;
          vy += ax * side;
        }
      }
      z.sx = z.sy = 0;
      if (blow && !isBoss(z)) {
        vx += Math.cos(this.blizzard.dir) * WIND * 0.55;
        vy += Math.sin(this.blizzard.dir) * WIND * 0.55;
      }
      if ((z.pin ?? 0) > 0) z.pin! -= dt;
      if ((z.flung ?? 0) > 0) z.flung! -= dt;
      let face = Math.atan2(z.boss?.state === 'charge' ? z.boss.dy : dy, z.boss?.state === 'charge' ? z.boss.dx : dx);
      if (z.leap && z.leap.state !== 'walk') face = Math.atan2(z.leap.dy, z.leap.dx);
      if (z.reap && z.reap.windup > 0) face = z.reap.aim;
      if (z.zero && (z.zero.laserW > 0 || z.zero.laserT > 0)) face = z.zero.laserA;
      if (kind === 'shield') {
        // Brutes turn slowly behind their shield, so you can flank them.
        z.face = swing(z.face, face, 1.25 * dt);
      } else if (z.jug && z.boss?.state !== 'charge') {
        // So does the Juggernaut behind its armor. Out of breath it does not turn at all: shoot the furnace in its back.
        z.face = swing(z.face, face, dt * (z.jug.spent > 0 ? 0 : z.boss?.state === 'windup' ? 7 : this.onScreen(z.x, z.y, 0) ? JUG_TURN : 5));
        const ahead = Math.max(0.2, Math.cos(face - z.face));
        vx *= ahead;
        vy *= ahead;
      } else if (walking) {
        // It looks where it goes, and turns to you for the last steps.
        const want = d > 150 ? Math.atan2(vy, vx) : face;
        z.face += Math.atan2(Math.sin(want - z.face), Math.cos(want - z.face)) * Math.min(1, dt * 9);
      } else z.face = face;
      // On ice a shove sends them sliding.
      const grip = (z.pin ?? 0) > 0 ? 2.2 : this.map.ice && this.onIce(z.x, z.y) ? 2.5 : 9;
      z.kx *= Math.exp(-dt * grip);
      z.ky *= Math.exp(-dt * grip);
      const ox = z.x;
      const oy = z.y;
      z.x += (vx + z.kx) * dt;
      z.y += (vy + z.ky) * dt;
      const [hx, hy] = [z.x, z.y];
      const phasing = intangible(z);
      if (!phasing && this.collideWalls(z, isBoss(z) ? BOSS_BODY : z.r)) {
        if (kind === 'roller' && z.leap?.state === 'leap') {
          // Rolled into a wall: dizzy for a moment and easy to hurt.
          z.stun = 1.6;
          this.addText(z.x, z.y - z.r - 8, 'DIZZY', '#ffd23f', 13);
          this.wsfx('crack', 0.7);
          for (let i = 0; i < 6; i++) this.spawnParticle(z.x, z.y, rand(-160, 160), rand(-160, 160), 0.4, rand(3, 6), '#e8f0f6', 4, true, false);
        }
        if (z.leap?.state === 'leap') {
          z.leap.state = 'walk';
          z.leap.t = rand(1.8, 2.8);
        }
        if ((z.pin ?? 0) > 0 && Math.hypot(z.kx, z.ky) > 100) {
          // Harpooned into a wall.
          const dmg = z.pinDmg ?? 0;
          if (this.pinball) this.bounceOff(z, z.x - hx, z.y - hy);
          else {
            z.pin = 0;
            z.kx = z.ky = 0;
            this.addText(z.x, z.y - z.r - 10, 'PINNED!', '#c8d0d8', 15);
            this.wsfx('crack');
          }
          this.cause = 'pin';
          this.as(this.whose(z), () => this.damageZombie(z, dmg, z.face + Math.PI, false, 0));
          this.cause = '';
          if (z.dead) continue;
        }
      }
      // The whole body stays on the map, also of those who go through walls, and of a boss that squeezes past them.
      z.x = clamp(z.x, BORDER + z.r, WORLD_W - BORDER - z.r);
      z.y = clamp(z.y, BORDER + z.r, WORLD_H - BORDER - z.r);
      if (z.boss?.state === 'charge') {
        // Head first into a wall. What it only grazes it slides along.
        const { dx: cx, dy: cy } = z.boss;
        const want = (vx * cx + vy * cy) * dt;
        if (want > 0 && (z.x - ox) * cx + (z.y - oy) * cy < want * 0.4) this.crash(z);
      }
      if (this.pinball && (z.pin ?? 0) > 0) this.bowl(z, dt);
      if (z.dead) continue;
      if (block && !phasing) this.pushOut(z, z.r, block);
      if (!phasing && !isBoss(z) && kind !== 'egg' && z.leap?.state !== 'leap') this.offYourBack(z, p);
      if (z.attackCd > 0) z.attackCd -= dt;
      for (const dp of this.deploys) {
        if (dp.kind === 'mine' || phasing) continue;
        const touching = Math.hypot(z.x - dp.x, z.y - dp.y) < z.r + dp.r + 3;
        if (dp.kind === 'barricade') this.pushOut(z, z.r, dp);
        if (touching && z.attackCd <= 0 && kind !== 'egg' && kind !== 'bloater') {
          z.attackCd = 0.8;
          dp.hp -= isBoss(z) ? z.dmg * 3 : z.dmg;
          if (Math.random() < 0.5) this.spawnParticle(dp.x, dp.y, rand(-120, 120), rand(-120, 120), 0.4, rand(3, 5), dp.kind === 'barricade' ? '#a8885a' : '#8a9298', 4, false, false);
        }
      }
      z.phase += Math.hypot(z.x - ox, z.y - oy) * 0.08;
      if (z.slow > 0) z.slow -= dt;
      if (z.bladeCd > 0) z.bladeCd -= dt;

      if (d < z.r + PLAYER_R + 3 && z.attackCd <= 0 && !phasing && z.dig?.state !== 'rise' && kind !== 'bomber') {
        if (z.def.kind === 'bloater') {
          this.killZombie(z, z.face);
          continue;
        }
        if (kind === 'egg') continue;
        z.attackCd = 0.8;
        const rolling = kind === 'roller' && z.leap?.state === 'leap';
        const had = this.p.hp;
        this.hurtPlayer(z.dmg * (rolling ? 1.3 : 1), z, p, rolling ? { x: z.leap!.dx * 420, y: z.leap!.dy * 420 } : undefined);
        if (isBoss(z) && this.p.hp < had) this.fling(z);
        if (kind === 'icer') this.chillPlayer(p, 1.6, 0.6);
        if (z.elite === 'vampiric') {
          z.hp = Math.min(z.maxHp, z.hp + z.maxHp * 0.25);
          this.addText(z.x, z.y - z.r - 8, 'DRAIN', '#ff2a4a', 12);
        }
        if (z.leap?.state === 'leap') {
          z.leap.state = 'walk';
          z.leap.t = rand(1.8, 2.8);
        }
      }
    }

    // Keep zombies from stacking on top of each other.
    for (let i = 0; i < zs.length; i++) {
      const a = zs[i];
      if (a.latch) continue;
      for (let j = i + 1; j < zs.length; j++) {
        const b = zs[j];
        if (b.latch) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const near = min * 1.55;
        if (dx > near || dx < -near || dy > near || dy < -near) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 >= near * near || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const ma = a.lurk ? 999 : a.def.mass;
        const mb = b.lurk ? 999 : b.def.mass;
        // Elbow room: a crowd, not a queue. The lighter one gives way.
        const w = ((1 - d / near) / d) * (2 / (ma + mb));
        a.sx -= dx * w * mb;
        a.sy -= dy * w * mb;
        b.sx += dx * w * ma;
        b.sy += dy * w * ma;
        if (d >= min) continue;
        const push = (min - d) * 0.5;
        const ra = mb / (ma + mb);
        const rb = ma / (ma + mb);
        a.x -= (dx / d) * push * ra * 2;
        a.y -= (dy / d) * push * ra * 2;
        b.x += (dx / d) * push * rb * 2;
        b.y += (dy / d) * push * rb * 2;
      }
    }
  }

  /** Nobody stands inside you, where they can't be seen or aimed at. You shoulder the light ones aside, heavy ones give way slowly. */
  private offYourBack(z: Zombie, p: { x: number; y: number }) {
    let dx = z.x - p.x;
    let dy = z.y - p.y;
    let d = Math.hypot(dx, dy);
    const min = z.r + ARM - 2;
    if (d >= min) return;
    if (d < 2) {
      // Dead centre: back to where it came from.
      dx = -Math.cos(z.face);
      dy = -Math.sin(z.face);
      d = 1;
    }
    const out = (min - d) * Math.min(1, 1.6 / z.def.mass);
    z.x += (dx / d) * out;
    z.y += (dy / d) * out;
    this.collideWalls(z, z.r);
  }

  private hatchEgg(z: Zombie) {
    z.dead = true;
    const n = this.grade >= 40 ? 3 : 2;
    for (let i = 0; i < n; i++) this.spawnZombie(Math.random() < 0.5 ? 'leaper' : 'runner', z.x + rand(-20, 20), z.y + rand(-20, 20));
    for (let i = 0; i < 14; i++) this.spawnBlood(z.x, z.y, rand(0, Math.PI * 2), i % 2 ? '#d8c89a' : '#8a7a4a');
    this.wsfx('splat');
  }

  /** Electric zombie: lightning to the player if still in range, arcing on to nearby zombies and speeding them up. */
  private zap(z: Zombie, d: number, target: { x: number; y: number }) {
    this.wsfx('zap');
    this.addLight(z.x, z.y, 200, 0.2, '#a0f0ff');
    if (d < 300) {
      this.bolt({ x1: z.x, y1: z.y, x2: target.x, y2: target.y, life: 0.18, color: '#a0f0ff' });
      this.hurtPlayer(12 * (1 + 0.04 * this.grade), z, target);
    }
    let n = 0;
    for (const o of this.zombies) {
      if (n >= 3 || o === z || o.dead || isBoss(o) || o.def.kind === 'egg') continue;
      if (Math.hypot(o.x - z.x, o.y - z.y) > 220) continue;
      this.bolt({ x1: z.x, y1: z.y, x2: o.x, y2: o.y, life: 0.18, color: '#a0f0ff' });
      o.buff = Math.max(o.buff, 3);
      n++;
    }
  }

  /** A charge is over. It took the Juggernaut's breath away: that is when you get to its back. */
  private endCharge(z: Zombie) {
    z.boss!.state = 'walk';
    z.boss!.t = rand(3, 4.5);
    if (!z.jug) return;
    z.jug.spent = SPENT_T;
    z.attackCd = Math.max(z.attackCd, SPENT_T);
    this.addLight(z.x - Math.cos(z.face) * z.r * 0.6, z.y - Math.sin(z.face) * z.r * 0.6, 200, SPENT_T, '#ff8a3a');
    this.wsfx('vent', 0.9);
    // Said once, and only when you can see what is meant.
    if (z.jug.told || !this.onScreen(z.x, z.y, -20)) return;
    z.jug.told = true;
    this.showShout('OUT OF BREATH! SHOOT ITS BACK', '#ffb050', true);
  }

  /** A charge that ends in a wall: lure a boss there, and it sees stars. */
  private crash(z: Zombie) {
    const { dx, dy } = z.boss!;
    this.endCharge(z);
    z.stun = CRASH_T;
    const [x, y] = [z.x + dx * z.r, z.y + dy * z.r];
    this.addText(z.x, z.y - z.r - 10, 'DIZZY', '#ffd23f', 16);
    this.wsfx('slam', 0.7);
    if (settings.shake && this.sees(z.x, z.y, 0)) this.rig.push(Math.atan2(dy, dx), 7);
    this.ring({ x, y, r: 0, max: 110, life: 0.4, color: 'rgba(230,205,170,' });
    for (let i = 0; i < 14; i++) {
      const a = Math.atan2(-dy, -dx) + rand(-1.4, 1.4);
      const v = rand(90, 320);
      this.spawnParticle(x, y, Math.cos(a) * v, Math.sin(a) * v, rand(0.4, 0.8), rand(4, 9), i % 3 ? '#8a8074' : '#5c5750', 4, true, false);
    }
    for (let i = 0; i < 6; i++) this.spawnParticle(x, y, rand(-90, 90), rand(-90, 90), rand(0.5, 0.9), 14, 'rgba(150,138,122,0.4)', 3, false, false, 26);
  }

  /** Steam from the furnace in the Juggernaut's back while its wing cases stand open. */
  private steam(z: Zombie, dt: number) {
    if (Math.random() > dt * 34) return;
    const back = z.face + Math.PI + rand(-0.5, 0.5);
    const [x, y] = [z.x + Math.cos(back) * z.r * rand(0.35, 0.8), z.y + Math.sin(back) * z.r * rand(0.35, 0.8)];
    const v = rand(40, 130);
    this.spawnParticle(x, y, Math.cos(back) * v, Math.sin(back) * v, rand(0.5, 0.9), rand(7, 12), 'rgba(236,226,212,0.34)', 2.4, false, false, 26);
    if (Math.random() < 0.6) this.spark(x, y, back, rand(60, 220), rand(0.3, 0.6), rand(1.4, 2.4), '#ffb050', 3);
  }

  /** Juggernaut: a shockwave around it after a telegraphed wind-up. */
  private groundSlam(z: Zombie) {
    const R = slamReach(z);
    this.crack(z.x, z.y, R * 0.9);
    if (settings.shake) this.rig.push(Math.atan2(this.p.y - z.y, this.p.x - z.x), 9);
    this.ring({ x: z.x, y: z.y, r: 20, max: R, life: 0.5, color: 'rgba(255,140,80,' });
    this.ring({ x: z.x, y: z.y, r: 10, max: R * 0.7, life: 0.4, color: 'rgba(255,220,180,' });
    for (let i = 0; i < 30; i++) {
      const a = rand(0, Math.PI * 2);
      this.spawnParticle(z.x + Math.cos(a) * z.r, z.y + Math.sin(a) * z.r, Math.cos(a) * rand(200, 500), Math.sin(a) * rand(200, 500), rand(0.4, 0.8), rand(6, 12), 'rgba(120,100,90,0.45)', 3, false, false, 16);
    }
    this.zoomKick = Math.max(this.zoomKick, 0.06);
    this.wsfx('slam');
    for (const t of this.targets()) if (Math.hypot(t.x - z.x, t.y - z.y) < R) this.hurtPlayer(38 * (1 + 0.03 * this.grade), z, t);
  }

  /** How many souls the Reaper lets go of at once. */
  private soulsOf() {
    return 10 + Math.min(6, Math.floor(this.grade / 20));
  }

  /** Where the ones the Abomination calls can come up: all around it, on open floor, each with a place of its own. */
  private holesAround(z: Zombie, n: number) {
    const from = rand(0, Math.PI * 2);
    const room = 26;
    const m = BORDER + room;
    const holes: { x: number; y: number }[] = [];
    const open = (x: number, y: number) =>
      x > m && y > m && x < WORLD_W - m && y < WORLD_H - m
      && !this.map.walls.some((w) => x > w.x - room && x < w.x + w.w + room && y > w.y - room && y < w.y + w.h + room)
      && !holes.some((h) => Math.hypot(h.x - x, h.y - y) < 44);
    for (let i = 0; i < n; i++)
      // Its own part of the circle first, then further and further round. In a tight corner there may be no room for all.
      for (let k = 0; k < 24; k++) {
        const a = from + (i / n + k * 0.382) * Math.PI * 2;
        const far = z.r + rand(38, 70 + k * 5);
        const [x, y] = [z.x + Math.cos(a) * far, z.y + Math.sin(a) * far];
        if (!open(x, y)) continue;
        holes.push({ x, y });
        break;
      }
    return holes;
  }

  /** The Reaper: a wide scythe swing in front of him after a telegraphed wind-up. */
  private scytheSweep(z: Zombie) {
    const aim = z.reap!.aim;
    for (let i = 0; i < 26; i++) {
      const a = aim + rand(-SWEEP_ARC, SWEEP_ARC);
      const r = rand(40, SWEEP_R);
      this.spawnParticle(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, Math.cos(a + 1.5) * 260, Math.sin(a + 1.5) * 260, 0.25, rand(3, 6), i % 2 ? '#7affea' : '#e8fffb', 5, false, true);
    }
    this.wsfx('scythe');
    for (const t of this.targets()) {
      const d = Math.hypot(t.x - z.x, t.y - z.y);
      if (d > SWEEP_R + PLAYER_R) continue;
      if (Math.cos(Math.atan2(t.y - z.y, t.x - z.x) - aim) < Math.cos(SWEEP_ARC)) continue;
      this.hurtPlayer(36 * (1 + 0.03 * this.grade), z, t);
    }
  }

  /** The Reaper: vanishes in smoke and steps out right next to you. */
  private reaperBlink(z: Zombie, t: { x: number; y: number }) {
    for (let k = 0; k < 10; k++) {
      const a = rand(0, Math.PI * 2);
      const x = t.x + Math.cos(a) * 170;
      const y = t.y + Math.sin(a) * 170;
      if (x < BORDER + z.r || x > WORLD_W - BORDER - z.r || y < BORDER + z.r || y > WORLD_H - BORDER - z.r) continue;
      if (this.pointInWall(x, y)) continue;
      this.ring({ x: z.x, y: z.y, r: 0, max: 120, life: 0.4, color: 'rgba(60,60,80,' });
      for (let i = 0; i < 16; i++) this.spawnParticle(z.x + rand(-30, 30), z.y + rand(-30, 30), rand(-60, 60), rand(-60, 60), rand(0.6, 1), rand(14, 22), 'rgba(30,30,40,0.5)', 2, false, false, 20);
      z.x = x;
      z.y = y;
      z.kx = z.ky = 0;
      this.ring({ x, y, r: 0, max: 120, life: 0.4, color: 'rgba(122,255,234,' });
      for (let i = 0; i < 16; i++) this.spawnParticle(x + rand(-30, 30), y + rand(-30, 30), rand(-60, 60), rand(-60, 60), rand(0.6, 1), rand(14, 22), 'rgba(30,30,40,0.5)', 2, false, false, 20);
      this.wsfx('blink');
      return;
    }
  }

  // ---------------------------------------------------------------- lab zombies

  /** A zombie turned by the Mind Ray: hunts its old friends until its brain fries. */
  private updateTurned(z: Zombie, dt: number) {
    z.charm -= dt;
    if (z.charm <= 0) {
      z.charm = 0;
      for (let i = 0; i < 10; i++) this.spawnParticle(z.x, z.y, rand(-90, 90), rand(-90, 90), 0.4, 4, '#c77dff', 3, false, true);
      this.as(z.by, () => this.killZombie(z, z.face + Math.PI));
      return;
    }
    if (z.attackCd > 0) z.attackCd -= dt;
    z.abilityCd -= dt;
    let prey = z.prey ? this.zombies.find((o) => o.id === z.prey && !o.dead && o.charm <= 0 && !intangible(o)) : undefined;
    if (!prey || z.abilityCd <= 0) {
      z.abilityCd = 0.5;
      let bd = 700;
      prey = undefined;
      for (const o of this.zombies) {
        if (o === z || o.dead || o.charm > 0 || intangible(o) || o.latch) continue;
        const dd = Math.hypot(o.x - z.x, o.y - z.y);
        if (dd < bd) {
          bd = dd;
          prey = o;
        }
      }
      z.prey = prey?.id;
    }
    // No one to fight: it tags along with whoever turned it.
    const to = prey ?? this.allies.find((a) => a.id === z.by) ?? this.p;
    const dx = to.x - z.x;
    const dy = to.y - z.y;
    const d = Math.hypot(dx, dy) || 1;
    const reach = prey ? z.r + prey.r + 4 : 90;
    const sp = d > reach ? z.speed * 1.25 : 0;
    const ox = z.x;
    const oy = z.y;
    z.face = Math.atan2(dy, dx);
    z.kx *= Math.exp(-dt * 9);
    z.ky *= Math.exp(-dt * 9);
    z.x += ((dx / d) * sp + z.kx) * dt;
    z.y += ((dy / d) * sp + z.ky) * dt;
    this.collideWalls(z, z.r);
    z.phase += Math.hypot(z.x - ox, z.y - oy) * 0.08;
    if (prey && d <= reach + 2 && z.attackCd <= 0) {
      z.attackCd = 0.6;
      const foe = prey;
      this.as(z.by, () => this.damageZombie(foe, z.dmg * 3 + 12 * this.killerBoons.power, z.face, false, 160));
      this.spawnBlood(foe.x, foe.y, z.face, bloodOf(foe.def.kind));
    }
    if (Math.random() < dt * 6) this.spawnParticle(z.x + rand(-6, 6), z.y - z.r, 0, -40, 0.4, 3, '#c77dff', 1, false, true);
  }

  /** A parasite riding the player: chews until it's shaken off or gives up. */
  private updateLatched(z: Zombie, dt: number) {
    const p = this.p;
    z.latch! -= dt;
    z.latchA! += dt * 0.6;
    z.x = p.x + Math.cos(z.latchA!) * PLAYER_R * 0.75;
    z.y = p.y + Math.sin(z.latchA!) * PLAYER_R * 0.75;
    z.face = z.latchA! + Math.PI;
    z.phase += dt * 6;
    if (this.down || this.state !== 'playing' || z.latch! <= 0) {
      // Falls off, dazed.
      z.latch = 0;
      z.attackCd = 1.2;
      z.x = p.x + Math.cos(z.latchA!) * 40;
      z.y = p.y + Math.sin(z.latchA!) * 40;
      this.collideWalls(z, z.r);
      return;
    }
    if (this.invT > 0) return;
    const dps = 6 * (1 + 0.04 * this.grade) * (1 - this.armor);
    p.hp -= dps * dt * this.mercy();
    this.hurtFlash = Math.max(this.hurtFlash, 0.1);
    if (Math.random() < dt * 8) this.spawnBlood(p.x, p.y, rand(0, Math.PI * 2), '#b0201a');
    this.lastHitBy = 'parasite';
    if (p.hp <= 0) this.gameOver();
  }

  /** Standing in Acid Cannon goo, yours or a friend's (stops mutants healing). */
  private inGoo(z: Zombie) {
    for (const g of this.goos) if (Math.hypot(z.x - g.x, z.y - g.y) < g.r + z.r * 0.5) return true;
    return false;
  }

  /** Mind Ray hit: enough of them and the zombie fights for you. */
  private addPsi(z: Zombie) {
    if (z.dead || z.charm > 0 || z.def.kind === 'egg') return;
    if (isBoss(z)) {
      if (Math.random() < 0.15) this.addText(z.x, z.y - z.r - 10, 'TOO STRONG', '#c77dff', 12);
      return;
    }
    z.psi++;
    const need = clamp(Math.round(z.def.hp / 40), 2, 7) + (z.elite ? 1 : 0);
    if (z.psi < need) return;
    z.psi = 0;
    z.charm = 7;
    z.by = this.killer;
    z.latch = 0;
    z.fuse = 0;
    z.zapT = 0;
    z.prey = undefined;
    z.abilityCd = 0;
    if (z.leap) z.leap.state = 'walk';
    if (z.yank) z.yank.windup = 0;
    if (z.dig) z.dig.state = 'walk';
    z.ghostT = 0;
    if (this.killer) this.netSend?.(this.killer, { t: 'turned' });
    else this.report.turned++;
    this.ring({ x: z.x, y: z.y, r: 0, max: z.r * 3, life: 0.4, color: 'rgba(199,125,255,' });
    this.addText(z.x, z.y - z.r - 10, 'TURNED!', '#c77dff', 14);
    this.sfx.play('charm');
  }

  // ---------------------------------------------------------------- Patient Zero

  /** Runs Patient Zero's three forms. Returns a velocity override, or null to walk normally. */
  private updateZero(z: Zombie, dt: number, d: number, dx: number, dy: number, ts: { x: number; y: number }[]): { x: number; y: number } | null {
    const Z = z.zero!;
    if (Z.trans > 0) {
      // Transforming: roars, can't be hurt, flesh bursts off it.
      Z.trans -= dt;
      if (Math.random() < 0.5) this.spawnBlood(z.x, z.y, rand(0, Math.PI * 2), Math.random() < 0.5 ? '#8a1414' : '#ff5adc', 1.6);
      return { x: 0, y: 0 };
    }
    const ph = z.hp < z.maxHp / 3 ? 3 : z.hp < (z.maxHp * 2) / 3 ? 2 : 1;
    if (ph > Z.phase) {
      Z.phase = ph as 2 | 3;
      Z.trans = 1.5;
      Z.laserW = Z.laserT = Z.yankT = 0;
      Z.tendril = 1.8;
      Z.summon = 1.6;
      z.speed *= ph === 2 ? 1.2 : 1.15;
      if (ph === 3) z.boss = { state: 'walk', t: 4, dx: 0, dy: 0, summon: 0 };
      this.showBanner(ph === 2 ? 'IT EVOLVES' : 'FINAL FORM', ph === 2 ? 'PATIENT ZERO TEARS OFF ITS RESTRAINTS' : 'ITS EYE OPENS', '#ff5adc', true);
      this.wsfx('roar');
      this.slowT = Math.max(this.slowT, 0.6);
      this.flare('#ff5adc', 0.4, z);
      this.ring({ x: z.x, y: z.y, r: 0, max: 320, life: 0.6, color: 'rgba(255,90,220,' });
      this.ring({ x: z.x, y: z.y, r: 0, max: 200, life: 0.45, color: 'rgba(255,255,255,' });
      this.zoomKick = Math.max(this.zoomKick, 0.08);
      for (const t of this.targets()) {
        const td = Math.hypot(t.x - z.x, t.y - z.y);
        if (td < 300) {
          const a = Math.atan2(t.y - z.y, t.x - z.x);
          this.hurtPlayer(10 * this.softness(z), null, t, { x: Math.cos(a) * 700, y: Math.sin(a) * 700 }, 'slam');
        }
      }
      // The lights die when it changes.
      if (this.map.powercut && this.power.out <= 0) this.cutPower(6);
      return { x: 0, y: 0 };
    }
    Z.tendril -= dt;
    Z.summon -= dt;
    Z.yank -= dt;
    Z.laser -= dt;
    const mini = restOf(z);
    if (Z.laserW > 0 || Z.laserT > 0) {
      this.zeroLaser(z, dt);
      return { x: 0, y: 0 };
    }
    if (Z.yankT > 0) {
      Z.yankT -= dt;
      if (Z.yankT <= 0) {
        for (const t of ts) {
          if (Math.hypot(t.x - z.x, t.y - z.y) > 650) continue;
          this.pullPlayer(t, z.x, z.y);
          this.bolt({ x1: z.x, y1: z.y, x2: t.x, y2: t.y, life: 0.3, color: '#ff5adc' });
        }
      }
      return { x: 0, y: 0 };
    }
    if (Z.summon <= 0) {
      Z.summon = (Z.phase === 1 ? 9 : 10) * mini;
      const kinds: ZombieKind[] = Z.phase === 1 ? ['parasite', 'parasite', 'parasite'] : Z.phase === 2 ? ['blob', 'blob', 'parasite', 'parasite'] : ['mutant', 'parasite', 'parasite', 'parasite'];
      if (this.grade >= 30) kinds.push('parasite', 'parasite');
      kinds.forEach((k, i) => {
        const a = (i / kinds.length) * Math.PI * 2 + rand(-0.3, 0.3);
        const x = z.x + Math.cos(a) * (z.r + 30);
        const y = z.y + Math.sin(a) * (z.r + 30);
        if (!this.pointInWall(x, y)) this.spawnZombie(k, x, y).flash = 0.3;
      });
      this.ring({ x: z.x, y: z.y, r: 0, max: 140, life: 0.45, color: 'rgba(255,90,220,' });
      this.wsfx('gurgle');
    }
    if (Z.tendril <= 0 && d < 720) {
      Z.tendril = (Z.phase === 1 ? 3.4 : Z.phase === 2 ? 3.0 : 3.6) * mini;
      this.tendrils(z, ts);
      return null;
    }
    if (Z.phase >= 2 && Z.yank <= 0 && d > 220 && d < 600) {
      Z.yank = rand(7, 9) * mini;
      Z.yankT = 1.0;
      this.wsfx('psy');
      return { x: 0, y: 0 };
    }
    if (Z.phase === 3 && Z.laser <= 0 && d < 700) {
      Z.laser = rand(6.5, 8) * mini;
      Z.laserW = 0.9;
      Z.laserDir = Math.random() < 0.5 ? 1 : -1;
      // Starts off to one side of you and sweeps across.
      Z.laserA = Math.atan2(dy, dx) - Z.laserDir * 0.95;
      Z.laserHit = [];
      this.wsfx('charge');
      return { x: 0, y: 0 };
    }
    return null;
  }

  /** Red lines toward each player; spikes burst out along them a moment later. */
  private tendrils(z: Zombie, ts: { x: number; y: number }[]) {
    const Z = z.zero!;
    const n = 2 + Z.phase;
    for (const t of ts.slice(0, 2)) {
      const base = Math.atan2(t.y - z.y, t.x - z.x);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * (0.5 / Z.phase + 0.18);
        const x1 = z.x + Math.cos(a) * z.r * 0.8;
        const y1 = z.y + Math.sin(a) * z.r * 0.8;
        const len = this.rayWall(x1, y1, a, 560);
        this.spikes.push({ x1, y1, x2: x1 + Math.cos(a) * len, y2: y1 + Math.sin(a) * len, t: SPIKE_WARN, hit: [], soft: this.softness(z) });
      }
    }
    this.wsfx('dig', 0.7);
  }

  private updateSpikes(dt: number) {
    if (!this.spikes.length) return;
    const host = this.net !== 'client';
    const keep: Spike[] = [];
    for (const s of this.spikes) {
      const was = s.t;
      s.t -= dt;
      if (was > 0 && s.t <= 0) {
        // Erupt!
        this.sfx.play('tendril', 0.7);
        const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
        for (let k = 0; k < len; k += 40) this.dirt(s.x1 + ((s.x2 - s.x1) * k) / len, s.y1 + ((s.y2 - s.y1) * k) / len, 2);
      }
      if (host && s.t <= 0 && s.t > -0.2) {
        for (const t of this.targets()) {
          if (s.hit.includes(t) || segDist(t.x, t.y, s.x1, s.y1, s.x2, s.y2) > SPIKE_W + PLAYER_R * 0.6) continue;
          s.hit.push(t);
          this.hurtPlayer(26 * (1 + 0.03 * this.grade) * s.soft, { x: s.x1, y: s.y1 }, t, undefined, 'spikes');
        }
      }
      if (s.t > -SPIKE_LIFE) keep.push(s);
    }
    this.spikes = keep;
  }

  /** Patient Zero's final form: aims an eye beam, then sweeps it across the floor. */
  private zeroLaser(z: Zombie, dt: number) {
    const Z = z.zero!;
    if (Z.laserW > 0) {
      Z.laserW -= dt;
      if (Z.laserW <= 0) {
        Z.laserT = 1.5;
        this.wsfx('laser');
      }
      return;
    }
    Z.laserT -= dt;
    Z.laserA += Z.laserDir * dt * LASER_V;
    const ex = z.x + Math.cos(Z.laserA) * z.r * 0.6;
    const ey = z.y + Math.sin(Z.laserA) * z.r * 0.6;
    const len = this.rayWall(ex, ey, Z.laserA, 760);
    const x2 = ex + Math.cos(Z.laserA) * len;
    const y2 = ey + Math.sin(Z.laserA) * len;
    this.addLight(x2, y2, 160, 0.05, '#ff5adc');
    if (Math.random() < 0.7) this.spawnParticle(x2, y2, rand(-160, 160), rand(-160, 160), 0.25, 3, '#ffd0f4', 5, false, true);
    if (Math.random() < 0.3) {
      // Scorch marks where it burns the floor.
      this.dctx.fillStyle = 'rgba(30,10,20,0.4)';
      this.dctx.fillRect(x2 / 2 - 2, y2 / 2 - 2, 4, 4);
    }
    for (const t of this.targets()) {
      if (Z.laserHit.includes(t) || segDist(t.x, t.y, ex, ey, x2, y2) > 14 + PLAYER_R * 0.6) continue;
      Z.laserHit.push(t);
      this.hurtPlayer(34 * (1 + 0.03 * this.grade) * this.softness(z), null, t, undefined, 'laser');
    }
    // It doesn't care what else is in the way.
    for (const o of this.zombies) {
      if (o === z || o.dead || isBoss(o) || intangible(o)) continue;
      if (segDist(o.x, o.y, ex, ey, x2, y2) < o.r + 8) this.damageZombie(o, 400 * dt, Z.laserA + Math.PI / 2, false, 0, true);
    }
  }

  /** How far a ray gets before it hits a wall (up to `max`). */
  private rayWall(x: number, y: number, a: number, max: number) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (let d = 0; d < max; d += 10) if (this.pointInWall(x + c * d, y + s * d)) return Math.max(0, d - 6);
    return max;
  }

  // ---------------------------------------------------------------- what perks make of a shot

  /** Piercing Rounds, for shots that go through anyway or never do: damage, reach or size instead (PIERCE in data.ts). */
  private get through() {
    return Math.min(this.stats.pierce, 3);
  }

  /** Payload: is it this shot's turn? Rockets are few, so theirs comes sooner. */
  private loaded(rocket = false) {
    const { payload } = this.stats;
    return payload > 0 && ++this.payloadN % (rocket ? Math.ceil(payload / 3) : payload) === 0;
  }

  /** A rocket or a shell as it leaves the gun. */
  private blastOf(dmg: number, r: number) {
    const crit = Math.random() < this.stats.crit;
    const twice = this.loaded(true) || Math.random() < this.stats.explode;
    return { dmg: crit ? dmg * this.stats.critMult : dmg, r: r * (1 + PIERCE.blast * this.through), crit, twice };
  }

  /** It goes off: once more with Explosive Rounds or Payload, and on to others with Ricochet. */
  private goOff(x: number, y: number, dmg: number, radius: number, s: Partial<Grenade>, into = this.grenades) {
    this.explode(x, y, dmg, radius, 0, false, 'fire', s.crit);
    const hop = (to: { x: number; y: number }, t: number, dmg: number, radius: number, ricochet = 0) =>
      this.toss({ x, y, vx: (to.x - x) / t, vy: (to.y - y) / t, z: 4, vz: 450 * t, fuse: t, dmg, radius, bomblet: true, crit: s.crit, ricochet }, into);
    if (s.twice) hop({ x, y }, 0.18, dmg, radius);
    if (this.stats.storm) {
      const z = this.nearestZombie(x, y, radius);
      if (z) this.strike(z);
    }
    if (!s.ricochet || !dmg) return;
    // To the closest one the blast has not reached.
    const near = this.zombies.filter((z) => Math.hypot(z.x - x, z.y - y) < radius * 0.8).map((z) => z.id);
    const next = this.nearestZombie(x, y, 380, near) ?? this.nearestZombie(x, y, radius);
    if (next) hop(next, 0.3, dmg * (s.bomblet || this.stats.ricoBoom ? 1 : HOP), radius * (s.bomblet ? 1 : 0.85), s.ricochet - 1);
  }

  /** A shot of yours met somebody: does it explode, does lightning strike? */
  private struck(z: Zombie, x: number, y: number, dmg: number, payload?: boolean) {
    if (Math.random() < this.stats.explode) this.explode(x, y, dmg * 1.4, 80, 0);
    if (payload) this.explode(x, y, dmg * 2.2 + 20 * this.stats.damage, 95, 0);
    if (this.stats.storm) this.strike(z);
  }

  /** Is there anybody else in the way of a shot? */
  private inItsWay(b: Bullet) {
    const v = Math.hypot(b.vx, b.vy) || 1;
    return this.zombies.some((z) => {
      if (z.dead || offLimits(z) || b.hits.includes(z.id)) return false;
      const at = ((z.x - b.x) * b.vx + (z.y - b.y) * b.vy) / v;
      return at > 0 && at < v * b.life && Math.abs((z.y - b.y) * b.vx - (z.x - b.x) * b.vy) / v < z.r + 4;
    });
  }

  /** Ricochet: turns a shot toward somebody it hasn't hit yet. False if there is nobody. */
  private bounceOn(b: Bullet, jet: boolean) {
    b.ricochet--;
    if (!jet || Math.random() < MANY) this.bounceBoom(b.x, b.y, b.dmg);
    const t = this.nearestZombie(b.x, b.y, jet ? 170 : 380, b.hits);
    if (!t) return false;
    const to = Math.atan2(t.y - b.y, t.x - b.x);
    // Flames have lost most of their speed by now.
    const v = Math.max(Math.hypot(b.vx, b.vy), jet ? 360 : 0);
    b.vx = Math.cos(to) * v;
    b.vy = Math.sin(to) * v;
    // A glaive turns back right behind them, so it cuts through the crowd once more on its way home.
    b.life = b.boomerang ? Math.hypot(t.x - b.x, t.y - b.y) / v + 0.03 : Math.max(b.life, jet ? 0.3 : 0.4);
    return true;
  }

  /** Chain Bombs: where a shot bounces off somebody. */
  private bounceBoom(x: number, y: number, dmg: number) {
    if (this.stats.ricoBoom) this.explode(x, y, dmg * 0.9 + 10 * this.stats.damage, 70, 0);
  }

  /** Railstorm: lightning comes down on somebody you hit, and jumps on to those around. */
  private strike(z: Zombie) {
    if (this.strikeT < STRIKE_T) return;
    // Slow guns get fewer of them, but harder ones.
    const dmg = this.firepower(this.weapons[this.wi]) * Math.min(this.strikeT, 2.5) * STRIKE;
    this.strikeT = 0;
    const hit: number[] = [];
    const path: number[] = [];
    for (let cur: Zombie | null = z; cur && hit.length < 4; ) {
      const { x, y } = cur;
      path.push(Math.round(x), Math.round(y));
      this.how = 'shock';
      this.damageZombie(cur, dmg * Math.pow(0.85, hit.length), Math.atan2(y - this.p.y, x - this.p.x), false, 60);
      this.how = undefined;
      hit.push(cur.id);
      cur = this.nearestZombie(x, y, 170, hit);
    }
    this.skyBolt(path);
    if (this.net === 'client') this.doings.push(['s', ...path]);
  }

  /** Down on the first of these spots, and on to the others. */
  private skyBolt([x, y, ...on]: number[], whose = '') {
    this.bolt({ x1: x + rand(-60, 60), y1: y - 280, x2: x, y2: y, life: 0.14, color: '#ffffff' }, whose);
    for (let i = 0, from = [x, y]; i < on.length; i += 2) {
      const to = [on[i], on[i + 1]];
      this.bolt({ x1: from[0], y1: from[1], x2: to[0], y2: to[1], life: 0.14, color: '#ffe27a' }, whose);
      from = to;
    }
    this.addLight(x, y, 260, 0.16, '#fff2b0');
    this.addFlash(x, y, 0, 'glint', '#fff2b0', 1.5, 0.12);
    this.sfxAt('tesla', x, y, 0.7);
  }

  // ---------------------------------------------------------------- beam guns

  /**
   * Railgun: a slug that goes through every zombie in a line, stopping at the first wall. `more`: not the first one of
   * this shot. `off`: who it bounces off.
   */
  private railShot(x: number, y: number, a: number, dmg: number, payload: boolean, more: boolean, bounces = this.stats.ricochet, off: number[] = []) {
    const len = this.rayWall(x, y, a, 1500);
    const x2 = x + Math.cos(a) * len;
    const y2 = y + Math.sin(a) * len;
    const bx = x - Math.cos(a) * 44;
    const by = y - Math.sin(a) * 44;
    const wide = 7 * (1 + this.through);
    const hits = this.zombies.filter((z) => !z.dead && !offLimits(z) && !off.includes(z.id) && segDist(z.x, z.y, bx, by, x2, y2) < z.r + wide);
    this.how = 'melt';
    hits.sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y));
    hits.forEach((z, i) => {
      const crit = Math.random() < this.stats.crit;
      this.damageZombie(z, dmg * Math.pow(0.92, i) * (crit ? this.stats.critMult : 1), a, crit, 260);
    });
    this.how = undefined;
    if (hits.length) this.struck(hits[0], hits[0].x, hits[0].y, dmg, payload);
    for (const b of this.barrels) if (!b.dead && b.fuse <= 0 && segDist(b.x, b.y, x, y, x2, y2) < 20) this.hurtBarrel(b, 999, b.x, b.y);
    // Friends draw one slug for every shot by themselves.
    this.slug(x, y, x2, y2, more ? this.myId : undefined);
    if (more && this.net === 'client') this.doings.push(['l', ...[x, y, x2, y2].map(Math.round)]);
    this.addLight(x2, y2, 200, 0.12, '#7ae8ff');
    this.zoomKick = Math.max(this.zoomKick, 0.02);
    this.sfx.play('railgun');
    if (hits.length >= 5) this.addText(x2, y2 - 20, `x${hits.length} PIERCE`, '#7ae8ff', 16);
    const last = hits[hits.length - 1];
    if (!last || bounces <= 0) return;
    this.bounceBoom(last.x, last.y, dmg);
    const hit = [...off, ...hits.map((z) => z.id)];
    const next = this.nearestZombie(last.x, last.y, 380, hit);
    if (next) this.railShot(last.x, last.y, Math.atan2(next.y - last.y, next.x - last.x), dmg * 0.6, false, true, bounces - 1, hit);
  }

  /** What it leaves in the air. `whose`: friends get to see it as well. */
  private slug(x: number, y: number, x2: number, y2: number, whose?: string) {
    this.beams.push({ x1: x, y1: y, x2, y2, life: 0.35, max: 0.35, color: '#7ae8ff', width: 9 });
    this.railFx(x, y, Math.atan2(y2 - y, x2 - x), Math.hypot(x2 - x, y2 - y));
    if (whose !== undefined) this.netEvent('sl', ...[x, y, x2, y2].map(Math.round), whose);
  }

  /** Railgun look: a corkscrew of light around the slug's path, a shock ring and a burst where it ends. */
  private railFx(x: number, y: number, a: number, len: number) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const step = this.liteZombies ? 18 : 9;
    for (let k = 0; k < len; k += step) {
      const w = Math.sin(k * 0.09) * 11;
      for (const sgn of [1, -1]) {
        const px = x + c * k - s * w * sgn;
        const py = y + s * k + c * w * sgn;
        this.particles.push({ x: px, y: py, vx: -s * w * sgn * 3 + rand(-15, 15), vy: c * w * sgn * 3 + rand(-15, 15), life: rand(0.3, 0.55), max: 0.55, size: rand(2, 3.2), grow: -3, color: sgn > 0 ? '#bff6ff' : '#5ad0ff', drag: 3, decal: false, glow: true });
      }
    }
    const x2 = x + c * len;
    const y2 = y + s * len;
    this.addFlash(x, y, a, 'energy', '#7ae8ff', 1.9, 0.12);
    this.addFlash(x2, y2, a + Math.PI, 'glint', '#bff6ff', 1.4, 0.18);
    this.rings.push({ x, y, r: 6, max: 46, life: 0.22, color: 'rgba(140,235,255,' });
    for (let i = 0; i < 8; i++) this.spark(x2, y2, a + Math.PI + rand(-1.2, 1.2), rand(200, 480), rand(0.12, 0.26), 2, '#bff6ff', 5);
    this.addLight(x, y, 260, 0.12, '#7ae8ff');
  }

  /**
   * What a beam meets, nearest first. It goes through `pierce` of them and ends at the next one, or before that at a
   * wall, a barrel or a riot shield.
   */
  private traceBeam(x: number, y: number, a: number, range: number, pierce: number) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    let len = this.rayWall(x, y, a, range);
    let met: { z: Zombie; at: number }[] = [];
    for (const z of this.zombies) {
      if (z.dead || offLimits(z)) continue;
      const t = (z.x - x) * c + (z.y - y) * s;
      // Reaches back to the shooter's body, so zombies in your face still get cut.
      if (t < -44 || t > len + z.r) continue;
      const off = Math.abs((z.y - y) * c - (z.x - x) * s);
      if (off > z.r + 5) continue;
      const at = Math.max(0, t - Math.sqrt(Math.max(0, (z.r + 5) ** 2 - off * off)));
      if (at < len) met.push({ z, at });
    }
    met.sort((p, q) => p.at - q.at);
    const guard = met.findIndex(({ z }) => z.def.kind === 'shield' && (z.guard ?? 1) > 0 && Math.cos(a - z.face) < -0.35);
    const last = Math.min(pierce, guard < 0 ? Infinity : guard);
    if (met.length > last) len = met[last].at;
    met = met.slice(0, last + 1);
    let barrel: Barrel | null = null;
    for (const b of this.barrels) {
      if (b.dead || b.fuse > 0) continue;
      const t = (b.x - x) * c + (b.y - y) * s;
      if (t < 0 || t > len) continue;
      if (Math.abs((b.y - y) * c - (b.x - x) * s) > 16) continue;
      len = t;
      barrel = b;
    }
    if (barrel) met = met.filter((m) => m.at < len);
    return { x2: x + c * len, y2: y + s * len, barrel, met: met.map((m) => m.z), shield: guard >= 0 && met.length > guard ? met[guard].z : null };
  }

  /** Plasma Cutter: one tick of the beam. Staying on the same zombie heats it up. `side`: a thin one next to it, from Multishot. */
  private plasmaBeam(x: number, y: number, a: number, dmg: number, range: number, payload: boolean, side = false) {
    const { x2, y2, barrel, met, shield } = this.traceBeam(x, y, a, range, this.stats.pierce);
    const [first] = met;
    const heat = side || (first && first.id === this.heat.id) ? this.heat.n : 0;
    this.beams.push({ x1: x, y1: y, x2, y2, life: 0.075, max: 0.075, color: '#ff5adc', width: side ? 2.2 : 4 + heat * 0.12, plasma: heat / 30 });
    // Molten sparks spraying off the cut, a hot spot where it bites and a flare at the emitter.
    const lite = this.liteZombies || side;
    for (let i = 0; i < (lite ? 1 : 2); i++) this.spark(x2, y2, a + Math.PI + rand(-1.3, 1.3), rand(150, 380), rand(0.1, 0.22), rand(1.3, 2.2), heat > 15 ? '#ffffff' : Math.random() < 0.5 ? '#ff9aee' : '#ffd0f4', 5);
    if (Math.random() < 0.5) this.addFlash(x2, y2, a + Math.PI, 'star', heat > 15 ? '#fff0ff' : '#ff5adc', (side ? 0.25 : 0.4) + Math.min(heat, 30) * 0.015, 0.06);
    if (!side) {
      if (Math.random() < 0.5) this.addFlash(x, y, a, 'energy', '#ff5adc', 0.5, 0.05);
      // Molten drops that stay on the floor, more of them the hotter the cut.
      if (first && Math.random() < (lite ? 0.1 : 0.2 + heat * 0.012)) this.spawnParticle(x2, y2, rand(-110, 110), rand(-110, 110), rand(0.25, 0.45), rand(2, 4), heat > 15 ? '#ff8ae8' : '#7a1a5a', 5, true, heat > 15);
      if (Math.random() < 0.3) this.addLight(x2, y2, 120, 0.08, '#ff5adc');
      this.sfx.play('plasma', 0.6);
    }
    if (barrel) this.hurtBarrel(barrel, dmg, x2, y2);
    if (!side && !first) this.heat = { id: -1, n: 0 };
    const burn = (z: Zombie, k: number) => {
      const crit = Math.random() < this.stats.crit;
      this.how = 'melt';
      this.damageZombie(z, dmg * (1 + heat / 20) * k * (crit ? this.stats.critMult : 1), a, crit, 30, !crit && (side || heat % 4 !== 0), 0);
      this.how = undefined;
    };
    met.forEach((z, i) => {
      if (z !== shield) return burn(z, Math.pow(0.85, i));
      // The riot shield soaks the beam (and glows for it).
      this.hitGuard(z, dmg);
      if (Math.random() < 0.4) this.sfx.play('clank', 0.4);
    });
    if (side || !first || first === shield) return;
    this.heat = { id: first.id, n: Math.min(30, heat + 1) };
    if (heat === 29) this.addText(first.x, first.y - first.r - 12, 'MELTDOWN', '#ffd0f4', 13);
    this.struck(first, first.x, first.y, dmg, payload);
    // Ricochet: it bends, from the last one on to the next.
    const cut = met.map((z) => z.id);
    let from = met[met.length - 1];
    for (let i = 0; i < this.stats.ricochet; i++) {
      const z = this.nearestZombie(from.x, from.y, 220, cut);
      if (!z) break;
      this.beams.push({ x1: from.x, y1: from.y, x2: z.x, y2: z.y, life: 0.075, max: 0.075, color: '#ff5adc', width: 2.6, plasma: heat / 30 });
      burn(z, 0.4);
      cut.push(z.id);
      from = z;
    }
    if (Math.random() < MANY) this.bounceBoom(from.x, from.y, dmg);
  }

  // ---------------------------------------------------------------- Hive Lab

  /** Lab consoles: stand on one to arm a laser sweep. The host runs them; everyone draws them. */
  private updateConsoles(dt: number) {
    if (!this.consoles.length) return;
    const host = this.net !== 'client';
    const span = (c: Console) => (c.axis === 'x' ? WORLD_W : WORLD_H);
    for (const c of this.consoles) {
      if (c.phase === 'sweep') {
        // Guests roll it along between snapshots too.
        c.pos += c.dir * ((span(c) - BORDER * 2) / SWEEP_TIME) * dt;
        if (Math.random() < dt * 40) {
          const o = rand(BORDER, (c.axis === 'x' ? WORLD_H : WORLD_W) - BORDER);
          this.spawnParticle(c.axis === 'x' ? c.pos : o, c.axis === 'x' ? o : c.pos, rand(-80, 80), rand(-80, 80), 0.25, 3, '#ff3a5a', 4, false, true);
        }
      }
      if (!host) continue;
      if (c.phase === 'idle') {
        if (c.cd > 0) c.cd -= dt;
        const on = this.power.out <= 0 && c.cd <= 0 && this.state === 'playing';
        const standing = on && this.targets().some((t) => !(t as Ally).down && Math.hypot(t.x - c.x, t.y - c.y) < CONSOLE_R);
        c.hold = standing ? c.hold + dt : Math.max(0, c.hold - dt * 2);
        if (c.hold >= 1) {
          c.hold = 0;
          c.phase = 'warn';
          c.t = 1.3;
          // The beam starts at the far side from the console and comes toward it.
          const far = c.axis === 'x' ? (c.x < WORLD_W / 2 ? WORLD_W - BORDER : BORDER) : c.y <= WORLD_H / 2 ? BORDER : WORLD_H - BORDER;
          c.pos = far;
          c.dir = far === BORDER ? 1 : -1;
          this.wsfx('alarm');
          if (!this.consoleWarned) {
            this.consoleWarned = true;
            this.showShout('LASER GRID! DASH THROUGH THE BEAM', '#ff3a5a', true);
          }
        }
      } else if (c.phase === 'warn') {
        c.t -= dt;
        if (c.t <= 0) {
          c.phase = 'sweep';
          c.hit = [];
          this.wsfx('laser');
        }
      } else if (c.phase === 'sweep') {
        const end = c.dir > 0 ? span(c) - BORDER : BORDER;
        if ((c.dir > 0 && c.pos >= end) || (c.dir < 0 && c.pos <= end)) {
          c.phase = 'idle';
          c.cd = CONSOLE_CD;
          continue;
        }
        const at = (o: { x: number; y: number }) => (c.axis === 'x' ? o.x : o.y);
        const away = c.axis === 'x' ? (c.dir > 0 ? 0 : Math.PI) : (c.dir * Math.PI) / 2;
        for (const z of this.zombies) {
          if (z.dead || offLimits(z) || z.latch || Math.abs(at(z) - c.pos) > 10 + z.r * 0.5) continue;
          if (isBoss(z)) {
            if (c.hit.includes(z)) continue;
            c.hit.push(z);
            this.as(this.whose(z), () => this.damageZombie(z, z.maxHp * 0.06, away, false, 0));
            continue;
          }
          this.cause = 'laser';
          this.as(this.whose(z), () => this.killZombie(z, away));
          this.cause = '';
        }
        for (const t of this.targets()) {
          if (c.hit.includes(t) || Math.abs(at(t) - c.pos) > 10 + PLAYER_R) continue;
          c.hit.push(t);
          this.hurtPlayer(30, null, t, undefined, 'laser');
        }
      }
    }
  }

  /** Lab power cuts: lamps die, consoles go offline, red emergency lights spin. */
  private updatePower(dt: number) {
    if (!this.map.powercut || this.net === 'client') {
      if (this.power.out > 0) this.power.out -= dt;
      return;
    }
    if (this.power.out > 0) {
      this.power.out -= dt;
      if (this.power.out <= 0) {
        this.power.t = rand(45, 65);
        this.wsfx('powerup');
        this.toast('💡 Power restored');
      }
      return;
    }
    this.power.t -= dt;
    if (this.power.t <= 0 && this.state === 'playing') this.cutPower(9);
  }

  private cutPower(secs: number) {
    this.power.out = secs;
    for (const c of this.consoles) c.hold = 0;
    this.wsfx('powerdown');
    this.showShout('POWER FAILURE!', '#ff3a3a', true);
  }

  /** Story mode: zombies chewing on the generator. */
  private hurtGen(amount: number) {
    const G = this.opS.gen;
    if (!G || amount <= 0) return;
    G.hp -= amount * 0.7 * this.mercy(); // armored casing
    G.hurt = 0.2;
    if (Math.random() < 0.5) this.spawnParticle(G.x + rand(-30, 30), G.y + rand(-20, 20), rand(-140, 140), rand(-200, -60), 0.35, 3, '#ffd23f', 4, false, true);
    if (G.hp < G.max * 0.3 && Math.random() < 0.05) this.showShout('THE GENERATOR IS FAILING!', '#ff5a4a', false, true);
  }

  private dirt(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      this.spawnParticle(x, y, Math.cos(a) * rand(60, 240), Math.sin(a) * rand(60, 240), rand(0.3, 0.6), rand(3, 7), i % 2 ? '#6a5236' : '#3a2c1e', 4, true, false);
    }
  }

  /** Tesla gun: an arc to the nearest zombie in front, chaining onward. */
  private teslaArc(x: number, y: number, angle: number, dmg: number, payload: boolean) {
    const { p } = this;
    let best: Zombie | null = null;
    let bd = 390;
    for (const z of this.zombies) {
      if (z.dead || offLimits(z)) continue;
      // Seen from your body: whoever is on top of you stands behind the muzzle.
      const d = Math.hypot(z.x - p.x, z.y - p.y);
      if (d > bd) continue;
      let da = Math.atan2(z.y - p.y, z.x - p.x) - angle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      if (Math.abs(da) > 0.55) continue;
      bd = d;
      best = z;
    }
    if (!best) {
      this.bolts.push({ x1: x, y1: y, x2: x + Math.cos(angle) * 130, y2: y + Math.sin(angle) * 130, life: 0.08, color: '#8ad8ff' });
      return;
    }
    const hit: number[] = [];
    let from = { x, y };
    let cur: Zombie | null = best;
    const jumps = 4 + this.stats.ricochet * 2 + Math.min(this.stats.pierce, 6);
    for (let i = 0; cur && i <= jumps; i++) {
      this.bolts.push({ x1: from.x, y1: from.y, x2: cur.x, y2: cur.y, life: 0.1, color: i ? '#b8ecff' : '#ffffff' });
      for (let k = 0; k < (this.liteZombies ? 1 : 3); k++) this.spark(cur.x, cur.y, rand(0, Math.PI * 2), rand(150, 340), rand(0.08, 0.16), 1.4, '#d8f4ff', 6);
      if (i === 0) this.addFlash(cur.x, cur.y, 0, 'glint', '#8ad8ff', 0.8, 0.1);
      hit.push(cur.id);
      const crit = Math.random() < this.stats.crit;
      from = { x: cur.x, y: cur.y };
      this.how = 'shock';
      this.damageZombie(cur, dmg * Math.pow(0.85, i) * (crit ? this.stats.critMult : 1), Math.atan2(cur.y - y, cur.x - x), crit, 60);
      this.how = undefined;
      if (i === 0) this.struck(cur, cur.x, cur.y, dmg, payload);
      cur = this.nearestZombie(from.x, from.y, 170, hit);
    }
    this.bounceBoom(from.x, from.y, dmg);
  }

  /** Frost Rounds: slows whoever you hit, and the ones right next to them. */
  private frostbite(z: Zombie, alone: boolean) {
    const cold = (o: Zombie) => {
      if (o.def.kind !== 'electric') o.slow = Math.max(o.slow, 1.5);
    };
    cold(z);
    if (!alone) for (const o of this.zombies) if (!o.dead && Math.abs(o.x - z.x) < FROST_R && Math.hypot(o.x - z.x, o.y - z.y) < FROST_R) cold(o);
  }

  /** Colder with every hit, and at ten it is a block of ice. `n`: how much this one counts. */
  private chill(z: Zombie, n = 1) {
    if (z.def.kind === 'electric' || z.frozenT > 0) return;
    if (z.def.kind === 'icer') return; // already made of ice
    if (isBoss(z)) {
      // Bosses only get slowed, never frozen solid.
      z.slow = Math.max(z.slow, 0.5);
      return;
    }
    z.slow = Math.max(z.slow, 1.5);
    z.chill += n;
    if (z.chill >= 10) {
      z.chill = 0;
      z.frozenT = n > 1 ? 1.2 : 1.8;
      for (let i = 0; i < 6; i++) this.spawnParticle(z.x, z.y, rand(-80, 80), rand(-80, 80), 0.3, 3, '#dff6ff', 5, false, true);
    }
  }

  /** Screamer: buffs every zombie around it. */
  /** Medic: patches up every hurt zombie nearby. Bosses only get a little. */
  private healPulse(z: Zombie) {
    const R = 210;
    const hurt = this.zombies.filter((o) => !o.dead && o.def.kind !== 'egg' && o.hp < o.maxHp * 0.95 && Math.hypot(o.x - z.x, o.y - z.y) < R);
    if (!hurt.length) {
      z.abilityCd = 0.6;
      return;
    }
    z.abilityCd = rand(3.2, 4);
    for (const o of hurt) {
      o.hp = Math.min(o.maxHp, o.hp + o.maxHp * (isBoss(o) ? 0.02 : 0.3));
      for (let i = 0; i < 3; i++) this.spawnParticle(o.x + rand(-o.r, o.r), o.y + rand(-o.r, o.r), 0, rand(-70, -30), 0.6, 4, '#5dff7a', 1, false, true);
    }
    this.ring({ x: z.x, y: z.y, r: 10, max: R, life: 0.5, color: 'rgba(93,255,122,' });
    this.addLight(z.x, z.y, 220, 0.35, '#5dff7a');
    this.wsfx('heal');
  }

  /** Chills a player: slower (by k) for t seconds. Dashing shrugs it off. */
  private chillPlayer(who: { x: number; y: number }, t: number, k: number) {
    if (who !== this.p) {
      const a = who as Ally;
      if (!a.down) this.netSend?.(a.id, { t: 'chill', d: t, k });
      return;
    }
    if (this.dashT > 0 || this.down) return;
    if (this.chillT <= 0) {
      this.chillK = k;
      this.addText(this.p.x, this.p.y - 28, 'CHILLED!', '#bfe8ff', 14);
    } else this.chillK = Math.min(this.chillK, k);
    this.chillT = Math.max(this.chillT, t);
    for (let i = 0; i < 6; i++) this.spawnParticle(this.p.x, this.p.y, rand(-90, 90), rand(-90, 90), 0.4, 3, '#dff6ff', 3, false, true);
  }

  /** Slippery footing: the map's ice sheets and the Titan's frozen boulder splashes. */
  private onIce(x: number, y: number) {
    for (const r of this.map.ice ?? []) if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) return true;
    for (const pd of this.puddles) if (pd.kind === 'ice' && (pd.x - x) ** 2 + (pd.y - y) ** 2 < pd.r * pd.r) return true;
    return false;
  }

  /** Blizzards: the Frozen Outpost runs its own cycle; the Titan can call one anywhere. The host runs the clock. */
  private updateBlizzard(dt: number) {
    const B = this.blizzard;
    if (this.net === 'client') return;
    if (!this.map.blizzard && B.phase === 'calm') return;
    B.t -= dt;
    // Kill the Titan and the storm it called dies down with it.
    if (!this.map.blizzard && B.t > 1 && !this.zombies.some((z) => z.titan)) B.t = 1;
    if (B.phase === 'calm' && B.t <= 0 && this.state === 'playing') {
      B.phase = 'warn';
      B.t = 3;
      B.dir = (Math.random() < 0.5 ? 0 : Math.PI) + rand(-0.35, 0.35);
      this.wsfx('wind', 0.4);
      this.showShout(this.blizzardWarned ? 'BLIZZARD!' : 'BLIZZARD: THE WIND WILL PUSH YOU', '#e8f4ff', true);
      this.blizzardWarned = true;
    } else if (B.phase === 'warn' && B.t <= 0) {
      B.phase = 'blow';
      B.t = 7;
      this.wsfx('wind');
    } else if (B.phase === 'blow' && B.t <= 0) {
      B.phase = 'calm';
      B.t = rand(24, 32);
    }
  }

  private startBlizzard(len: number) {
    const B = this.blizzard;
    if (B.phase !== 'blow') {
      B.dir = (Math.random() < 0.5 ? 0 : Math.PI) + rand(-0.35, 0.35);
      B.t = 0; // until now it counted the calm
    }
    B.phase = 'blow';
    B.t = Math.max(B.t, len);
    this.wsfx('wind');
  }

  /** Sticks a player in a web: half speed for a couple of seconds (dashing still works). */
  private webPlayer(who: { x: number; y: number }) {
    if (who === this.opS.gen) return;
    if (who !== this.p) {
      const a = who as Ally;
      if (!a.down) this.netSend?.(a.id, { t: 'web' });
      return;
    }
    if (this.dashT > 0 || this.down) return;
    if (this.webT <= 0) this.addText(this.p.x, this.p.y - 28, 'WEBBED!', '#e0e0ff', 14);
    this.webT = WEB_TIME;
    this.sfx.play('web');
  }

  private scream(z: Zombie) {
    z.abilityCd = rand(4.5, 6);
    const R = 300;
    this.ring({ x: z.x, y: z.y, r: 10, max: R, life: 0.6, color: 'rgba(255,90,120,' });
    this.ring({ x: z.x, y: z.y, r: 10, max: R * 0.6, life: 0.45, color: 'rgba(255,200,210,' });
    this.addLight(z.x, z.y, 220, 0.4, '#ff5a78');
    for (const o of this.zombies) {
      if (o === z || o.dead || isBoss(o) || o.def.kind === 'egg') continue;
      if (Math.hypot(o.x - z.x, o.y - z.y) < R) o.buff = 5;
    }
    this.wsfx('scream');
  }

  /** Necromancer: stands up the most recent corpses near it, or digs fresh ones out of the ground. */
  private raiseDead(z: Zombie) {
    z.abilityCd = rand(5, 6.5);
    const near = this.corpses.filter((c) => Math.hypot(c.x - z.x, c.y - z.y) < 420).slice(-4);
    const spots = near.length ? near : [0, 1].map(() => ({ x: z.x + rand(-90, 90), y: z.y + rand(-90, 90) }));
    this.corpses = this.corpses.filter((c) => !near.includes(c));
    for (const c of spots) {
      if (this.pointInWall(c.x, c.y)) continue;
      const r = this.spawnZombie('walker', c.x, c.y);
      r.flash = 0.3;
      for (let i = 0; i < 8; i++) this.spawnParticle(c.x, c.y, rand(-40, 40), rand(-120, -30), rand(0.4, 0.7), rand(3, 6), '#5dffb0', 2, false, true);
      // A beam from the necromancer to each raised corpse.
      for (let t = 0.1; t < 1; t += 0.12) this.spawnParticle(z.x + (c.x - z.x) * t, z.y + (c.y - z.y) * t, 0, 0, 0.35, 4, '#5dffb0', 1, false, true);
    }
    this.ring({ x: z.x, y: z.y, r: 0, max: 90, life: 0.45, color: 'rgba(93,255,176,' });
    this.addLight(z.x, z.y, 200, 0.4, '#5dffb0');
    this.wsfx('raise');
  }

  /** A boss's blow sends you flying: away from it, or past it when your back is against a wall. Nothing else gets you on the way. */
  private fling(z: Zombie) {
    const { p } = this;
    const away = Math.atan2(p.y - z.y, p.x - z.x);
    const open = (a: number) =>
      [45, 90, 135].every((d) => {
        const x = p.x + Math.cos(a) * d;
        const y = p.y + Math.sin(a) * d;
        return x > BORDER + PLAYER_R && x < WORLD_W - BORDER - PLAYER_R && y > BORDER + PLAYER_R && y < WORLD_H - BORDER - PLAYER_R && !this.pointInWall(x, y);
      });
    const a = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2, -2, 2.4, -2.4].map((turn) => away + turn).find(open) ?? away;
    this.flung = { x: Math.cos(a), y: Math.sin(a), t: FLING_T };
    this.invT = Math.max(this.invT, FLING_T + 0.2);
    // Patient Zero gives you a moment before it reels you back in.
    if (z.zero) z.zero.yank = Math.max(z.zero.yank, 3);
    this.sfx.play('slam');
  }

  /** The share of the damage that gets through: new players are let off a little (ROOKIE), and missions say for themselves. */
  private mercy(): number {
    if (this.op) return this.op.hurt * this.vest;
    if (this.rush) return RUSH_HURT;
    return this.flowRun && this.mode === 'endless' && !this.challenge ? (ROOKIE[meta.data.totals.runs] ?? 1) : 1;
  }

  /**
   * The share of its damage a boss does. Small ones (waves 5, 15, 25) hit softer than the real thing, and so does the
   * first big one of a run. Whatever they throw carries it along, or the ones who throw would be twice as deadly.
   */
  private softness(z: Zombie): number {
    return z.mini ? MINI_DMG : this.firstBoss && isBoss(z) ? FIRST_BOSS.ease[z.def.kind][1] : 1;
  }

  /** Hurts the local player, or (on the co-op host) tells a guest it got hurt. */
  private hurtPlayer(amount: number, from: { x: number; y: number } | null, who: { x: number; y: number } = this.p, knock?: { x: number; y: number }, cause = 'hazard') {
    // A hit by hand, or by something that was thrown.
    const z = from && 'def' in from ? (from as Zombie) : null;
    const by = z ? `${z.def.kind}${z.mini ? ' mini' : ''}` : cause;
    if (from) amount *= z ? this.softness(z) : ((from as Partial<Spit>).soft ?? 1);
    if (who === this.drop.survivor) {
      this.hurtSurvivor(amount, from);
      return;
    }
    if (who === this.opS.gen) {
      this.hurtGen(amount);
      return;
    }
    if (who !== this.p) {
      const a = who as Ally;
      if (a.down || absent(a) || amount <= 0) return;
      this.netSend?.(a.id, { t: 'hurt', a: Math.round(amount * 10) / 10, x: from ? Math.round(from.x) : null, y: from ? Math.round(from.y) : null, kx: knock ? Math.round(knock.x) : 0, ky: knock ? Math.round(knock.y) : 0, b: by });
      return;
    }
    if (this.dashT > 0 || this.invT > 0 || this.down || this.state !== 'playing' || amount <= 0) return;
    if (knock) {
      this.p.vx += knock.x;
      this.p.vy += knock.y;
    }
    const dmg = amount * (1 - this.armor) * this.mercy();
    this.p.hp -= dmg;
    this.lastHitBy = by;
    this.report.hitsTaken++;
    this.hitThisWave = true;
    this.hurtFlash = 0.25;
    if (from && (from.x !== this.p.x || from.y !== this.p.y)) {
      this.hitMarks.push({ a: Math.atan2(from.y - this.p.y, from.x - this.p.x), t: 0.7 });
      if (this.hitMarks.length > 4) this.hitMarks.shift();
    }
    // Knocks the view away from whatever hit you: a shove with a direction, not a rattle.
    if (from && settings.shake) this.rig.push(Math.atan2(from.y - this.p.y, from.x - this.p.x), clamp((dmg / this.stats.maxHp) * 45, 2.5, 8));
    this.sfx.play('hurt');
    // One running total above your head instead of a pile of numbers on top of you.
    const tally = this.texts.find((t) => t.hurt !== undefined && t.life > 0);
    if (tally) {
      tally.hurt! += dmg;
      tally.text = `-${Math.round(tally.hurt!)}`;
      tally.x = this.p.x;
      tally.y = this.p.y - 50;
      tally.life = 0.6;
    } else {
      this.addText(this.p.x, this.p.y - 50, `-${Math.round(dmg)}`, '#ff5a4e', 16);
      this.texts[this.texts.length - 1].hurt = dmg;
    }
    for (let i = 0; i < 6; i++) this.spawnBlood(this.p.x, this.p.y, rand(0, Math.PI * 2), '#b0201a');
    this.haptics.play(dmg >= this.stats.maxHp * 0.15 ? 'hurtBad' : 'hurt');
    if (from) {
      const a = Math.atan2(this.p.y - from.y, this.p.x - from.x);
      this.p.vx += Math.cos(a) * 160;
      this.p.vy += Math.sin(a) * 160;
    }
    if (this.stats.nova > 0 && this.novaCd <= 0) {
      this.novaCd = 3;
      const radius = 130 + 40 * this.stats.nova;
      this.ownRing({ x: this.p.x, y: this.p.y, r: 0, max: radius, life: 0.4, color: 'rgba(120,200,255,' });
      this.addLight(this.p.x, this.p.y, radius * 1.5, 0.3, '#78c8ff');
      for (const z of this.zombies) {
        const d = Math.hypot(z.x - this.p.x, z.y - this.p.y);
        if (d < radius + z.r) {
          const a = Math.atan2(z.y - this.p.y, z.x - this.p.x);
          this.damageZombie(z, 35 * this.stats.nova * this.ownPower, a, false, 900);
        }
      }
    }
    if (this.p.hp <= 0) this.gameOver();
  }

  /** Seconds until the next "you're standing in poison" tick, and the damage since the last one. */
  private poolT = 0;
  /** How long you've stood in poison; it only hurts from POOL_GRACE on, and runs down at the same speed outside. */
  private poolGrace = 0;
  private poolDmg = 0;

  /** Standing in poison used to drain you in silence. Now it hisses, buzzes and counts up over your head. */
  private poolHurt(dmg: number, dt: number) {
    if (this.poolT <= 0) this.poolDmg = 0;
    this.poolDmg += dmg;
    const before = Math.ceil(this.poolT / 0.35);
    this.poolT += dt;
    if (Math.ceil(this.poolT / 0.35) === before) return;
    this.sfx.play('sizzle');
    this.haptics.play('burn');
    const text = `-${Math.max(1, Math.round(this.poolDmg))}`;
    const tally = this.texts.find((t) => t.pool && t.life > 0);
    if (tally) {
      tally.text = text;
      tally.x = this.p.x;
      tally.y = this.p.y - 50;
      tally.life = 0.6;
    } else {
      this.addText(this.p.x, this.p.y - 50, text, `rgb(${DANGER.poison})`, 16);
      this.texts[this.texts.length - 1].pool = true;
    }
  }

  /** Blast Dash / Thunder Dash: a shockwave where you dash from. */
  private dashBlast() {
    const p = this.p;
    const thunder = this.stats.dashNova >= 2;
    const radius = thunder ? 190 : 120;
    const dmg = (thunder ? 60 + 20 * this.stats.nova : 30) * this.ownPower;
    this.ownRing({ x: p.x, y: p.y, r: 0, max: radius, life: 0.35, color: thunder ? 'rgba(255,240,120,' : 'rgba(120,200,255,' });
    this.addLight(p.x, p.y, radius * 1.4, 0.25, thunder ? '#fff07a' : '#78c8ff');
    for (const z of this.zombies) {
      if (z.dead) continue;
      const d = Math.hypot(z.x - p.x, z.y - p.y);
      if (d < radius + z.r) this.damageZombie(z, dmg, Math.atan2(z.y - p.y, z.x - p.x), false, thunder ? 700 : 450);
    }
  }

  private gameOver() {
    if (this.awaitingRevive || this.state !== 'playing') return;
    if (this.reviveLeft > 0) {
      // Second Wind: get back up and blast everything nearby away.
      this.reviveLeft--;
      this.standUp('SECOND WIND');
      return;
    }
    if (!this.net && this.mode !== 'hardcore' && !this.reviveOffered && this.hooks.onReviveOffer) {
      // One more chance per run: freeze the moment of death and let the player choose.
      this.reviveOffered = true;
      this.awaitingRevive = true;
      this.p.hp = 0;
      this.state = 'paused';
      this.flare('#a00000', 0.4);
      this.input.reset();
      this.hooks.onReviveOffer();
      return;
    }
    if (this.net && (this.net === 'client' || !this.helpless)) {
      // Co-op: go down and wait for a teammate. The host calls it when the whole squad is down.
      this.p.hp = 0;
      this.down = true;
      this.reviveProg = 0;
      this.hurtFlash = 0;
      this.flare('#a00000', 0.4);
      for (let i = 0; i < 20; i++) this.spawnBlood(this.p.x, this.p.y, rand(0, Math.PI * 2), '#a0201a', 1.3);
      this.showBanner("YOU'RE DOWN", 'A TEAMMATE CAN REVIVE YOU', '#ff5a4a');
      this.sfx.play('hurt');
      this.haptics.play('down');
      if (this.net === 'host') this.netEvent('down', this.myId);
      return;
    }
    this.endRun();
  }

  private standUp(title: string) {
    this.report.revives++;
    this.p.hp = this.stats.maxHp * 0.5;
    this.slowT = 1.2;
    this.invT = Math.max(this.invT, 1.5);
    this.flare('#ffffff', 0.6, this.p);
    this.showBanner(title, 'GET BACK UP', '#5dff7a');
    this.explode(this.p.x, this.p.y, 300 * this.stats.damage, 280, 0);
    this.sfx.play('power');
  }

  /** Back into the fight from the revive offer. */
  reviveNow() {
    if (!this.awaitingRevive) return;
    this.awaitingRevive = false;
    // Starting this wave over, after a crash, does not bring the offer back.
    if (this.waveSave) this.waveSave.reviveOffered = true;
    this.resume();
    this.input.reset();
    this.standUp('REVIVED');
  }

  /** The run is over for good: everyone down, or solo death. */
  endRun() {
    this.awaitingRevive = false;
    if (this.state === 'over') return;
    if (this.net === 'host') this.netSend?.(null, { t: 'over' });
    this.p.hp = 0;
    this.down = false;
    this.won = false;
    this.state = 'over';
    this.flare('#a00000', 0.5);
    for (let i = 0; i < 40; i++) this.spawnBlood(this.p.x, this.p.y, rand(0, Math.PI * 2), '#a0201a', 1.5);
    this.input.reset();
    this.returnBorrowed();
    // Died before the chopper: half the haul stays behind.
    this.forfeitHaul();
    this.hooks.onGameOver(this.summary());
  }

  /** Snapshot of the run so far, for the game-over screen, missions and the share card. */
  summary(): RunSummary {
    this.report.wave = this.wave;
    this.report.kills = this.kills;
    this.report.bestCombo = this.bestCombo;
    this.report.time = this.runTime;
    const perks: string[] = [];
    for (const perk of PERKS) for (let i = 0; i < (this.perkCounts.get(perk.id) ?? 0); i++) perks.push(perk.icon);
    return { wave: this.wave, kills: this.kills, cash: Math.round(this.earned), time: this.runTime, bestCombo: this.bestCombo, report: { ...this.report }, perks, weapons: this.weapons.map((w) => w.def.name) };
  }

  private gainBrains(n: number, x?: number, y?: number) {
    this.report.brains += n;
    this.brainsPulse = 0.25;
    if (x !== undefined && y !== undefined) this.addText(x, y, `+${n} 🧠`, '#ff8ad8', 15);
  }

  private updateBullets(dt: number) {
    const out: Bullet[] = [];
    for (const b of this.bullets) {
      if (b.kind === 'flame' || b.kind === 'frost') {
        const k = Math.exp(-dt * 2.5);
        b.vx *= k;
        b.vy *= k;
      }
      if (b.boomerang) {
        if (!b.back && b.life <= dt) this.turnBack(b);
        if (b.back && !b.ghost) {
          // Homes back to your hand; caught when it reaches you.
          const dx = this.p.x - b.x;
          const dy = this.p.y - b.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 26) {
            this.sfx.play('catch', 0.5);
            continue;
          }
          const sp = Math.min(980, Math.hypot(b.vx, b.vy) + 1600 * dt);
          const k = 1 - Math.exp(-dt * 10);
          b.vx += ((dx / d) * sp - b.vx) * k;
          b.vy += ((dy / d) * sp - b.vy) * k;
        }
      }
      if (b.homing) {
        const t = this.nearestZombie(b.x, b.y, 520);
        if (t) {
          const want = Math.atan2(t.y - b.y, t.x - b.x);
          const cur = Math.atan2(b.vy, b.vx);
          let da = want - cur;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          const turn = clamp(da, -7 * dt, 7 * dt);
          const sp = Math.hypot(b.vx, b.vy);
          b.vx = Math.cos(cur + turn) * sp;
          b.vy = Math.sin(cur + turn) * sp;
        }
      }
      if (b.kind === 'rocket') {
        this.spawnParticle(b.x, b.y, rand(-30, 30), rand(-30, 30), rand(0.6, 0.9), b.homing ? 4 : 6, b.homing ? 'rgba(190,180,170,0.28)' : 'rgba(170,170,170,0.32)', 2, false, false, b.homing ? 12 : 22);
        if (Math.random() < 0.7) this.spark(b.x, b.y, Math.atan2(b.vy, b.vx) + Math.PI + rand(-0.4, 0.4), rand(120, 260), rand(0.08, 0.16), 2, Math.random() < 0.5 ? '#ffe08a' : '#ff8a3a', 6, 0.03);
      }
      this.trailFx(b);
      const { x, y } = b.from ?? b;
      const flown = b.late ?? dt;
      b.from = b.late = undefined;
      b.x += b.vx * flown;
      b.y += b.vy * flown;
      b.life -= flown;
      // Shots end a little past the edge of the screen: kills happen where you can see them, and the
      // horde always makes it into view.
      if (!b.ghost && !b.boomerang && !b.homing && !this.onScreen(b.x, b.y, 24)) b.life = 0;
      if (b.life <= 0) {
        if (b.kind === 'rocket' && !b.ghost) this.goOff(b.x, b.y, b.dmg, b.blast ?? 115, b);
        if (b.goo) this.addGoo(b.x, b.y, b.dmg, b.ghost, b.blast);
        continue;
      }
      // Glaives fly home through walls, everything else gets as far as the first one.
      const free = b.back ? 1 : freeWay(this.map.walls, x, y, b.x, b.y);
      if (free < 1) {
        const k = Math.max(0, free - 2 / Math.hypot(b.x - x, b.y - y));
        b.x = x + (b.x - x) * k;
        b.y = y + (b.y - y) * k;
      }
      const met = this.as(b.by, () => (b.ghost ? this.ghostHits(b, x, y) : this.shotHits(b, x, y)));
      if (met === 'gone' || (met === 'on' && free < 1 && !this.meetsWall(b))) continue;
      out.push(b);
    }
    this.bullets = out;
  }

  /** A shot has come to a wall. True if it flies on from there. */
  private meetsWall(b: Bullet) {
    if (b.boomerang) {
      // Glaives bounce straight back.
      this.turnBack(b);
      if (!b.ghost) this.sfx.play('clank', 0.4);
      return true;
    }
    if (b.bounce) {
      // Saw disc: bounce off the wall instead of breaking.
      b.bounce--;
      if (this.pointInWall(b.x, b.y + Math.sign(b.vy) * 4)) b.vy = -b.vy;
      else b.vx = -b.vx;
      b.hits = [];
      for (let i = 0; i < 6; i++) this.spark(b.x, b.y, rand(0, Math.PI * 2), rand(200, 420), rand(0.1, 0.2), 1.8, '#fff2b0', 6);
      this.addFlash(b.x, b.y, 0, 'glint', '#fff2b0', 0.7, 0.07);
      if (!b.ghost) this.sfx.play('clank', 0.5);
      return true;
    }
    if (b.kind === 'rocket' && !b.ghost) this.goOff(b.x, b.y, b.dmg, b.blast ?? 115, b);
    const v = Math.hypot(b.vx, b.vy) || 1;
    if (b.goo) this.addGoo(b.x - (b.vx / v) * 14, b.y - (b.vy / v) * 14, b.dmg, b.ghost, b.blast);
    else if (b.charm) this.addFlash(b.x, b.y, 0, 'energy', '#c77dff', 0.5, 0.08);
    else if (b.kind === 'bullet') this.wallFx(b.x, b.y, b.vx, b.vy, b.fx);
    return false;
  }

  /** A teammate's shot: stops on the first zombie, their game does the damage. */
  private ghostHits(b: Bullet, x: number, y: number): 'gone' | 'on' {
    if (b.kind === 'flame' || b.kind === 'frost' || b.boomerang) return 'on';
    const hit = this.zombies.find((z) => !z.dead && !offLimits(z) && touches(z, z.r + 4, x, y, b.x, b.y) <= 1);
    if (!hit) return 'on';
    if (b.goo) this.addGoo(b.x, b.y, 0, true);
    else if (b.kind === 'bullet') this.hitFx(b.x, b.y, Math.atan2(b.vy, b.vx), b.fx, false, bloodOf(hit.def.kind));
    return 'gone';
  }

  /**
   * Everything a shot meets on its way from (x, y) to where it is now, nearest first. The whole way counts: a fast one
   * used to jump over small zombies, and nobody could hit the one who stood right on top of you, behind the muzzle.
   */
  private shotHits(b: Bullet, x: number, y: number): 'gone' | 'on' | 'turned' {
    const ex = b.x;
    const ey = b.y;
    const spray = b.kind === 'flame' || b.kind === 'frost';
    const a = Math.atan2(b.vy, b.vx);
    // Bullets and rockets stop at the first barrel, flames wash over all of them.
    let barrel: Barrel | null = null;
    let end = Infinity;
    for (const br of this.barrels) {
      if (br.dead || br.fuse > 0 || b.kind === 'frost') continue;
      const t = touches(br, br.big ? 22 : 16, x, y, ex, ey);
      if (t >= end) continue;
      if (b.kind === 'flame') this.hurtBarrel(br, 3, b.x, b.y);
      else [barrel, end] = [br, t];
    }
    for (;;) {
      let z: Zombie | null = null;
      let at = end;
      for (const o of this.zombies) {
        if (o.dead || o.latch || b.hits.includes(o.id) || offLimits(o)) continue;
        const t = touches(o, o.r + (spray ? 10 : 4), x, y, ex, ey);
        if (t < at) [z, at] = [o, t];
      }
      if (!z) break;
      b.x = at ? x + (ex - x) * at : z.x;
      b.y = at ? y + (ey - y) * at : z.y;
      if (b.kind === 'rocket') {
        // Whoever it hits head on gets the warhead as well as the blast.
        if (!b.homing) {
          this.how = 'blast';
          this.damageZombie(z, b.dmg * WARHEAD, a, !!b.crit, 300);
          this.how = undefined;
        }
        this.goOff(b.x, b.y, b.dmg, b.blast ?? 115, b);
        return 'gone';
      }
      b.hits.push(z.id);
      const crit = Math.random() < this.stats.crit;
      const dmg = b.dmg * (crit ? this.stats.critMult : 1);
      if (b.charm) {
        if (this.net !== 'client') this.addPsi(z);
        this.damageZombie(z, dmg * (isBoss(z) ? MIND_BURN : 1), a, crit, 30, false, 16);
        for (let i = 0; i < 6; i++) this.spark(b.x, b.y, rand(0, Math.PI * 2), rand(120, 260), rand(0.18, 0.3), 2, '#e0b0ff', 5, 0.02);
        this.addFlash(b.x, b.y, 0, 'energy', '#c77dff', 0.8, 0.12);
        this.rings.push({ x: b.x, y: b.y, r: 6, max: 34, life: 0.25, color: 'rgba(200,130,255,' });
      } else if (b.goo) {
        this.how = 'acid';
        this.damageZombie(z, dmg, a, crit, 60);
        this.how = undefined;
        this.addGoo(b.x, b.y, dmg, false, b.blast);
        // What flies on is smaller.
        b.dmg *= 0.45;
      } else if (z.def.kind === 'shield' && (z.guard ?? 1) > 0 && b.kind === 'bullet' && Math.cos(a - z.face) < -0.35) {
        // Bullet hit the riot shield: sparks, a clank, and it stops dead. Enough of them and the shield breaks,
        // so a thumb player who can't flank isn't stuck in a 4-minute stalemate.
        this.hitGuard(z, b.dmg);
        this.wallFx(b.x, b.y, b.vx, b.vy, b.fx);
        z.kx -= Math.cos(z.face) * 10;
        z.ky -= Math.sin(z.face) * 10;
        this.sfx.play('clank');
        if (Math.random() < 0.08) this.addText(z.x, z.y - z.r - 6, 'BLOCKED', '#c9d1d8', 11);
        return 'gone';
      } else if (b.kind === 'frost') {
        if (this.net !== 'client') this.chill(z);
        this.damageZombie(z, dmg, a, crit, 10, true, 8);
      } else if (b.kind === 'flame') {
        if (this.net !== 'client') z.burn = 2.5;
        this.damageZombie(z, dmg, a, crit, 20, true, 4);
      } else {
        this.how = fxFor(b.fx).death;
        this.damageZombie(z, dmg, a, crit, b.harpoon ? 620 : b.boomerang ? 70 : 140);
        this.how = undefined;
        this.hitFx(b.x, b.y, a, b.fx, crit, bloodOf(z.def.kind));
      }
      // Flames wash over a whole row: only the first of them can set off a blast.
      if (b.canExplode && (!spray || b.hits.length === 1)) this.struck(z, b.x, b.y, b.dmg, b.payload);
      b.payload = false;
      const on = b.pierce-- > 0;
      // A shot that can bounce doesn't fly off into the dark: with nobody left in its way, it turns right here.
      if (on && (b.ricochet <= 0 || b.back || this.inItsWay(b))) continue;
      if (b.ricochet > 0 && !b.back && this.bounceOn(b, spray)) return 'turned';
      if (!on) return 'gone';
    }
    const k = barrel ? end : 1;
    b.x = x + (ex - x) * k;
    b.y = y + (ey - y) * k;
    if (!barrel) return 'on';
    if (b.kind === 'rocket') this.goOff(b.x, b.y, b.dmg, b.blast ?? 115, b);
    else this.hurtBarrel(barrel, b.dmg, b.x, b.y);
    return 'gone';
  }

  private hurtBarrel(b: Barrel, dmg: number, x: number, y: number) {
    b.hp -= dmg;
    if (this.net === 'client') this.netSend?.(null, { t: 'bar', i: this.barrels.indexOf(b), d: Math.round(dmg) });
    this.spawnParticle(x, y, rand(-80, 80), rand(-80, 80), 0.15, 2, '#ffd27a', 6, false, true);
    if (b.hp <= 0) this.setOff(b, 0.05);
  }

  private setOff(b: Barrel, fuse: number) {
    b.fuse = fuse;
    b.by = this.killer;
  }

  /** What a shot leaves behind as it flies: embers, frost glints, acid drips, saw sparks, psychic swirls. */
  private trailFx(b: Bullet) {
    const lite = this.liteZombies;
    const r = Math.random();
    if (b.kind === 'flame') {
      const t = 1 - b.life / b.max;
      if (r < (lite ? 0.05 : 0.14)) this.spark(b.x + rand(-6, 6), b.y + rand(-6, 6), rand(0, Math.PI * 2), rand(30, 110), rand(0.35, 0.7), rand(1.2, 2.2), Math.random() < 0.5 ? '#ffd27a' : '#ff8a2b', 2, 0.05);
      if (t > 0.6 && r > (lite ? 0.97 : 0.9)) this.spawnParticle(b.x, b.y, b.vx * 0.2, b.vy * 0.2 - 20, rand(0.6, 1), 8, 'rgba(60,50,45,0.3)', 2, false, false, 30);
    } else if (b.kind === 'frost') {
      if (r < (lite ? 0.04 : 0.12)) this.addFlash(b.x + rand(-10, 10), b.y + rand(-10, 10), Math.random() * 6, 'glint', '#bfefff', rand(0.25, 0.45), rand(0.15, 0.3));
      if (!lite && r > 0.93) this.spawnParticle(b.x, b.y, b.vx * 0.2, b.vy * 0.2, rand(0.5, 0.8), 8, 'rgba(200,235,255,0.18)', 2, false, false, 30);
    } else if (b.bounce !== undefined) {
      if (r < (lite ? 0.2 : 0.5)) this.spark(b.x, b.y, Math.atan2(b.vy, b.vx) + Math.PI + rand(-0.7, 0.7), rand(120, 280), rand(0.08, 0.16), 1.5, '#fff2b0', 6);
    } else if (b.goo) {
      if (r < (lite ? 0.15 : 0.4)) this.spawnParticle(b.x + rand(-3, 3), b.y + rand(-3, 3), b.vx * 0.05, b.vy * 0.05, rand(0.15, 0.3), rand(2, 3.5), '#7adf2a', 6, true, false, 0, true);
      if (!lite && r > 0.6) this.particles.push({ x: b.x, y: b.y, vx: rand(-20, 20), vy: rand(-20, 20), life: 0.25, max: 0.25, size: 3, grow: -6, color: '#b6ff5a', drag: 3, decal: false, glow: true });
    } else if (b.charm) {
      if (!lite || r < 0.5) {
        // Two motes spiralling around the orb.
        const a = Math.atan2(b.vy, b.vx);
        const w = Math.sin(this.clock * 34 + b.max * 50) * 9;
        for (const sgn of [1, -1]) this.particles.push({ x: b.x - Math.sin(a) * w * sgn, y: b.y + Math.cos(a) * w * sgn, vx: 0, vy: 0, life: 0.28, max: 0.28, size: 3, grow: -8, color: sgn > 0 ? '#e0b0ff' : '#8a4aff', drag: 0, decal: false, glow: true });
      }
    } else if (b.fx === 'crossbow' || b.fx === 'sniper') {
      if (!lite && r < 0.5) this.particles.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.18, max: 0.18, size: 2, grow: -6, color: b.fx === 'crossbow' ? '#e8ffc0' : '#ffffff', drag: 0, decal: false, glow: true });
    }
  }

  /** A glaive at the end of its throw: turn around and cut through everything again. */
  private turnBack(b: Bullet) {
    b.back = true;
    b.hits = [];
    if (b.ghost) {
      b.vx = -b.vx;
      b.vy = -b.vy;
      b.life = b.max;
    } else b.life = 2.5;
  }

  private updateGrenades(dt: number) {
    const keep: Grenade[] = [];
    for (const g of this.grenades) {
      g.fuse -= dt;
      g.vz -= 900 * dt;
      g.z += g.vz * dt;
      if (g.z <= 0) {
        g.z = 0;
        g.vz = Math.abs(g.vz) * 0.4;
        g.vx *= 0.6;
        g.vy *= 0.6;
      }
      const { x, y } = g.from ?? g;
      const ox = g.x;
      const oy = g.y;
      g.from = undefined;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      let boom = g.fuse <= 0;
      if (this.pointInWall(g.x, g.y)) {
        g.x = ox;
        g.y = oy;
        g.vx *= -0.5;
        g.vy *= -0.5;
        if (g.impact) boom = true;
      }
      if (g.impact && !boom) {
        let at = Infinity;
        for (const z of this.zombies) if (!z.dead && !offLimits(z)) at = Math.min(at, Math.hypot(z.x - g.x, z.y - g.y) < z.r + 6 ? 1 : at, touches(z, z.r + 6, x, y, g.x, g.y));
        if (at <= 1) {
          boom = true;
          g.x = x + (g.x - x) * at;
          g.y = y + (g.y - y) * at;
        }
      }
      if (boom) {
        if (g.remote) continue;
        if (g.vortex) {
          this.vortexes.push({ x: g.x, y: g.y, t: HOLE_T, max: HOLE_T, dmg: g.dmg ?? 170, tick: 0, shell: g });
          if (this.net === 'client') this.doings.push(['v', Math.round(g.x), Math.round(g.y)]);
          this.sfx.play('vortex');
          continue;
        }
        this.nadeBlast = true;
        // Only a grenade you threw yourself can hurt you: auto-fire picks when launchers shoot.
        if (g.impact || g.bomblet) this.goOff(g.x, g.y, g.dmg ?? 0, g.radius ?? 135, g, keep);
        else this.explode(g.x, g.y, g.dmg ?? 170 * this.stats.damage, g.radius ?? 135, 18);
        this.nadeBlast = false;
        if (g.cluster) {
          // Six bomblets scatter and go off a moment later, or twice as many.
          const n = g.twice ? 12 : 6;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + rand(-0.3, 0.3);
            const sp = rand(170, 300);
            this.toss({ x: g.x, y: g.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, z: 6, vz: rand(180, 260), fuse: rand(0.35, 0.6), dmg: (g.dmg ?? 85) * 0.45, radius: 72 * ((g.radius ?? 95) / 95), bomblet: true }, keep);
          }
          this.sfx.play('cluster', 0.6);
        }
        continue;
      }
      keep.push(g);
    }
    this.grenades = keep;
  }

  private updateHazards(dt: number) {
    const p = this.p;
    const client = this.net === 'client';
    // Acid spit (guests only see it fly: the host decides who it hits)
    const spits: Spit[] = [];
    const ts = client ? [] : this.targets();
    for (const s of this.spits) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      this.shotTrail(s);
      const hit = ts.find((t) => Math.hypot(s.x - t.x, s.y - t.y) < PLAYER_R + 8);
      if (hit) {
        this.shotBreaks(s);
        const share = s.volley?.includes(hit) ? VOLLEY_REST : 1;
        s.volley?.push(hit);
        if (s.web) {
          this.hurtPlayer(4 * (1 + 0.04 * this.grade), null, hit, undefined, 'web');
          this.webPlayer(hit);
          continue;
        }
        if (s.shard) {
          this.hurtPlayer(7 * (1 + 0.04 * this.grade), s, hit, undefined, 'shard');
          this.chillPlayer(hit, 1.2, 0.6);
          continue;
        }
        this.hurtPlayer(10 * share * (1 + 0.04 * this.grade), s, hit, undefined, 'spit');
        if (!s.soul) this.puddles.push({ x: s.x, y: s.y, r: 34, life: 2.5, max: 2.5, kind: 'acid' });
        continue;
      }
      if (s.life <= 0 || this.pointInWall(s.x, s.y)) {
        this.shotBreaks(s);
        if (!client && !s.soul && !s.web && !s.shard) {
          this.puddles.push({ x: s.x, y: s.y, r: 40, life: 3.5, max: 3.5, kind: 'acid' });
          this.wsfx('splat', 0.4);
        }
        continue;
      }
      spits.push(s);
    }
    this.spits = spits;
    // Puddles hurt over time (each player checks their own feet)
    let dps = 0;
    this.puddles = this.puddles.filter((pd) => {
      pd.life -= dt;
      // Ice sheets only make you slide (see onIce); they used to fall through to 12 damage a second.
      if (pd.kind !== 'ice' && Math.hypot(pd.x - p.x, pd.y - p.y) < pd.r + PLAYER_R * 0.5) dps = Math.max(dps, pd.kind === 'acid' ? 14 : pd.kind === 'sludge' ? 11 + 0.25 * this.grade : 12);
      return pd.life > 0;
    });
    const inPool = dps > 0 && this.dashT <= 0 && this.invT <= 0 && !this.down;
    // Brushing through a pool, or one landing under your feet, only hisses. Staying in it burns.
    if (inPool && this.poolGrace <= 0) this.sfx.play('sizzle');
    this.poolGrace = inPool ? Math.min(POOL_GRACE, this.poolGrace + dt) : Math.max(0, this.poolGrace - dt);
    if (inPool && this.poolGrace >= POOL_GRACE) {
      const burn = dps * dt * (1 - this.armor);
      // It wears you down to a sliver, but the last hit is always somebody's: nobody wants to lose to the floor.
      p.hp = Math.max(Math.min(p.hp, 1), p.hp - burn * this.mercy());
      this.hurtFlash = Math.max(this.hurtFlash, 0.12);
      this.poolHurt(burn, dt);
    } else this.poolT = 0;
    this.updateGoo(dt);
    this.updateVortexes(dt);
    this.updateNovas(dt, client);
    if (client) {
      for (const m of this.mortars) m.t -= dt;
      this.mortars = this.mortars.filter((m) => m.t > 0);
      return;
    }
    this.updateMortars(dt);
    this.updateShards(dt);
    // Barrels with a lit fuse go off (this is how chain reactions ripple).
    for (const b of this.barrels) {
      if (b.dead || b.fuse <= 0) continue;
      b.fuse -= dt;
      if (b.fuse <= 0) {
        b.dead = true;
        if (b.big) {
          // Fuel pump: a fireball that clears the whole forecourt.
          this.as(b.by, () => this.explode(b.x, b.y, 450 * this.killerBoons.power, 230, 30, true));
          this.flare('#ffb050', 0.35, b);
          this.slowT = Math.max(this.slowT, 0.4);
        } else this.as(b.by, () => this.explode(b.x, b.y, 240 * this.killerBoons.power, 150, 20, true));
      }
    }
  }

  /** Acid Cannon pools: tick damage on every zombie standing in them. */
  private updateGoo(dt: number) {
    this.goos = this.goos.filter((g) => {
      g.life -= dt;
      if (Math.random() < dt * 8) this.spawnParticle(g.x + rand(-g.r, g.r) * 0.6, g.y + rand(-g.r, g.r) * 0.6, 0, rand(-40, -10), 0.4, 3, '#9aff3a', 1, false, true);
      if (g.ghost) return g.life > 0;
      g.tick -= dt;
      if (g.tick <= 0) {
        g.tick = 0.25;
        for (const z of this.zombies) {
          if (z.dead || Math.hypot(z.x - g.x, z.y - g.y) > g.r + z.r * 0.5) continue;
          this.how = 'acid';
          this.damageZombie(z, g.dps * 0.25, rand(0, Math.PI * 2), false, 0, true);
          this.how = undefined;
        }
      }
      return g.life > 0;
    });
  }

  private addGoo(x: number, y: number, dmg: number, ghost = false, r = 46) {
    if (this.pointInWall(x, y)) return;
    if (this.goos.length > 40) this.goos.shift();
    this.goos.push({ x, y, r, life: 2.6, max: 2.6, dps: dmg * 0.9, tick: 0.1, ghost });
    for (let i = 0; i < 6; i++) this.spawnParticle(x, y, rand(-140, 140), rand(-140, 140), 0.3, rand(3, 5), '#b6ff5a', 5, false, true);
    if (!ghost) this.sfx.play('splat', 0.35);
  }

  /** Singularity black holes: pull everything in, chew on it, then pop. */
  private updateVortexes(dt: number) {
    const keep: Vortex[] = [];
    for (const v of this.vortexes) {
      v.t -= dt;
      for (let i = 0; i < 3; i++) {
        const a = rand(0, Math.PI * 2);
        const r = rand(80, VORTEX_R);
        this.spawnParticle(v.x + Math.cos(a) * r, v.y + Math.sin(a) * r, -Math.cos(a) * r * 2.4 + Math.cos(a + 1.57) * 120, -Math.sin(a) * r * 2.4 + Math.sin(a + 1.57) * 120, 0.35, rand(2, 4), i ? '#c08aff' : '#ffffff', 1, false, true);
      }
      this.addLight(v.x, v.y, 200, 0.05, '#a060ff');
      if (v.remote) {
        if (v.t > 0) keep.push(v);
        continue;
      }
      v.tick -= dt;
      if (v.tick <= 0) {
        v.tick = 0.1;
        for (const z of this.zombies) {
          if (z.dead) continue;
          const d = Math.hypot(z.x - v.x, z.y - v.y);
          if (d > VORTEX_R * ((v.shell?.radius ?? 150) / 150) + z.r || d < 8) continue;
          this.how = 'void';
          this.damageZombie(z, v.dmg * 0.035, Math.atan2(v.y - z.y, v.x - z.x), false, 150 * (1 - (d / VORTEX_R) * 0.5), true);
          this.how = undefined;
        }
      }
      if (v.t <= 0) {
        this.goOff(v.x, v.y, v.dmg, v.shell?.radius ?? 150, v.shell ?? {});
        this.flare('#c08aff', 0.2, v);
        continue;
      }
      keep.push(v);
    }
    this.vortexes = keep;
  }

  /** The Frost Titan's nova rings roll outward; the host decides who they catch. */
  private updateNovas(dt: number, client: boolean) {
    const ts = client ? [] : this.targets();
    this.novas = this.novas.filter((n) => {
      n.r += 520 * dt;
      for (let i = 0; i < 4; i++) {
        const a = rand(0, Math.PI * 2);
        this.spawnParticle(n.x + Math.cos(a) * n.r, n.y + Math.sin(a) * n.r, Math.cos(a) * 60, Math.sin(a) * 60, 0.3, rand(3, 5), '#dff6ff', 2, false, true);
      }
      for (const t of ts) {
        if (n.hit.includes(t) || Math.abs(Math.hypot(t.x - n.x, t.y - n.y) - n.r) > NOVA_W + PLAYER_R * 0.5) continue;
        n.hit.push(t);
        this.hurtPlayer(16 * (1 + 0.03 * this.grade) * n.soft, null, t, undefined, 'nova');
        this.chillPlayer(t, 2.4, 0.45);
      }
      return n.r < n.max;
    });
  }

  /** Host: the Sludge King's globs land, hurting players and leaving sludge. */
  private updateMortars(dt: number) {
    const keep: Mortar[] = [];
    for (const m of this.mortars) {
      m.t -= dt;
      if (m.t > 0) {
        keep.push(m);
        continue;
      }
      if (m.ice) {
        // An ice boulder: a crunch, flying chunks and a slippery sheet of ice left behind.
        this.puddles.push({ x: m.x, y: m.y, r: 90, life: 7, max: 7, kind: 'ice' });
        this.ring({ x: m.x, y: m.y, r: 10, max: BOULDER_R, life: 0.35, color: 'rgba(200,236,255,' });
        for (const t of this.targets())
          if (Math.hypot(t.x - m.x, t.y - m.y) < BOULDER_R + PLAYER_R * 0.5) {
            this.hurtPlayer(22 * (1 + 0.03 * this.grade), m, t, undefined, 'mortar');
            this.chillPlayer(t, 1.2, 0.6);
          }
        this.wsfx('boulder', 0.7);
        this.netEvent('ib', Math.round(m.x), Math.round(m.y));
        this.iceBurst(m.x, m.y);
        continue;
      }
      this.puddles.push({ x: m.x, y: m.y, r: 56, life: 4, max: 4, kind: 'sludge' });
      this.ring({ x: m.x, y: m.y, r: 10, max: MORTAR_R, life: 0.3, color: 'rgba(200,255,60,' });
      for (const t of this.targets()) if (Math.hypot(t.x - m.x, t.y - m.y) < MORTAR_R + PLAYER_R * 0.5) this.hurtPlayer(18 * (1 + 0.03 * this.grade), m, t, undefined, 'mortar');
      this.wsfx('splat', 0.5);
    }
    this.mortars = keep;
  }

  /** Ice Halo: a frozen one bursts. */
  private shatter(z: Zombie) {
    this.iceBurst(z.x, z.y);
    this.netEvent('ib', Math.round(z.x), Math.round(z.y));
    // A whole crowd of rings would hide them.
    if (this.rings.length < 4) this.ring({ x: z.x, y: z.y, r: 0, max: SHATTER_R, life: 0.3, color: 'rgba(190,240,255,' });
    this.sfxAt('crack', z.x, z.y, 0.6);
    this.shards.push({ x: z.x, y: z.y, dmg: z.maxHp * 0.5, t: SHATTER_T, by: this.killer });
  }

  /** The splinters hit whoever stands around it. One sets off the next, so the ice rolls through the crowd. */
  private updateShards(dt: number) {
    const landed = this.shards.filter((s) => (s.t -= dt) <= 0);
    if (!landed.length) return;
    this.shards = this.shards.filter((s) => s.t > 0);
    for (const s of landed)
      this.as(s.by, () => {
        for (const z of this.zombies) {
          if (z.dead || Math.hypot(z.x - s.x, z.y - s.y) > SHATTER_R + z.r) continue;
          this.how = 'freeze';
          this.damageZombie(z, s.dmg, Math.atan2(z.y - s.y, z.x - s.x), false, 160, true);
          this.how = undefined;
          if (!z.dead) this.chill(z, HALO_CHILL);
        }
      });
  }

  private iceBurst(x: number, y: number) {
    for (let i = 0; i < 14; i++) {
      const a = rand(0, Math.PI * 2);
      this.spawnParticle(x, y, Math.cos(a) * rand(120, 320), Math.sin(a) * rand(120, 320), rand(0.4, 0.7), rand(4, 9), i % 2 ? '#dff6ff' : '#8fb8d0', 5, true, false);
    }
  }

  /** Refinery steam vents. The host runs the timers; everyone draws the steam. */
  private updateVents(dt: number) {
    const host = this.net !== 'client';
    for (const v of this.vents) {
      if (v.phase === 'warn' && Math.random() < dt * 20) this.spawnParticle(v.x + rand(-20, 20), v.y + rand(-20, 20), rand(-20, 20), rand(-90, -40), 0.5, rand(6, 10), 'rgba(220,220,220,0.25)', 2, false, false, 16);
      if (v.phase === 'blast') {
        if (Math.random() < dt * 30) this.spawnParticle(v.x + rand(-30, 30), v.y + rand(-30, 30), rand(-60, 60), rand(-200, -100), rand(0.3, 0.5), rand(6, 10), 'rgba(235,240,240,0.18)', 1.5, false, false, 18);
        this.addLight(v.x, v.y, 180, 0.05, '#e8f4ff');
      }
      if (!host) continue;
      v.t -= dt;
      if (v.phase === 'idle' && v.t <= 0 && this.state === 'playing') {
        v.phase = 'warn';
        v.t = 1.3;
        this.wsfx('hiss', 0.6);
        if (!this.ventWarned) {
          this.ventWarned = true;
          this.showShout('STEAM VENTS: GET OFF THE GRATES!', '#e8f4ff', true);
        }
      } else if (v.phase === 'warn' && v.t <= 0) {
        v.phase = 'blast';
        v.t = 0.8;
        v.hit = [];
        this.wsfx('vent', 0.8);
      } else if (v.phase === 'blast') {
        for (const z of this.zombies) {
          if (z.dead || intangible(z) || Math.hypot(z.x - v.x, z.y - v.y) > VENT_R + z.r * 0.5) continue;
          if (isBoss(z)) {
            if (v.hit.includes(z)) continue;
            v.hit.push(z);
            this.as(this.whose(z), () => this.damageZombie(z, z.maxHp * 0.04, rand(0, Math.PI * 2), false, 0));
            continue;
          }
          this.cause = 'vent';
          this.as(this.whose(z), () => this.damageZombie(z, (260 + 12 * this.grade) * dt, rand(0, Math.PI * 2), false, 0, true));
          z.burn = Math.max(z.burn, 0.5);
          this.cause = '';
        }
        for (const t of this.targets()) {
          if (v.hit.includes(t) || Math.hypot(t.x - v.x, t.y - v.y) > VENT_R + PLAYER_R * 0.5) continue;
          v.hit.push(t);
          const a = Math.atan2(t.y - v.y, t.x - v.x);
          this.hurtPlayer(28 * (1 + 0.02 * this.grade), null, t, { x: Math.cos(a) * 600, y: Math.sin(a) * 600 }, 'steam');
        }
        if (v.t <= 0) {
          v.phase = 'idle';
          v.t = rand(5, 9);
        }
      }
    }
  }

  private updateTrains(dt: number) {
    for (const tr of this.trains) {
      if (this.net === 'client') {
        // Guests just roll the host's trains along between snapshots.
        if (tr.phase === 'go') tr.x += tr.dir * TRAIN_SPEED * dt;
        continue;
      }
      tr.t -= dt;
      if (tr.phase === 'idle' && tr.t <= 0 && this.state === 'playing') {
        tr.phase = 'warn';
        tr.t = 2.2;
        this.wsfx('horn');
        if (!this.trainWarned) {
          this.trainWarned = true;
          this.showShout('TRAIN INCOMING!', '#ff5a4a', true);
        }
      } else if (tr.phase === 'warn' && tr.t <= 0) {
        tr.phase = 'go';
        tr.x = tr.dir > 0 ? -TRAIN_LEN - 100 : WORLD_W + 100;
        tr.hitPlayer = false;
        tr.hitBoss = [];
        this.wsfx('train');
      } else if (tr.phase === 'go') {
        tr.x += tr.dir * TRAIN_SPEED * dt;
        if ((tr.dir > 0 && tr.x > WORLD_W + 100) || (tr.dir < 0 && tr.x + TRAIN_LEN < -100)) {
          tr.phase = 'idle';
          tr.t = rand(11, 17);
          continue;
        }
        const x0 = tr.x;
        const x1 = tr.x + TRAIN_LEN;
        const front = tr.dir > 0 ? x1 : x0;
        this.addLight(front, tr.y, 260, 0.06, '#fff2c0');
        for (const z of this.zombies) {
          if (z.dead || Math.abs(z.y - tr.y) > 48 + z.r || z.x < x0 || z.x > x1) continue;
          if (isBoss(z)) {
            if (tr.hitBoss.includes(z.id)) continue;
            tr.hitBoss.push(z.id);
            this.as(this.whose(z), () => this.damageZombie(z, z.maxHp * 0.12, tr.dir > 0 ? 0 : Math.PI, false, 0));
          } else {
            this.cause = 'train';
            this.as(this.whose(z), () => this.killZombie(z, tr.dir > 0 ? rand(-0.5, 0.5) : Math.PI + rand(-0.5, 0.5)));
            this.cause = '';
          }
        }
        for (const p of this.targets()) {
          if (Math.abs(p.y - tr.y) >= 48 + PLAYER_R || p.x <= x0 || p.x >= x1) continue;
          if (p === this.p) {
            if (tr.hitPlayer || this.dashT > 0) continue;
            tr.hitPlayer = true;
          } else {
            const a = p as Ally;
            if (tr.hitBoss.includes(-1 - this.allies.indexOf(a))) continue;
            tr.hitBoss.push(-1 - this.allies.indexOf(a));
          }
          this.hurtPlayer(55, null, p, { x: tr.dir * 500, y: (p.y < tr.y ? -1 : 1) * 900 }, 'train');
        }
      }
    }
  }

  private drawTrains() {
    const ctx = this.ctx;
    for (const tr of this.trains) {
      if (tr.phase === 'warn') {
        // The signals at both ends. The lane itself is one of the warnings (drawTelegraphs).
        const on = Math.floor(this.clock * 6) % 2 === 0;
        for (const x of [BORDER + 20, WORLD_W - BORDER - 20]) {
          ctx.fillStyle = `rgba(${DANGER.impact},${on ? 1 : 0.3})`;
          ctx.beginPath();
          ctx.arc(x, tr.y - 60, 9, 0, Math.PI * 2);
          ctx.fill();
          if (on) this.addLight(x, tr.y - 60, 140, 0.05, hexOf(DANGER.impact));
        }
      }
      if (tr.phase !== 'go') continue;
      const cars = 4;
      const carLen = TRAIN_LEN / cars;
      if (this.world.hd) {
        this.world.drawTrain(ctx, this.view, tr.x, tr.y, TRAIN_LEN, cars);
        const nose = tr.dir > 0 ? tr.x + TRAIN_LEN - 12 : tr.x;
        for (const [d, r] of [[20, 90], [130, 190], [290, 230]]) this.addLight(nose + tr.dir * d, tr.y, r, 0.05, '#ffe9b0');
        continue;
      }
      for (let i = 0; i < cars; i++) {
        const x = tr.x + i * carLen;
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(x + 6, tr.y - 40, carLen - 8, 92);
        ctx.fillStyle = '#b8bec6';
        ctx.fillRect(x, tr.y - 46, carLen - 10, 92);
        ctx.fillStyle = '#2a5ab8';
        ctx.fillRect(x, tr.y - 6, carLen - 10, 12);
        ctx.fillStyle = '#1b2633';
        for (let wx = x + 18; wx < x + carLen - 40; wx += 44) {
          ctx.fillRect(wx, tr.y - 36, 26, 18);
          ctx.fillRect(wx, tr.y + 18, 26, 18);
        }
      }
      const front = tr.dir > 0 ? tr.x + TRAIN_LEN - 10 : tr.x;
      ctx.fillStyle = '#fff6c0';
      ctx.fillRect(front - (tr.dir > 0 ? 6 : 0), tr.y - 36, 6, 14);
      ctx.fillRect(front - (tr.dir > 0 ? 6 : 0), tr.y + 22, 6, 14);
    }
  }

  private updateCoach(dt: number) {
    if (!this.coach) {
      if (meta.data.tutorial || this.net !== '' || this.mode === 'campaign' || this.wave !== 1) return;
      this.coach = new Coach();
    }
    const { move, aim, touchMode } = this.input;
    const push = (s: Stick | null) => (s ? Math.max(0.01, Math.hypot(stickVec(s).x, stickVec(s).y)) : 0);
    const early = touchMode && this.wave === 1 && this.runTime < 25;
    this.coach.teach(dt, { move: push(move), aim: push(aim) }, { move: early, aim: early && !settings.autoFire });
    // Banners, shouts and the chopper get the screen to themselves, and so does the picture of the thumb.
    if (this.banner.t > 0 || this.drop.phase === 'heli' || this.coach.guiding || this.state !== 'playing') return;
    const p = this.p;
    const near = this.zombies.filter((z) => !z.dead && !z.lurk && this.inView(z));
    const see: CoachSight = {
      touch: this.input.touchMode,
      key: this.input.pad?.key,
      autoFire: settings.autoFire,
      close: near.filter((z) => Math.hypot(z.x - p.x, z.y - p.y) < 150).length,
      crowd: near.length,
      dashReady: this.dashCd <= 0,
      nades: this.grenadeCount,
      gem: this.pickups.some((q) => q.kind === 'xp' && this.onScreen(q.x, q.y, -40)),
    };
    this.coach.update(dt, see);
  }

  private finishTutorial() {
    this.coach = null;
    meta.data.tutorial = true;
    meta.save();
  }

  private drawCoach() {
    const C = this.coach;
    // The message lane under the wave plate holds one thing at a time.
    if (!C?.tip || this.state !== 'playing' || this.banner.t > 0 || this.shout.t > 0) return;
    const ctx = this.ctx;
    const btn = this.input.touchMode ? this.input.buttons.find((b) => b.id === C.tip) : undefined;
    ctx.save();
    ctx.globalAlpha = Math.min(1, C.t / 0.2);
    // A tip about a button sits right above it; the rest go in one slim line under the wave plate.
    const w = labelWidth(ctx, C.text, 15, `700 ${TEXT}`);
    const { l, t, r } = this.edge;
    const x = btn ? clamp(btn.x, l + 10 + w / 2, this.w - r - 10 - w / 2) : this.w / 2;
    const y = btn ? btn.y - btn.r - 28 : Math.max(this.hudTop, t + 54) + 22;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    dim(ctx, x, y, w * 1.35, 56);
    label(ctx, C.text, x, y, 15, '#ffe2a0', `700 ${TEXT}`);
    if (btn) {
      // Pulse on the button itself: "this one".
      const k = (C.t * 1.6) % 1;
      ctx.strokeStyle = HUD_AMBER;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(btn.x, btn.y, btn.r + 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha *= 1 - k;
      ctx.beginPath();
      ctx.arc(btn.x, btn.y, btn.r + 2 + k * 16, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** How far a gun's shots fly (0: they don't fly). */
  private reach(def: WeaponDef) {
    return def.speed * def.life * (firesAs(def) === 'jet' ? 1 + PIERCE.jet * this.through : 1);
  }

  /**
   * Touch aim assist: thumbs are imprecise, so the aim stick bends toward the zombie closest to where
   * you point (within a narrow cone, in range and in sight). Off with the setting or on desktop mice.
   */
  private assistAim(raw: number) {
    if (!this.aimAssist) return raw;
    const p = this.p;
    const def = this.weapons[this.wi].def;
    const range = Math.min(720, this.reach(def) || 520);
    const cone = 0.3; // ~17 degrees either side
    let best: Zombie | null = null;
    let bestScore = Infinity;
    let bestDiff = 0;
    for (const z of this.zombies) {
      if (z.dead || offLimits(z) || z.lurk) continue;
      const dx = z.x - p.x;
      const dy = z.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > range + z.r) continue;
      let diff = Math.atan2(dy, dx) - raw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      // Big zombies are easier to "point at": widen the cone by their size.
      const lim = cone + Math.atan2(z.r, Math.max(d, 1));
      if (Math.abs(diff) > lim) continue;
      const score = Math.abs(diff) * 600 + d * 0.35;
      if (score >= bestScore) continue;
      if (this.rayWall(p.x, p.y, raw + diff, d) < d - z.r) continue; // behind a wall
      best = z;
      bestScore = score;
      bestDiff = diff;
    }
    return best ? raw + bestDiff * 0.8 : raw;
  }

  /** On screen, so you can see what your gun is shooting at. */
  private inView(z: Zombie) {
    return Math.abs(z.x - this.cam.x) < this.w / 2 / this.zoom + z.r * 0.4 && Math.abs(z.y - this.cam.y) < this.h / 2 / this.zoom + z.r * 0.4;
  }

  /** Auto-fire target: the closest zombie in range and in sight, sticking with the last one while it stays valid. */
  private pickAutoTarget(): Zombie | null {
    const p = this.p;
    const def = this.weapons[this.wi].def;
    const range = Math.min(560, this.reach(def) * 0.9 || 420);
    const ok = (z: Zombie, r: number) => {
      if (z.dead || offLimits(z) || z.lurk || intangible(z) || !this.inView(z)) return false;
      const d = Math.hypot(z.x - p.x, z.y - p.y);
      return d <= r + z.r && this.rayWall(p.x, p.y, Math.atan2(z.y - p.y, z.x - p.x), d) >= d - z.r;
    };
    const cur = this.autoTarget;
    const prize = this.event?.prized;
    if (!prize && cur && this.zombies.includes(cur) && ok(cur, range * 1.1)) return cur;
    // Nearest first; only the few closest pay for a wall check.
    const near = this.zombies
      .filter((z) => !z.dead && !z.lurk && this.inView(z) && Math.hypot(z.x - p.x, z.y - p.y) <= range + z.r)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    if (prize && near.length && Math.hypot(near[0].x - p.x, near[0].y - p.y) > near[0].r + CLAWS) {
      // What the event is about comes first, as long as nobody has their claws in you.
      const z = near.find((o) => o.role === prize && ok(o, range));
      if (z) return (this.autoTarget = z);
    }
    if (prize && cur && this.zombies.includes(cur) && !cur.role && ok(cur, range * 1.1)) return cur;
    this.autoTarget = null;
    for (let i = 0; i < Math.min(6, near.length); i++)
      if (ok(near[i], range)) {
        this.autoTarget = near[i];
        break;
      }
    return this.autoTarget;
  }

  private nearestZombie(x: number, y: number, range: number, exclude: number[] = []): Zombie | null {
    let best: Zombie | null = null;
    let bd = range;
    for (const z of this.zombies) {
      if (z.dead || exclude.includes(z.id) || offLimits(z) || z.lurk) continue;
      const d = Math.hypot(z.x - x, z.y - y);
      if (d < bd) {
        bd = d;
        best = z;
      }
    }
    return best;
  }

  private damageZombie(z: Zombie, dmg: number, angle: number, crit: boolean, knock: number, quiet = false, fx = 0) {
    if (z.dead || intangible(z) || z.charm > 0) return;
    if (z.zero && z.zero.trans > 0) {
      if (!quiet && Math.random() < 0.1) this.addText(z.x, z.y - z.r - 10, 'IMMUNE', '#ff9aee', 12);
      return;
    }
    z.regenT = 0;
    // A friend's hits come with what the friend knows about them.
    if (!this.killer) dmg *= this.edgeOn(z.def.kind);
    if (z.rigOn && z.rig && !quiet) this.rigHitFx(z, angle, dmg);
    if (this.net === 'client') {
      this.netHit(z, dmg, angle, crit, knock, quiet, fx);
      return;
    }
    z.by = this.killer;
    if (z.lurk) this.wakeMimic(z);
    // Mother Brood is shielded by her eggs.
    if (z.def.kind === 'brood' && this.countKind('egg') > 0) dmg *= 0.25;
    // Fire melts ice.
    if (fx & 4 && (z.def.kind === 'titan' || z.def.kind === 'icer')) dmg *= 1.6;
    if ((z.stun ?? 0) > 0) dmg *= 1.5;
    if (z.frozenT > 0) dmg *= BRITTLE;
    // Pinball: whoever you hit takes off, once they have landed from the last time.
    const flies = this.pinball && !isBoss(z) && knock > 0 && (!quiet || fx > 0) && (z.flung ?? 0) <= 0;
    if (flies) {
      z.flung = FLUNG_REST;
      knock = Math.max(knock, FLUNG);
    }
    // A harpoon-strength shove: slam them into a wall soon and it hurts.
    if (knock >= 500 && !isBoss(z)) {
      z.pin = 0.7;
      z.pinDmg = Math.max(dmg * 0.8, flies ? z.maxHp * BONK : 0);
    }
    if (z.def.kind === 'juggernaut') {
      // Armored front, glowing weak spot on the back.
      const c = Math.cos(angle - z.face);
      if (c < -0.3) dmg *= 0.35;
      else if (c > 0.5) {
        dmg *= 1.6;
        if (!quiet && Math.random() < 0.15) this.addText(z.x, z.y - z.r - 10, 'WEAK SPOT!', '#ffd23f', 14);
      }
    }
    if (z.plates > 0) {
      z.plateHp -= dmg;
      dmg *= 0.3;
      if (z.plateHp <= 0) {
        z.plates--;
        z.plateHp = z.maxHp * 0.25;
        for (let i = 0; i < 6; i++) this.spawnParticle(z.x, z.y, rand(-220, 220), rand(-220, 220), rand(0.4, 0.7), rand(4, 7), swarmOn() ? '#d8c49a' : '#8a9298', 4, true, false);
        this.dropScute(z);
        this.sfx.play('plate');
        if (z.plates === 0) this.addText(z.x, z.y - z.r - 8, 'ARMOR BROKEN', '#c9d1d8', 12);
      }
    }
    z.hp -= dmg;
    z.flash = 0.07;
    if (!this.killer && isBoss(z)) this.feed((0.6 * dmg) / z.maxHp);
    const k = knock / z.def.mass;
    z.kx += Math.cos(angle) * k;
    z.ky += Math.sin(angle) * k;
    if (this.killerBoons.frost > 0) this.frostbite(z, quiet);
    this.hitLook(z, dmg, angle, crit, quiet, fx);
    if (z.role && z.role === this.event?.kind) this.event.onHit(z, dmg);
    if (z.hp <= 0) this.killZombie(z, angle);
  }

  /** Whoever has killed many of a kind hits it harder. */
  private edgeOn(kind: ZombieKind) {
    return (this.edges[kind] ??= 1 + EDGE[guide.rank(kind, this.report.killsByKind[kind])]);
  }

  /** Everything you see and hear when a hit lands: flash, a shove, blood and the damage number. */
  private hitLook(z: Zombie, dmg: number, angle: number, crit: boolean, quiet: boolean, fx: number) {
    z.flash = crit ? 0.1 : 0.07;
    z.how = this.how ?? (fx & 4 ? 'burn' : fx & 8 ? 'freeze' : undefined);
    const heavy = clamp(Math.sqrt(dmg) * (crit ? 1.1 : 0.75), 0, 11) / Math.sqrt(Math.max(1, z.def.mass));
    if (!quiet && heavy > (z.jolt ?? 0)) {
      z.jolt = heavy;
      z.joltA = angle;
    }
    // Crowd damage must not become a wall of numbers: a blast counts only survivors, and flames, frost and
    // pools only the big ones. The bodies say the rest.
    if (quiet ? z.r >= 22 : z.how !== 'blast' || z.hp > 0) this.hitNumber(z, dmg, crit, z.how);
    if (quiet) return;
    if (!this.killer && z.hp > 0) this.haptics.play('hit');
    if (!z.rigOn) for (let i = 0; i < (crit ? 5 : 2); i++) this.spawnBlood(z.x, z.y, angle + rand(-0.6, 0.6), bloodOf(z.def.kind));
    this.sfxAt(crit ? 'crit' : 'hit', z.x, z.y, 1, Math.sqrt(bySize(z.r)));
  }

  /** One number per zombie that counts up while you keep hitting it, in the color of what is hurting it. */
  private hitNumber(z: Zombie, dmg: number, crit: boolean, how?: Death) {
    const color = crit ? '#ffd23f' : how === 'burn' || how === 'blast' ? '#ff9a3a' : how === 'freeze' ? '#9fe4ff' : how === 'acid' ? '#b6ff4a' : how === 'shock' ? '#bfe6ff' : '#ffffff';
    const y = z.y - z.r - 6;
    const old = this.texts.find((t) => t.zid === z.id && t.life > 0.18);
    if (old && !(crit && !old.crit)) {
      old.sum! += dmg;
      old.crit ||= crit;
      old.text = this.hitText(old.sum!, old.crit);
      old.size = this.hitSize(old.sum!, old.crit);
      if (!old.crit) old.color = color;
      old.life = 0.6;
      if (old.pop! > 0.12) old.pop = 0;
      // Climbs a little, but never leaves the body it belongs to.
      old.x += (z.x - old.x) * 0.3;
      old.y = Math.max(old.y, y - 16);
      return;
    }
    // A crit takes over the running number, so the total stays whole.
    const sum = dmg + (old?.sum ?? 0);
    if (old) old.life = 0;
    const cap = this.liteZombies ? 8 : 14;
    if (!crit && this.texts.length >= cap) {
      const drop = this.texts.findIndex((t) => t.zid !== undefined && !t.crit);
      if (drop < 0) return;
      this.texts.splice(drop, 1);
    }
    this.texts = this.texts.filter((t) => t.life > 0);
    if (!this.addText(z.x + rand(-6, 6), y, this.hitText(sum, crit), color, this.hitSize(sum, crit))) return;
    const t = this.texts[this.texts.length - 1];
    t.zid = z.id;
    t.sum = sum;
    t.crit = crit;
    t.pop = 0;
  }

  private hitText(sum: number, crit?: boolean) {
    return `${Math.max(1, Math.round(sum))}${crit ? '!' : ''}`;
  }

  private hitSize(sum: number, crit?: boolean) {
    return crit ? clamp(18 + Math.sqrt(sum) * 0.9, 22, 34) : clamp(9 + Math.sqrt(sum) * 0.6, 11, 20);
  }

  private killZombie(z: Zombie, angle: number) {
    if (z.dead) return;
    z.dead = true;
    if (this.net === 'host') this.netEnds.push([z.id, deathNo(z.how), Math.round(angle * 100)]);
    this.quietT = 0;
    const kind = z.def.kind;
    const boss = isBoss(z);
    // Everyone's own game keeps score, combos and brains for their kills. A boss is everybody's.
    const news = { t: 'kill', k: kind, e: z.elite ? 1 : 0, x: Math.round(z.x), y: Math.round(z.y), n: this.nadeBlast ? 1 : 0, c: this.cause };
    if (boss) this.tellAll(news);
    else if (this.killer) this.netSend?.(this.killer, news);
    if (boss || !this.killer) this.creditKill(kind, !!z.elite, z.x, z.y, z.r);
    const { pay, pyre, halo } = this.killerBoons;
    if (halo > 0 && z.frozenT > 0) this.shatter(z);
    if (pyre > 0) {
      this.ring({ x: z.x, y: z.y, r: 0, max: pyre, life: 0.3, color: 'rgba(255,140,40,' });
      for (const o of this.zombies) if (!o.dead && o !== z && Math.hypot(o.x - z.x, o.y - z.y) < pyre + o.r) o.burn = Math.max(o.burn, 2.5);
    }
    if (!boss && kind !== 'egg' && !z.mini) {
      this.corpses.push({ x: z.x, y: z.y });
      if (this.corpses.length > 40) this.corpses.shift();
    }
    if (kind === 'blob' && (z.gen ?? 0) < 2) {
      // Mitosis: two smaller blobs wobble out of the burst one.
      for (let i = 0; i < 2; i++) {
        const a = angle + (i ? 1.3 : -1.3) + rand(-0.3, 0.3);
        const c = this.spawnZombie('blob', z.x + Math.cos(a) * z.r * 0.6, z.y + Math.sin(a) * z.r * 0.6, { gen: (z.gen ?? 0) + 1, elite: z.elite === 'splitting' ? undefined : z.elite });
        c.kx = Math.cos(a) * 260;
        c.ky = Math.sin(a) * 260;
        c.flash = 0.15;
        c.attackCd = 0.5;
      }
      this.wsfx('splat', 0.7);
    }
    if (z.elite === 'splitting' && kind !== 'egg')
      for (let i = 0; i < 2; i++) this.spawnZombie(kind, z.x + rand(-z.r, z.r), z.y + rand(-z.r, z.r), { mini: true }).flash = 0.2;
    if (this.has('boom') && !boss && kind !== 'egg' && z.elite !== 'explosive') this.explode(z.x, z.y, 45 * this.stats.damage, 80, 10);
    if (z.elite === 'explosive') this.explode(z.x, z.y, 70 * this.stats.damage, 110, 22);
    this.deathFx(z, angle);
    const E = this.event;
    if (z.role && z.role === E?.kind) E.onKill(z);

    // Kills count double in the dark: as XP, or in co-op as coins.
    const boost = E?.xpBoost ?? 1;
    // A wave is worth the same however many share it, and a boss that comes on top of it is a small change to that.
    const share = boss ? (this.sideBoss ? SIDE_PAY : 1) : 1 / this.many;
    const value = z.def.cash * (boss ? 1 : KILL_CASH) * pay * share * (1 + 0.06 * (this.wave - 1)) * (this.active.cash > 0 ? 2 : 1) * (this.levels ? 1 : boost);
    // There is no shop on a mission, so no coins either.
    const coins = this.op ? 0 : boss ? 20 : kind === 'tank' || kind === 'shield' || kind === 'mutant' || z.elite ? 4 : 1;
    for (let i = 0; i < coins; i++) {
      const a = rand(0, Math.PI * 2);
      const s = coins > 1 ? rand(60, 220) : rand(20, 60);
      this.pickups.push({ x: z.x, y: z.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, kind: 'cash', value: value / coins, pulled: false });
    }
    if (this.levels && kind !== 'egg') {
      const xp = boss ? (z.mini ? 15 : 30) : z.mini ? 1 : kind === 'tank' || kind === 'shield' || kind === 'mutant' || z.elite ? 3 : 1;
      const gems = boss ? 6 : 1;
      for (let i = 0; i < gems; i++) {
        const a = rand(0, Math.PI * 2);
        const s = gems > 1 ? rand(80, 200) : rand(10, 40);
        this.pickups.push({ x: z.x, y: z.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, kind: 'xp', value: (xp * boost * share) / gems, pulled: false });
      }
    }
    const healthChance = !this.medkits ? 0 : boss ? share : (kind === 'tank' || kind === 'shield' ? 0.25 : z.elite ? 0.3 : this.op ? MISSION_HEALTH : HEALTH_DROP) * share;
    if (Math.random() < healthChance) this.pickups.push({ x: z.x, y: z.y, vx: rand(-40, 40), vy: rand(-40, 40), kind: 'health', value: 25, pulled: false });
    if (this.state === 'playing' && (boss || this.powers.length < 2) && Math.random() < (boss ? 1 : POWER_DROP) * share) {
      const kinds: PowerKind[] = boss ? ['rage'] : POWER_KINDS.filter((k) => k !== 'cash' || !this.op);
      this.powers.push({ x: z.x, y: z.y, kind: kinds[Math.floor(Math.random() * kinds.length)], life: 14 });
    }
    // Loot crates: always from bosses, rarely from elites.
    if ((boss && !this.sideBoss) || (z.elite && Math.random() < 0.03)) this.pickups.push({ x: z.x, y: z.y, vx: rand(-60, 60), vy: rand(-60, 60), kind: 'crate', value: boss ? 1 : 0, pulled: false });
    if (kind === 'tank' || kind === 'shield' || boss) this.hitstop = boss ? 0.12 : 0.05;
    if (kind === 'bloater') this.explode(z.x, z.y, 60 * this.stats.damage, 95, 18, false, 'toxic');
    if (kind === 'bomber') this.explode(z.x, z.y, 90 * this.stats.damage, 125, 24 * (1 + 0.03 * this.grade));
    if (kind === 'sludger') {
      this.puddles.push({ x: z.x, y: z.y, r: 56, life: 4.5, max: 4.5, kind: 'sludge' });
      this.wsfx('gurgle', 0.6);
    }
    if (kind === 'icer') {
      // Shatters into a ring of ice shards: don't be standing next to it.
      const n = z.mini ? 5 : 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rand(-0.15, 0.15);
        this.spits.push({ x: z.x, y: z.y, vx: Math.cos(a) * 360, vy: Math.sin(a) * 360, life: 0.5, shard: true });
      }
      this.wsfx('crack');
    }
    if (boss) {
      this.slowT = 1.8;
      this.zoomKick = Math.max(this.zoomKick, 0.25);
      this.killCam = { x: z.x, y: z.y, t: 1.6 };
      this.haptics.play('boss');
      this.hooks.onHighlight?.(`${BOSS_NAMES[kind]} kill`);
      this.lightBarrels(z.x, z.y, 160);
      // The ones that come apart get their banner when they blow.
      if (!z.gone) this.bossDown(z);
      this.flare('#ffffff', 0.3, z, 0.45);
      // Her unhatched eggs die with her.
      if (kind === 'brood') for (const e of this.zombies) if (e.def.kind === 'egg') this.killZombie(e, rand(0, Math.PI * 2));
      if (kind === 'zero') this.spikes = [];
      if (this.op?.goal.type === 'boss' && this.op.goal.kind === kind && !z.mini) this.winOp();
    }
  }

  /** Score, combo, brains and lifesteal for a kill you made (on the host, or told by the host). */
  private creditKill(kind: ZombieKind, elite: boolean, x: number, y: number, r: number) {
    this.kills++;
    const boss = BOSS_KINDS.has(kind);
    const rep = this.report;
    const n = (rep.killsByKind[kind] = (rep.killsByKind[kind] ?? 0) + 1);
    const rank = guide.rank(kind, n);
    if (rank > guide.rank(kind, n - 1)) {
      this.edges[kind] = 1 + EDGE[rank];
      this.hooks.onHunt?.(kind, rank);
    }
    const { def, loaner } = this.weapons[this.wi];
    rep.killsByWeapon[def.id] = (rep.killsByWeapon[def.id] ?? 0) + 1;
    if (loaner) rep.loanKills = (rep.loanKills ?? 0) + 1;
    if (this.nadeBlast) rep.grenadeKills++;
    if (this.cause === 'train') rep.trainKills++;
    else if (this.cause === 'vent') rep.ventKills++;
    else if (this.cause === 'pin') rep.pinKills++;
    else if (this.cause === 'barrel') rep.barrelKills++;
    else if (this.cause === 'laser') rep.laserKills++;
    const g = this.op?.goal;
    if (g?.type === 'kill' && (!g.kind || g.kind === kind) && !this.opS.done) this.opS.n++;
    this.countBurst(x, y, bloodOf(kind));
    if (boss) {
      rep.bosses++;
      this.gainBrains(Math.round((25 + this.grade) * (this.sideBoss ? SIDE_PAY : 1)), x, y - r - 20);
    } else if (elite) {
      rep.elites++;
      this.gainBrains(3, x, y - r - 10);
    } else if (this.kills % Math.round(KILLS_PER_BRAIN * this.many) === 0) this.gainBrains(1);
    this.feed(boss ? 0.2 : elite || r >= 24 ? 0.05 : 0.0125 / this.many);
    this.combo++;
    this.comboT = COMBO_TIME;
    this.comboPop = 0.15;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;
    for (const [i, [at, text]] of COMBO_TIERS.entries()) {
      // Each of them once a wave, and the small ones not where every wave brings them.
      if (this.combo !== at || i < this.comboNext || at < 2 * this.wave) continue;
      this.comboNext = i + 1;
      this.showShout(text, at >= 100 ? '#ff3bd0' : at >= 50 ? '#ff5a4a' : '#ffd23f');
      this.sfx.play('combo');
      if (at === 100) this.hooks.onHighlight?.('x100 combo');
    }
    if (this.stats.lifesteal > 0 && !this.down) {
      // Each kill heals 2 HP out of a bank that refills at the perk's rate. It used to heal per kill with no
      // limit, which in a real horde meant hundreds of HP a wave: nobody with it could die.
      const heal = Math.min(2, this.lifeBank, this.stats.maxHp - this.p.hp);
      this.lifeBank -= heal;
      this.p.hp += heal;
    }
    this.haptics.play(boss ? 'boss' : elite || r >= 24 ? 'bigKill' : 'kill');
    if (this.stats.scavenge > 0 && Math.random() < this.stats.scavenge) {
      const w = this.weapons[this.wi];
      if (!w.loaner && w.ammo < this.weaponMag(w)) {
        w.ammo = this.weaponMag(w);
        w.reloadT = 0;
        this.addText(this.p.x, this.p.y - 30, 'AMMO!', '#7ef0ff', 11);
      }
    }
    if (boss && this.net === 'client') {
      this.hooks.onHighlight?.(`${BOSS_NAMES[kind]} kill`);
      this.killCam = { x, y, t: 1.6 };
    }
  }

  /** Blood, gibs and the splat on the floor. Co-op guests play it when the host's zombie disappears. */
  private deathFx(z: Zombie, angle: number) {
    const kind = z.def.kind;
    const boss = isBoss(z);
    if (boss && !z.gone) {
      if (z.rigOn && z.rig) {
        // Too big to just drop: it comes apart first, and this runs again when it blows.
        z.gone = true;
        this.finales.push({ f: new Finale(kind, z.rig, z.r * swarmVis(kind), z.x, z.y, z.r, angle, BOSS_COLORS[kind]!, RIG_GOO[kind] ?? '#c8ff5a'), z, angle });
        this.sfxAt('roar', z.x, z.y, 1, throatOf(kind));
        return;
      }
      this.explodeFx(z.x, z.y, 160, false);
    }
    const big = boss || kind === 'tank' || kind === 'shield';
    const icy = kind === 'icer' || kind === 'titan';
    const lite = this.liteZombies;
    let how: Death = z.frozenT > 0 || icy ? 'freeze' : z.how ?? 'drop';
    if (how === 'drop' && z.burn > 0) how = 'burn';
    if (kind === 'egg' && how === 'drop') how = 'shred';
    const bits = (n: number, colors: string[], lo: number, hi: number, size: number, glow: boolean, dir = 0, spread = Math.PI) => {
      for (let i = 0; i < (lite ? n >> 1 : n); i++) {
        const a = dir + rand(-spread, spread);
        const s = rand(lo, hi);
        this.spawnParticle(z.x, z.y, Math.cos(a) * s, Math.sin(a) * s, rand(0.3, 0.65), rand(size * 0.5, size), colors[i % colors.length], 4.5, false, glow);
      }
    };
    const d = this.dctx;
    /** A soft dry stain: ash, frost, scorch, slime. */
    const stain = (color: string, alpha: number, size: number) => {
      const s = z.r * size;
      d.globalAlpha = alpha;
      d.drawImage(glowSprite(color), (z.x - s) / 2, (z.y - s) / 2, s, s);
      d.globalAlpha = 1;
    };
    /** Blood on the floor: a splat where it fell and a spray thrown each of these ways. */
    const goreColor = goreOf(kind);
    const gore = (sprays: number[], extra = 0, reach = 1) => {
      const wide = z.r * (big ? 5.1 : 4.6);
      if (splat(d, big ? 'guts' : 'drop', z.x, z.y, wide * rand(0.8, 1.1), 0, goreColor, 0.9)) {
        for (const a of sprays) splat(d, 'spray', z.x + Math.cos(a) * z.r * 1.7 * reach, z.y + Math.sin(a) * z.r * 1.7 * reach, wide * rand(0.9, 1.35) * reach, a + rand(-0.2, 0.2), goreColor, 0.85);
        for (let i = 0; i < extra * 2; i++) splat(d, 'guts', z.x + rand(-z.r, z.r) * 1.6, z.y + rand(-z.r, z.r) * 1.6, wide * rand(0.5, 0.9), 0, goreColor, 0.9);
        return;
      }
      d.fillStyle = dried(goreColor);
      for (let i = 0; i < 5 + extra * 3; i++) {
        d.beginPath();
        d.arc((z.x + rand(-z.r, z.r)) / 2, (z.y + rand(-z.r, z.r)) / 2, rand(2, z.r / 2.5), 0, Math.PI * 2);
        d.fill();
      }
    };
    const wet = bloodOf(kind);
    const blood = (n: number, spread: number, scale: number) => {
      for (let i = 0; i < (lite ? n >> 1 : n); i++) this.spawnBlood(z.x, z.y, angle + rand(-spread, spread), wet, rand(1, scale) * (kind === 'parasite' ? 0.5 : 1));
    };
    /** Pieces of it that fly this way. */
    const gibs = (n: number, lo: number, hi: number, dir = 0, spread = Math.PI) => {
      if (!this.shed.burst(kind, z.def.body, z.r, z.x, z.y, lite ? n >> 1 : n, dir, spread, lo * 0.45, hi * 0.45, goreColor)) bits(n, [z.def.body, z.def.dark], lo, hi, z.r * 0.5, false, dir, spread);
    };

    this.addWreck(z, how, angle);
    switch (how) {
      case 'burn':
        // No blood: it cooks. Embers, black smoke and a patch of ash.
        for (let i = 0; i < (lite ? 3 : 8); i++) this.spark(z.x + rand(-z.r, z.r), z.y + rand(-z.r, z.r), -Math.PI / 2 + rand(-0.8, 0.8), rand(40, 150), rand(0.5, 1.1), rand(1.3, 2.4), i % 2 ? '#ffb347' : '#ff6a1f', 1.5, 0.06);
        for (let i = 0; i < (lite ? 1 : 3); i++) this.spawnParticle(z.x, z.y, rand(-20, 20), rand(-60, -20), rand(0.7, 1.2), 8, 'rgba(30,26,24,0.45)', 1.5, false, false, 26);
        stain('#0c0908', 0.6, 3.2);
        break;
      case 'freeze': {
        // A whole row of them at once would be one white wall.
        const many = this.flashes.length > 5;
        bits(boss ? 50 : many ? 6 : 14, ['#dff6ff', '#7fd8ff'], 100, 340, boss ? 10 : 6, true);
        if (icy) bits(boss ? 40 : 10, ['#dff6ff', '#9fd8f0'], 100, 340, boss ? 10 : 6, false);
        if (!many) this.addFlash(z.x, z.y, rand(0, 6), 'glint', '#bfefff', 1.5 + z.r / 40, 0.16);
        this.ring({ x: z.x, y: z.y, r: z.r * 0.5, max: z.r * 2.4, life: 0.22, color: 'rgba(200,240,255,' });
        stain('#aad7eb', 0.22, 3.6);
        this.sfx.play('shatter');
        break;
      }
      case 'blast':
        blood(18, Math.PI, 2.4);
        gibs(big ? 11 : 7, 220, 560);
        gore([rand(0, Math.PI * 2)], 0, 0.9);
        break;
      case 'shred':
        blood(20, 0.75, 2.6);
        gibs(big ? 8 : 5, 200, 480, angle, 0.8);
        gore([angle], 0, 1.3);
        break;
      case 'slice':
        // Blood sprays along the cut, both ways.
        for (const d of [angle, angle + Math.PI]) for (let i = 0; i < (lite ? 3 : 8); i++) this.spawnBlood(z.x, z.y, d + rand(-0.18, 0.18), wet, 2.3);
        gibs(2, 120, 300);
        gore([angle, angle + Math.PI], 0, 0.75);
        break;
      case 'shock':
        bits(5, ['#d8f4ff', '#8ad8ff'], 120, 320, 3, true);
        this.spawnParticle(z.x, z.y, 0, -30, 0.9, 8, 'rgba(120,130,150,0.35)', 1.5, false, false, 24);
        stain('#10121a', 0.5, 2.8);
        break;
      case 'acid':
        bits(9, ['#9aff3a', '#c8ff6a'], 30, 130, 5, true);
        stain('#5a9614', 0.5, 3.6);
        break;
      case 'melt':
        for (let i = 0; i < (lite ? 5 : 12); i++) this.spawnParticle(z.x + rand(-z.r, z.r) * 0.8, z.y + rand(-z.r, z.r) * 0.8, rand(-25, 25), rand(-110, -30), rand(0.3, 0.7), rand(2, 4), i % 2 ? '#ffd0f4' : '#ffffff', 1.5, false, true, -4);
        stain('#1e0a1a', 0.5, 2.6);
        break;
      case 'void':
        bits(8, ['#c08aff', '#ffffff'], 40, 160, 3, true);
        break;
      default:
        blood(how === 'throw' ? 16 : 12, how === 'throw' ? 0.35 : 1, 1.9);
        gibs(big ? 7 : 3, 120, 360, angle, 1.2);
        gore([angle]);
    }
    if (boss && !icy) {
      blood(50, Math.PI, 3);
      gibs(16, 160, 620);
      gore([], 3);
    }
    this.sfxAt('death', z.x, z.y, boss ? 2 : 1, bySize(z.r));
  }

  /** Turns the dead zombie's own sprite into the thing that burns, breaks or flies. */
  private addWreck(z: Zombie, how: Death, angle: number) {
    // Rigged bosses have their own exit, blobs split, and eggs and buried ones have no body to show.
    if (z.rigOn || z.def.kind === 'egg' || (z.def.kind === 'blob' && (z.gen ?? 0) < 2) || z.lurk || (z.dig && z.dig.state === 'under')) return;
    const kind = z.def.kind;
    const tint = how === 'freeze' ? Tint.Icy : Tint.None;
    let img: HTMLCanvasElement | null = null;
    let body: HTMLCanvasElement | null = null;
    let bounds: [number, number, number, number];
    if (swarmOn(kind) && hasSwarm(kind)) {
      img = swarmFrame(kind, z.bugF ?? 0, z.id % VARIANTS, tint, kind === 'blob' ? 0 : 2);
      body = rawFrame(kind, z.bugF ?? 0);
      const span = swarmSpan(kind) * z.r;
      bounds = [-span / 2, -span / 2, span, span];
    } else {
      const sp = bodySprite(z.def, z.id % VARIANTS, tint, 2);
      img = sp.c;
      bounds = [sp.x0 * z.r, sp.y0 * z.r, sp.w * z.r, sp.h * z.r];
    }
    if (!img) return;
    if (this.wrecks.length >= (this.liteZombies ? 8 : 24)) this.wrecks.shift();
    this.wrecks.push(makeWreck(how, img, bounds, z.x, z.y, z.r, z.face, angle, this.liteZombies || this.wrecks.length > 12, bloodOf(kind), body));
  }

  /** Burning and flying bodies leave smoke, embers or blood behind them. */
  private burnWreck(w: Wreck, dt: number): boolean {
    if (this.liteZombies) return true;
    const p = w.parts[Math.floor(Math.random() * w.parts.length)];
    const x = w.x + p.x;
    const y = w.y + p.y;
    if (w.how === 'burn' && Math.random() < dt * 9) this.spark(x + rand(-w.r, w.r) * 0.6, y, -Math.PI / 2 + rand(-0.4, 0.4), rand(50, 130), rand(0.4, 0.8), rand(1.2, 2), '#ffb347', 1.5, 0.05);
    else if (w.how === 'blast' && w.life > w.max * 0.5 && Math.random() < dt * 16) this.spawnParticle(x, y, 0, 0, 0.45, 4, 'rgba(50,44,40,0.4)', 2, false, false, 16);
    else if ((w.how === 'shred' || w.how === 'throw' || w.how === 'slice') && w.life > w.max * 0.55 && Math.random() < dt * 24) this.spawnParticle(x, y, 0, 0, 0.12, rand(3, 6), w.blood, 5, true, false, 0, true);
    return true;
  }

  /** Kills landing within a blink of each other count as one burst: big ones get slow-mo and a shout. */
  private countBurst(x: number, y: number, blood: string) {
    if (this.burstT <= 0) this.burst = 0;
    this.burst++;
    this.burstT = 0.3;
    if (this.burst > this.report.bestBurst) this.report.bestBurst = this.burst;
    // Late waves fall by the dozen anyway: what counts as big grows with them.
    const grown = 1 + 0.12 * Math.max(0, this.wave - 5);
    const i = BURSTS.findIndex(([n]) => this.burst === Math.round(n * grown));
    // And the same again right away is no event.
    if (i < 0 || this.clock < this.burstRest[i]) return;
    for (let k = 0; k <= i; k++) this.burstRest[k] = this.clock + BURST_REST;
    const [, text, color, slow] = BURSTS[i];
    this.showShout(text, color);
    this.slowT = Math.max(this.slowT, slow);
    this.zoomKick = Math.max(this.zoomKick, 0.07 + i * 0.025);
    this.haptics.play('streak');
    this.sfx.play('combo');
    // Extra gore for the camera.
    for (let k = 0; k < 10; k++) this.spawnBlood(x, y, rand(0, Math.PI * 2), blood, 2.2);
    if (i > 0) this.hooks.onHighlight?.(['', 'Mega kill', 'Monster kill', 'Wipeout'][i]);
  }

  private blastAt = new WeakMap<object, number>();

  private explode(x: number, y: number, dmg: number, radius: number, playerDmg: number, barrel = false, style: 'fire' | 'toxic' = 'fire', crit = false) {
    const toxic = style === 'toxic';
    this.explodeFx(x, y, radius, toxic);
    this.netEvent('x', Math.round(x), Math.round(y), Math.round(radius), toxic ? 1 : 0, barrel ? 1 : 0, this.seenBy);
    this.seenBy = '';
    const client = this.net === 'client';
    if (toxic && !client) this.puddles.push({ x, y, r: radius * 0.6, life: 4, max: 4, kind: 'toxic' });
    if (playerDmg > 0) {
      // Your own grenades only hurt you; barrels and bursting zombies hurt the whole squad.
      for (const t of this.nadeBlast || client ? [this.p] : this.targets()) {
        const d = Math.hypot(t.x - x, t.y - y);
        if (d >= radius) continue;
        // Of a whole string of blasts only the first hits you in full.
        const rattled = this.clock - (this.blastAt.get(t) ?? -9) < STRING_T;
        this.blastAt.set(t, this.clock);
        this.hurtPlayer(playerDmg * (1 - d / radius / 2) * (rattled ? 0.2 : 1), { x, y }, t, undefined, toxic ? 'toxic' : this.nadeBlast ? 'nade' : 'blast');
      }
    }
    if (client) {
      // The host applies the damage (and sets off any barrels).
      if (dmg > 0) this.netSend?.(null, { t: 'boom', x: Math.round(x), y: Math.round(y), d: Math.round(dmg), r: Math.round(radius), s: toxic ? 1 : 0, n: this.nadeBlast ? 1 : 0 });
      return;
    }
    this.lightBarrels(x, y, radius);
    if (dmg <= 0) return;
    const prev = this.cause;
    if (barrel) this.cause = 'barrel';
    for (const z of this.zombies) {
      if (z.dead) continue;
      const d = Math.hypot(z.x - x, z.y - y);
      if (d < radius + z.r) {
        if (z.def.kind === 'bomber' || z.def.kind === 'bloater') {
          // One goes off, they all go off: a moment apart, so you see it run through the crowd.
          if (!(z.fuse > 0 && z.fuse < RIPPLE[1])) z.fuse = rand(...RIPPLE);
          continue;
        }
        if (!toxic) z.burn = Math.max(z.burn, 1.2);
        this.how = toxic ? 'acid' : 'blast';
        this.damageZombie(z, dmg * (1 - (d / (radius + z.r)) * 0.4), Math.atan2(z.y - y, z.x - x), crit, 420);
        this.how = undefined;
      }
    }
    this.cause = prev;
  }

  /** Sets off the barrels a blast reaches. */
  private lightBarrels(x: number, y: number, radius: number) {
    for (const b of this.barrels) {
      if (b.dead || b.fuse > 0) continue;
      if (Math.hypot(b.x - x, b.y - y) < radius + 10) this.setOff(b, rand(0.08, 0.2));
    }
  }

  private explodeFx(x: number, y: number, radius: number, toxic: boolean) {
    const film = boomReady(toxic);
    // Every blast has its own shockwave already; the heavy ring is for one at a time.
    if (!film && this.booms.length < 2) this.rings.push({ x, y, r: 10, max: radius, life: 0.35, color: toxic ? 'rgba(160,255,60,' : 'rgba(255,170,60,' });
    this.addLight(x, y, radius * 2.6, 0.45, toxic ? '#9aff3a' : '#ff9a3a');
    // The fire goes on lighting up the ground around it, wider and redder.
    if (film) this.addLight(x, y, radius * 3.8, 0.7, toxic ? '#5ac81e' : '#ff6a20');
    const n = Math.round(radius / 5 / (1 + this.booms.length * 0.35));
    for (let i = 0; i < (film ? n / 3 : n); i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(60, radius * 3.2);
      this.spawnParticle(x, y, Math.cos(a) * s, Math.sin(a) * s, rand(0.25, 0.6), rand(4, 10), toxic ? (i % 2 ? '#b6ff3a' : '#5a8f10') : i % 3 === 0 ? '#ffe08a' : i % 3 === 1 ? '#ffb347' : '#ff5a1f', 4, false, true, 10);
    }
    // The film brings its own smoke; a few puffs drift on after it.
    for (let i = 0; i < (film ? n / 5 : n / 2); i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(20, radius * 1.2);
      this.spawnParticle(x, y, Math.cos(a) * s, Math.sin(a) * s, rand(0.8, 1.6), rand(10, 18), toxic ? 'rgba(90,140,30,0.35)' : 'rgba(60,60,60,0.45)', 2, false, false, 24);
    }
    // Fireball and shockwave
    if (this.booms.length > 14) this.booms.shift();
    const life = film ? BOOM_LIFE : 0.5;
    this.booms.push({ x, y, r: radius, life, max: life, toxic, turn: rand(0, Math.PI * 2), flip: Math.random() < 0.5 });
    // Debris sparks streaking out
    const lite = this.liteZombies;
    for (let i = 0; i < (lite ? 8 : 16); i++) {
      const a = rand(0, Math.PI * 2);
      this.spark(x, y, a, rand(320, 720), rand(0.25, 0.6), rand(1.5, 2.8), i % 3 ? (toxic ? '#d8ff8a' : '#fff0b0') : toxic ? '#9aff3a' : '#ff8a3a', 2.8, 0.035);
    }
    // Embers that float and wink out after the blast
    if (!lite)
      for (let i = 0; i < radius / 14; i++) {
        const a = rand(0, Math.PI * 2);
        const d = rand(0, radius * 0.7);
        this.spark(x + Math.cos(a) * d, y + Math.sin(a) * d, rand(0, Math.PI * 2), rand(20, 70), rand(0.8, 1.5), rand(1.5, 2.5), toxic ? '#b6ff3a' : Math.random() < 0.5 ? '#ffb347' : '#ff6a1f', 1.5, 0.08);
      }
    // Scorch mark.
    if (toxic || !drawBurn(this.dctx, x, y, radius * 0.72)) this.scorch(x, y, radius, toxic);
    // Far-off blasts (a teammate's) shake the screen less.
    const far = clamp(1 - (Math.hypot(this.p.x - x, this.p.y - y) - 300) / 900, 0.15, 1);
    if (radius >= BIG_BLAST && far > 0.35) this.bigBlast(x, y, clamp((radius - BIG_BLAST) / 140, 0.15, 1) * far);
    if (radius >= 130 && far > 0.5) this.hitstop = Math.max(this.hitstop, 0.04);
    this.sfx.play(toxic ? 'splat' : 'explode', (toxic ? 1 : Math.min(1, radius / 130)) * Math.max(0.35, far), clamp((x - this.cam.x) / (this.w / 2 / (this.zoom || 1) || 400), -1, 1) * 0.5, 0, clamp((110 / radius) ** 0.35, 0.72, 1.25));
  }

  /** A soft burnt patch with streaks splayed out. */
  private scorch(x: number, y: number, radius: number, toxic: boolean) {
    const d = this.dctx;
    d.globalAlpha = 0.4;
    d.drawImage(glowSprite(toxic ? '#466e0a' : '#0a0806'), x / 2 - radius / 2.6, y / 2 - radius / 2.6, radius / 1.3, radius / 1.3);
    d.globalAlpha = 1;
    d.strokeStyle = toxic ? 'rgba(60,100,10,0.2)' : 'rgba(0,0,0,0.2)';
    d.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const a = rand(0, Math.PI * 2);
      const r0 = radius / 4;
      const r1 = radius * rand(0.32, 0.5);
      d.lineWidth = rand(1, 2.6);
      d.beginPath();
      d.moveTo(x / 2 + (Math.cos(a) * r0) / 2, y / 2 + (Math.sin(a) * r0) / 2);
      d.lineTo(x / 2 + (Math.cos(a) * r1) / 2, y / 2 + (Math.sin(a) * r1) / 2);
      d.stroke();
    }
  }

  private activatePower(kind: PowerKind) {
    const def = POWERUPS[kind];
    // Power-ups count for the whole squad.
    if (this.net === 'host') this.netSend?.(null, { t: 'pw', k: kind });
    this.showBanner(def.name, '', def.color);
    this.sfx.play('power');
    this.flare(def.color, 0.35);
    if (kind === 'nuke') {
      this.sfx.play('nuke');
      this.flare('#ffffff', 1.1, this.p, 1);
      this.bigBlast(this.p.x, this.p.y - 1, 1);
      for (const z of this.zombies) {
        if (z.dead || this.net === 'client') continue;
        this.as(this.whose(z), () => {
          if (isBoss(z)) return this.damageZombie(z, z.maxHp * 0.2, 0, false, 0);
          z.how = 'blast';
          this.killZombie(z, Math.atan2(z.y - this.p.y, z.x - this.p.x));
        });
      }
      return;
    }
    this.active[kind] = def.duration * (1 + this.gear.power);
  }


  /** Blades, drones and shockwaves grow with the best gun you carry: at the strength of wave 1 nobody would notice them by wave 10. */
  private get ownPower() {
    return this.stats.damage * DMG_UP(Math.max(...this.weapons.map((w) => (w.loaner ? 1 : w.level))));
  }

  private updateOrbitals(dt: number) {
    const p = this.p;
    const { blades: n, bladeFrost: halo } = this.stats;
    if (n > 0) {
      this.bladeAngle += dt * BLADE_SPIN;
      for (let i = 0; i < n; i++) {
        const a = this.bladeAngle + (i * Math.PI * 2) / n;
        const br = bladeRadius(halo);
        const bx = p.x + Math.cos(a) * br;
        const by = p.y + Math.sin(a) * br;
        for (const z of this.zombies) {
          if (z.dead || z.bladeCd > 0) continue;
          if (Math.hypot(z.x - bx, z.y - by) < z.r + 13) {
            z.bladeCd = 0.3;
            if (halo && this.net !== 'client') this.chill(z, HALO_CHILL);
            this.how = 'slice';
            this.damageZombie(z, 38 * this.ownPower * (halo ? 1.5 : 1), Math.atan2(z.y - p.y, z.x - p.x), false, 220, false, halo ? 8 : 0);
            this.how = undefined;
          }
        }
      }
    }
    while (this.droneT.length < this.stats.drones) this.droneT.push(Math.random() * 0.5);
    for (let i = 0; i < this.stats.drones; i++) {
      this.droneT[i] -= dt;
      // Nothing to shoot for a while: it looks where you look.
      if (this.droneT[i] < -0.4) this.droneLook[i] = swing(this.droneLook[i] ?? p.angle, p.angle, dt * 5);
      if (this.droneT[i] > 0) continue;
      const a = this.droneShot(this.p, i, this.stats.drones, 24 * this.ownPower);
      if (a === null) continue;
      this.droneT[i] = 0.5 / this.stats.droneRate;
      this.droneLook[i] = a;
    }
  }

  /** One of the `n` drones around somebody shoots at the closest zombie. Returns the direction. A friend's only looks like it. */
  private droneShot(who: { x: number; y: number }, i: number, n: number, dmg: number, ghost = false) {
    const d = this.dronePos(who, i, n);
    const t = this.nearestZombie(d.x, d.y, 480);
    if (!t) return null;
    const a = Math.atan2(t.y - d.y, t.x - d.x);
    this.bullets.push({ kind: 'bullet', x: d.x, y: d.y, vx: Math.cos(a) * 900, vy: Math.sin(a) * 900, dmg, life: 0.6, max: 0.6, pierce: 0, ricochet: 0, hits: [], color: '#7ef0ff', width: 2, canExplode: false, ghost });
    this.addLight(d.x, d.y, 80, 0.06, '#7ef0ff');
    this.addFlash(d.x + Math.cos(a) * 13, d.y + Math.sin(a) * 13, a, 'star', '#7ef0ff', 0.32, 0.06);
    this.sfx.play('smg', ghost ? 0.15 : 0.4);
    return a;
  }

  private dronePos(who: { x: number; y: number }, i: number, n: number) {
    const a = this.runTime * 1.6 + (i * Math.PI * 2) / Math.max(1, n);
    return { x: who.x + Math.cos(a) * 44, y: who.y + Math.sin(a) * 44 - 6 };
  }

  /** Something landed in your pocket. */
  private lootSpark(color: string) {
    if (this.flashes.length < 14) this.addFlash(this.p.x + rand(-13, 13), this.p.y + rand(-13, 13), rand(0, 1.5), 'glint', color, 0.5, 0.16);
  }

  /** How much a medkit would give somebody. */
  private missing(p: Someone) {
    return (p === this.p ? this.stats.maxHp : (p as Ally).maxHp) - p.hp;
  }

  private updatePickups(dt: number) {
    const ts = this.playing();
    if ((this.heapT -= dt) <= 0) {
      this.heapT = 0.25;
      heapUp(this.pickups);
    }
    const keep: Pickup[] = [];
    for (const pk of this.pickups) {
      if (this.covered(pk)) {
        pk.held = true;
        keep.push(pk);
        continue;
      }
      if (pk.held) {
        // The boss just blew: everything it carried bursts out before it comes to you.
        const a = rand(0, Math.PI * 2);
        const s = pk.kind === 'crate' ? 200 : rand(800, 1700);
        pk.vx = Math.cos(a) * s;
        pk.vy = Math.sin(a) * s;
        pk.held = pk.pulled = false;
        pk.air = 0;
        pk.fly = 0.26;
      }
      if (pk.fly && (pk.fly = Math.max(0, pk.fly - dt)) === 0 && this.clearT >= 0 && pk.kind !== 'health') pk.pulled = true;
      pk.age = (pk.age ?? 0) + dt;
      // Floats to whoever is closest; with the magnet perk it comes from further away. A medkit waits for somebody who needs it.
      const care = pk.kind === 'health' ? ts.filter((t) => this.missing(t) >= 1) : ts;
      const p = pk.into ?? (care.length > 1 ? this.nearest(care, pk.x, pk.y) : care[0]);
      const dx = (p?.x ?? 0) - pk.x;
      const dy = (p?.y ?? 0) - pk.y;
      const d = Math.hypot(dx, dy) || 1;
      if (p && !pk.fly && !pk.pulled) {
        const magnet = 110 * (p === this.p || !this.net ? this.stats.magnet : ((p as Ally).boons?.magnet ?? 1));
        // XP gems reach a little further than cash: walking near the fight should be enough.
        const reach = pk.kind === 'xp' ? 1.4 : 1;
        // Nor does a medkit come running for a scratch.
        pk.pulled = !!pk.into || (d < magnet * reach && (pk.kind !== 'health' || this.missing(p as Someone) >= SCRATCH));
      }
      let closer = 0;
      if (p && pk.pulled) closer = chase(pk, dx, dy, d, dt);
      else {
        pk.pulled = false;
        pk.air = 0;
        pk.vx *= Math.exp(-dt * 5);
        pk.vy *= Math.exp(-dt * 5);
      }
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      if (pk.into) {
        if (!pk.into.gone && d - closer > 5) keep.push(pk);
        continue;
      }
      if (p && d - Math.max(0, closer) < PLAYER_R + 8) {
        pk.gone = true;
        if (pk.kind === 'cash') {
          this.shareCash(pk.value);
          this.sfx.play('coin');
          if (p === this.p) this.lootSpark('#ffd86a');
        } else if (pk.kind === 'crate') this.openCrates(pk);
        else if (p !== this.p) this.netSend?.((p as Ally).id, { t: 'heal', v: pk.value });
        else if (pk.kind === 'xp') {
          this.gainXp(pk.value);
          this.sfx.play('gem');
          this.lootSpark('#7ad8ff');
        } else this.heal(pk.value);
        continue;
      }
      keep.push(pk);
    }
    this.pickups = keep;
    this.powers = this.powers.filter((pw) => {
      pw.life -= dt;
      if (!this.covered(pw) && ts.some((p) => Math.hypot(pw.x - p.x, pw.y - p.y) < PLAYER_R + 18)) {
        this.activatePower(pw.kind);
        return false;
      }
      return pw.life > 0;
    });
  }

  private heal(v: number) {
    if (this.has('d-heal')) v = Math.round(v / 2);
    this.p.hp = Math.min(this.stats.maxHp, this.p.hp + v);
    this.addText(this.p.x, this.p.y - 26, `+${Math.round(v)}`, '#5dff7a', 15);
    this.sfx.play('buy');
  }

  /** There is something in it for everybody. */
  private openCrates(pk: Pickup) {
    this.openCrate(pk);
    this.tellAll({ t: 'crate', l: pk.value });
  }

  private openCrate(pk: Pickup) {
    const it = rollGear(this.wave, pk.value);
    const def = gearDef(it.id)!;
    const scrapped = meta.addGear(it);
    this.loot.push(it);
    const color = RARITY_COLOR[it.rarity];
    this.showShout(`${it.rarity.toUpperCase()} LOOT!`, color);
    this.award({ on: 'plate', icon: def.icon, what: `${it.rarity} gear`, name: def.name, gain: scrapped ? `+${scrapped} 🧠 stash full` : def.desc(gearValue(it)), color });
    this.addText(pk.x, pk.y - 20, `${def.icon} ${it.rarity.toUpperCase()}`, color, 18);
    this.addLight(pk.x, pk.y, 220, 0.5, color);
    this.ring({ x: pk.x, y: pk.y, r: 0, max: 90, life: 0.5, color: 'rgba(255,210,63,' });
    this.sfx.play(it.rarity === 'legendary' || it.rarity === 'epic' ? 'levelup' : 'power');
  }

  /** Puts down the next deployable from the kit, just in front of you. */
  private deploy() {
    const kind = this.kit.shift();
    if (!kind) return;
    const p = this.p;
    if (this.net === 'client') this.netSend?.(null, { t: 'dep', k: kind, x: Math.round(p.x), y: Math.round(p.y), a: Math.round(p.angle * 100) / 100 });
    else this.placeDeploy(kind, p);
    this.sfx.play('clank');
  }

  /** Puts a deployable down in front of someone (you, or a co-op guest on the host). */
  private placeDeploy(kind: DeployKind, p: { x: number; y: number; angle: number }, by = '') {
    const before = this.deploys.length;
    const at = (dist: number) => {
      const o = { x: p.x + Math.cos(p.angle) * dist, y: p.y + Math.sin(p.angle) * dist };
      this.collideWalls(o, 24);
      return o;
    };
    const base = { hp: 1, maxHp: 1, t: 0, life: Infinity, angle: p.angle, by };
    if (kind === 'mine') {
      // Three mines in a little arc.
      for (let i = -1; i <= 1; i++) {
        const a = p.angle + i * 0.6;
        const o = { x: p.x + Math.cos(a) * 60, y: p.y + Math.sin(a) * 60 };
        this.collideWalls(o, 12);
        this.deploys.push({ ...base, kind, ...o, t: 0.8, r: 10 });
      }
    } else if (kind === 'turret') this.deploys.push({ ...base, kind, ...at(44), hp: 260, maxHp: 260, life: 60, r: 16 });
    else if (kind === 'barricade') this.deploys.push({ ...base, kind, ...at(56), hp: 700 + this.grade * 25, maxHp: 700 + this.grade * 25, r: 30 });
    else this.deploys.push({ ...base, kind, ...at(40), hp: 200, maxHp: 200, life: 40, r: 16 });
    // It lands with a thump of dust.
    for (const d of this.deploys.slice(before)) {
      const n = kind === 'mine' ? 5 : 12;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rand(-0.2, 0.2);
        this.spawnParticle(d.x + Math.cos(a) * d.r * 0.8, d.y + Math.sin(a) * d.r * 0.8, Math.cos(a) * rand(50, 110), Math.sin(a) * rand(50, 110), rand(0.4, 0.7), rand(5, 8), 'rgba(150,142,128,0.35)', 4, false, false, 16);
      }
    }
  }

  private pushOut(o: { x: number; y: number }, r: number, d: { x: number; y: number; r: number }) {
    const dx = o.x - d.x;
    const dy = o.y - d.y;
    const dist = Math.hypot(dx, dy) || 0.01;
    const min = r + d.r;
    if (dist >= min) return;
    o.x = d.x + (dx / dist) * min;
    o.y = d.y + (dy / dist) * min;
  }

  private updateDeploys(dt: number) {
    const p = this.p;
    const client = this.net === 'client';
    for (const d of this.deploys) {
      if (d.life !== Infinity && this.state === 'playing') d.life -= dt;
      d.t -= dt;
      d.age = (d.age ?? 0) + dt;
      if (d.kind === 'turret') {
        // The gun swings round to its target. With nobody in reach it looks about.
        d.kick = Math.max(0, (d.kick ?? 0) - dt * 9);
        const scan = d.t < -0.8 ? Math.sin(d.age * 1.1) * 0.7 : 0;
        d.look = swing(d.look ?? d.angle, d.angle + scan, dt * (scan ? 2.5 : 16));
      }
      if (client && d.kind !== 'medic') continue;
      if (d.kind === 'turret' && d.t <= 0) {
        const t = this.nearestZombie(d.x, d.y, 380);
        if (t) {
          d.t = 0.16;
          const want = Math.atan2(t.y - d.y, t.x - d.x);
          d.angle = want;
          this.turretFx(d);
          const a = want + rand(-0.05, 0.05);
          const mx = d.x + Math.cos(a) * 22;
          const my = d.y + Math.sin(a) * 22;
          this.bullets.push({ kind: 'bullet', x: mx, y: my, from: { x: d.x, y: d.y }, vx: Math.cos(a) * 1000, vy: Math.sin(a) * 1000, dmg: 15 * this.boonsFor(d.by).power * (1 + 0.05 * this.grade), life: 0.5, max: 0.5, pierce: 0, ricochet: 0, hits: [], color: '#ffe08a', width: 2.5, canExplode: false, by: d.by });
          this.addLight(mx, my, 90, 0.05, '#ffd080');
          this.sfx.play('smg', 0.35);
        }
      } else if (d.kind === 'mine' && d.t <= 0) {
        if (this.zombies.some((z) => !z.dead && z.def.kind !== 'egg' && Math.hypot(z.x - d.x, z.y - d.y) < z.r + 18)) {
          d.hp = 0;
          this.as(d.by, () => this.explode(d.x, d.y, 220 * this.killerBoons.power * (1 + 0.04 * this.grade), 120, 0));
        }
      } else if (d.kind === 'medic') {
        if (Math.hypot(p.x - d.x, p.y - d.y) < 90 && p.hp < this.stats.maxHp && !this.down) {
          p.hp = Math.min(this.stats.maxHp, p.hp + 9 * dt);
          if (d.t <= 0) {
            d.t = 0.5;
            this.addText(p.x + rand(-10, 10), p.y - 24, '+', '#5dff7a', 16);
          }
        }
        if (Math.random() < dt * 2) this.addLight(d.x, d.y, 160, 0.5, '#5dff7a');
      }
    }
    if (client) return;
    const gone = this.deploys.filter((d) => d.hp <= 0 || d.life <= 0);
    for (const d of gone) {
      if (d.kind === 'mine') continue;
      const sand = d.kind === 'barricade';
      for (let i = 0; i < 12; i++) this.spawnParticle(d.x, d.y, rand(-200, 200), rand(-200, 200), rand(0.3, 0.7), rand(3, 7), sand ? '#a8885a' : '#6a7078', 4, !sand, false);
      for (let i = 0; i < 8; i++) this.spawnParticle(d.x + rand(-12, 12), d.y + rand(-d.r, d.r), rand(-70, 70), rand(-70, 70), rand(0.6, 1.1), rand(8, 13), sand ? 'rgba(176,148,104,0.4)' : 'rgba(70,72,76,0.45)', 3, false, false, 22);
      if (d.hp <= 0) this.sfx.play('plate');
      // A machine that is torn apart shorts out.
      if (d.hp <= 0 && !sand) {
        this.addLight(d.x, d.y, 150, 0.3, '#ffb060');
        this.addFlash(d.x, d.y, 0, 'glint', '#ffe0a0', 1.6, 0.16);
        for (let i = 0; i < 14; i++) this.spark(d.x, d.y, rand(0, Math.PI * 2), rand(160, 460), rand(0.2, 0.5), rand(1.4, 2.4), '#ffd080', 3);
      }
    }
    if (gone.length) this.deploys = this.deploys.filter((d) => !gone.includes(d));
  }

  /** One shot of a turret, for the eye: it fires its two barrels in turn. */
  private turretFx(d: Deployable) {
    d.shots = (d.shots ?? 0) + 1;
    d.kick = 1;
    const a = (d.look = swing(d.look ?? d.angle, d.angle, 0.9));
    const side = d.shots % 2 ? 3.2 : -3.2;
    const c = Math.cos(a);
    const n = Math.sin(a);
    this.addFlash(d.x + c * 29 - n * side, d.y + n * 29 + c * side, a, 'star', '#ffd080', 0.5, 0.055);
    if (d.shots % (this.liteZombies ? 6 : 2) === 0) this.dropCasing({ x: d.x - c * 12, y: d.y - n * 12 }, a, WEAPON_BY_ID.get('smg')!);
  }

  /** A solid thing `h` above the floor, turned by `a`, with the shadow it throws. Ends with the canvas turned: call unturn() after the last. */
  private putTool(name: Tool, x: number, y: number, a = 0, h = 0, scale = 1, shade: Tool = name) {
    if (!this.sees(x, y, 50)) return;
    const ctx = this.ctx;
    this.turnTo(x + 1.5 + h * 0.6, y + 2 + h * 0.7, a);
    ctx.globalAlpha = 0.55;
    drawToolShadow(ctx, shade, scale);
    ctx.globalAlpha = 1;
    this.turnTo(x, y, a);
    drawTool(ctx, name, scale);
  }

  /** Something a boss put in the world (src/fx.ts). Leaves the canvas turned, like putTool. */
  private putPiece = (name: Piece, x: number, y: number, a: number, scale: number, alpha: number) => {
    if (!this.sees(x, y, 40)) return;
    this.turnTo(x, y, a);
    this.ctx.globalAlpha = alpha;
    drawPiece(this.ctx, name, scale);
  };

  /** A thing standing on the floor that never turns, with its shadow. */
  private putProp(name: 'pod' | 'drive' | 'gen', x: number, y: number, h: number) {
    if (!this.sees(x, y, 80)) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x + 1.5 + h * 0.6, y + 2 + h * 0.7);
    ctx.globalAlpha = 0.55;
    drawPieceShadow(ctx, name);
    ctx.translate(-1.5 - h * 0.6, -2 - h * 0.7);
    ctx.globalAlpha = 1;
    drawPiece(ctx, name);
    ctx.restore();
  }

  private drawDeploys() {
    const ctx = this.ctx;
    for (const d of this.deploys) {
      const age = d.age ?? 1;
      // Dropped from the hand: a little big at first, then flat on the floor.
      const drop = age < 0.16 ? 1 - age / 0.16 : 0;
      const s = 1 + drop * 0.35;
      const h = drop * 14;
      const hurt = d.hp / d.maxHp;
      if (d.kind === 'mine') this.putTool('mine', d.x, d.y, d.x, h, s);
      else if (d.kind === 'barricade') this.putTool(hurt < 0.5 ? 'sandbags_torn' : 'sandbags', d.x, d.y, d.angle, h, s);
      else if (d.kind === 'turret') {
        const a = d.look ?? d.angle;
        const kick = (d.kick ?? 0) ** 2 * 2.6;
        this.putTool('turret_base', d.x, d.y, 0, h, s);
        this.putTool('turret_gun', d.x - Math.cos(a) * kick, d.y - Math.sin(a) * kick, a, h + 5, s);
      } else {
        // The reach of the healing, with a wave that runs out to its edge.
        const q = (this.clock * 0.7) % 1;
        for (const [r, alpha] of [[90, 0.5 + 0.1 * Math.sin(this.clock * 3)], [90 * q, 0.45 * (1 - q)]] as const) {
          this.turnTo(d.x, d.y, this.clock * 0.25);
          ctx.globalAlpha = alpha;
          ctx.drawImage(healField(), -r, -r, r * 2, r * 2);
        }
        this.putTool('medstation', d.x, d.y, 0, h, s);
      }
      // Health or time left
      if (d.kind === 'mine') continue;
      const frac = d.life !== Infinity ? Math.min(hurt, d.life / (d.kind === 'turret' ? 60 : 40)) : hurt;
      if (frac >= 0.999) continue;
      this.unturn();
      bar(ctx, d.x - 16, d.y - d.r - 14, 32, 3, frac, frac > 0.4 ? '#5dff7a' : '#ff5a4a');
    }
    this.unturn();
    ctx.globalAlpha = 1;
  }

  private gainCash(v: number) {
    this.cash += v;
    this.earned += v;
    this.cashPulse = 0.2;
  }

  private updateEffects(dt: number, rawDt: number) {
    // Blood dries out and fades. In steps: tiny amounts would round away to nothing on an 8 bit canvas.
    this.dryT += dt;
    if (this.dryT > 5) {
      this.dryT = 0;
      this.fadeDecals(0.07);
    }
    const ps: Particle[] = [];
    for (const q of this.particles) {
      q.life -= dt;
      if (q.life <= 0) {
        if (q.casing) {
          const [kind, vol, pitch] = q.casing.lands;
          this.sfxAt(kind, q.x, q.y, vol, pitch);
          // Only some stay, dulled, so a long fight doesn't turn the floor into confetti.
          if (Math.random() < 0.3) {
            this.dctx.globalAlpha = 0.45;
            this.drawCasing(this.dctx, q, 0.5);
            this.dctx.globalAlpha = 1;
          }
        } else if (q.decal && Math.random() < 0.6) {
          // A droplet, stretched the way it was flying.
          this.dctx.fillStyle = dried(q.color);
          this.dctx.globalAlpha = 0.75;
          this.dctx.beginPath();
          this.dctx.ellipse(q.x / 2, q.y / 2, q.size / 2.6, q.size / 4.4, Math.atan2(q.vy, q.vx), 0, Math.PI * 2);
          this.dctx.fill();
          this.dctx.globalAlpha = 1;
        }
        continue;
      }
      const k = Math.exp(-dt * q.drag);
      q.vx *= k;
      q.vy *= k;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.size = Math.max(0.5, q.size + q.grow * dt);
      if (q.casing) q.casing.a += q.casing.spin * k * dt;
      ps.push(q);
    }
    this.particles = ps.length > 1100 ? ps.slice(ps.length - 1100) : ps;
    this.texts = this.texts.filter((t) => {
      t.life -= rawDt;
      if (t.pop !== undefined) t.pop += rawDt;
      t.y -= (t.zid !== undefined ? 26 : 40) * rawDt;
      return t.life > 0;
    });
    this.rings = this.rings.filter((r) => {
      r.life -= dt;
      r.r += (r.max - r.r) * Math.min(1, dt * 14);
      return r.life > 0;
    });
    this.lights = this.lights.filter((l) => (l.life -= dt) > 0);
    this.ghosts = this.ghosts.filter((g) => (g.life -= dt) > 0);
    this.bolts = this.bolts.filter((b) => (b.life -= dt) > 0);
    this.beams = this.beams.filter((b) => (b.life -= dt) > 0);
    this.flashes = this.flashes.filter((f) => (f.life -= dt) > 0);
    this.booms = this.booms.filter((b) => (b.life -= dt) > 0);
    this.wrecks = this.wrecks.filter((w) => this.burnWreck(w, dt) && updateWreck(w, dt));
    for (const z of this.zombies) if (z.jolt) z.jolt = z.jolt > 0.3 ? z.jolt * Math.exp(-dt * 16) : 0;
    if (this.subtitle.t > 0) this.subtitle.t -= rawDt;
    this.rig.settle(rawDt);
    this.updateStages(dt);
    this.kick = Math.max(0, this.kick - rawDt * fxFor(this.weapons[this.wi]?.def.id).recoil.rec);
    if (this.eject && (this.eject.t -= dt) <= 0) {
      if (this.weapons[this.wi]?.def === this.eject.def) this.dropCasing(this.p, this.p.angle, this.eject.def);
      this.eject = null;
    }
    this.zoomKick = Math.max(0, this.zoomKick - rawDt * 0.4);
    if (this.banner.t > 0) this.banner.t -= rawDt;
    if (this.shout.t > 0) this.shout.t -= rawDt;
    if (this.cashPulse > 0) this.cashPulse -= rawDt;
    // It spins while money comes in, and stops with its face to you.
    if (this.cashPulse > 0 || this.coinTurn > 0) {
      this.coinTurn += rawDt;
      if (this.coinTurn >= COIN_ROUND) this.coinTurn = this.cashPulse > 0 ? this.coinTurn - COIN_ROUND : 0;
    }
    if (this.xpPulse > 0) this.xpPulse -= rawDt;
    if (this.brainsPulse > 0) this.brainsPulse -= rawDt;
    if (this.comboPop > 0) this.comboPop -= rawDt;
    if (this.burstT > 0) this.burstT -= rawDt;
    this.haptics.tick(rawDt);
    this.news.tick(rawDt, this.banner.t > 0 || this.shout.t > 0 || this.subtitle.t > 0 || !!this.coach?.guiding);
    // Whoever is on the radio pushes the small news up.
    const { radioBox } = this;
    this.newsUp += ((radioBox ? radioBox.h + 6 : 0) - this.newsUp) * (1 - Math.exp(-rawDt * 14));
    if (this.glare.t > 0) this.glare.t -= rawDt;
    if (this.perkFx.t > 0 && (this.perkFx.t -= rawDt) <= 0) this.perkLands();
  }

  private spawnParticle(x: number, y: number, vx: number, vy: number, life: number, size: number, color: string, drag: number, decal: boolean, glow: boolean, grow = 0, drop = false) {
    this.particles.push({ x, y, vx, vy, life, max: life, size, grow, color, drag, decal, glow, drop });
  }

  /** A spark that draws as a motion streak (impacts, debris, embers). */
  private spark(x: number, y: number, a: number, speed: number, life: number, size: number, color: string, drag = 5, streak = 0.03) {
    this.particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life, max: life, size, grow: 0, color, drag, decal: false, glow: true, streak });
  }

  private addFlash(x: number, y: number, a: number, style: FlashStyle | 'glint', color: string, size: number, life: number) {
    if (style === 'none') return;
    if (this.flashes.length > 60) this.flashes.shift();
    this.flashes.push({ x, y, a, life, max: life, size, style, color, variant: Math.floor(Math.random() * 3) });
  }

  /** Flamethrower and freeze ray: the steady jet at the nozzle. */
  private nozzleFx(from: { x: number; y: number }, a: number, def: WeaponDef) {
    const fx = fxFor(def.id);
    const d = (6 + def.length) * HERO_SCALE;
    this.addFlash(from.x + Math.cos(a) * d, from.y + Math.sin(a) * d, a, fx.flash, fx.glow, fx.size * rand(0.8, 1.2), 0.07);
  }

  /** Muzzle flash, light, smoke and brass for one shot of a gun (yours or a teammate's). */
  private muzzleFx(x: number, y: number, a: number, def: WeaponDef, rage = false, from?: { x: number; y: number }) {
    const fx = fxFor(def.id);
    const lite = this.liteZombies;
    const glow = rage ? '#ff8a2a' : fx.glow;
    if (from) {
      // The soldier is drawn bigger than their hitbox: put the flash on the barrel you see.
      x = from.x + Math.cos(a) * (6 + def.length) * HERO_SCALE;
      y = from.y + Math.sin(a) * (6 + def.length) * HERO_SCALE;
    }
    const heavy = fx.flash === 'blast' || fx.flash === 'long' || fx.flash === 'cone';
    this.addFlash(x, y, a + rand(-0.05, 0.05), fx.flash, glow, fx.size * rand(0.85, 1.15), heavy ? 0.11 : 0.065);
    // Guns this fast would stack lights and smoke on top of each other: every third shot carries them.
    const rapid = def.fireRate >= 15;
    const third = !rapid || Math.random() < 0.34;
    if (fx.flash !== 'snap' && third) this.addLight(x, y, 130 + 80 * fx.size, rapid ? 0.12 : 0.07, glow);
    // A few hot sparks thrown out of the barrel.
    const sparks = fx.flash === 'cone' ? 6 : fx.flash === 'energy' ? 4 : fx.flash === 'none' || fx.flash === 'snap' ? 0 : 3;
    for (let i = 0; i < (lite || rapid ? sparks >> 1 : sparks); i++) this.spark(x, y, a + rand(-0.5, 0.5), rand(220, 520), rand(0.06, 0.14), rand(1.2, 2.2), fx.flash === 'energy' ? fx.spark : '#fff2b0', 7, 0.025);
    // Gun smoke drifting off the muzzle.
    if (fx.flash !== 'energy' && fx.flash !== 'none' && fx.flash !== 'snap' && third && (!lite || Math.random() < 0.4)) {
      this.spawnParticle(x, y, Math.cos(a) * rand(30, 70) + rand(-15, 15), Math.sin(a) * rand(30, 70) + rand(-15, 15), rand(0.5, 0.8), 6, `rgba(170,170,170,${fx.flash === 'cone' || fx.flash === 'blast' ? 0.3 : 0.2})`, 3, false, false, 16 * fx.size);
    }
    if (fx.flash === 'blast') {
      // Rocket backblast out of the back of the tube.
      const bx = x - Math.cos(a) * (def.length + 18);
      const by = y - Math.sin(a) * (def.length + 18);
      this.addFlash(bx, by, a + Math.PI, 'puff', '#ffb347', fx.size * 0.8, 0.09);
      for (let i = 0; i < (lite ? 2 : 5); i++) {
        const ba = a + Math.PI + rand(-0.5, 0.5);
        this.spawnParticle(bx, by, Math.cos(ba) * rand(80, 220), Math.sin(ba) * rand(80, 220), rand(0.5, 0.9), 8, 'rgba(150,150,150,0.3)', 4, false, false, 26);
      }
    }
    if (fx.flash === 'long') {
      // Sniper: the shot's pressure wave pops a little ring of dust at the muzzle.
      this.rings.push({ x, y, r: 4, max: 34, life: 0.16, color: 'rgba(255,240,200,' });
    }
    if (fx.casing && from && (!lite || Math.random() < 0.3) && (def.fireRate < 15 || Math.random() < 0.5)) {
      if (fx.ejectT && from === this.p) this.eject = { t: fx.ejectT, def };
      else this.dropCasing(from, a, def);
    }
  }

  /** Brass (or a fat red shell) flies out to the right, tumbles and stays on the floor. */
  private dropCasing(from: { x: number; y: number }, a: number, def: WeaponDef) {
    const shell = fxFor(def.id).casing === 'shell';
    const side = a + Math.PI / 2 + rand(-0.4, 0.3);
    const sp = rand(260, 420);
    const life = rand(0.45, 0.7);
    const size = def.id === 'sniper' ? 1.9 : 1.35;
    this.particles.push({
      x: from.x + Math.cos(a) * 14, y: from.y + Math.sin(a) * 14, vx: Math.cos(side) * sp - Math.cos(a) * 40, vy: Math.sin(side) * sp - Math.sin(a) * 40,
      life, max: life, size: 1, grow: 0, color: shell ? '#d8352c' : '#e6b84e', drag: 5, decal: false, glow: false,
      casing: { w: (shell ? 8 : 5) * size, h: (shell ? 4 : 2) * size, a: rand(0, 6), spin: rand(12, 30) * (Math.random() < 0.5 ? -1 : 1), lands: shell ? ['casing', 0.6, 0.5] : ['casing', 1, def.id === 'sniper' ? 0.78 : 1] },
    });
  }

  /** The empty magazine falls to your left and stays there. */
  private dropMag() {
    const { x, y, angle: a } = this.p;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = 16 * HERO_SCALE;
    const off = -9 * HERO_SCALE;
    const sp = rand(60, 110);
    this.particles.push({
      x: x + c * at - s * off, y: y + s * at + c * off, vx: s * sp + this.p.vx * 0.5, vy: -c * sp + this.p.vy * 0.5,
      life: 0.5, max: 0.5, size: 1, grow: 0, color: '#23272d', drag: 4, decal: false, glow: false,
      casing: { w: 12, h: 5.5, a, spin: rand(4, 9) * (Math.random() < 0.5 ? -1 : 1), rim: '#59626d', lands: ['empty', 0.5, 0.7] },
    });
  }

  private drawCasing(c: CanvasRenderingContext2D, q: Particle, scale: number) {
    const { w, h, a, rim } = q.casing!;
    under(c, place(q.x * scale, q.y * scale, a, scale), () => {
      c.fillStyle = q.color;
      c.fillRect(-w / 2, -h / 2, w, h);
      c.fillStyle = rim ?? '#ffe9a8'; // the brass rim
      c.fillRect(-w / 2, -h / 2, w * 0.28, h);
    });
  }

  /** The gun jumps in your hands and the view is knocked back, each gun its own way. */
  private kickGun(def: WeaponDef) {
    const { twist, cam } = fxFor(def.id).recoil;
    this.kick = 1;
    this.shotAt = this.clock;
    this.kickTwist = rand(-twist, twist);
    if (settings.shake) this.rig.push(this.p.angle, cam);
  }

  /** A shot landed on a zombie: a hot flare and sparks thrown back at the shooter. */
  private hitFx(x: number, y: number, a: number, fxId: string | undefined, crit: boolean, blood: string) {
    const fx = fxFor(fxId);
    const lite = this.liteZombies;
    const back = a + Math.PI;
    if (crit) {
      this.addFlash(x, y, Math.random() * 6, 'glint', '#ffd23f', 1.1, 0.12);
      this.rings.push({ x, y, r: 4, max: 30, life: 0.18, color: 'rgba(255,230,140,' });
    }
    const sparks = (n: number, dir: number, spread: number, lo: number, hi: number, size: number) => {
      for (let i = 0; i < (lite ? Math.ceil(n / 3) : n); i++) this.spark(x, y, dir + rand(-spread, spread), rand(lo, hi), rand(0.08, 0.18), size, fx.spark, 7);
    };
    const flare = (style: FlashStyle | 'glint', size: number, life: number) => {
      if (!crit && !lite) this.addFlash(x, y, back, style, fx.spark, size, life);
    };
    switch (fx.hit) {
      case 'tick':
        flare('star', 0.2, 0.04);
        sparks(crit ? 4 : 1, back, 0.9, 160, 340, 1.3);
        break;
      case 'punch':
        flare('star', 0.4, 0.06);
        sparks(crit ? 7 : 3, back, 0.8, 180, 420, 1.8);
        break;
      case 'shred':
        // Every pellet tears a chunk out of the far side.
        for (let i = 0; i < (lite ? 1 : 3); i++) this.spawnBlood(x, y, a + rand(-0.7, 0.7), blood, 1.8);
        sparks(crit ? 4 : 1, back, 1.2, 120, 300, 1.6);
        break;
      case 'pierce':
        // In small, out big: a tight jet along the shot.
        flare('star', 0.28, 0.05);
        sparks(crit ? 8 : 4, a, 0.22, 320, 640, 1.8);
        for (let i = 0; i < (lite ? 1 : 2); i++) this.spawnBlood(x, y, a + rand(-0.2, 0.2), blood, 1.7);
        break;
      case 'cut':
        for (const side of [1, -1]) sparks(crit ? 4 : 2, a + side * 1.45, 0.25, 220, 460, 1.7);
        break;
      case 'zap':
        flare('glint', 0.6, 0.09);
        sparks(crit ? 7 : 3, back, 3.1, 140, 300, 1.6);
        break;
    }
  }

  /** Sniper: the round leaves a thin streak of vapor hanging in the air along its path. */
  private vaporTrail(x: number, y: number, a: number, def: WeaponDef) {
    const len = this.rayWall(x, y, a, def.speed * def.life);
    this.beams.push({ x1: x, y1: y, x2: x + Math.cos(a) * len, y2: y + Math.sin(a) * len, life: 0.55, max: 0.55, color: '#fff4dc', width: 3, soft: true });
  }

  /** A shot hit a wall: sparks bounce off, a puff of dust, and a pock mark that stays. */
  private wallFx(x: number, y: number, vx: number, vy: number, fxId: string | undefined) {
    const fx = fxFor(fxId);
    const a = Math.atan2(vy, vx);
    const lite = this.liteZombies;
    for (let i = 0; i < (lite ? 2 : 4); i++) this.spark(x, y, a + Math.PI + rand(-1.1, 1.1), rand(180, 420), rand(0.08, 0.2), rand(1.2, 2), i ? fx.spark : '#ffffff', 6);
    this.addFlash(x, y, a + Math.PI, 'star', fx.spark, 0.3, 0.05);
    if (!lite) this.spawnParticle(x, y, -vx * 0.04 + rand(-20, 20), -vy * 0.04 + rand(-20, 20), rand(0.35, 0.6), 4, 'rgba(190,180,160,0.28)', 4, false, false, 18);
    this.dctx.fillStyle = 'rgba(0,0,0,0.5)';
    this.dctx.fillRect(x / 2 - 0.7, y / 2 - 0.7, 1.4, 1.4);
  }

  private spawnBlood(x: number, y: number, angle: number, color: string, scale = 1) {
    const s = rand(60, 260) * scale;
    this.spawnParticle(x, y, Math.cos(angle) * s, Math.sin(angle) * s, rand(0.2, 0.5), rand(2, 5) * Math.min(scale, 1.6), color, 7, true, false, 0, true);
  }

  /** Lights up the screen from a spot in the world, or tints its edges when there is none. */
  private flare(color: string, life: number, at: { x: number; y: number } | null = null, power = 0.6) {
    this.glare = { t: life, max: life, color, at: at && { x: at.x, y: at.y }, power };
  }

  private addLight(x: number, y: number, r: number, life: number, color: string) {
    // Lights of one color on one spot melt into one: added up, a chain of blasts would burn the screen white.
    for (const l of this.lights)
      if (l.color === color && Math.hypot(l.x - x, l.y - y) < Math.min(l.r, r) * 0.45) {
        l.r = Math.min(Math.max(l.r, r) * 1.05, Math.max(l.r, r * 1.6));
        l.x += (x - l.x) * 0.5;
        l.y += (y - l.y) * 0.5;
        if (life >= l.life) l.life = l.max = life;
        return;
      }
    if (this.lights.length > 70) this.lights.shift();
    this.lights.push({ x, y, r, life, max: life, color });
  }

  private addText(x: number, y: number, text: string, color: string, size: number): boolean {
    // Words ("WEAK SPOT!") show once per spot; a number that would land on another one steps aside.
    const word = !/\d/.test(text);
    const half = text.length * size * 0.32;
    if (word && this.texts.some((t) => t.text === text && Math.hypot(t.x - x, t.y - y) < 160)) return false;
    const touching = (t: FloatText) => Math.abs(t.y - y) < Math.max(size, t.size) && Math.abs(t.x - x) < half + t.text.length * t.size * 0.32;
    for (let tries = 0; tries < 4; tries++) {
      const hit = this.texts.find(touching);
      if (!hit) break;
      y = hit.y - Math.max(size, hit.size) - 1;
    }
    // Still crowded: the new number takes the old one's place.
    this.texts = this.texts.filter((t) => t.hurt !== undefined || !touching(t));
    if (this.texts.length > 50) this.texts.shift();
    this.texts.push({ x, y, text, color, size, life: 0.6 });
    return true;
  }

  /** The only thing that shakes the screen: a big explosion near you. */
  private bigBlast(x: number, y: number, strength: number) {
    this.haptics.play('blast');
    if (!settings.shake) return;
    this.rig.blast(Math.atan2(this.p.y - y, this.p.x - x), strength);
    this.zoomKick = Math.max(this.zoomKick, 0.02 + 0.05 * strength);
  }

  private collideWalls(o: { x: number; y: number }, r: number): boolean {
    // The edge of the map is not a wall that anything could end up behind.
    const { x, y } = o;
    o.x = clamp(x, BORDER + r, WORLD_W - BORDER - r);
    o.y = clamp(y, BORDER + r, WORLD_H - BORDER - r);
    let hit = o.x !== x || o.y !== y;
    for (const w of this.map.walls) {
      if (w.kind === 'border') continue;
      const cx = clamp(o.x, w.x, w.x + w.w);
      const cy = clamp(o.y, w.y, w.y + w.h);
      const dx = o.x - cx;
      const dy = o.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      hit = true;
      if (d2 > 0) {
        const d = Math.sqrt(d2);
        o.x = cx + (dx / d) * r;
        o.y = cy + (dy / d) * r;
      } else {
        // Center is inside the rect: push out along the shortest axis.
        const left = o.x - w.x;
        const right = w.x + w.w - o.x;
        const top = o.y - w.y;
        const bottom = w.y + w.h - o.y;
        const m = Math.min(left, right, top, bottom);
        if (m === left) o.x = w.x - r;
        else if (m === right) o.x = w.x + w.w + r;
        else if (m === top) o.y = w.y - r;
        else o.y = w.y + w.h + r;
      }
    }
    return hit;
  }

  private pointInWall(x: number, y: number) {
    for (const w of this.map.walls) if (x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h) return true;
    return false;
  }

  /** Where you are on the page. */
  heroAt() {
    const s = this.toScreen(this.p.x, this.p.y);
    return { x: s.x * this.input.unit, y: s.y * this.input.unit };
  }

  private toScreen(x: number, y: number) {
    return { x: (x - this.cam.x) * this.zoom + this.w / 2, y: (y - this.cam.y) * this.zoom + this.h / 2 };
  }

  // ---------------------------------------------------------------- co-op

  /** Sets up the squad for a co-op run. `players` includes you. */
  setSquad(role: 'host' | 'client', myId: string, players: Mate[]) {
    this.net = role;
    this.myId = myId;
    this.slot = players.find((p) => p.id === myId)?.slot ?? 0;
    this.allies = players.filter((p) => p.id !== myId).map((p) => this.ally(p, WORLD_W / 2 + ([-40, 40, 0, 0][p.slot] ?? 0), WORLD_H / 2 + ([0, 0, -40, 40][p.slot] ?? 0)));
  }

  private ally({ id, name, slot }: Mate, x: number, y: number): Ally {
    return { id, name, slot, x, y, nx: x, ny: y, vx: 0, vy: 0, angle: -Math.PI / 2, hp: 100, maxHp: 100, down: false, revive: 0, weapon: 'pistol', firing: false, dashing: false, fireT: 0, grace: 0, away: false, landed: true, since: 0, boons: boonsOf([1, 1]), droneT: 0, droneN: 0, droneLook: [] };
  }

  /** Somebody came or left in the middle of a run. */
  syncSquad(players: Mate[]) {
    for (const p of players) {
      if (p.id === this.myId || this.allies.some((a) => a.id === p.id)) continue;
      // Not on the field yet: they pick their things first.
      const a = this.ally(p, -900, -900);
      a.landed = false;
      a.since = this.clock;
      this.allies.push(a);
      this.toast(`${p.name} joined the squad`);
    }
    for (const a of this.allies) if (!players.some((p) => p.id === a.id)) this.toast(`${a.name} left the game`);
    this.allies = this.allies.filter((a) => players.some((p) => p.id === a.id));
  }

  /** Co-op host: what a friend has to know who comes in now. */
  briefing(): Briefing {
    const on = this.state !== 'between' && this.announced;
    return { cleared: on ? this.wave - 1 : this.wave, on: on || null, next: this.leader(), cash: Math.round(this.earned * 0.7) };
  }

  /** Co-op guests: into a run that is going on, or back to its last break because the host had to start again from there. */
  comeIn(n: Briefing) {
    this.sweep();
    this.zombies = [];
    this.wave = n.cleared;
    this.told(this.nextWave(), String(n.on ? n.on.b || n.on.c || '' : n.next));
    this.state = 'between';
    this.hostPaused = false;
    this.input.reset();
    this.getReady(this.nextWave());
  }

  /** What a newcomer gets to keep up with the others. */
  welcome(cash: number) {
    this.gainCash(cash);
  }

  /** Co-op guests who come in late land beside a friend, as soon as we know where that is. */
  landLate() {
    this.landing = true;
  }

  private landBeside() {
    const a = this.allies.find((x) => !x.down && !absent(x)) ?? this.allies[0];
    if (!a) return;
    this.landing = false;
    for (let i = 0; i < 24; i++) {
      const t = i * 2.4;
      const x = a.nx + Math.cos(t) * (56 + i * 4);
      const y = a.ny + Math.sin(t) * (56 + i * 4);
      const inside = x > BORDER + 40 && y > BORDER + 40 && x < WORLD_W - BORDER - 40 && y < WORLD_H - BORDER - 40;
      if (!inside || this.pointInWall(x, y)) continue;
      this.p.x = x;
      this.p.y = y;
      this.collideWalls(this.p, PLAYER_R);
      break;
    }
    this.cam = { x: this.p.x, y: this.p.y };
    this.ring({ x: this.p.x, y: this.p.y, r: 10, max: 120, life: 0.5, color: 'rgba(170,215,255,' });
    this.invT = Math.max(this.invT, 2);
  }

  /** Back to solo play. */
  leaveSquad() {
    this.net = '';
    this.myId = '';
    this.slot = 0;
    this.allies = [];
    this.netSend = null;
    this.down = false;
    this.hostPaused = this.hostAway = false;
  }

  /** How many friends are playing along right now. */
  private get mates() {
    return this.allies.filter((a) => !absent(a)).length;
  }

  private get boons(): Boons {
    const { damage, cash, magnet, frost, pyre, blades, bladeFrost, drones, droneRate } = this.stats;
    return { power: damage, pay: cash * (1 + Math.min(this.combo, 100) * 0.01), magnet, frost, pyre, blades, halo: bladeFrost, drones, droneRate };
  }

  private boonsFor(who = '') {
    return (who && this.allies.find((a) => a.id === who)?.boons) || this.boons;
  }

  /** The one behind the hit or the kill that is being worked out: you, or on the host maybe a friend. */
  private get killerBoons() {
    return this.boonsFor(this.killer);
  }

  /** Host: what happens in here is the doing of this player ('' = yours), so the kills are theirs too. */
  private as<T>(who: string | undefined, act: () => T) {
    const was = this.killer;
    this.killer = who ?? '';
    try {
      return act();
    } finally {
      this.killer = was;
    }
  }

  /** Whose kill it is when nobody pulls the trigger: a fire, a wall, a train. Who hit it last, or who is closest. */
  private whose(z: Zombie) {
    if (!this.allies.length) return '';
    return z.by ?? (this.nearest(this.targets(), z.x, z.y) as Partial<Ally>).id ?? '';
  }

  /** Co-op host: everyone who has been on the field gets this message, also those who are busy right now. */
  private tellAll(m: NetMsg) {
    for (const a of this.allies) if (a.landed) this.netSend?.(a.id, m);
  }

  /** Coins belong to the whole squad, whoever picks them up. */
  private shareCash(v: number) {
    const each = v / (1 + this.mates);
    this.gainCash(each);
    this.due += each;
  }

  private payOut() {
    if (this.due > 0) for (const a of this.allies) if (!absent(a)) this.netSend?.(a.id, { t: 'cash', v: Math.round(this.due * 10) / 10 });
    this.due = 0;
  }

  /** Nobody left who could help you up. A friend who is away gets a moment to come back. */
  private get helpless() {
    return this.allies.every((a) => a.down || this.awayFor(a) > 10);
  }

  /** How long this friend has been away, in seconds. */
  awayFor(a: Ally) {
    return absent(a) ? this.clock - a.since : 0;
  }

  /** This player can't play right now, or is back. */
  setAway(id: string, on: boolean) {
    if (this.net === 'client') {
      this.hostAway = on;
      // What hit you while nobody could tell you about it doesn't count.
      if (!on) this.invT = Math.max(this.invT, 1.5);
      return;
    }
    const a = this.allies.find((x) => x.id === id);
    if (!a) return;
    if (on && !a.away) a.since = this.clock;
    a.away = on;
  }

  /** The others get the latest right now: this phone may be asleep in a moment. */
  netNow() {
    this.netT = this.hitT = 0;
    this.netTick(0);
  }

  /** Sends what the others need to know, at a steady rate. Called every frame by main.ts. */
  netTick(dt: number) {
    if (!this.net || !this.netSend) return;
    this.hitT -= dt;
    if (this.netHits.length && this.hitT <= 0) {
      this.hitT = STATE_EVERY;
      this.netSend(null, { t: 'h', h: this.netHits });
      this.netHits = [];
    }
    this.netT -= dt;
    if (this.netT > 0 || (this.state !== 'playing' && this.state !== 'paused')) return;
    const r = Math.round;
    if (this.net === 'host') {
      this.netT = SNAP_EVERY;
      this.netSend(null, this.buildSnap(), true);
      this.netEv = [];
      this.netEnds = [];
      this.payOut();
    } else {
      this.netT = STATE_EVERY;
      const p = this.p;
      const firing = this.firing && this.state === 'playing' && !this.hostPaused && !this.hostAway;
      this.netSend(null, { t: 'p', x: r(p.x), y: r(p.y), a: r(p.angle * 100) / 100, vx: r(p.vx), vy: r(p.vy), hp: r(p.hp), mh: r(this.stats.maxHp), dn: this.down ? 1 : 0, w: this.weapons[this.wi].def.id, f: firing ? 1 : 0, d: this.dashT > 0 ? 1 : 0, k: boonRow(this.boons), ev: this.doings }, true);
      this.doings = [];
    }
  }

  private buildSnap(): NetMsg {
    const r = Math.round;
    const p = this.p;
    const zs = this.zombies
      .filter((z) => !z.dead)
      .map((z) => [
        z.id,
        KINDS.indexOf(z.def.kind),
        r(z.x),
        r(z.y),
        r(z.face * 100),
        r(z.hp),
        r(z.maxHp),
        r(z.r),
        (z.elite ? ELITE_KINDS.indexOf(z.elite) + 1 : 0) | (z.mini ? 8 : 0) | (z.frozenT > 0 ? 16 : 0) | (z.burn > 0 ? 32 : 0) | (z.buff > 0 ? 64 : 0) | (z.zapT > 0 ? 128 : 0) | (z.slow > 0 ? 256 : 0) | (z.dig?.state === 'under' ? 512 : 0) | (z.dig?.state === 'rise' ? 1024 : 0) | (z.ghostT > 0 ? 2048 : 0) | (z.fuse > 0 ? 4096 : 0) | ((z.reap?.windup ?? 0) > 0 ? 8192 : 0) | (z.lurk ? 16384 : 0) | ((z.titan?.windup ?? 0) > 0 ? 32768 : 0) | ((z.stun ?? 0) > 0 ? 65536 : 0) | (z.charm > 0 ? 131072 : 0) | (z.healing ? 262144 : 0) | ((z.yank?.windup ?? 0) > 0 ? 524288 : 0) | (z.latch ? 1048576 : 0) | (z.guard === 0 ? 2097152 : 0) | ((z.jug?.spent ?? 0) > 0 ? 4194304 : 0) | (z.attackCd > BITING ? 8388608 : 0) | (z.sunk ? 16777216 : 0),
        z.boss ? ['walk', 'windup', 'charge'].indexOf(z.boss.state) : 0,
        z.leap ? ['walk', 'crouch', 'leap'].indexOf(z.leap.state) : 0,
        // The Juggernaut's slam, or how long until this one screams, heals or hatches.
        r(z.jug ? z.jug.windup * 100 : clamp(z.abilityCd, 0, 20) * 10),
        z.plates,
        // Patient Zero: form + mutating, eye-beam angle, beam state (1 aim, 2 sweep; below zero = the other way round), pull wind-up
        z.zero ? z.zero.phase * 2 + (z.zero.trans > 0 ? 1 : 0) : 0,
        z.zero ? r(z.zero.laserA * 100) : 0,
        z.zero ? (z.zero.laserW > 0 ? 1 : z.zero.laserT > 0 ? 2 : 0) * z.zero.laserDir : 0,
        z.zero ? r(z.zero.yankT * 100) : 0,
      ]);
    const me = [this.myId, r(p.x), r(p.y), r(p.angle * 100), r(p.hp), r(this.stats.maxHp), this.down ? 1 : 0, this.weapons[this.wi].def.id, this.firing && this.state === 'playing' ? 1 : 0, r(this.reviveProg * 100), this.dashT > 0 ? 1 : 0, boonRow(this.boons)];
    const pl = [me, ...this.allies.map((a) => [a.id, r(a.x), r(a.y), r(a.angle * 100), r(a.hp), r(a.maxHp), a.down ? 1 : a.away ? 2 : a.landed ? 0 : 3, a.weapon, a.firing ? 1 : 0, r(a.revive * 100), a.dashing ? 1 : 0, boonRow(a.boons)])];
    return {
      t: 's',
      w: this.wave,
      left: this.toSpawn + zs.length,
      pz: this.state === 'paused' ? 1 : 0,
      z: zs,
      pl,
      pk: this.pickups.map((k) => [r(k.x), r(k.y), r(k.vx), r(k.vy), (k.kind === 'cash' ? 0 : k.kind === 'health' ? 1 : 2) + 3 * Math.min(9, (k.n ?? 1) - 1)]),
      pw: this.powers.map((w) => [r(w.x), r(w.y), POWER_KINDS.indexOf(w.kind), r(w.life * 10)]),
      sp: this.spits.map((q) => [r(q.x), r(q.y), r(q.vx), r(q.vy), r(q.life * 100), (q.soul ? 1 : 0) | (q.web ? 2 : 0) | (q.shard ? 4 : 0)]),
      pd: this.puddles.map((q) => [r(q.x), r(q.y), r(q.r), r(q.life * 100), r(q.max * 100), PUDDLE_KINDS.indexOf(q.kind)]),
      bo: this.zombies.filter((z) => !z.dead && isBoss(z)).map((z) => [z.id, ...timersOf(z).map((t) => r(clamp(t, 0, 9) * 100)), ...(z.boss?.holes ?? []).flatMap((h) => [r(h.x), r(h.y)])]),
      mo: this.mortars.map((m) => [r(m.x), r(m.y), r(m.sx), r(m.sy), r(m.t * 100), r(m.max * 100), m.ice ? 1 : 0]),
      nv: this.novas.map((n) => [r(n.x), r(n.y), r(n.r), r(n.max)]),
      bz: [['calm', 'warn', 'blow'].indexOf(this.blizzard.phase), r(this.blizzard.dir * 100)],
      vt: this.vents.map((v) => ['idle', 'warn', 'blast'].indexOf(v.phase)),
      vx: this.vortexes.map((v) => [r(v.x), r(v.y), r(v.t * 100), v.by ?? '']),
      dp: this.deploys.map((d) => [DEPLOY_KINDS.indexOf(d.kind), r(d.x), r(d.y), r(d.angle * 100), r(d.hp), r(d.maxHp), d.life === Infinity ? -1 : r(d.life * 10), d.r, d.t > 0 ? 1 : 0]),
      tr: this.trains.map((t) => [['idle', 'warn', 'go'].indexOf(t.phase), r(t.x)]),
      br: this.barrels.map((b) => (b.dead ? 1 : 0)).join(''),
      gr: this.grenades.map((g) => [...grenadeRow(g), g.by ?? '']),
      sk: this.spikes.map((q) => [r(q.x1), r(q.y1), r(q.x2), r(q.y2), r(q.t * 100)]),
      cs: this.consoles.map((c) => [['idle', 'warn', 'sweep'].indexOf(c.phase), r(c.pos), c.dir, r(c.cd * 10), r(c.hold * 100), r(c.t * 100)]),
      pc: r(this.power.out * 10),
      up: this.event && packEvent(this.event),
      ev: this.netEv,
      end: this.netEnds,
    };
  }

  /** A zombie the host told us about, built just well enough to draw and to shoot at. */
  private mirrorZombie(id: number, kind: ZombieKind, x: number, y: number): Zombie {
    const def = ZOMBIES[kind];
    const z: Zombie = { id, def, x, y, kx: 0, ky: 0, hp: 1, maxHp: 1, speed: 0, dmg: 0, r: def.radius, flash: 0, slow: 0, burn: 0, attackCd: 0, bladeCd: 0, phase: Math.random() * 10, gait: { flank: 0, lead: 0 }, sx: 0, sy: 0, face: 0, dead: false, spitCd: 0, buff: 0, abilityCd: 0, chill: 0, frozenT: 0, plates: 0, plateHp: 0, zapT: 0, ghostT: 0, fuse: 0, psi: 0, charm: 0, regenT: 0 };
    if (kind === 'psyker') z.yank = { cd: 0, windup: 0, tx: 0, ty: 0 };
    if (kind === 'zero') z.zero = { phase: 1, trans: 0, tendril: 0, summon: 0, yank: 0, yankT: 0, laser: 0, laserW: 0, laserT: 0, laserA: 0, laserDir: 1, laserHit: [] };
    if (kind === 'burrower') z.dig = { state: 'walk', t: 0 };
    if (kind === 'reaper') z.reap = { sweep: 0, windup: 0, aim: 0, blink: 0, orbs: 0, summoned: true };
    if (kind === 'sludge') z.sludge = { mortar: 0, drip: 0, splits: 2 };
    if (kind === 'titan') z.titan = { boulder: 0, nova: 0, windup: 0, enraged: false };
    if (kind === 'boss' || kind === 'juggernaut') z.boss = { state: 'walk', t: 0, dx: 0, dy: 0, summon: 0 };
    if (kind === 'juggernaut') z.jug = { slam: 0, windup: 0, spent: 0 };
    if (kind === 'brood') z.brood = { lay: 0, spit: 0 };
    if (kind === 'leaper' || kind === 'roller') z.leap = { state: 'walk', t: 0, dx: 0, dy: 0 };
    return z;
  }

  private applySnap(s: NetMsg) {
    type Row = number[];
    this.hostPaused = !!s.pz;
    const old = new Map(this.zombies.map((z) => [z.id, z]));
    const next: Zombie[] = [];
    for (const e of s.z as Row[]) {
      const [id, ki, x, y, face, hp, maxHp, rad, fl, bs, ls, tm, plates, zf, za, zl, zy] = e;
      let z = old.get(id);
      if (z) old.delete(id);
      else z = this.mirrorZombie(id, KINDS[ki], x, y);
      if (Math.hypot(z.x - x, z.y - y) > 250) {
        z.x = x;
        z.y = y;
      }
      z.nx = x;
      z.ny = y;
      z.face = face / 100;
      z.hp = hp;
      z.maxHp = maxHp;
      z.r = rad;
      z.elite = fl & 7 ? ELITE_KINDS[(fl & 7) - 1] : undefined;
      z.mini = !!(fl & 8);
      z.frozenT = fl & 16 ? 1 : 0;
      z.burn = fl & 32 ? 1 : 0;
      z.buff = fl & 64 ? 1 : 0;
      z.zapT = fl & 128 ? 0.3 : 0;
      z.slow = fl & 256 ? 1 : 0;
      if (z.dig) z.dig.state = fl & 512 ? 'under' : fl & 1024 ? 'rise' : 'walk';
      z.ghostT = fl & 2048 ? 1 : 0;
      z.fuse = fl & 4096 ? 0.5 : 0;
      if (z.reap) {
        z.reap.windup = fl & 8192 ? 0.3 : 0;
        z.reap.aim = z.face;
      }
      z.lurk = !!(fl & 16384);
      if (z.titan) {
        z.titan.windup = fl & 32768 ? 0.3 : 0;
        z.titan.enraged ||= hp < maxHp * TITAN_RAGE;
      }
      z.stun = fl & 65536 ? 1 : 0;
      if (z.boss) z.boss.state = (['walk', 'windup', 'charge'] as const)[bs] ?? 'walk';
      if (z.leap) {
        z.leap.state = (['walk', 'crouch', 'leap'] as const)[ls] ?? 'walk';
        z.leap.dx = Math.cos(z.face);
        z.leap.dy = Math.sin(z.face);
      }
      if (z.jug) {
        z.jug.windup = tm / 100;
        z.jug.spent = fl & 4194304 ? 0.3 : 0;
      } else z.abilityCd = tm / 10;
      if (z.def.kind === 'egg') z.brew ??= z.abilityCd;
      z.attackCd = fl & 8388608 ? 0.7 : 0;
      z.sunk = !!(fl & 16777216);
      if (plates < z.plates) {
        z.plates = plates;
        this.dropScute(z);
      }
      z.plates = plates;
      z.charm = fl & 131072 ? 1 : 0;
      z.healing = !!(fl & 262144);
      z.latch = fl & 1048576 ? 1 : 0;
      if (z.def.kind === 'shield') {
        if (z.guard && fl & 2097152) this.shatterGuard(z);
        z.guard = fl & 2097152 ? 0 : 1;
      }
      if (z.yank) z.yank.windup = fl & 524288 ? 0.5 : 0;
      if (z.zero && zf) {
        const Z = z.zero;
        Z.phase = Math.max(1, Math.min(3, zf >> 1)) as 1 | 2 | 3;
        Z.trans = zf & 1 ? 0.5 : 0;
        Z.laserA = (za ?? 0) / 100;
        Z.laserDir = zl < 0 ? -1 : 1;
        Z.laserW = Math.abs(zl) === 1 ? 0.5 : 0;
        Z.laserT = Math.abs(zl) === 2 ? 0.5 : 0;
        Z.yankT = (zy ?? 0) / 100;
      }
      next.push(z);
    }
    for (const [id, ...row] of (s.bo as Row[]) ?? []) {
      const z = next.find((x) => x.id === id);
      if (z) setTimers(z, row);
    }
    // Whatever the host no longer has just died. How, and which way it fell, comes along with it.
    const ends = new Map(((s.end as Row[]) ?? []).map(([id, how, angle]) => [id, { how: DEATHS[how - 1], angle: angle / 100 }]));
    for (const z of old.values()) {
      const end = ends.get(z.id);
      z.how = end?.how ?? z.how;
      this.deathFx(z, end?.angle ?? z.face + Math.PI);
    }
    this.zombies = next;
    this.toSpawn = Math.max(0, (s.left as number) - next.length);
    const up = s.up as { kind: EventKind } | null;
    if (up && !this.event) loadPieces();
    this.event = up && mirrorEvent(up, this.field, this.event, (id) => next.find((z) => z.id === id));

    for (const e of s.pl as [string, number, number, number, number, number, number, string, number, number, number, number[]][]) {
      const [id, x, y, ang, hp, maxHp, down, weapon, firing, revive, dashing, boons] = e;
      if (id === this.myId) {
        this.reviveProg = revive / 100;
        continue;
      }
      const a = this.allies.find((q) => q.id === id);
      if (!a) continue;
      a.nx = x;
      a.ny = y;
      if (Math.hypot(a.x - x, a.y - y) > 300) {
        a.x = x;
        a.y = y;
      }
      a.angle = ang / 100;
      a.hp = hp;
      a.maxHp = maxHp;
      a.down = down === 1;
      a.away = down === 2;
      a.landed = down !== 3;
      a.weapon = weapon;
      a.firing = !!firing;
      a.revive = revive / 100;
      a.dashing = !!dashing;
      a.boons = boonsOf(boons);
    }
    if (this.landing) this.landBeside();
    const kinds: Pickup['kind'][] = ['cash', 'health', 'crate'];
    this.pickups = (s.pk as Row[]).map(([x, y, vx, vy, k]) => ({ x, y, vx, vy, kind: kinds[k % 3], n: 1 + Math.floor(k / 3), value: 0, pulled: true }));
    this.powers = (s.pw as Row[]).map(([x, y, k, life]) => ({ x, y, kind: POWER_KINDS[k], life: life / 10 }));
    this.spits = (s.sp as Row[]).map(([x, y, vx, vy, life, f]) => ({ x, y, vx, vy, life: life / 100, soul: !!(f & 1), web: !!(f & 2), shard: !!(f & 4) }));
    this.puddles = (s.pd as Row[]).map(([x, y, r, life, max, k]) => ({ x, y, r, life: life / 100, max: max / 100, kind: PUDDLE_KINDS[k] ?? 'acid' }));
    this.mortars = ((s.mo as Row[]) ?? []).map(([x, y, sx, sy, t, max, ice]) => ({ x, y, sx, sy, t: t / 100, max: max / 100, ice: !!ice, soft: 1 }));
    this.novas = ((s.nv as Row[]) ?? []).map(([x, y, r, max]) => ({ x, y, r, max, hit: [], soft: 1 }));
    const bz = s.bz as Row | undefined;
    if (bz) {
      this.blizzard.phase = (['calm', 'warn', 'blow'] as const)[bz[0]] ?? 'calm';
      this.blizzard.dir = bz[1] / 100;
    }
    ((s.vt as number[]) ?? []).forEach((ph, i) => {
      const v = this.vents[i];
      if (v) v.phase = (['idle', 'warn', 'blast'] as const)[ph] ?? 'idle';
    });
    // Yours fly and suck on this phone already.
    const others = (row: unknown[]) => row[row.length - 1] !== this.myId;
    this.vortexes = [...this.vortexes.filter((v) => !v.remote), ...(s.vx as Row[]).filter(others).map(([x, y, t]) => ({ x, y, t: t / 100, max: HOLE_T, dmg: 0, tick: 0, remote: true }))];
    this.deploys = (s.dp as Row[]).map(([k, x, y, a, hp, maxHp, life, r, arming]) => {
      const { age, look, kick, shots } = this.deploys.find((d) => d.x === x && d.y === y) ?? {};
      return { kind: DEPLOY_KINDS[k], x, y, angle: a / 100, hp, maxHp, life: life < 0 ? Infinity : life / 10, r, t: arming ? 1 : 0, age, look, kick, shots };
    });
    (s.tr as Row[]).forEach(([ph, x], i) => {
      const tr = this.trains[i];
      if (!tr) return;
      tr.phase = (['idle', 'warn', 'go'] as const)[ph];
      tr.x = x;
    });
    const br = String(s.br);
    this.barrels.forEach((b, i) => {
      if (br[i] === '1' && !b.dead) b.dead = true;
    });
    this.grenades = [...this.grenades.filter((g) => !g.remote), ...(s.gr as Row[]).filter(others).map(grenadeOf)];
    if (s.sk) {
      // Keep the local hit lists so a spike can't hurt the same guest twice.
      this.spikes = (s.sk as Row[]).map(([x1, y1, x2, y2, t]) => ({ x1, y1, x2, y2, t: t / 100, hit: [], soft: 1 }));
    }
    ((s.cs as Row[]) ?? []).forEach(([ph, pos, dir, cd, hold, t], i) => {
      const c = this.consoles[i];
      if (!c) return;
      const phase = (['idle', 'warn', 'sweep'] as const)[ph] ?? 'idle';
      if (phase === 'sweep' && c.phase !== 'sweep') c.hit = [];
      c.phase = phase;
      if (phase !== 'sweep' || Math.abs(c.pos - pos) > 60) c.pos = pos;
      c.dir = dir;
      c.cd = cd / 10;
      c.hold = hold / 100;
      c.t = t / 100;
    });
    if (s.pc !== undefined) this.power.out = Number(s.pc) / 10;
    for (const e of s.ev as Told[][]) this.applyEvent(e);
  }

  private applyEvent(e: Told[]) {
    const [k, ...a] = e;
    const n = a as number[];
    if (k === 'f') {
      const [name, ...args] = a;
      if (SHOWN.includes(name as (typeof SHOWN)[number])) (this.field as unknown as Record<string, (...args: Told[]) => void>)[String(name)](...args.map((v) => v ?? undefined));
    } else if (k === 'x') {
      if (a[5] !== this.myId) this.explodeFx(n[0], n[1], n[2], !!n[3]);
    } else if (k === 'a') this.sfx.play(a[0] as SfxKind, n[1]);
    else if ((k === 'r' || k === 'z') && a[6] && a[6] === this.myId) return;
    else if (k === 'r') this.rings.push({ x: n[0], y: n[1], r: n[2], max: n[3], life: n[4], color: String(a[5]) });
    else if (k === 'z') this.bolts.push({ x1: n[0], y1: n[1], x2: n[2], y2: n[3], life: n[4], color: String(a[5]) });
    else if (k === 'b') this.showBanner(String(a[0]), String(a[1]), String(a[2]), false, String(a[3]));
    else if (k === 'h') this.showShout(String(a[0]), String(a[1]), false, true);
    else if (k === 'ib') this.iceBurst(n[0], n[1]);
    else if (k === 'sl' && a[4] !== this.myId) this.slug(n[0], n[1], n[2], n[3]);
    else if (k === 'down') {
      const who = this.allies.find((q) => q.id === a[0]);
      if (who) this.toast(`${who.name} is down! Stand next to them to revive`);
    }
  }

  /** Co-op host: what a friend hit since their last message. */
  private takeHits(hits: number[][]) {
    const byId = new Map(this.zombies.map((z) => [z.id, z]));
    for (const [id, dmg, ang, knock, f] of hits) {
      const z = byId.get(id);
      if (!z || z.dead) continue;
      if (f & ON_GUARD) {
        this.hitGuard(z, dmg);
        continue;
      }
      if (f & 4) z.burn = 2.5;
      this.how = DEATHS[(f >> 6) - 1];
      // Frost that cuts comes from an Ice Halo.
      if (f & 8) this.chill(z, this.how === 'slice' ? HALO_CHILL : 1);
      if (f & 16) this.addPsi(z);
      this.damageZombie(z, dmg, ang, !!(f & 1), knock, !!(f & 2), f & 12);
    }
    this.how = undefined;
  }

  /** Messages from the other players. */
  netRecv(from: string, m: NetMsg) {
    const num = (k: string) => Number(m[k]) || 0;
    if (this.net === 'host') {
      const a = this.allies.find((x) => x.id === from);
      if (!a) return;
      if (m.t === 'p') {
        a.nx = num('x');
        a.ny = num('y');
        if (Math.hypot(a.x - a.nx, a.y - a.ny) > 300) [a.x, a.y] = [a.nx, a.ny];
        a.landed = true;
        a.vx = num('vx');
        a.vy = num('vy');
        a.angle = num('a');
        a.hp = num('hp');
        a.maxHp = num('mh') || 100;
        a.weapon = String(m.w);
        a.firing = !!m.f;
        a.dashing = !!m.d;
        a.boons = boonsOf(m.k as number[]);
        for (const doing of (m.ev as Doing[]) ?? []) this.show(doing, from);
        if (a.grace <= 0) {
          const was = a.down;
          a.down = !!m.dn;
          if (a.down && !was) {
            a.revive = 0;
            this.toast(`${a.name} is down! Stand next to them to revive`);
            this.netEvent('down', a.id);
          }
        }
      } else if (m.t === 'h' && this.state === 'playing') {
        this.as(from, () => this.takeHits(m.h as number[][]));
      } else if (m.t === 'boom' && this.state === 'playing') {
        this.nadeBlast = !!m.n;
        this.seenBy = from;
        this.as(from, () => this.explode(num('x'), num('y'), num('d'), num('r'), 0, false, m.s ? 'toxic' : 'fire'));
        this.nadeBlast = false;
      } else if (m.t === 'bar') {
        const b = this.barrels[num('i')];
        if (b && !b.dead && b.fuse <= 0) {
          b.hp -= num('d');
          if (b.hp <= 0) this.as(from, () => this.setOff(b, 0.05));
        }
      } else if (m.t === 'dep' && this.state === 'playing') {
        const k = String(m.k) as DeployKind;
        if (DEPLOY_KINDS.includes(k)) this.placeDeploy(k, { x: num('x'), y: num('y'), angle: num('a') }, from);
      }
      return;
    }
    switch (m.t) {
      case 's':
        if (this.state === 'playing' || this.state === 'paused') this.applySnap(m);
        break;
      case 'wave':
        this.wave = num('w');
        this.told(this.wave, String(m.b || m.c || ''));
        this.beginWave();
        this.waveIntro((m.b as ZombieKind) || '', !!m.m);
        break;
      case 'clear':
        if (this.state === 'playing' || this.state === 'paused') {
          this.gainCash(num('c'));
          this.told(this.nextWave(), String(m.n ?? ''));
          this.waveCleared();
        }
        break;
      case 'over':
        this.endRun();
        break;
      case 'kill': {
        const k = String(m.k) as ZombieKind;
        if (!ZOMBIES[k]) break;
        this.nadeBlast = !!m.n;
        this.cause = (m.c as '' | 'train' | 'barrel' | 'vent' | 'pin') || '';
        this.creditKill(k, !!m.e, num('x'), num('y'), ZOMBIES[k].radius);
        this.nadeBlast = false;
        this.cause = '';
        break;
      }
      case 'cash':
        this.gainCash(num('v'));
        this.sfx.play('coin');
        break;
      case 'heal':
        if (!this.down) this.heal(num('v'));
        break;
      case 'turned':
        this.report.turned++;
        break;
      case 'crate':
        this.openCrate({ x: this.p.x, y: this.p.y, vx: 0, vy: 0, kind: 'crate', value: num('l'), pulled: false });
        break;
      case 'pw':
        if (POWER_KINDS.includes(m.k as PowerKind)) this.activatePower(m.k as PowerKind);
        break;
      case 'hurt':
        this.hurtPlayer(num('a'), m.x === null ? null : { x: num('x'), y: num('y') }, this.p, m.kx || m.ky ? { x: num('kx'), y: num('ky') } : undefined, String(m.b));
        break;
      case 'revive':
        if (this.down) this.getUp(0.35);
        break;
      case 'web':
        this.webPlayer(this.p);
        break;
      case 'chill':
        this.chillPlayer(this.p, num('d'), num('k'));
        break;
      case 'yank':
        this.pullPlayer(this.p, num('x'), num('y'));
        break;
      case 'arm':
        if (!this.down) this.goHeavy();
        break;
      case 'brains':
        this.gainBrains(num('v'), num('x'), num('y'));
        break;
      case 'saved':
        this.report.teamRevives++;
        this.toast('🚑 You revived a teammate');
        break;
    }
  }

  /** Co-op guests: show the hit right away, and tell the host (who owns the zombie's real health). */
  private netHit(z: Zombie, dmg: number, angle: number, crit: boolean, knock: number, quiet: boolean, fx: number) {
    z.hp -= dmg;
    this.hitLook(z, dmg, angle, crit, quiet, fx);
    this.netHits.push([z.id, Math.round(dmg * 10) / 10, Math.round(angle * 100) / 100, Math.round(knock), (crit ? 1 : 0) | (quiet ? 2 : 0) | fx | (deathNo(this.how) << 6)]);
  }

  /** Co-op guests: glide the host's zombies and pickups between snapshots. */
  private updateMirror(dt: number) {
    this.mutter(dt);
    const k = 1 - Math.exp(-dt * 12);
    for (const z of this.zombies) {
      if (z.flash > 0) z.flash -= dt;
      if (z.nx === undefined || z.ny === undefined) continue;
      const ox = z.x;
      const oy = z.y;
      z.x += (z.nx - z.x) * k;
      z.y += (z.ny - z.y) * k;
      z.phase += Math.hypot(z.x - ox, z.y - oy) * 0.08;
      if (z.zero && z.zero.laserT > 0) z.zero.laserA += z.zero.laserDir * dt * LASER_V;
    }
    const ts = this.playing();
    this.pickups = this.pickups.filter((pk) => {
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      // What has reached somebody is in their pocket, even if the host has not said so yet.
      const v = Math.hypot(pk.vx, pk.vy);
      return v < 300 || !ts.some((p) => Math.hypot(p.x - pk.x, p.y - pk.y) < PLAYER_R + 8 + v * dt * 0.5);
    });
    for (const pw of this.powers) pw.life -= dt;
    this.event?.glide(dt);
    if (this.event?.hum) this.sfx.loop(...this.event.hum);
  }

  /** Teammates: glide toward where they really are and fire tracers when they shoot. */
  private updateAllies(dt: number) {
    const k = 1 - Math.exp(-dt * 12);
    for (const a of this.allies) {
      a.x += (a.nx - a.x) * k;
      a.y += (a.ny - a.y) * k;
      if (a.grace > 0) a.grace -= dt;
      const { drones, droneRate } = a.boons;
      if (drones && !a.down && !absent(a) && (a.droneT -= dt) <= 0) {
        const i = ++a.droneN % drones;
        a.droneLook[i] = this.droneShot(a, i, drones, 0, true) ?? a.angle;
        a.droneT = 0.5 / (drones * (droneRate || 1));
      }
      if (!a.firing || a.down || absent(a)) {
        a.fireT = Math.max(0, a.fireT - dt);
        continue;
      }
      a.fireT -= dt;
      if (a.fireT > 0) continue;
      const def = WEAPON_BY_ID.get(a.weapon);
      if (!def) continue;
      a.fireT = Math.max(0, a.fireT + 1 / def.fireRate);
      this.ghostShot(a, def);
    }
  }

  private ghostShot(a: Ally, def: WeaponDef) {
    const mx = a.x + Math.cos(a.angle) * (def.length + 4);
    const my = a.y + Math.sin(a.angle) * (def.length + 4);
    const kind = def.kind;
    if (kind === 'tesla') {
      const t = this.zombies.find((z) => Math.hypot(z.x - mx, z.y - my) < 360 && Math.cos(Math.atan2(z.y - my, z.x - mx) - a.angle) > 0.85);
      this.bolts.push({ x1: mx, y1: my, x2: t ? t.x : mx + Math.cos(a.angle) * 130, y2: t ? t.y : my + Math.sin(a.angle) * 130, life: 0.08, color: '#b8ecff' });
      this.addLight(mx, my, 160, 0.08, '#8ad8ff');
      this.sfx.play('tesla', 0.3);
      return;
    }
    if (def.beam || def.charge) {
      // Beam guns are drawn, not simulated: a line to the first wall (or zombie, for the plasma).
      let len = this.rayWall(mx, my, a.angle, def.beam ?? 1500);
      if (def.beam) {
        const ex = mx + Math.cos(a.angle) * len;
        const ey = my + Math.sin(a.angle) * len;
        for (const z of this.zombies) if (!z.dead && segDist(z.x, z.y, mx, my, ex, ey) < z.r) len = Math.min(len, Math.hypot(z.x - mx, z.y - my));
      }
      const x2 = mx + Math.cos(a.angle) * len;
      const y2 = my + Math.sin(a.angle) * len;
      if (def.beam) this.beams.push({ x1: mx, y1: my, x2, y2, life: 0.075, max: 0.075, color: def.color, width: 5, plasma: 0.2 });
      else this.slug(mx, my, x2, y2);
      this.addLight(mx, my, def.beam ? 120 : 220, 0.08, def.color);
      this.sfx.play(def.id as SfxKind, 0.3);
      return;
    }
    if (kind === 'grenade') {
      this.muzzleFx(mx, my, a.angle, def, false, a);
      this.sfx.play('launcher', 0.3);
      return;
    }
    const n = kind === 'bullet' || def.homing ? def.pellets : 1;
    for (let i = 0; i < n; i++) {
      const ang = def.homing ? a.angle + (i - (n - 1) / 2) * 0.32 : a.angle + rand(-def.spread / 2, def.spread / 2);
      const sp = def.speed * rand(0.92, 1.05);
      const spray = kind === 'flame' || kind === 'frost';
      this.bullets.push({ kind, x: mx, y: my, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, dmg: 0, life: def.life * (spray ? rand(0.8, 1.1) : 1), max: def.life, pierce: 0, ricochet: 0, hits: [], color: def.color, width: def.width ?? 2.5, canExplode: false, bounce: def.bounce, goo: def.goo, homing: def.homing, blast: def.blast, boomerang: def.boomerang, harpoon: def.harpoon, charm: def.charm, ghost: true, fx: def.id });
    }
    if (kind === 'flame' || kind === 'frost') {
      if (Math.random() < 0.3) this.addLight(mx, my, 130, 0.12, kind === 'flame' ? '#ff7a20' : '#7fd8ff');
      this.nozzleFx(a, a.angle, def);
      this.sfx.play(kind === 'flame' ? 'flamer' : 'freeze', 0.3);
      return;
    }
    this.muzzleFx(mx, my, a.angle, def, false, a);
    this.sfx.play(def.id as SfxKind, 0.3);
  }

  /** Host: downed players get back up after a teammate stands next to them for a few seconds. */
  private updateRevives(dt: number) {
    const all: { id: string; x: number; y: number; down: boolean; ally: Ally | null }[] = [{ id: this.myId, x: this.p.x, y: this.p.y, down: this.down, ally: null }, ...this.allies.map((a) => ({ id: a.id, x: a.x, y: a.y, down: a.down, ally: a }))];
    for (const d of all) {
      if (!d.down) continue;
      const helper = all.find((o) => !o.down && !(o.ally && absent(o.ally)) && Math.hypot(o.x - d.x, o.y - d.y) < REVIVE_RANGE);
      let prog = d.ally ? d.ally.revive : this.reviveProg;
      prog = helper ? prog + dt / REVIVE_TIME : Math.max(0, prog - dt / REVIVE_TIME);
      if (prog >= 1 && helper) {
        prog = 0;
        if (d.ally) {
          d.ally.down = false;
          d.ally.grace = 1.5;
          this.netSend?.(d.ally.id, { t: 'revive' });
          this.addText(d.x, d.y - 30, `${d.ally.name} IS BACK UP`, '#5dff7a', 14);
        } else this.getUp(0.35);
        if (helper.ally) this.netSend?.(helper.ally.id, { t: 'saved' });
        else {
          this.report.teamRevives++;
          this.toast('🚑 You revived a teammate');
        }
      }
      if (d.ally) d.ally.revive = prog;
      else this.reviveProg = prog;
    }
    // Everyone down: that's the run.
    if (this.down && this.helpless) this.endRun();
  }

  // ---------------------------------------------------------------- render

  render(dt: number) {
    const ctx = this.ctx;
    if (this.state === 'playing' && dt > 0) {
      // Too much for this phone: draw fewer pixels, and if that is not enough, lighter zombies for the rest of the run.
      const less = this.sharp.watch(dt, this.zombies.length, () => !!this.hooks.onLag?.());
      if (less === 'lite') this.liteZombies = true;
      if (less) this.resize();
    }
    const p = this.p;
    const playing = this.state !== 'menu';
    if (playing) {
      const halfW = this.w / 2 / this.zoom;
      const halfH = this.h / 2 / this.zoom;
      if (this.state !== 'paused') this.updateFinales(dt);
      if (this.entrance) {
        const f = this.entrance.camera(p);
        this.rig.place(this.cam, f.x, f.y);
      } else if (this.killCam.t > 0) {
        // Kill cam: drift toward a dying boss while time is slowed. In co-op it is not, so you have to stay in the picture.
        this.killCam.t -= dt;
        const lean = this.net ? 0.25 : 0.67;
        this.rig.glide(this.cam, p.x + (this.killCam.x - p.x) * lean, p.y + (this.killCam.y - p.y) * lean, dt);
      } else if (this.drop.phase === 'heli') {
        const f = this.heliCam();
        this.rig.glide(this.cam, f.x, f.y, dt);
      } else if (this.ride && this.ride.off < 0) this.rig.glide(this.cam, p.x, p.y - 85, dt);
      else if (this.live) {
        // Lean toward the fight while shooting or aiming, less while running, and ease home at rest.
        const power = this.firing || this.input.aim ? 1 : Math.hypot(p.vx, p.vy) > 60 ? 0.55 : 0.25;
        this.rig.track(this.cam, { x: p.x, y: p.y, angle: p.angle, power, halfW, halfH }, dt);
      }
    }
    const zoom = this.zoom * (1 + this.zoomKick) * (playing ? 1 : 0.85) * this.dropZoom() * (this.entrance?.camera(p).zoom ?? 1);
    const { x: sx, y: sy } = this.rig.offset();
    const world = (c: CanvasRenderingContext2D, scale: number) => {
      c.setTransform(scale, 0, 0, scale, 0, 0);
      c.translate(this.w / 2 + sx, this.h / 2 + sy);
      c.scale(zoom, zoom);
      c.translate(-this.cam.x, -this.cam.y);
    };

    const k = zoom * this.dpr;
    this.base = { k, e: (this.w / 2 + sx) * this.dpr - this.cam.x * k, f: (this.h / 2 + sy) * this.dpr - this.cam.y * k };

    // 1. The world, lit normally
    const { e, f } = this.base;
    if (e > 0 || f > 0 || e + WORLD_W * k < this.canvas.width || f + WORLD_H * k < this.canvas.height) {
      // Something past the map's edge is in sight. Anywhere else the floor covers the whole screen.
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = '#07080a';
      ctx.fillRect(0, 0, this.w, this.h);
    }
    world(ctx, this.dpr);
    const hd = this.world.hd;
    const v = this.view;
    v.x = this.cam.x;
    v.y = this.cam.y;
    v.hw = this.w / 2 / zoom + 20;
    v.hh = this.h / 2 / zoom + 20;
    v.px = zoom * this.dpr;
    fxDetail(this.zoom * this.dpr);
    v.lite = settings.quality === 'low';
    if (hd) this.world.drawOutside(ctx, v);
    ctx.drawImage(this.ground, 0, 0, WORLD_W, WORLD_H);
    ctx.drawImage(this.decals, 0, 0, WORLD_W, WORLD_H);
    if (!hd) this.drawGates();
    this.drawVents();
    this.drawLabFloor();
    this.drawPuddles();
    if (hd) this.world.drawLow(ctx, v);
    this.storm.blow(this.clock, { calm: 0, warn: 0.3, blow: 1 }[this.blizzard.phase], this.blizzard.dir);
    this.storm.overGround(ctx, v);
    this.drawPickups();
    this.drawBarrels();
    this.drawDeploys();
    this.drawTossed();
    this.shed.draw(ctx, false, (x, y, pad) => this.sees(x, y, pad));
    for (const { c } of this.choppers()) drawChopperGround(ctx, c, this.clock, v.lite || this.liteZombies);
    this.event?.drawFloor(ctx);
    ctx.globalAlpha = 1;
    this.drawSurvivor();
    for (const w of this.wrecks) drawWreck(ctx, w);
    ctx.globalAlpha = 1;
    this.entrance?.drawUnder(ctx);
    this.drawCast();
    for (const z of this.zombies) if (!z.latch) this.drawZombie(z);
    this.unturn();
    this.entrance?.drawOver(this.putPiece);
    this.unturn();
    ctx.globalAlpha = 1;
    for (const { f } of this.finales) f.draw(ctx);
    for (const { f } of this.finales) f.drawFrost(this.putPiece);
    this.unturn();
    ctx.globalAlpha = 1;
    if (this.state !== 'over' && playing) {
      this.drawAllies();
      this.drawRopeFoot();
    }
    this.drawTrains();
    this.drawGrenades();
    for (const q of this.particles) {
      if (q.glow) continue;
      if (q.casing) {
        ctx.globalAlpha = 1;
        this.drawCasing(ctx, q, 1);
        continue;
      }
      if (q.grow > 0) {
        // Smoke and dust: soft round puffs that thin out.
        ctx.globalAlpha = Math.min(1, (q.life / q.max) * 1.4);
        ctx.drawImage(glowSprite(q.color), q.x - q.size * 0.8, q.y - q.size * 0.8, q.size * 1.6, q.size * 1.6);
        continue;
      }
      ctx.globalAlpha = Math.min(1, q.life / q.max + 0.4);
      const v = Math.hypot(q.vx, q.vy);
      if (q.drop) {
        // Drawn out by its speed, round once it slows down.
        const w = q.size * 0.95;
        const len = w * (1.4 + Math.min(1.8, v / 140));
        this.turnTo(q.x, q.y, Math.atan2(q.vy, q.vx));
        ctx.drawImage(dropPic(q.color), -len * 0.7, -w / 2, len, w);
      } else {
        const r = q.size * 0.65;
        this.turnTo(q.x, q.y, q.max * 90 + q.life * (4 + v * 0.03));
        ctx.drawImage(chipPic(q.color, Math.floor(q.max * 997)), -r, -r, r * 2, r * 2);
      }
    }
    this.unturn();
    ctx.globalAlpha = 1;
    this.shed.draw(ctx, true, (x, y, pad) => this.sees(x, y, pad));
    if (hd) {
      this.world.drawTall(ctx, v, this.clock);
      this.world.drawSteam(ctx, v, this.vents, this.clock);
    }
    else {
      this.drawWalls();
      this.drawLampPosts();
    }

    // 2. Darkness with holes cut out for every light source
    this.drawDarkness(world, zoom);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.drawImage(this.light, 0, 0, this.w, this.h);

    // 3. Additive glow pass: tracers, fire, eyes, explosions
    world(ctx, this.dpr);
    this.drawShells();
    ctx.globalCompositeOperation = 'lighter';
    if (hd) this.world.drawLights(ctx, v, this.clock, this.lampLevel);
    this.drawGlow();
    this.unturn();
    for (const { f } of this.finales) f.drawLight(ctx, this.liteZombies);
    ctx.globalCompositeOperation = 'source-over';
    this.drawTelegraphs();
    this.drawSpits();
    this.drawLifeBars(dt);
    this.event?.drawAir(ctx);
    ctx.globalAlpha = 1;
    this.drawChoppers();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const top = this.edge.t;
    for (const t of this.texts) {
      // Never over the readouts: numbers fade out as they reach the top of the screen.
      const s = this.toScreen(t.x, t.y);
      const clear = Math.abs(s.x - this.w / 2) < this.w * 0.24 + 40 ? this.textTop : top + 84;
      const a = Math.min(1, t.life * 3, (s.y - t.size - clear) / 14);
      if (a <= 0) continue;
      ctx.globalAlpha = a;
      // Pops as it lands: big, then settles. Whole sizes only: every new size makes the browser draw its digits from scratch.
      const size = Math.round(t.pop === undefined ? t.size : t.size * (1 + (t.crit ? 0.7 : 0.3) * Math.max(0, 1 - t.pop / 0.12)));
      if (t.crit) {
        ctx.font = `${size}px ${FONT}`;
        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#7a1408';
        ctx.strokeText(t.text, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
      } else {
        ctx.font = `700 ${size + 1}px ${TEXT}`;
        line(ctx, t.text, t.x, t.y, size, t.color);
      }
    }
    ctx.globalAlpha = 1;
    // You, on top of the horde, the dark, the glow and the damage numbers: nothing in the fight may cover the soldier.
    if (playing && this.state !== 'over' && this.ropeHeight() === 0) {
      this.drawPlayer();
      this.drawHitMarks();
      // Parasites riding you sit on top of you.
      for (const z of this.zombies) if (z.latch) this.drawZombie(z);
      this.unturn();
      this.drawWheel();
    }
    if (playing && this.state !== 'over') this.drawAllyTags();

    // 4. Screen-space overlays and HUD
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.clean) return;
    this.drawScreenFx();
    if (playing && this.drop.phase === 'heli') this.drawDropOverlay();
    else if (this.ride && this.ride.off < 0) this.drawRideOverlay();
    else if (this.entrance && this.state === 'playing') this.entrance.drawCard(ctx, this.w, this.h);
    else if (playing && this.state !== 'paused' && !this.hooks.covered()) {
      this.drawHud();
      this.drawSurvivorMarker();
      this.drawCoach();
    }
  }

  /** The current scene without HUD or screen flashes, for the share card. */
  snapshot(): HTMLCanvasElement {
    this.clean = true;
    // Of the way home, the picture to keep is you on the rope.
    const R = this.ride;
    const up = R?.up ?? 0;
    if (R && up > 0) R.up = (CLIP_ON + ABOARD) / 2;
    this.render(0);
    if (R) R.up = up;
    this.clean = false;
    const c = document.createElement('canvas');
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    c.getContext('2d')!.drawImage(this.canvas, 0, 0);
    return c;
  }

  /** How bright a street lamp burns right now: some stutter. */
  private lampLevel = (l: { x: number; y: number; flicker: boolean }) => {
    if (this.power.out > 0) return 0;
    const on = 1 - (this.event?.dark ?? 0);
    if (!l.flicker) return on;
    return (Math.sin(this.clock * 23 + l.x) + Math.sin(this.clock * 7.3 + l.y) > 1.6 ? 0.16 : 0.94) * on;
  };

  /** The torches that are on, yours last. */
  private torches(): Torch[] {
    const p = this.p;
    if (this.state === 'over') return [];
    if (this.state === 'menu') {
      // Sweeping searchlight on the title screen
      const sa = this.clock * 0.6;
      return [sa, sa + Math.PI].map((a) => ({ x: WORLD_W / 2, y: WORLD_H / 2, a, len: 900, power: 1 }));
    }
    const len = FLASHLIGHT * (this.has('dark') ? 0.55 : 1);
    // Teammates carry lights too, so you can see them (and what they're fighting).
    const lit = this.allies.filter((a) => !a.down).map((a) => ({ x: a.x, y: a.y, a: a.angle, len, power: 0.8 }));
    // Your torch comes on when your boots hit the floor.
    if (this.ropeHeight() === 0 && !this.down) lit.push({ x: p.x, y: p.y, a: p.angle, len: len * 1.1, power: 1 });
    return lit;
  }

  /** The lights that throw shadows right now. */
  private shines(): Shine[] {
    const list: Shine[] = this.torches().map((t) => ({ x: t.x, y: t.y, a: t.a, r: t.len, power: t.power, low: 0.4 }));
    if (this.power.out <= 0) for (const l of this.map.lamps) if (this.sees(l.x, l.y, 260)) list.push({ x: l.x, y: l.y, r: 260, power: 0.9 * this.lampLevel(l), low: 0.2 });
    // The brightest flashes: more than a few at once would only blur into each other.
    const bright = this.lights.filter((l) => l.r > 100 && this.sees(l.x, l.y, l.r)).sort((a, b) => b.r * b.life - a.r * a.life);
    for (const l of bright.slice(0, 3)) list.push({ x: l.x, y: l.y, r: l.r, power: Math.min(1, (l.life / l.max) * 1.4) * soften(), low: 0.5 });
    this.event?.lightUp((x, y, r, a) => list.push({ x, y, r, power: Math.min(1, a), low: 0.35 }));
    return list;
  }

  /** The shadows monsters and soldiers throw in the lights around them. */
  private drawCast() {
    if (this.liteZombies || !this.sharp.shadows) return;
    const shines = this.shines();
    const ctx = this.ctx;
    const { k, e, f } = this.base;
    /** Puts down every shadow of one body: a shape from the sheet, or a picture of its own. */
    const lay = (what: number | HTMLCanvasElement, size: number, x: number, y: number, r: number, face: number, alpha: number, tall = 1) => {
      for (let i = castBy(shines, x, y, r, tall) - 1; i >= 0; i--) {
        const { a, len, dark } = falls[i];
        // Nobody would see it.
        if (dark < 0.04) continue;
        // The shape of the body, drawn out away from the light. Its near end stays under the feet.
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const [u, v] = [Math.cos(face - a), Math.sin(face - a)];
        const long = (1 + len / (2 * r)) * k;
        const off = len / 2;
        ctx.setTransform(c * long * u - s * k * v, s * long * u + c * k * v, -c * long * v - s * k * u, -s * long * v + c * k * u, (x + c * off) * k + e, (y + s * off) * k + f);
        ctx.globalAlpha = dark * alpha;
        if (typeof what === 'number') drawShape(ctx, what, size);
        else ctx.drawImage(what, -size / 2, -size / 2, size, size);
      }
    };
    const blob = round();
    for (const z of this.zombies) {
      if (z.latch || z.lurk || (z.dig && z.dig.state !== 'walk') || !this.sees(z.x, z.y, z.r * 4) || (this.entrance && isBoss(z))) continue;
      const kind = z.def.kind;
      const alpha = this.crawlerAlpha(z);
      const rig = z.rig && z.rigOn ? rigShade(z.rig) : null;
      if (rig) {
        const wide = rig[1] * z.r * swarmVis(kind);
        // The dark right under it: smaller ones have that in their pictures.
        this.turnTo(z.x + 4, z.y + 6, z.rig!.face);
        ctx.globalAlpha = 0.6 * alpha;
        ctx.drawImage(rig[0], -wide / 2, -wide / 2, wide, wide);
        lay(rig[0], wide, z.x, z.y, z.r, z.rig!.face, alpha, 1.2);
        continue;
      }
      const ball = kind === 'roller' && z.leap?.state === 'leap';
      const own = !ball && swarmOn(kind) && hasSwarm(kind) ? swarmShade(kind, z.bugF ?? 0) : -1;
      lay(own < 0 ? blob : own, own < 0 ? z.r * 2.8 : this.bugSize(z), z.x, z.y, z.r, z.face, alpha);
    }
    if (this.state !== 'menu' && this.state !== 'over') {
      const somebody = (x: number, y: number, face: number) => lay(standing(), STANDING * HERO_SCALE, x, y, 14, face, 1, 1.5);
      if (this.ropeHeight() === 0 && !this.down) somebody(this.p.x, this.p.y, this.p.angle);
      for (const a of this.allies) if (!a.down) somebody(a.x, a.y, a.angle);
      const s = this.drop.survivor;
      if (s && s.state !== 'dead' && !(s.trip > 0) && !this.hauled()) somebody(s.x, s.y, s.angle);
    }
    ctx.globalAlpha = 1;
    this.turned = true;
    this.unturn();
  }

  private drawDarkness(world: (c: CanvasRenderingContext2D, s: number) => void, zoom: number) {
    const l = this.lctx;
    const p = this.p;
    l.setTransform(1, 0, 0, 1, 0, 0);
    // 'copy' wipes the last frame in the same stroke.
    l.globalCompositeOperation = 'copy';
    const env = mapLight(this.map.id);
    const tint = this.active.freeze > 0 ? '6,18,40' : this.power.out > 0 ? '18,3,6' : (this.event?.dark ?? 0) > 0.5 ? '5,8,20' : env.night;
    const usual = this.has('dark') ? DARK_MUTATOR : this.power.out > 0 ? 0.68 : env.dark;
    const dark = usual + (BLACKOUT - usual) * (this.event?.dark ?? 0);
    l.fillStyle = `rgba(${tint},${dark})`;
    l.fillRect(0, 0, this.light.width, this.light.height);
    l.globalCompositeOperation = 'destination-out';
    world(l, 0.5);
    const hole = (x: number, y: number, r: number, a: number) => {
      if (!this.sees(x, y, r)) return;
      l.globalAlpha = clamp(a, 0, 1);
      l.drawImage(glowSprite('#000000'), x - r, y - r, r * 2, r * 2);
      l.globalAlpha = 1;
    };
    const powerOut = this.power.out > 0;
    for (const lamp of this.map.lamps) {
      if (powerOut) {
        // Emergency lights only: a dim red pool that rotates.
        hole(lamp.x + Math.cos(this.clock * 3 + lamp.x) * 40, lamp.y + Math.sin(this.clock * 3 + lamp.x) * 40, 150, 0.35);
        continue;
      }
      hole(lamp.x, lamp.y, 260, 0.9 * this.lampLevel(lamp));
    }
    for (const lt of this.lights) hole(lt.x, lt.y, lt.r * (0.6 + 0.4 * (lt.life / lt.max)), Math.min(1, (lt.life / lt.max) * 1.4) * soften());
    // Hot Drop: the survivor carries a torch, and each chopper sweeps a spotlight below it.
    const sv = this.drop.survivor;
    if (sv && sv.state !== 'dead') hole(sv.x, sv.y, 170, 0.75);
    for (const { c, spot } of this.choppers()) {
      hole(c.x, c.y + c.high, 260, 0.45 * c.alpha);
      drawPool(l, spot, SPOT, 0.92 * c.alpha);
    }
    for (const pw of this.powers) hole(pw.x, pw.y, 90, 0.7);
    this.event?.lightUp(hole);
    for (const c of this.consoles) {
      if (!powerOut) hole(c.x, c.y, 90, 0.5);
      if (c.phase === 'sweep') {
        // The laser lights up a band across the map.
        l.globalAlpha = 0.7;
        if (c.axis === 'x') l.drawImage(glowSprite('#000000'), c.pos - 90, 0, 180, WORLD_H);
        else l.drawImage(glowSprite('#000000'), 0, c.pos - 90, WORLD_W, 180);
        l.globalAlpha = 1;
      }
    }
    for (const dv of this.opS.drives) hole(dv.x, dv.y, 80, 0.6);
    if (this.opS.gen) hole(this.opS.gen.x, this.opS.gen.y, 170, 0.7);
    if (this.opS.zone) hole(this.opS.zone.x, this.opS.zone.y, this.opS.zone.r * 1.5, 0.6);
    for (const z of this.zombies) {
      if (z.zero && z.zero.laserT > 0) hole(z.x + Math.cos(z.zero.laserA) * 300, z.y + Math.sin(z.zero.laserA) * 300, 260, 0.6);
    }
    if (this.state !== 'menu' && this.state !== 'over') {
      for (const a of this.allies) hole(a.x, a.y, 120, 0.7);
      if (this.ropeHeight() === 0) hole(p.x, p.y, 190, 0.8);
    }
    const torches = this.torches();
    const b = this.bctx;
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.clearRect(0, 0, this.beam.width, this.beam.height);
    if (torches.length) {
      world(b, 0.5);
      drawTorches(b, torches, this.map.walls, settings.quality !== 'low');
      l.setTransform(1, 0, 0, 1, 0, 0);
      l.drawImage(this.beam, 0, 0);
      // The torch doesn't just lift the dark, it lights what it hits.
      l.globalCompositeOperation = 'source-over';
      l.globalAlpha = 0.09;
      l.drawImage(this.beam, 0, 0);
      l.globalAlpha = 1;
    }
    if (this.world.hd) {
      world(l, 0.5);
      this.world.drawLightMap(l, this.view, this.clock, this.lampLevel);
    }
    // The corners of the screen sink into the dark. In this small layer that costs a fraction of a full screen pass.
    l.setTransform(1, 0, 0, 1, 0, 0);
    l.globalCompositeOperation = 'source-over';
    this.vignette ??= this.bakeVignette();
    l.drawImage(this.vignette, 0, 0, this.light.width, this.light.height);
    l.setTransform(0.5, 0, 0, 0.5, 0, 0);
    this.storm.inAir(l, this.w, this.h, this.cam.x * zoom, this.cam.y * zoom);
  }

  /** Clear in the middle, darker toward the corners. */
  private bakeVignette(): HTMLCanvasElement {
    const v = document.createElement('canvas');
    v.width = Math.ceil(this.w / 4);
    v.height = Math.ceil(this.h / 4);
    const c = v.getContext('2d')!;
    const R = Math.max(v.width, v.height);
    const g = c.createRadialGradient(v.width / 2, v.height / 2, R * 0.25, v.width / 2, v.height / 2, R * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.34)');
    c.fillStyle = g;
    c.fillRect(0, 0, v.width, v.height);
    return v;
  }

  /** Is any of a circle on the screen? */
  private sees(x: number, y: number, r: number) {
    const v = this.view;
    return Math.abs(x - v.x) < v.hw + r && Math.abs(y - v.y) < v.hh + r;
  }

  /** Moves the canvas to a spot in the world and turns it: far fewer steps than save, translate, rotate and restore. */
  private turnTo(x: number, y: number, a: number) {
    const { k, e, f } = this.base;
    const c = Math.cos(a) * k;
    const s = Math.sin(a) * k;
    this.ctx.setTransform(c, s, -s, c, x * k + e, y * k + f);
    this.turned = true;
  }

  /** The same for a zombie that a shot along `a` knocked `far` back: squashed along the way of the shot. */
  private turnToHit(z: Zombie, far: number, a: number) {
    const { k, e, f } = this.base;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [u, v] = [Math.cos(z.face - a), Math.sin(z.face - a)];
    const long = (1 - far * 0.02) * k;
    const wide = (1 + far * 0.0145) * k;
    this.ctx.setTransform(c * long * u - s * wide * v, s * long * u + c * wide * v, -c * long * v - s * wide * u, -s * long * v + c * wide * u, (z.x + c * far) * k + e, (z.y + s * far) * k + f);
    this.turned = true;
  }

  /** Back to plain world coordinates, if a sprite left the canvas turned. */
  private unturn() {
    if (!this.turned) return;
    const { k, e, f } = this.base;
    this.ctx.setTransform(k, 0, 0, k, e, f);
    this.turned = false;
  }

  /** A bullet's tracer: a tapered streak with a hot head (crossbow bolts get a real bolt). */
  private drawTracer(b: Bullet, glowDot: GlowDot) {
    const ctx = this.ctx;
    const fx = fxFor(b.fx);
    const a = Math.atan2(b.vy, b.vx);
    const sp = Math.hypot(b.vx, b.vy);
    const flown = (b.max - b.life) * sp + 6;
    const fade = clamp(b.life / Math.min(0.08, b.max), 0, 1);
    this.turnTo(b.x, b.y, a);
    if (fx.trail === 'bolt') {
      // Crossbow: a shaft with fletching and a glinting head, trailing a faint streak.
      const tl = Math.min(56, flown);
      ctx.globalAlpha = 0.5 * fade;
      ctx.drawImage(tracerSprite(b.color), -tl, -6, tl, 12);
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#b8a070';
      ctx.fillRect(-17, -1, 20, 2);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-19, -4.5);
      ctx.lineTo(-17, 0);
      ctx.lineTo(-19, 4.5);
      ctx.closePath();
      ctx.moveTo(8, 0);
      ctx.lineTo(2, -3);
      ctx.lineTo(2, 3);
      ctx.closePath();
      ctx.fill();
      this.unturn();
      glowDot(b.x, b.y, 10, b.color, 0.55 * fade);
      return;
    }
    const slug = fx.trail === 'slug';
    const pellet = fx.trail === 'pellet';
    const h = b.width * (slug ? 3.6 : 3);
    // At least as long as the bead is round, or a round fresh out of the barrel is a flat disc.
    const len = Math.max(h * 1.6, Math.min(flown, clamp(sp * (slug ? 0.08 : pellet ? 0.034 : 0.06), 18, slug ? 180 : 84)));
    ctx.globalAlpha = fade;
    ctx.drawImage(tracerSprite(b.color), -len, -h, len / TRACER_HEAD, h * 2);
    this.unturn();
    if (!this.liteZombies) glowDot(b.x, b.y, b.width * (slug ? 4.5 : 3.2), b.color, 0.55 * fade);
  }

  /** Muzzle flashes, impact flares, glints and explosion fireballs. */
  private drawFlashes(glowDot: GlowDot) {
    const ctx = this.ctx;
    for (const f of this.flashes) {
      const k = f.life / f.max;
      ctx.globalAlpha = Math.min(1, k * 1.7) * soften();
      if (f.style === 'glint') {
        const r = 26 * f.size * (0.55 + 0.45 * k);
        this.turnTo(f.x, f.y, f.a + (1 - k) * 0.7);
        ctx.drawImage(glintSprite(f.color), -r, -r, r * 2, r * 2);
      } else {
        const sc = 0.62 * f.size * (0.7 + 0.3 * k);
        this.turnTo(f.x, f.y, f.a);
        ctx.drawImage(flashSprite(f.style, f.color, f.variant), -FLASH_OX * sc, (-FLASH_H / 2) * sc, FLASH_W * sc, FLASH_H * sc);
      }
    }
    this.unturn();
    const iced = this.wrecks.filter((w) => w.how === 'freeze' && w.life > 0.85 * w.max).length;
    for (const w of this.wrecks) {
      const t = 1 - w.life / w.max;
      const p = w.parts[0];
      const x = w.x + p.x;
      const y = w.y + p.y;
      if (w.how === 'burn') {
        glowDot(x, y, w.r * 2.4, '#ff6a1f', 0.45 * (1 - t));
        ctx.globalCompositeOperation = 'source-over';
        drawFire(ctx, x, y, w.r * (1.05 - t * 0.35), this.clock, Math.floor(w.seed), Math.min(0.92, (1 - t) * 1.8), this.liteZombies || this.wrecks.length > 10);
        ctx.globalCompositeOperation = 'lighter';
      } else if (w.how === 'melt') {
        glowDot(x, y, w.r * (1.4 + t), '#ff9aee', 0.8 * (1 - t));
        glowDot(x, y, w.r * 0.8, '#ffffff', 0.9 * (1 - t) ** 2);
      } else if (w.how === 'freeze' && t < 0.15) glowDot(x, y, w.r * 1.8, '#dff6ff', 0.8 * Math.min(1, 3 / iced));
      else if (w.how === 'shock' && t < 0.6 && Math.random() < 0.6) {
        const a = rand(0, 6.28);
        const b = a + rand(1.5, 3);
        this.bolts.push({ x1: x + Math.cos(a) * w.r, y1: y + Math.sin(a) * w.r, x2: x + Math.cos(b) * w.r, y2: y + Math.sin(b) * w.r, life: 0.05, color: '#b8ecff' });
      } else if (w.how === 'void') glowDot(x, y, w.r * 2 * (1 - t), '#b060ff', 0.7);
    }
    // In a chain the newest blast stays bright and the rest dim, and anything burning over you is thinned out,
    // so you never lose yourself or what is next to you.
    const flash = shareLight(this.booms, this.booms.map((b) => 0.75 * this.world.takes * soften() * Math.max(0, 1 - (b.max - b.life) / 0.14) ** 2), MOST_LIGHT * this.world.takes);
    this.booms.forEach((b, i) => {
      const t = 1 - b.life / b.max;
      const over = this.overYou(b.x, b.y, b.r);
      const dim = Math.max(0.25, 0.72 ** (this.booms.length - 1 - i)) * over;
      const film = b.max === BOOM_LIFE;
      if (film) {
        // Solid, not added on top: a chain of blasts stays fire instead of turning white.
        this.unturn();
        ctx.globalCompositeOperation = 'source-over';
        drawBoom(ctx, b.x, b.y, b.r, t, b.toxic, b.turn, b.flip, this.liteZombies, over);
        ctx.globalCompositeOperation = 'lighter';
        const q = (b.max - b.life) / 0.14;
        if (q < 1) glowDot(b.x, b.y, b.r * (0.9 + 0.5 * q), b.toxic ? '#c8ff7a' : '#ffd890', flash[i] * over);
      } else {
        const e = 1 - (1 - t) ** 3;
        const R = b.r * (0.4 + 0.6 * e);
        const [hot, mid, edge] = b.toxic ? ['#f0ffc0', '#9aff3a', '#3a8a10'] : ['#fff6d8', '#ffb347', '#ff4a1a'];
        glowDot(b.x, b.y, R * 1.4, edge, 0.6 * (1 - t) * dim);
        glowDot(b.x, b.y, R, mid, 0.9 * (1 - t) ** 1.5 * dim);
        glowDot(b.x, b.y, R * 0.6 * (1 - t * 0.5), hot, (1 - t) ** 2.2 * dim);
      }
      const reach = film ? 0.2 : 0.4;
      if (t < reach) {
        // Shockwave: a thin bright ring that outruns the fireball.
        const q = t / reach;
        ctx.globalAlpha = (1 - q) * (film ? 0.5 : 0.75) * dim;
        ctx.strokeStyle = b.toxic ? '#e0ffb0' : '#fff2d0';
        ctx.lineWidth = 1 + 4 * (1 - q);
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * (0.25 + 1.15 * q), 0, Math.PI * 2);
        ctx.stroke();
      }
    });
    ctx.globalAlpha = 1;
  }

  /** How strongly to draw an effect of this size: less when it covers you. */
  private overYou(x: number, y: number, r: number) {
    return 0.45 + 0.55 * clamp(Math.hypot(this.p.x - x, this.p.y - y) / (r + 40), 0, 1);
  }

  /** Rockets, blades and spears in flight. They are solid, so they go down before the light is added on top. */
  private drawShells() {
    for (const b of this.bullets) {
      const a = Math.atan2(b.vy, b.vx);
      if (b.kind === 'rocket') this.putTool(b.homing ? 'missile' : 'rocket', b.x, b.y, a, 12, b.homing ? 1 : 0.9);
      else if (b.boomerang) this.putTool('glaive', b.x, b.y, this.clock * 24, 12);
      else if (b.harpoon) this.putTool('harpoon', b.x - Math.cos(a) * 6, b.y - Math.sin(a) * 6, a, 12);
      else if (b.bounce !== undefined) this.putTool('saw', b.x, b.y, this.clock * 30, 8, 0.72);
    }
    this.unturn();
    // A black hole eats the light around it.
    for (const v of this.vortexes) {
      const r = 150 * Math.min(1, (v.max - v.t) * 4);
      this.ctx.globalAlpha = 0.8;
      this.ctx.drawImage(glowSprite('#000000'), v.x - r, v.y - r, r * 2, r * 2);
    }
    this.ctx.globalAlpha = 1;
  }

  /** Flames on everything that is on fire. Solid, in the middle of the light pass. */
  private drawBurning() {
    if (!fireReady()) return;
    const lit = this.zombies.filter((z) => z.burn > 0 && !z.lurk && this.sees(z.x, z.y, z.r * 3));
    if (!lit.length) return;
    const ctx = this.ctx;
    ctx.globalCompositeOperation = 'source-over';
    const few = this.liteZombies || lit.length > 24;
    for (const z of lit) drawFire(ctx, z.x, z.y, z.r * (isBoss(z) ? 0.9 : 1), this.clock, z.id, Math.min(0.92, z.burn * 3), few);
    ctx.globalCompositeOperation = 'lighter';
  }

  /** The Bastion's shield as it looks right now. Guests only know if it is still there. */
  private guardBit(z: Zombie) {
    if (z.def.kind !== 'shield' || z.guard === 0 || !bitsReady()) return undefined;
    return shieldBit(this.net === 'client' ? 1 : (z.guard ?? 1) / (z.maxHp * 0.8));
  }

  /** Plasma Cutter: a white core with two strands twisting around it. Heat makes it fat, fast and white. */
  private drawPlasma(bm: Beam, k: number, glowDot: GlowDot) {
    const ctx = this.ctx;
    const heat = bm.plasma!;
    const a = Math.atan2(bm.y2 - bm.y1, bm.x2 - bm.x1);
    const len = Math.hypot(bm.x2 - bm.x1, bm.y2 - bm.y1);
    const outer = heat > 0.6 ? '#ff8ae8' : '#ff3acb';
    ctx.save();
    ctx.translate(bm.x1, bm.y1);
    ctx.rotate(a);
    const line = (w: number, color: string, alpha: number) => {
      ctx.globalAlpha = alpha * k;
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.stroke();
    };
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    line(16 + heat * 20, outer, 0.16 + heat * 0.1);
    line(7 + heat * 8, outer, 0.55);
    line(2.2 + heat * 4, '#ffffff', 1);
    const step = this.liteZombies ? 16 : 9;
    for (const sgn of [1, -1]) {
      ctx.beginPath();
      for (let d = 0; d <= len; d += step) {
        // Pinched at both ends, widest in the middle.
        const w = Math.sin(d * 0.075 - this.clock * (38 + heat * 40)) * (5 + heat * 7) * Math.min(1, d / 30, (len - d) / 20) * sgn;
        if (d) ctx.lineTo(d, w);
        else ctx.moveTo(0, 0);
      }
      line(1.6 + heat, sgn > 0 ? '#ffd0f4' : '#a45aff', 0.95);
    }
    ctx.restore();
    // Where it bites: a molten spot that swells as the target heats up.
    glowDot(bm.x2, bm.y2, 16 + heat * 34, outer, 0.8 * k);
    glowDot(bm.x2, bm.y2, 7 + heat * 14, '#ffffff', k);
  }

  private drawGlow() {
    const ctx = this.ctx;
    const lite = this.view.lite || this.liteZombies;
    if (this.poison) {
      // Poison shines a little by itself, so you see it in the dark too.
      ctx.globalAlpha = 0.13 + 0.03 * Math.sin(this.clock * 2.6);
      ctx.fillStyle = `rgb(${DANGER.poison})`;
      ctx.fill(this.poison);
      ctx.globalAlpha = 1;
    }
    const glowDot = (x: number, y: number, r: number, color: string, a: number) => {
      this.unturn();
      ctx.globalAlpha = clamp(a, 0, 1);
      ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    };
    // Colored light tints
    const takes = this.world.takes;
    const power = shareLight(this.lights, this.lights.map((lt) => 0.5 * takes * soften() * (lt.life / lt.max)), MOST_LIGHT * takes);
    this.lights.forEach((lt, i) => {
      const R = lt.r * (this.liteZombies ? 0.6 : 0.8);
      ctx.globalAlpha = power[i];
      ctx.drawImage(lightSprite(lt.color), lt.x - R, lt.y - R, R * 2, R * 2);
    });
    for (const { c, spot } of this.choppers()) {
      drawPool(ctx, spot, SPOT, 0.15 * c.alpha);
      drawBeam(ctx, c, spot, SPOT * 0.8, c.alpha);
    }
    for (const lamp of this.map.lamps) {
      if (this.power.out > 0) glowDot(lamp.x + Math.cos(this.clock * 3 + lamp.x) * 40, lamp.y + Math.sin(this.clock * 3 + lamp.x) * 40, 140, '#ff2020', 0.2);
      else if (!this.world.hd) glowDot(lamp.x, lamp.y, 120, '#ffcf7a', 0.12);
    }
    for (const c of this.consoles) if (c.phase === 'idle' && c.cd <= 0 && this.power.out <= 0) glowDot(c.x, c.y, 70, '#ff3a5a', 0.2 + 0.1 * Math.sin(this.clock * 5));
    for (const dv of this.opS.drives) {
      // A light on its corner blinks, its glow shows you where to go.
      glowDot(dv.x, dv.y, 70, hexOf(goalRgb()), 0.13 + 0.05 * Math.sin(this.clock * 4));
      if (Math.floor(this.clock * 4) % 2) glowDot(dv.x + 9.2, dv.y, 9, hexOf(goalRgb()), 1);
    }
    for (const v of this.vents) {
      if (v.phase === 'blast') {
        glowDot(v.x, v.y, VENT_R * 1.7, '#e8f4ff', (this.world.hd ? 0.16 : 0.45) + 0.15 * Math.sin(this.clock * 40) * (this.world.hd ? 0.3 : 1));
        if (!this.world.hd) glowDot(v.x, v.y - 30, VENT_R * 1.2, '#ffffff', 0.3);
      } else if (v.phase === 'warn') glowDot(v.x, v.y, VENT_R * 1.2, '#ffd23f', 0.12 + 0.1 * (Math.floor(this.clock * 8) % 2));
    }
    this.event?.drawGlow(glowDot, ctx);
    ctx.globalAlpha = 1;

    // Zombie eyes glow in the dark
    const hidden = !!this.entrance?.pose()?.dark;
    const share = crowdShare(this.zombies);
    for (const [i, z] of this.zombies.entries()) {
      const r = z.r;
      if (z.lurk && this.sees(z.x, z.y, 130)) this.lightCrate(z.x, z.y, lootHeight(9 + this.clock, 0.5), glowDot);
      if (z.lurk || (!isBoss(z) && !this.sees(z.x, z.y, r * 3.4)) || this.crawlerAlpha(z) < 0.6 || (hidden && isBoss(z))) continue;
      const icy = this.active.freeze > 0;
      const rigE = z.rigOn && z.rig ? rigEyes(z.rig, r * swarmVis(z.def.kind)) : null;
      const bugEyes = rigE || (swarmOn(z.def.kind) && hasSwarm(z.def.kind)) ? swarmEyeSpot(z.def.kind) : null;
      // Swarm bio-lights: what glows on it and its eyes, in one picture, added over the darkness.
      const lit = !rigE && bugEyes && z.bugF !== undefined ? (this.liteZombies ? swarmEyes(z.def.kind, icy) : swarmGlow(z.def.kind, z.bugF, icy, this.guardBit(z))) : null;
      const rolling = bugEyes && !rigE && bitsReady() && z.def.kind === 'roller' && z.leap?.state === 'leap';
      if (rolling) {
        this.turnTo(z.x, z.y, z.face);
        ctx.globalAlpha = 0.85 * Math.sqrt(share[i]);
        drawBitGlow(ctx, ballBit(this.clock), r * 1.1);
      } else if (lit) {
        const span = (this.liteZombies ? EYE_HALO * 2 : swarmSpan(z.def.kind)) * r;
        this.turnTo(z.x, z.y, z.face);
        // Ice dims what shines inside it.
        ctx.globalAlpha = (z.frozenT > 0 ? 0.4 : 0.85) * Math.sqrt(share[i]);
        ctx.drawImage(lit, (this.liteZombies ? bugEyes![0] * r : 0) - span / 2, -span / 2, span, span);
      } else if (z.def.kind !== 'egg') {
        this.unturn();
        const [fwd, side] = bugEyes ?? eyeSpot(z.def.kind);
        if (rigE && !this.liteZombies) {
          this.glowRig(z);
        }
        // Rigged bosses: the eyes follow the animated head.
        const hc = Math.cos(rigE ? rigE[2] : z.face);
        const hs = Math.sin(rigE ? rigE[2] : z.face);
        const ex = rigE ? rigE[0] : z.x + hc * r * fwd;
        const ey = rigE ? rigE[1] : z.y + hs * r * fwd;
        const ox = -hs * r * side;
        const oy = hc * r * side;
        // Two hot pinpricks in the eye sockets. A boss has eyes that burn by themselves.
        if (!rigE || this.liteZombies) {
          ctx.fillStyle = icy ? '#9fe8ff' : z.def.eye;
          const es = Math.max(1, r * (bugEyes ? 0.045 : 0.065));
          ctx.fillRect(ex + ox - es, ey + oy - es, es * 2, es * 2);
          ctx.fillRect(ex - ox - es, ey - oy - es, es * 2, es * 2);
        }
        glowDot(ex, ey, r * 0.9, z.def.eye, rigE ? 0.14 : 0.25);
      }
      const aura = (x: number, y: number, ar: number, color: string, a: number) => glowDot(x, y, ar, color, a * share[i]);
      const [fx, fy] = [Math.cos(z.face) * r, Math.sin(z.face) * r];
      // The sculpted ones carry their own lights: a strong haze around them would only wash them out.
      const haze = bugEyes && !rigE ? 0.5 : 1;
      if (z.def.kind === 'egg' && swarmOn()) {
        const ripe = 1 - clamp(z.abilityCd / (z.brew ?? 3.6), 0, 1);
        this.turnTo(z.x, z.y, z.id * 2.1);
        ctx.globalAlpha = 0.5 + 0.4 * ripe;
        drawBitGlow(ctx, eggBit(ripe), r * 1.2);
        aura(z.x, z.y, r * (1.2 + ripe), '#ff9a2a', 0.1 + 0.25 * ripe);
      }
      if (z.def.kind === 'bloater') aura(z.x, z.y, r * 1.8, '#9aff3a', (0.18 + 0.08 * Math.sin(this.clock * 6 + z.id)) * haze);
      if (z.burn > 0) aura(z.x, z.y, r * 2, '#ff6a1f', 0.35);
      if (z.elite) aura(z.x, z.y, r * 2.2, ELITES[z.elite].color, 0.22);
      if (z.buff > 0) aura(z.x, z.y, r * 1.8, hexOf(DANGER.impact), 0.3 + 0.1 * Math.sin(this.clock * 14 + z.id));
      if (z.def.kind === 'necro') aura(z.x, z.y, r * 2.4, '#5dffb0', 0.2 * haze);
      if (z.def.kind === 'electric') {
        aura(z.x, z.y, r * (z.zapT > 0 ? 3.2 : 2), bugEyes ? '#ffd23f' : '#8ad8ff', z.zapT > 0 ? 0.5 : 0.22 * haze);
        if (bugEyes && !this.liteZombies) {
          // The current jumps between its crystals, and between the two poles on its head.
          this.unturn();
          drawZap(ctx, z.x + fx * 0.83, z.y + fy * 0.83, r * 0.55, '#ffe27a', this.clock + z.id, 0.9);
          if (z.zapT > 0 || Math.sin(this.clock * 7 + z.id * 3) > -0.2) drawZap(ctx, z.x - fx * 0.35, z.y - fy * 0.35, r * (z.zapT > 0 ? 1.6 : 1.05), '#ffd23f', this.clock + z.id * 1.3, z.zapT > 0 ? 1 : 0.7);
        }
      }
      if (z.def.kind === 'bomber') {
        // The bomb on its back beats like a heart, and like a machine gun once it is lit.
        const beat = z.fuse > 0 ? Math.floor(this.clock * 24) % 2 : Math.max(0, Math.sin(this.clock * 5 + z.id)) ** 4;
        const back = bugEyes ? 0.28 : 0;
        aura(z.x - fx * back, z.y - fy * back, r * (z.fuse > 0 ? 3 : 1.5), '#ff4a2a', (z.fuse > 0 ? 0.35 : 0.14) + (z.fuse > 0 ? 0.25 : 0.12) * beat);
        if (bugEyes) aura(z.x - fx * back, z.y - fy * back, r * 0.75, '#ffb03a', (z.fuse > 0 ? 0.5 : 0.16) * (0.4 + 0.6 * beat));
      }
      if (z.def.kind === 'wraith') aura(z.x, z.y, r * 2.2, '#7affea', 0.16 * haze);
      if (z.def.kind === 'reaper') aura(z.x, z.y, r * 2.6, '#7affea', 0.14 + 0.06 * Math.sin(this.clock * 4));
      if (z.def.kind === 'medic') aura(z.x, z.y, r * 2.2, '#5dff7a', 0.14 * haze + 0.1 * Math.max(0, 1 - z.abilityCd));
      if (z.def.kind === 'icer') aura(z.x, z.y, r * 2, '#bfe8ff', 0.16 * haze);
      if (z.def.kind === 'titan') aura(z.x, z.y, r * (z.titan && z.titan.windup > 0 ? 3.4 : 2.2), '#bfe8ff', z.titan && z.titan.windup > 0 ? 0.16 + 0.06 * Math.sin(this.clock * 30) : 0.06);
      if (z.def.kind === 'sludger' || z.def.kind === 'sludge') aura(z.x, z.y, r * 2, '#c8ff3a', (0.14 + 0.05 * Math.sin(this.clock * 5 + z.id)) * haze);
      if (z.def.kind === 'juggernaut') {
        // The furnace in its back: that is where to shoot.
        const [face, back] = z.rigOn && z.rig ? [z.rig.face, r * 0.6 * swarmVis('juggernaut')] : [z.face, r * 0.62];
        aura(z.x - Math.cos(face) * back, z.y - Math.sin(face) * back, r * (0.8 + 0.12 * Math.sin(this.clock * 6)), '#ff8a30', 0.5 + 0.15 * Math.sin(this.clock * 6));
      }
      if (z.frozenT > 0) aura(z.x, z.y, r * 2, '#9fe8ff', bitsReady() ? 0.1 : 0.25);
      if (z.charm > 0) aura(z.x, z.y, r * 2.2, '#b060ff', 0.3 + 0.1 * Math.sin(this.clock * 8 + z.id));
      if (z.healing) aura(z.x, z.y, r * 2.2, '#7aff5a', 0.2 + 0.12 * Math.sin(this.clock * 10 + z.id));
      if (z.def.kind === 'psyker') aura(z.x, z.y, r * ((z.yank?.windup ?? 0) > 0 ? 3.4 : 2.2), '#e08aff', (z.yank?.windup ?? 0) > 0 ? 0.45 : 0.18 * haze);
      if (z.def.kind === 'blob') aura(z.x, z.y, r * 1.6, '#7ad8b0', 0.12 * haze);
      if (z.zero) {
        // The sculpted one lights its own brain, and its big eye must stay clear to see where it looks.
        const beat = Math.sin(this.clock * 4);
        aura(z.x - Math.cos(z.face) * r * 0.5, z.y - Math.sin(z.face) * r * 0.5, r * 0.9, '#ff5adc', rigE ? (z.zero.phase < 3 ? 0.12 + 0.06 * beat : 0) : 0.35 + 0.15 * beat);
        if (z.zero.trans > 0) aura(z.x, z.y, r * 3, '#ff5adc', 0.4);
        if (z.zero.phase === 3 && !rigE) aura(z.x + Math.cos(z.face) * r * 0.05, z.y + Math.sin(z.face) * r * 0.05, r * 0.8, '#ff3ad0', 0.5);
      }
      if (z.def.kind === 'brood' && this.countKind('egg') > 0) aura(z.x, z.y, r * 1.9, '#ffcf5a', 0.2 + 0.08 * Math.sin(this.clock * 5));
    }
    this.unturn();
    this.drawBurning();
    // Dizzy stars shine, so you see in the dark who takes extra damage right now.
    if (bitsReady()) for (const z of this.zombies) if ((z.stun ?? 0) > 0 && this.sees(z.x, z.y, z.r * 3)) drawStars(ctx, z.x, z.y - z.r - 5, z.r * 0.8, this.clock + z.id);
    ctx.globalAlpha = 1;

    // Bullets, flames, rockets
    ctx.lineCap = 'round';
    for (const b of this.bullets) {
      if (b.kind === 'flame' || b.kind === 'frost') {
        const t = 1 - b.life / b.max;
        const r = 6 + t * 22;
        if (fireReady()) {
          // Rolling puffs, the young hot ones on top. Solid like the fireballs, or a long burst burns to white.
          const [frost, seed] = [b.kind === 'frost', Math.floor(b.max * 9000 + Math.abs(b.vx)) % 97];
          if (!this.liteZombies) glowDot(b.x, b.y, r * 2.1, frost ? '#4ab8ff' : '#ff6a1a', (frost ? 0.14 : 0.2) * (1 - t));
          ctx.globalCompositeOperation = 'source-over';
          drawPuff(ctx, b.x, b.y, Math.atan2(b.vy, b.vx), t, this.clock, seed, frost);
          ctx.globalCompositeOperation = 'lighter';
        } else if (b.kind === 'flame') {
          // A licking tongue of fire: hot core that cools to red smoke-edged flame.
          glowDot(b.x, b.y, r * 1.25, t < 0.5 ? '#ff6a1a' : '#a0200a', 0.4 * (1 - t * 0.7));
          glowDot(b.x - b.vx * 0.02, b.y - b.vy * 0.02, r * 0.75, t < 0.3 ? '#fff0b0' : t < 0.6 ? '#ffb347' : '#ff5a1f', 0.6 * (1 - t));
        } else {
          glowDot(b.x, b.y, r * 1.2, '#4ab8ff', 0.3 * (1 - t * 0.6));
          glowDot(b.x, b.y, r * 0.7, t < 0.4 ? '#ffffff' : '#bfefff', 0.5 * (1 - t * 0.7));
        }
        continue;
      }
      if (b.kind === 'rocket') {
        const a = Math.atan2(b.vy, b.vx);
        ctx.globalAlpha = 1;
        // Flickering exhaust flame out of the back.
        const ex = b.x - Math.cos(a) * (b.homing ? 11 : 17);
        const ey = b.y - Math.sin(a) * (b.homing ? 11 : 17);
        const k = (b.homing ? 0.17 : 0.26) * rand(0.8, 1.25);
        this.turnTo(ex, ey, a + Math.PI);
        ctx.drawImage(flashSprite('cone', b.homing ? '#ff8a4a' : '#ffb347', Math.floor(Math.random() * 3)), -FLASH_OX * k, (-FLASH_H / 2) * k * 0.6, FLASH_W * k, FLASH_H * k * 0.6);
        this.unturn();
        glowDot(ex, ey, b.homing ? 14 : 22, b.homing ? '#ff8a4a' : '#ffb347', 0.7);
        continue;
      }
      if (b.charm) {
        // Mind Ray: a wobbling violet orb with a short trail.
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#f0d8ff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3.5 + Math.sin(this.clock * 30) * 0.8, 0, Math.PI * 2);
        ctx.fill();
        glowDot(b.x, b.y, 16, '#c77dff', 0.75);
        glowDot(b.x - b.vx * 0.02, b.y - b.vy * 0.02, 10, '#8a4aff', 0.4);
        continue;
      }
      if (b.goo) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#b6ff5a';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
        ctx.fill();
        glowDot(b.x, b.y, 18, '#9aff3a', 0.7);
        continue;
      }
      if (b.boomerang) {
        // Ghost images of the blade a moment behind it.
        for (let i = 3; i >= 1; i--) glowDot(b.x - b.vx * 0.014 * i, b.y - b.vy * 0.014 * i, 16 - i * 2, '#9fd8ff', 0.28 - i * 0.06);
        glowDot(b.x, b.y, 20, '#bfe8ff', 0.4);
        continue;
      }
      if (b.harpoon) {
        const a = Math.atan2(b.vy, b.vx);
        ctx.globalAlpha = 1;
        if (!b.ghost) {
          // The line back to the gun.
          const p = this.p;
          ctx.strokeStyle = 'rgba(220,210,180,0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(p.x + Math.cos(p.angle) * 30, p.y + Math.sin(p.angle) * 30);
          const tx = b.x - Math.cos(a) * 32;
          const ty = b.y - Math.sin(a) * 32;
          ctx.quadraticCurveTo((p.x + tx) / 2 + Math.sin(a) * 14, (p.y + ty) / 2 - Math.cos(a) * 14, tx, ty);
          ctx.stroke();
        }
        glowDot(b.x, b.y, 12, '#ffffff', 0.35);
        continue;
      }
      if (b.bounce !== undefined) {
        glowDot(b.x, b.y, 16, '#ffffff', 0.35);
        continue;
      }
      this.drawTracer(b, glowDot);
    }
    ctx.globalAlpha = 1;

    this.bolts.forEach((bo, i) => {
      glowDot(bo.x2, bo.y2, 30, bo.color, 0.3);
      drawBolt(ctx, bo, i, this.clock, clamp(bo.life / 0.06, 0, 1) * soften(0.6));
    });
    ctx.globalAlpha = 1;

    // Railgun slugs and plasma beams
    for (const bm of this.beams) {
      const k = bm.life / bm.max;
      if (bm.soft) {
        // Sniper vapor: hangs, widens and fades.
        ctx.strokeStyle = bm.color;
        ctx.beginPath();
        ctx.moveTo(bm.x1, bm.y1);
        ctx.lineTo(bm.x2, bm.y2);
        ctx.globalAlpha = 0.12 * k;
        ctx.lineWidth = bm.width * (1 + (1 - k) * 4);
        ctx.stroke();
        ctx.globalAlpha = 0.35 * k * k;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        continue;
      }
      if (bm.plasma !== undefined) {
        this.drawPlasma(bm, k, glowDot);
        continue;
      }
      if (bm.round) {
        const dx = bm.x2 - bm.x1;
        const dy = bm.y2 - bm.y1;
        const at = 1 - k * 0.8;
        ctx.globalAlpha = 1;
        this.turnTo(bm.x1 + dx * at, bm.y1 + dy * at, Math.atan2(dy, dx));
        ctx.drawImage(tracerSprite(bm.color), -150, -bm.width * 2, 150, bm.width * 4);
        this.unturn();
        glowDot(bm.x2, bm.y2, 26, bm.color, 0.7 * (1 - k));
        continue;
      }
      ctx.globalAlpha = k;
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = bm.width * (0.6 + 0.4 * k);
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();
      ctx.globalAlpha = k * 0.35;
      ctx.lineWidth = bm.width * 3;
      ctx.stroke();
      ctx.globalAlpha = k;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, bm.width * 0.3);
      ctx.stroke();
      glowDot(bm.x2, bm.y2, bm.width * 3, bm.color, 0.6 * k);
    }
    ctx.globalAlpha = 1;
    // Lab laser sweeps: a wall of red light crossing the map. Only the stretch in sight.
    for (const c of this.consoles) {
      if (c.phase !== 'sweep') continue;
      const v = this.view;
      const l = c.axis === 'x'
        ? { x1: c.pos, x2: c.pos, y1: Math.max(BORDER, v.y - v.hh), y2: Math.min(WORLD_H - BORDER, v.y + v.hh) }
        : { y1: c.pos, y2: c.pos, x1: Math.max(BORDER, v.x - v.hw), x2: Math.min(WORLD_W - BORDER, v.x + v.hw) };
      drawBeamOf(ctx, l, 58 + Math.sin(this.clock * 50) * 4, hexOf(DANGER.impact), this.clock);
    }
    // Patient Zero's eye beam
    for (const z of this.zombies) {
      const Z = z.zero;
      if (!Z || Z.laserT <= 0) continue;
      const ex = z.x + Math.cos(Z.laserA) * z.r * 0.6;
      const ey = z.y + Math.sin(Z.laserA) * z.r * 0.6;
      const len = this.rayWall(ex, ey, Z.laserA, 760);
      const x2 = ex + Math.cos(Z.laserA) * len;
      const y2 = ey + Math.sin(Z.laserA) * len;
      glowDot(ex, ey, 54, '#ff5adc', 0.8);
      glowDot(x2, y2, 80, '#ff3ad0', 0.7);
      drawBeamOf(ctx, { x1: ex, y1: ey, x2, y2 }, 50 + Math.sin(this.clock * 60) * 5, '#ff30cc', this.clock);
      drawZap(ctx, x2, y2, 46, '#ff5adc', this.clock);
      drawZap(ctx, ex, ey, 26, '#ff9aee', this.clock + 3);
    }
    // Erupting tendrils glow at the tips
    for (const s of this.spikes) if (s.t <= 0) glowDot(s.x2, s.y2, 30, '#ff5adc', 0.4 * (1 + s.t / SPIKE_LIFE));
    // Railgun charging glow at your muzzle
    if (this.charge > 0 && this.live) {
      const w = this.weapons[this.wi];
      glowDot(this.p.x + Math.cos(this.p.angle) * (w.def.length + 4), this.p.y + Math.sin(this.p.angle) * (w.def.length + 4), 10 + this.charge * 26, '#7ae8ff', 0.5 + this.charge * 0.4);
    }

    // Spit
    for (const s of this.spits) glowDot(s.x, s.y, s.soul ? 36 : 28, SPIT_HEX[spitDanger(s)], 0.42);
    for (const n of this.novas) drawRime(ctx, n.x, n.y, n.r, 0.35 + 0.55 * (1 - n.r / n.max), lite);
    this.vortexes.forEach((v, i) => {
      const k = Math.min(1, (v.max - v.t) * 4);
      const last = v.t < 0.2 ? 1.6 : 1;
      glowDot(v.x, v.y, 130 * k * last, '#6a28ff', 0.26 * last);
      // Only the newest in full: with three at once they would cost more than the horde.
      drawSwirl(ctx, v.x, v.y, k * (v.t < 0.2 ? v.t / 0.2 : 1), this.clock, lite || i < this.vortexes.length - 1);
    });
    // Grenades in flight: a hot fuse light that blinks faster as it burns down.
    for (const g of this.grenades) {
      const col = g.vortex ? '#c08aff' : g.cluster || g.bomblet ? '#ffcf5a' : '#b0ff7a';
      glowDot(g.x, g.y - g.z * 0.6, g.bomblet ? 8 : 14, col, 0.45);
      if (Math.floor(g.fuse * 12) % 2 === 0) glowDot(g.x, g.y - g.z * 0.6, g.bomblet ? 7 : 11, '#ff4030', 0.85);
    }
    for (const m of this.mortars) {
      const q = 1 - m.t / m.max;
      glowDot(m.sx + (m.x - m.sx) * q, m.sy + (m.y - m.sy) * q - Math.sin(q * Math.PI) * (m.ice ? 300 : 240), m.ice ? 34 : 26, m.ice ? '#bfe8ff' : '#c8ff3a', 0.8);
    }

    // Glowing particles (sparks, fire, muzzle flashes)
    for (const q of this.particles) {
      if (!q.glow) continue;
      ctx.globalAlpha = Math.min(1, q.life / q.max + 0.2);
      if (q.streak) {
        // Sparks: a short motion streak along their flight.
        ctx.strokeStyle = q.color;
        ctx.lineWidth = q.size;
        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.lineTo(q.x - q.vx * q.streak, q.y - q.vy * q.streak);
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = q.color;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.size / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.drawFlashes(glowDot);

    this.lightPickups(glowDot);

    // The plate under a power-up is lit in the color of what it holds.
    for (const pw of this.powers) {
      if (this.powerBlinks(pw) || this.covered(pw)) continue;
      const col = POWERUPS[pw.kind].color;
      glowDot(pw.x, pw.y, 84, col, 0.2 + 0.06 * Math.sin(this.clock * 5));
      ctx.globalAlpha = 1;
      ctx.strokeStyle = col;
      for (const [w, a] of [[4.5, 0.3], [1.7, 1]]) {
        ctx.lineWidth = w;
        ctx.globalAlpha = a;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) ctx.lineTo(pw.x + Math.cos((i / 6) * Math.PI * 2) * 18.9, pw.y + Math.sin((i / 6) * Math.PI * 2) * 18.9);
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    for (const r of this.rings) if (this.sees(r.x, r.y, r.r)) drawShock(ctx, r.x, r.y, r.r, `${r.color}1)`, clamp(r.life * 2.2, 0, 1), lite);
    ctx.globalAlpha = 1;

    // Lights on your machines: an armed mine blinks, the turret's eye, the healing station's lamps.
    for (const d of this.deploys) {
      if (d.kind === 'mine') {
        if (d.t <= 0 && Math.sin(this.clock * 8 + d.x) > 0) glowDot(d.x, d.y, 11, '#ff3020', 0.9);
      } else if (d.kind === 'turret') {
        const c = Math.cos(d.look ?? d.angle);
        const n = Math.sin(d.look ?? d.angle);
        glowDot(d.x + c * 1.6 - n * 11.8, d.y + n * 1.6 + c * 11.8, 8, '#45d0ff', 0.6);
      } else if (d.kind === 'medic') for (const side of [-9, 9]) glowDot(d.x + side, d.y, 8, '#5dff7a', 0.4 + 0.25 * Math.sin(this.clock * 4));
    }
    const p = this.p;
    if (this.active.rage > 0 && this.live) glowDot(p.x, p.y, 54, '#ff8a1a', 0.35 + 0.15 * Math.sin(this.clock * 12));
    ctx.globalAlpha = 1;
    // Laser sight
    if (this.live && !this.down && this.drop.phase !== 'heli') {
      const w = this.weapons[this.wi];
      if (w.def.kind !== 'flame' && w.def.kind !== 'frost') {
        const mx = p.x + Math.cos(p.angle) * (w.def.length + 4);
        const my = p.y + Math.sin(p.angle) * (w.def.length + 4);
        const g = ctx.createLinearGradient(mx, my, mx + Math.cos(p.angle) * 260, my + Math.sin(p.angle) * 260);
        g.addColorStop(0, 'rgba(255,40,40,0.45)');
        g.addColorStop(1, 'rgba(255,40,40,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + Math.cos(p.angle) * 260, my + Math.sin(p.angle) * 260);
        ctx.stroke();
      }
    }
  }

  /** "It is about to come down this line": a see-through lane with hard edges and arrows running along it. */
  private drawLane(x: number, y: number, a: number, len: number, half: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = `rgba(${DANGER.impact},${0.14 + 0.07 * Math.sin(this.clock * 30)})`;
    ctx.fillRect(0, -half, len, half * 2);
    ctx.strokeStyle = `rgba(${DANGER.impact},0.85)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -half);
    ctx.lineTo(len, -half);
    ctx.moveTo(0, half);
    ctx.lineTo(len, half);
    for (let k = (this.clock * 260) % 70; k < len - 8; k += 70) {
      ctx.moveTo(k, -half * 0.6);
      ctx.lineTo(k + half * 0.6, 0);
      ctx.lineTo(k, half * 0.6);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawTelegraphs() {
    const ctx = this.ctx;
    this.drawBossWarnings();
    for (const z of this.zombies) {
      if (z.leap?.state !== 'crouch') continue;
      this.drawLane(z.x, z.y, Math.atan2(z.leap.dy, z.leap.dx), z.def.kind === 'roller' ? 560 : 300, z.r * 0.7);
    }
    for (const tr of this.trains) {
      if (tr.phase !== 'warn') continue;
      const right = tr.dir > 0;
      this.drawLane(right ? BORDER : WORLD_W - BORDER, tr.y, right ? 0 : Math.PI, WORLD_W - BORDER * 2, 50);
    }
    for (const z of this.zombies) {
      if (z.dig?.state === 'rise' || z.fuse > 0) {
        const R = z.fuse > 0 ? 125 : 80;
        ctx.strokeStyle = `rgba(${z.fuse > 0 ? DANGER.blast : DANGER.impact},${0.65 + 0.3 * Math.sin(this.clock * 30)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(z.x, z.y, R, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    for (const m of this.mortars) {
      const q = 1 - m.t / m.max;
      const R = m.ice ? BOULDER_R : MORTAR_R;
      const rgb = floorRgb(m.ice ? 'ice' : 'poison');
      ctx.fillStyle = `rgba(${rgb},${0.08 + 0.2 * q})`;
      ctx.strokeStyle = `rgba(${rgb},${0.5 + 0.3 * Math.sin(this.clock * 30)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(m.x, m.y, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(m.x, m.y, R * q, 0, Math.PI * 2);
      ctx.stroke();
      drawThrown(ctx, m.ice ? 'boulder' : 'glob', { x: m.sx, y: m.sy }, m, q, m.ice ? 300 : 240);
    }
    for (const n of this.novas) iceWave(this.putPiece, n.x, n.y, n.r, n.max, NOVA_W);
    for (const z of this.zombies) {
      if (!z.titan || z.titan.windup <= 0) continue;
      // Frost gathering before a nova: the ring that's about to roll out, and crystals pushing up inside it.
      iceRing(this.putPiece, z.x, z.y, z.r * 1.15, 13, 0.55 + 0.35 * Math.abs(Math.sin(this.clock * 9)), 1);
      this.unturn();
      ctx.globalAlpha = 1;
    }
    const held = this.live && !this.down;
    // Frozen to the floor, or stuck in a web.
    if (this.chillT > 0 && held) iceRing(this.putPiece, this.p.x, this.p.y, 27, 9, 0.62 * Math.min(1, this.chillT * 3), 1);
    if (this.webT > 0 && held) this.putPiece('web', this.p.x, this.p.y, 0.3, 1.3, Math.min(1, this.webT * 2.5));
    this.unturn();
    for (const v of this.vortexes) drawCore(ctx, v.x, v.y, Math.min(1, (v.max - v.t) * 4) * (v.t < 0.2 ? v.t / 0.2 : 1));
    this.drawPowers();
    // Tendrils: the floor splits open along a line, then bone bursts out of it.
    const dye = settings.colorBlind ? DANGER.impact : '';
    for (const s of this.spikes) {
      if (s.t > 0) {
        const q = 1 - s.t / SPIKE_WARN;
        const far = Math.min(1, q * 2.5);
        ctx.strokeStyle = `rgba(${DANGER.impact},${0.08 + 0.2 * q + 0.06 * Math.sin(this.clock * 40)})`;
        ctx.lineWidth = SPIKE_W * (0.4 + 0.6 * q);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x1 + (s.x2 - s.x1) * far, s.y1 + (s.y2 - s.y1) * far);
        ctx.stroke();
        ctx.globalAlpha = Math.min(1, 0.4 + q);
        drawCrack(ctx, s, far, 0.45 + 0.75 * q, dye);
        ctx.globalAlpha = 1;
        continue;
      }
      const up = Math.min(1, -s.t / 0.08) * Math.min(1, (SPIKE_LIFE + s.t) / 0.15);
      drawCrack(ctx, s, 1, 0.9, dye);
      boneRow(this.putPiece, s, up);
      this.unturn();
      ctx.globalAlpha = 1;
    }
    // Psychic tethers while a Psyker (or Patient Zero) gets ready to yank.
    for (const z of this.zombies) {
      const w = (z.yank?.windup ?? 0) > 0 ? z.yank!.windup / 0.9 : z.zero && z.zero.yankT > 0 ? z.zero.yankT : -1;
      if (w < 0) continue;
      const to = z.yank && this.net !== 'client' ? [{ x: z.yank.tx, y: z.yank.ty }] : this.targets().filter((t) => Math.hypot(t.x - z.x, t.y - z.y) < 650);
      for (const t of to) {
        ctx.strokeStyle = `rgba(${DANGER.mind},${0.45 + 0.45 * (1 - w)})`;
        ctx.lineWidth = 2 + 3 * (1 - w);
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = this.clock * 60;
        ctx.beginPath();
        ctx.moveTo(z.x, z.y);
        ctx.lineTo(t.x, t.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
        ctx.strokeStyle = `rgba(${DANGER.mind},0.85)`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 22 + 10 * w, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // Patient Zero aiming its eye
    for (const z of this.zombies) {
      const Z = z.zero;
      if (!Z || Z.laserW <= 0) continue;
      ctx.strokeStyle = `rgba(${DANGER.impact},${0.55 + 0.3 * Math.sin(this.clock * 30)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(z.x, z.y);
      ctx.lineTo(z.x + Math.cos(Z.laserA) * 760, z.y + Math.sin(Z.laserA) * 760);
      ctx.stroke();
    }
    // Laser grid warming up: a flashing line where the beam will start.
    for (const c of this.consoles) {
      if (c.phase !== 'warn') continue;
      const on = Math.floor(this.clock * 10) % 2 === 0;
      ctx.strokeStyle = `rgba(${DANGER.impact},${on ? 0.8 : 0.25})`;
      ctx.lineWidth = 4;
      ctx.setLineDash([20, 14]);
      ctx.beginPath();
      if (c.axis === 'x') {
        ctx.moveTo(c.pos, BORDER);
        ctx.lineTo(c.pos, WORLD_H - BORDER);
      } else {
        ctx.moveTo(BORDER, c.pos);
        ctx.lineTo(WORLD_W - BORDER, c.pos);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Railgun charge ring
    if (this.charge > 0 && this.live && !this.down) {
      ctx.strokeStyle = this.charge >= 0.95 ? '#ffffff' : '#7ae8ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.p.x, this.p.y, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.charge);
      ctx.stroke();
    }
    // Generator health
    const G = this.opS.gen;
    if (G) {
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(G.x - 50, G.y - 48, 100, 8);
      ctx.fillStyle = G.hp < G.max * 0.3 ? '#ff5a4a' : '#ffd23f';
      ctx.fillRect(G.x - 49, G.y - 47, 98 * Math.max(0, G.hp / G.max), 6);
    }
    // Grenade danger circles
    for (const g of this.grenades) {
      if (g.fuse > 0.5) continue;
      ctx.strokeStyle = `rgba(${DANGER.blast},${0.75 * (1 - g.fuse * 2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.radius ?? 135, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /** Snow right in front of the camera: flurries on the Frozen Outpost, streaks and frost in a blizzard. */
  private drawSnow() {
    if (this.state === 'menu') return;
    this.storm.upClose(this.ctx, this.w, this.h, this.cam.x * this.zoom, this.cam.y * this.zoom, !!this.map.blizzard, this.view.lite || this.liteZombies);
  }

  /** Where a hit came from: a small wedge just outside your ring, pointing at the biter. */
  private drawHitMarks() {
    const ctx = this.ctx;
    for (const m of this.hitMarks) {
      const f = clamp(m.t / 0.7, 0, 1);
      ctx.save();
      ctx.translate(this.p.x, this.p.y);
      ctx.rotate(m.a);
      ctx.globalAlpha = Math.min(1, f * 1.6);
      ctx.fillStyle = `rgb(${DANGER.impact})`;
      ctx.strokeStyle = 'rgba(20,0,0,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const r = 38 + 5 * f;
      ctx.moveTo(r + 13, 0);
      ctx.lineTo(r, -9);
      ctx.lineTo(r + 3.5, 0);
      ctx.lineTo(r, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /** What a flying enemy shot leaves behind. */
  private shotTrail(s: Spit) {
    if (s.web || Math.random() > (this.liteZombies ? 0.12 : 0.4)) return;
    if (s.soul || s.shard) this.spawnParticle(s.x - s.vx * 0.05 + rand(-5, 5), s.y - s.vy * 0.05 + rand(-5, 5), rand(-20, 20), rand(-20, 20), rand(0.2, 0.4), rand(2, 3.4), SPIT_HEX[spitDanger(s)], 4, false, true);
    else this.spawnParticle(s.x - s.vx * 0.04, s.y - s.vy * 0.04, s.vx * 0.3 + rand(-40, 40), s.vy * 0.3 + rand(-40, 40), rand(0.2, 0.4), rand(2, 3.6), '#74c41e', 5, false, false, 0, true);
  }

  /** It hit something, or its strength ran out. */
  private shotBreaks(s: Spit) {
    if (!this.sees(s.x, s.y, 40)) return;
    const n = this.liteZombies ? 3 : 7;
    if (s.soul || s.shard) this.addFlash(s.x, s.y, rand(0, 6), s.soul ? 'energy' : 'glint', SPIT_HEX[spitDanger(s)], s.soul ? 0.8 : 0.6, 0.12);
    for (let i = 0; i < n; i++) {
      const a = Math.atan2(s.vy, s.vx) + (i % 2 ? rand(-0.7, 0.7) : rand(1.6, 4.6));
      const v = rand(50, 210);
      const [color, soft] = s.soul ? ['#e15fff', true] : s.shard ? ['#c4ecff', false] : s.web ? ['#d8c6ee', false] : ['#74c41e', false];
      this.spawnParticle(s.x, s.y, Math.cos(a) * v, Math.sin(a) * v, rand(0.2, 0.45), rand(2.5, 5), color as string, 6, false, soft as boolean, 0, !s.soul && !s.shard && !s.web);
    }
  }

  /** Enemy shots, on top of the dark and the glow: you always see what is coming. */
  private drawSpits() {
    for (const s of this.spits) {
      if (!this.sees(s.x, s.y, 45)) continue;
      this.turnTo(s.x, s.y, Math.atan2(s.vy, s.vx));
      drawShot(this.ctx, shotOf(s), this.clock, Math.abs(s.vx * 0.013 + s.vy * 0.0071) % 1);
    }
    this.unturn();
  }

  private drawScreenFx() {
    const ctx = this.ctx;
    const R = Math.max(this.w, this.h);
    const low = this.p.hp / this.stats.maxHp;
    if (this.state !== 'menu' && (this.hurtFlash > 0 || (low < 0.3 && this.state === 'playing'))) {
      const a = this.hurtFlash > 0 ? this.hurtFlash * 1.2 * soften(0.6) : (0.3 - low) * (0.6 + 0.4 * Math.sin(this.clock * 6));
      const rg = ctx.createRadialGradient(this.w / 2, this.h / 2, R * 0.3, this.w / 2, this.h / 2, R * 0.7);
      rg.addColorStop(0, 'rgba(180,0,0,0)');
      rg.addColorStop(1, `rgba(180,0,0,${clamp(a, 0, 0.6).toFixed(2)})`);
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, this.w, this.h);
    }
    // Red is for "you are dying". What a power-up does to the screen is a rim in its own color, and only there.
    const tint = this.active.rage > 0 ? '255,140,30' : this.active.freeze > 0 ? '120,210,255' : this.active.cash > 0 ? '90,255,120' : '';
    if (tint && this.state === 'playing') {
      const rg = ctx.createRadialGradient(this.w / 2, this.h / 2, R * 0.38, this.w / 2, this.h / 2, R * 0.66);
      rg.addColorStop(0, `rgba(${tint},0)`);
      rg.addColorStop(1, `rgba(${tint},${(0.3 + 0.08 * Math.sin(this.clock * 7)).toFixed(3)})`);
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, this.w, this.h);
    }
    this.drawSnow();
    const G = this.glare;
    if (G.t > 0 && this.state !== 'paused') {
      const c = G.at ? this.toScreen(G.at.x, G.at.y) : { x: this.w / 2, y: this.h / 2 };
      const rg = ctx.createRadialGradient(c.x, c.y, G.at ? 0 : R * 0.22, c.x, c.y, R * (G.at ? 0.5 + G.max : 0.62));
      rg.addColorStop(0, G.color + (G.at ? '' : '00'));
      if (G.at) rg.addColorStop(0.35, G.color + '70');
      rg.addColorStop(1, G.color + (G.at ? '00' : ''));
      ctx.globalAlpha = G.power * (G.t / G.max) ** 2;
      // Light adds to what is there, so the horde stays readable under it.
      if (G.at) ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  }

  private drawGates() {
    const ctx = this.ctx;
    for (const g of this.map.gates) {
      if (isInnerGate(g)) {
        // An open grave: dark pit with a heap of dug-up earth.
        ctx.fillStyle = '#4a3a28';
        ctx.beginPath();
        ctx.ellipse(g.x + 34, g.y, 22, 40, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0a0705';
        ctx.fillRect(g.x - 22, g.y - 38, 44, 76);
        ctx.strokeStyle = '#2a1e14';
        ctx.lineWidth = 3;
        ctx.strokeRect(g.x - 22, g.y - 38, 44, 76);
        continue;
      }
      const horiz = g.y < BORDER * 2 || g.y > WORLD_H - BORDER * 2;
      ctx.fillStyle = '#120d0b';
      if (horiz) ctx.fillRect(g.x - 50, g.y - 22, 100, 24);
      else ctx.fillRect(g.x - 22, g.y - 50, 24, 100);
    }
  }

  private drawVents() {
    const ctx = this.ctx;
    if (this.world.hd) return this.world.drawVents(ctx, this.view, this.vents, this.clock);
    for (const v of this.vents) {
      // Hazard ring and a round floor grate.
      const warn = v.phase === 'warn' && Math.floor(this.clock * 8) % 2 === 0;
      ctx.strokeStyle = v.phase === 'blast' ? '#ff6a3a' : warn ? '#ffd23f' : 'rgba(200,160,30,0.55)';
      ctx.lineWidth = 6;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(v.x, v.y, VENT_R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#17191a';
      ctx.beginPath();
      ctx.arc(v.x, v.y, VENT_R - 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4a4f52';
      ctx.lineWidth = 4;
      for (let i = -2; i <= 2; i++) {
        const o = i * 16;
        const h = Math.sqrt(Math.max(0, (VENT_R - 16) ** 2 - o * o));
        ctx.beginPath();
        ctx.moveTo(v.x + o, v.y - h);
        ctx.lineTo(v.x + o, v.y + h);
        ctx.stroke();
      }
      if (v.phase === 'blast') {
        ctx.fillStyle = `rgba(240,245,245,${0.25 + 0.1 * Math.sin(this.clock * 40)})`;
        ctx.beginPath();
        ctx.arc(v.x, v.y, VENT_R, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /** Lab console pads, story-mode drives, the generator and the landing zone (under everything that moves). */
  private drawLabFloor() {
    const ctx = this.ctx;
    for (const c of this.consoles) {
      const ready = c.phase === 'idle' && c.cd <= 0 && this.power.out <= 0;
      // Pad ring
      ctx.strokeStyle = ready ? (Math.floor(this.clock * 3) % 2 ? '#ff3a5a' : '#ff8a9a') : 'rgba(120,60,70,0.6)';
      ctx.lineWidth = 5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(c.x, c.y, CONSOLE_R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Hold progress
      if (c.hold > 0) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(c.x, c.y, CONSOLE_R - 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * c.hold);
        ctx.stroke();
      }
      // Cooldown sweep
      if (c.phase === 'idle' && c.cd > 0) {
        ctx.fillStyle = 'rgba(255,58,90,0.12)';
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.arc(c.x, c.y, CONSOLE_R - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - c.cd / CONSOLE_CD));
        ctx.fill();
      }
      // The console itself: a little pedestal with a screen.
      const screen = ready ? '#ff3a5a' : this.power.out > 0 ? '#101214' : '#5a2a32';
      if (this.world.hd) this.world.drawConsole(ctx, this.view, c.x, c.y, screen);
      else {
        ctx.fillStyle = '#1a1e22';
        ctx.fillRect(c.x - 16, c.y - 12, 32, 24);
        ctx.fillStyle = screen;
        ctx.fillRect(c.x - 12, c.y - 8, 24, 12);
        ctx.fillStyle = '#c8a020';
        ctx.fillRect(c.x - 16, c.y + 8, 32, 4);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = `10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.power.out > 0 ? 'NO POWER' : c.phase !== 'idle' ? 'ARMED' : c.cd > 0 ? `${Math.ceil(c.cd)}s` : c.axis === 'x' ? 'LASER ⇆' : 'LASER ⇅', c.x, c.y + CONSOLE_R + 12);
    }
    const S = this.opS;
    if (!this.op) return;
    const { goal } = this.op;
    if (goal.type === 'collect')
      for (const dv of S.drives) {
        if (!this.sees(dv.x, dv.y, DRIVE_R + 40)) continue;
        standHere(ctx, dv, DRIVE_R, this.clock, Math.hypot(dv.x - this.p.x, dv.y - this.p.y) < DRIVE_R, dv.got / goal.hold, dv.got > 0 ? 1 : 0.7);
        this.putProp('drive', dv.x, dv.y, 3 + Math.sin(this.clock * 4 + dv.x) * 2);
      }
    const G = S.gen;
    if (G) {
      this.putProp('gen', G.x, G.y, 8);
      this.putPiece('gen_fan', G.x + 22, G.y, this.clock * 20, 1, 1);
      this.unturn();
      if (G.hurt > 0) {
        // Hit: it flashes.
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(G.x, G.y);
        ctx.globalAlpha = Math.min(0.6, G.hurt * 3);
        drawPiece(ctx, 'gen');
        ctx.translate(-G.x, -G.y);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }
    }
    const Z = S.zone;
    if (Z) {
      const g = this.op.goal;
      const hold = g.type === 'evac' ? g.hold : 1;
      const rgb = goalRgb();
      ctx.fillStyle = `rgba(${rgb},0.08)`;
      ctx.beginPath();
      ctx.arc(Z.x, Z.y, Z.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(${rgb},0.7)`;
      ctx.lineWidth = 5;
      ctx.setLineDash([16, 12]);
      ctx.lineDashOffset = -this.clock * 30;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
      ctx.strokeStyle = `rgb(${rgb})`;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(Z.x, Z.y, Z.r - 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, Z.hold / hold));
      ctx.stroke();
      ctx.fillStyle = 'rgba(230,240,230,0.34)';
      ctx.font = `400 128px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('H', Z.x, Z.y + 6);
      // Lamps around it, their light running in circles.
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const on = 1 - ((this.clock * 1.4 + i / 12) % 1);
        ctx.globalAlpha = 0.25 + 0.75 * on * on;
        ctx.drawImage(glowSprite(hexOf(rgb)), Z.x + Math.cos(a) * Z.r - 17, Z.y + Math.sin(a) * Z.r - 17, 34, 34);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      if (g.type === 'evac' && Z.hold < hold - CHOPPER_IN) {
        // Only its shadow is in the picture until it comes down for you.
        drawChopperGround(ctx, this.circling(Z, Z.hold / hold), this.clock, true);
      }
    }
  }

  private drawPuddles() {
    const ctx = this.ctx;
    const lite = this.view.lite || this.liteZombies;
    const near = (q: { x: number; y: number; r: number }) => this.sees(q.x, q.y, q.r * 1.4);
    // A sheet of ice: pale, cracked and slippery.
    for (const pd of this.puddles) {
      if (pd.kind !== 'ice' || !near(pd)) continue;
      const a = Math.min(1, pd.life / 0.8);
      if (this.world.drawFrost(ctx, pd.x, pd.y, pd.r, a * 0.85)) continue;
      ctx.fillStyle = `rgba(160,205,235,${0.45 * a})`;
      ctx.beginPath();
      ctx.arc(pd.x, pd.y, pd.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // The Sludge King rises out of a pool of his own.
    const r = this.entrance?.pool() ?? 0;
    const slime = r > 0 ? [{ ...this.entrance!.z, r, life: 1, max: 2, kind: 'sludge' as const }] : [];
    drawPools(ctx, this.goos.filter(near), OWN_ACID, this.clock, lite);
    this.poison = drawPools(ctx, [...this.puddles.filter((pd) => pd.kind !== 'ice' && near(pd)), ...slime], POISON, this.clock, lite);
  }

  private drawWalls() {
    const ctx = this.ctx;
    for (const w of this.map.walls) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(w.x + 7, w.y + 9, w.w, w.h);
      if (w.kind === 'border') {
        ctx.fillStyle = '#3a2a24';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 2;
        const horiz = w.w > w.h;
        const len = horiz ? w.w : w.h;
        for (let i = 0; i < len; i += 30) {
          for (let row = 0; row < 3; row++) {
            const off = row % 2 ? 15 : 0;
            if (horiz) ctx.strokeRect(w.x + i + off, w.y + row * 13, 30, 13);
            else ctx.strokeRect(w.x + row * 13, w.y + i + off, 13, 30);
          }
        }
      } else if (w.kind === 'concrete') {
        ctx.fillStyle = '#8a8a84';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = '#a5a59e';
        ctx.fillRect(w.x + 5, w.y + 5, w.w - 10, w.h - 10);
        // Hazard stripes on the ends
        ctx.save();
        ctx.beginPath();
        ctx.rect(w.x, w.y, w.w, w.h);
        ctx.clip();
        const horiz = w.w > w.h;
        for (let i = -60; i < 60; i += 16) {
          ctx.fillStyle = (i / 16) % 2 ? '#1c1c1c' : '#e8c547';
          for (const end of [0, 1]) {
            ctx.beginPath();
            if (horiz) {
              const ex = end ? w.x + w.w - 40 : w.x;
              ctx.moveTo(ex + i, w.y);
              ctx.lineTo(ex + i + 8, w.y);
              ctx.lineTo(ex + i + 8 + w.h, w.y + w.h);
              ctx.lineTo(ex + i + w.h, w.y + w.h);
            } else {
              const ey = end ? w.y + w.h - 40 : w.y;
              ctx.moveTo(w.x, ey + i);
              ctx.lineTo(w.x, ey + i + 8);
              ctx.lineTo(w.x + w.w, ey + i + 8 + w.w);
              ctx.lineTo(w.x + w.w, ey + i + w.w);
            }
            ctx.fill();
          }
        }
        ctx.restore();
      } else if (w.kind === 'brick') {
        ctx.fillStyle = '#6a3a2a';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 2;
        const horiz = w.w > w.h;
        const len = horiz ? w.w : w.h;
        const thick = horiz ? w.h : w.w;
        for (let i = 0; i < len; i += 24)
          for (let r = 0; r < thick; r += 10) {
            const off = (r / 10) % 2 ? 12 : 0;
            if (horiz) ctx.strokeRect(w.x + i + off, w.y + r, 24, 10);
            else ctx.strokeRect(w.x + r, w.y + i + off, 10, 24);
          }
      } else if (w.kind === 'pillar') {
        ctx.fillStyle = '#6a6a66';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = '#85857f';
        ctx.fillRect(w.x + 5, w.y + 5, w.w - 10, w.h - 10);
        ctx.fillStyle = '#e8c547';
        ctx.fillRect(w.x, w.y + w.h - 8, w.w, 4);
      } else if (w.kind === 'grave') {
        // Headstone: rounded top, an engraved cross.
        ctx.fillStyle = '#6e7270';
        ctx.beginPath();
        ctx.roundRect(w.x, w.y, w.w, w.h, [w.w / 2, w.w / 2, 2, 2]);
        ctx.fill();
        ctx.fillStyle = '#8a8e8a';
        ctx.fillRect(w.x + 3, w.y + 3, w.w - 6, 3);
        ctx.fillStyle = '#3e4240';
        ctx.fillRect(w.x + w.w / 2 - 1.5, w.y + 4, 3, w.h - 7);
        ctx.fillRect(w.x + w.w / 2 - 5, w.y + 7, 10, 3);
      } else if (w.kind === 'crypt') {
        ctx.fillStyle = '#4e524e';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = '#62665f';
        ctx.fillRect(w.x + 8, w.y + 8, w.w - 16, w.h - 16);
        // Roof ridge and an iron door
        ctx.fillStyle = '#3a3e3a';
        ctx.fillRect(w.x, w.y + w.h / 2 - 3, w.w, 6);
        ctx.fillStyle = '#22201c';
        const below = w.y > WORLD_H / 2;
        ctx.fillRect(w.x + w.w / 2 - 18, below ? w.y : w.y + w.h - 10, 36, 10);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 2;
        for (let i = 1; i < 4; i++) ctx.strokeRect(w.x + (w.w / 4) * i - 1, w.y + 8, 2, w.h - 16);
      } else if (w.kind === 'tank') {
        // Storage tank seen from above: a big drum with a hatch and a hazard band.
        const cx = w.x + w.w / 2;
        const cy = w.y + w.h / 2;
        const R = Math.min(w.w, w.h) / 2;
        ctx.fillStyle = '#4a5054';
        ctx.beginPath();
        ctx.roundRect(w.x, w.y, w.w, w.h, 36);
        ctx.fill();
        ctx.fillStyle = '#5a6266';
        ctx.beginPath();
        ctx.arc(cx, cy, R - 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#c8a020';
        ctx.lineWidth = 8;
        ctx.setLineDash([18, 14]);
        ctx.beginPath();
        ctx.arc(cx, cy, R - 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#6e777c';
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3a4044';
        ctx.beginPath();
        ctx.arc(cx + R * 0.3, cy - R * 0.25, R * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(150,230,40,0.5)';
        ctx.font = `bold ${Math.round(R * 0.32)}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('☣', cx - R * 0.12, cy + R * 0.12);
      } else if (w.kind === 'hut') {
        // Research hut from above: corrugated roof under a layer of snow, a chimney and a door light.
        ctx.fillStyle = '#7a4a34';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = '#93593e';
        for (let x = w.x + 6; x < w.x + w.w - 4; x += 14) ctx.fillRect(x, w.y + 4, 7, w.h - 8);
        ctx.fillStyle = '#e8eef2';
        ctx.beginPath();
        ctx.roundRect(w.x + 4, w.y + 4, w.w - 8, w.h * 0.46, 14);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(w.x + w.w * 0.15, w.y + w.h * 0.42, w.w * 0.55, w.h * 0.22, 10);
        ctx.fill();
        ctx.fillStyle = '#4a4f54';
        ctx.fillRect(w.x + w.w - 46, w.y + 18, 22, 22);
        ctx.fillStyle = '#2a2d30';
        ctx.fillRect(w.x + w.w - 42, w.y + 22, 14, 14);
        ctx.fillStyle = '#ffcf5a';
        ctx.fillRect(w.x + w.w / 2 - 6, w.y + w.h - 6, 12, 4);
      } else if (w.kind === 'snowbank') {
        // A packed drift: rounded lumps of snow.
        const horiz = w.w > w.h;
        const len = horiz ? w.w : w.h;
        const th = horiz ? w.h : w.w;
        ctx.fillStyle = '#c8d4dc';
        ctx.beginPath();
        ctx.roundRect(w.x, w.y, w.w, w.h, th / 2);
        ctx.fill();
        ctx.fillStyle = '#eef3f6';
        for (let t = th / 2; t < len - th / 3; t += th * 0.7) {
          ctx.beginPath();
          if (horiz) ctx.arc(w.x + t, w.y + th * 0.42, th * 0.42, 0, Math.PI * 2);
          else ctx.arc(w.x + th * 0.42, w.y + t, th * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (w.kind === 'pipe') {
        const horiz = w.w > w.h;
        ctx.fillStyle = '#6a5a4a';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        if (horiz) ctx.fillRect(w.x, w.y + 4, w.w, 5);
        else ctx.fillRect(w.x + 4, w.y, 5, w.h);
        // Flanges every so often
        ctx.fillStyle = '#4a3e34';
        const len = horiz ? w.w : w.h;
        for (let t = 20; t < len - 10; t += 60) {
          if (horiz) ctx.fillRect(w.x + t, w.y - 3, 8, w.h + 6);
          else ctx.fillRect(w.x - 3, w.y + t, w.w + 6, 8);
        }
      } else if (w.kind === 'crate') {
        ctx.fillStyle = '#6b4a2a';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = '#3e2a16';
        ctx.lineWidth = 4;
        ctx.strokeRect(w.x + 3, w.y + 3, w.w - 6, w.h - 6);
        ctx.beginPath();
        ctx.moveTo(w.x + 4, w.y + 4);
        ctx.lineTo(w.x + w.w - 4, w.y + w.h - 4);
        ctx.moveTo(w.x + w.w - 4, w.y + 4);
        ctx.lineTo(w.x + 4, w.y + w.h - 4);
        ctx.stroke();
      } else if (w.kind === 'glass') {
        // Reinforced containment glass: steel frame, cyan pane, scratches.
        const horiz = w.w > w.h;
        ctx.fillStyle = '#3c4650';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = 'rgba(120,220,255,0.35)';
        if (horiz) ctx.fillRect(w.x + 3, w.y + 5, w.w - 6, w.h - 10);
        else ctx.fillRect(w.x + 5, w.y + 3, w.w - 10, w.h - 6);
        ctx.fillStyle = 'rgba(230,250,255,0.55)';
        if (horiz) ctx.fillRect(w.x + 3, w.y + 6, w.w - 6, 2);
        else ctx.fillRect(w.x + 6, w.y + 3, 2, w.h - 6);
        ctx.fillStyle = '#5a6670';
        const len = horiz ? w.w : w.h;
        for (let t = 0; t <= len - 6; t += 45) {
          if (horiz) ctx.fillRect(w.x + t, w.y, 6, w.h);
          else ctx.fillRect(w.x, w.y + t, w.w, 6);
        }
        if (horiz) ctx.fillRect(w.x + w.w - 6, w.y, 6, w.h);
        else ctx.fillRect(w.x, w.y + w.h - 6, w.w, 6);
        // A crack or two
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1;
        const s = (w.x * 7 + w.y * 3) % 97;
        ctx.beginPath();
        const c0x = horiz ? w.x + 20 + (s % (w.w - 40)) : w.x + w.w / 2;
        const c0y = horiz ? w.y + w.h / 2 : w.y + 20 + (s % (w.h - 40));
        ctx.moveTo(c0x - 6, c0y - 4);
        ctx.lineTo(c0x, c0y);
        ctx.lineTo(c0x + 7, c0y + 3);
        ctx.moveTo(c0x, c0y);
        ctx.lineTo(c0x + 2, c0y - 6);
        ctx.stroke();
      } else if (w.kind === 'tube') {
        // Specimen tube: metal base ring, green fluid, something floating in it.
        const cx = w.x + w.w / 2;
        const cy = w.y + w.h / 2;
        const R = Math.min(w.w, w.h) / 2;
        ctx.fillStyle = '#4a525a';
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fill();
        const broken = (w.x + w.y) % 3 === 0;
        ctx.fillStyle = broken ? 'rgba(40,60,50,0.9)' : 'rgba(90,255,170,0.42)';
        ctx.beginPath();
        ctx.arc(cx, cy, R - 6, 0, Math.PI * 2);
        ctx.fill();
        if (!broken) {
          // Curled specimen silhouette
          ctx.fillStyle = 'rgba(60,40,40,0.55)';
          ctx.beginPath();
          ctx.ellipse(cx + 2, cy + 1, R * 0.38, R * 0.26, 0.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(cx - R * 0.25, cy - R * 0.18, R * 0.16, 0, Math.PI * 2);
          ctx.fill();
          const t = this.clock * 1.4 + w.x;
          ctx.fillStyle = 'rgba(220,255,235,0.6)';
          for (let i = 0; i < 3; i++) {
            const k = (t + i * 0.33) % 1;
            ctx.beginPath();
            ctx.arc(cx - 6 + i * 6, cy + R * 0.5 - k * R, 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // Shattered: glass shards on the rim
          ctx.strokeStyle = 'rgba(180,240,255,0.6)';
          ctx.lineWidth = 2;
          for (let i = 0; i < 6; i++) {
            const a = i * 1.1 + w.x;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6));
            ctx.lineTo(cx + Math.cos(a + 0.2) * (R - 14), cy + Math.sin(a + 0.2) * (R - 14));
            ctx.stroke();
          }
        }
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(cx - R * 0.35, cy - R * 0.35, R * 0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#2a3036';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, R - 2, 0, Math.PI * 2);
        ctx.stroke();
      } else if (w.kind === 'bench') {
        // Steel lab bench with clutter on top.
        const horiz = w.w > w.h;
        ctx.fillStyle = '#5a636c';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = '#7c868f';
        ctx.fillRect(w.x + 3, w.y + 3, w.w - 6, w.h - 6);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        if (horiz) ctx.fillRect(w.x + 3, w.y + 3, w.w - 6, 4);
        else ctx.fillRect(w.x + 3, w.y + 3, 4, w.h - 6);
        const len = horiz ? w.w : w.h;
        const at = (t: number, o: number): [number, number] => (horiz ? [w.x + t, w.y + o] : [w.x + o, w.y + t]);
        // Microscope, beakers, a monitor
        let [px, py] = at(len * 0.2, 20);
        ctx.fillStyle = '#2a2e33';
        ctx.fillRect(px - 7, py - 8, 14, 16);
        ctx.fillStyle = '#50565c';
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();
        [px, py] = at(len * 0.5, 20);
        const fl = ['#5aff9a', '#ff5adc', '#5ac8ff'];
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = fl[i];
          ctx.globalAlpha = 0.75;
          ctx.beginPath();
          ctx.arc(px + (horiz ? (i - 1) * 9 : 0), py + (horiz ? 0 : (i - 1) * 9), 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        [px, py] = at(len * 0.8, 20);
        ctx.fillStyle = '#16191c';
        ctx.fillRect(px - 9, py - 7, 18, 14);
        ctx.fillStyle = Math.sin(this.clock * 3 + w.x) > 0.6 ? '#ff4a4a' : '#3aff8a';
        ctx.fillRect(px - 7, py - 5, 14, 2);
        ctx.fillRect(px - 7, py - 1, 9, 2);
      } else if (w.kind === 'car') {
        const horiz = w.w > w.h;
        ctx.save();
        ctx.translate(w.x + w.w / 2, w.y + w.h / 2);
        if (!horiz) ctx.rotate(Math.PI / 2);
        const L = horiz ? w.w : w.h;
        const W = horiz ? w.h : w.w;
        ctx.fillStyle = w.color ?? '#777';
        ctx.beginPath();
        ctx.roundRect(-L / 2, -W / 2, L, W, 12);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.roundRect(-L / 2 + 4, -W / 2 + 4, L - 8, W / 3, 8);
        ctx.fill();
        // Windshields + roof
        ctx.fillStyle = '#1b2633';
        ctx.fillRect(-L * 0.22, -W / 2 + 6, L * 0.1, W - 12);
        ctx.fillRect(L * 0.16, -W / 2 + 6, L * 0.08, W - 12);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(-L * 0.12, -W / 2 + 6, L * 0.28, W - 12);
        // Busted headlights and tail lights
        ctx.fillStyle = '#ffe8a0';
        ctx.fillRect(L / 2 - 6, -W / 2 + 6, 4, 9);
        ctx.fillStyle = '#5a5040';
        ctx.fillRect(L / 2 - 6, W / 2 - 15, 4, 9);
        ctx.fillStyle = '#c0201a';
        ctx.fillRect(-L / 2 + 2, -W / 2 + 6, 4, 9);
        ctx.fillRect(-L / 2 + 2, W / 2 - 15, 4, 9);
        ctx.restore();
      }
    }
    // Re-open the gate holes on top of the border walls.
    for (const g of this.map.gates) {
      if (isInnerGate(g)) continue;
      const horiz = g.y < BORDER * 2 || g.y > WORLD_H - BORDER * 2;
      ctx.fillStyle = '#0d0907';
      if (horiz) ctx.fillRect(g.x - 50, g.y < WORLD_H / 2 ? 0 : WORLD_H - BORDER, 100, BORDER);
      else ctx.fillRect(g.x < WORLD_W / 2 ? 0 : WORLD_W - BORDER, g.y - 50, BORDER, 100);
      ctx.fillStyle = 'rgba(140,30,20,0.5)';
      if (horiz) ctx.fillRect(g.x - 50, g.y < WORLD_H / 2 ? BORDER - 4 : WORLD_H - BORDER, 100, 4);
      else ctx.fillRect(g.x < WORLD_W / 2 ? BORDER - 4 : WORLD_W - BORDER, g.y - 50, 4, 100);
    }
  }

  private drawLampPosts() {
    const ctx = this.ctx;
    for (const l of this.map.lamps) {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.arc(l.x + 4, l.y + 6, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a3d42';
      ctx.beginPath();
      ctx.arc(l.x, l.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff2c0';
      ctx.beginPath();
      ctx.arc(l.x, l.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawBarrels() {
    const ctx = this.ctx;
    for (const b of this.barrels) {
      if (b.dead) continue;
      if (this.world.hd) {
        this.world.drawBarrel(ctx, this.view, b.x, b.y, b.fuse > 0 && Math.floor(this.clock * 30) % 2 === 0, b.big);
        continue;
      }
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.arc(b.x + 3, b.y + 5, 15, 0, Math.PI * 2);
      ctx.fill();
      const hot = b.fuse > 0 && Math.floor(this.clock * 30) % 2 === 0;
      if (b.big) {
        // Fuel pump
        ctx.fillStyle = hot ? '#ffffff' : '#d8d8d0';
        ctx.fillRect(b.x - 16, b.y - 20, 32, 40);
        ctx.fillStyle = '#c0201a';
        ctx.fillRect(b.x - 16, b.y - 20, 32, 10);
        ctx.fillStyle = '#1b2633';
        ctx.fillRect(b.x - 10, b.y - 5, 20, 10);
        ctx.fillStyle = '#e8c547';
        ctx.font = `900 9px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('FUEL', b.x, b.y + 13);
        continue;
      }
      ctx.fillStyle = hot ? '#ffffff' : '#b52a1f';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6e160f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#e8c547';
      ctx.font = `900 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', b.x, b.y + 1);
    }
  }

  private drawGrenades() {
    for (const g of this.grenades) {
      const name = g.vortex ? 'nade_vortex' : g.cluster ? 'nade_cluster' : g.bomblet ? 'bomblet' : g.impact ? 'shell' : 'nade';
      // Launcher rounds fly nose first. Thrown ones tumble as far as they roll.
      const a = g.impact && !g.cluster ? Math.atan2(g.vy, g.vx) : (g.x + g.y) * 0.05 + g.z * 0.04;
      this.putTool(name, g.x, g.y - g.z * 0.6, a, g.z * 0.9, 1 + Math.min(0.5, g.z / 110));
    }
    this.unturn();
  }

  /** About to run out: it blinks. */
  private powerBlinks = (pw: PowerDrop) => pw.life < 3 && Math.floor(pw.life * 8) % 2 === 0;

  /** What a power-up is, hovering over its plate. */
  private drawPowers() {
    const ctx = this.ctx;
    for (const pw of this.powers) {
      if (this.powerBlinks(pw) || this.covered(pw)) continue;
      const up = 7 + Math.sin(this.clock * 4 + pw.x) * 3;
      ctx.globalAlpha = 0.6 - up * 0.02;
      ctx.drawImage(glowSprite('#000000'), pw.x - 13 + up * 0.4, pw.y - 12 + up * 0.5, 30, 30);
      ctx.globalAlpha = 1;
      drawIcon(ctx, POWERUPS[pw.kind].icon, pw.x, pw.y - up, 35);
    }
  }

  private drawPickups() {
    const ctx = this.ctx;
    // Whatever flies at you throws its shadow on the floor too.
    ctx.globalAlpha = 0.5;
    for (const s of this.spits) if (this.sees(s.x, s.y, 30)) ctx.drawImage(glowSprite('#000000'), s.x - 11, s.y - 3, 28, 24);
    ctx.globalAlpha = 1;
    for (const pw of this.powers) this.putProp('pod', pw.x, pw.y, 1);
    for (const pass of [0, 1])
      this.pickups.forEach((pk, i) => {
        if (!this.sees(pk.x, pk.y, 45)) return;
        const { name, h, seed, scale } = this.lootLook(pk, i);
        const put = (x: number, y: number, turn: number) => (pass ? drawLoot(ctx, name, x, y, h, this.clock, turn, scale) : drawLootShadow(ctx, name, x, y, h, scale));
        // A heap of coins is a heap of coins, a heap of crystals one big crystal.
        if (name === 'coin' && (pk.n ?? 1) > 1) eachCoin(pk.n!, (dx, dy, k) => put(pk.x + dx, pk.y + dy, (seed + k * 0.29) % 1));
        else put(pk.x, pk.y, seed);
      });
  }

  /** What a pickup looks like right now. Guests get a new list with every message, so theirs don't bounce. */
  private lootLook(pk: Pickup, i: number): { name: Loot; h: number; seed: number; scale: number } {
    const guest = this.net === 'client';
    pk.born ??= guest ? -9 : this.clock;
    pk.seed ??= guest ? (i * 0.37) % 1 : Math.random();
    // What slides into a heap has given away its value already.
    const big = pk.kind === 'xp' && (pk.value >= 3 || (pk.n ?? 1) >= 3);
    const name = pk.kind === 'cash' ? 'coin' : pk.kind === 'xp' ? (big ? 'gem_big' : 'gem') : pk.kind === 'crate' ? 'crate' : 'medkit';
    return { name, seed: pk.seed, scale: big ? Math.min(1.45, 1 + 0.13 * Math.sqrt(Math.max(0, pk.value - 3))) : 1, h: pk.pulled && !guest ? 9 : lootHeight(this.clock - pk.born, pk.seed) };
  }

  /** The light around everything worth picking up. */
  private lightPickups(glowDot: GlowDot) {
    const ctx = this.ctx;
    const lite = this.view.lite || this.liteZombies;
    // A heap of crystals shines like one: added up, they would burn to white.
    const heaps = new Set<number>();
    this.pickups.forEach((pk, i) => {
      if (!this.sees(pk.x, pk.y, 130) || this.covered(pk)) return;
      const { name, h, seed } = this.lootLook(pk, i);
      const y = pk.y - h;
      if (pk.kind === 'crate') return this.lightCrate(pk.x, pk.y, h, glowDot);
      if (pk.kind === 'health') return glowDot(pk.x, y, 34, '#2ae07a', 0.15 + 0.06 * Math.sin(this.clock * 5));
      const xp = pk.kind === 'xp';
      const heap = (Math.round(pk.x / 15) * 4096 + Math.round(pk.y / 15)) * 2 + (xp ? 1 : 0);
      if (!heaps.has(heap)) glowDot(pk.x, y, name === 'gem_big' ? 34 : xp ? 23 : 17, xp ? '#0a78ff' : '#ff9a1a', xp ? 0.42 : 0.16);
      heaps.add(heap);
      if (lite) return;
      const v = Math.hypot(pk.vx, pk.vy);
      if (pk.pulled && v > 160) {
        // It flies to you and leaves a streak behind.
        const len = Math.min(46, v * 0.07);
        this.turnTo(pk.x, y, Math.atan2(pk.vy, pk.vx));
        ctx.globalAlpha = 0.5;
        ctx.drawImage(tracerSprite(xp ? XP_TRAIL : CASH_TRAIL), -len, -5, len + 4, 10);
        return this.unturn();
      }
      const k = lootGlint(this.clock, seed);
      if (k <= 0) return;
      const r = (name === 'gem_big' ? 15 : 10) * k;
      ctx.globalAlpha = k;
      ctx.drawImage(glintSprite(xp ? '#c8f4ff' : '#fff0b8'), pk.x - 2 - r, y - 3 - r, r * 2, r * 2);
    });
    ctx.globalAlpha = 1;
  }

  /** Light leaks out of a supply crate and stands above it, so you see it from across the map. */
  private lightCrate(x: number, y: number, h: number, glowDot: GlowDot) {
    const k = 0.5 + 0.5 * Math.sin(this.clock * 3.2);
    glowDot(x, y - h + 6, 54, '#ff9a2a', 0.12 + 0.05 * k);
    this.ctx.globalAlpha = 0.5 + 0.12 * k;
    const w = 40 + 4 * k;
    this.ctx.drawImage(lootBeam(), x - w / 2, y - h - 112, w, 128);
    this.ctx.globalAlpha = 1;
  }

  /** Crawlers hide in the dark until they're close. */
  private crawlerAlpha(z: Zombie) {
    if (z.dig?.state === 'under') return 0;
    if (z.ghostT > 0) return 0.28 + 0.08 * Math.sin(this.clock * 9 + z.id);
    if (z.def.kind !== 'crawler' || this.state === 'menu') return 1;
    return clamp((260 - Math.hypot(z.x - this.p.x, z.y - this.p.y)) / 120, 0.1, 1);
  }

  /** The Blender swarm frame for a zombie, or null to fall back to the painted art. */
  private swarmSprite(z: Zombie, tint: Tint, windup: boolean, hurt: number) {
    const kind = z.def.kind;
    loadSwarm(kind);
    const attacking = windup || z.attackCd > BITING || z.reap?.windup || z.zero?.yankT;
    const f = attacking ? SWARM_WALK : swarmWalk(z.phase);
    z.bugF = f;
    return swarmFrame(kind, f, z.id % VARIANTS, tint, kind === 'blob' ? 0 : hurt);
  }

  /**
   * Swarm bosses: the Blender part rig (see bossRig.ts). Called inside drawZombie's
   * boss-local transform. Returns false while the parts are still loading.
   */
  /** What shines on a boss. Its wounds let light out, breathing faster the closer it is to the end. */
  private glowRig(z: Zombie) {
    const open = (z.stage ?? 0) / (STAGES[z.def.kind]?.length ?? 1);
    const cracks = open > 0 ? { level: open < 1 ? 1 : 2, alpha: 0.6 + 0.3 * Math.sin(this.clock * (3 + 4 * open)) } : undefined;
    // Patient Zero burns brighter with every form, the Juggernaut when it is out of breath.
    const heat = z.zero && z.zero.phase > 1 ? 0.2 * z.zero.phase + 0.12 * Math.sin(this.clock * 5) : (z.jug?.spent ?? 0) > 0 ? 0.7 + 0.3 * Math.sin(this.clock * 9) : 0;
    this.ctx.globalAlpha = 0.85;
    drawRigGlow(this.ctx, z.rig!, z.r * swarmVis(z.def.kind), heat, cracks);
  }

  private drawBossRig(z: Zombie, tint: Tint, windup: boolean, hurt: number, alpha: number) {
    const kind = z.def.kind;
    if (!rigReady(kind)) return false;
    const st = (z.rig ??= newRig(kind));
    const S = z.r * swarmVis(kind);
    const tgt = this.nearest(this.targets(), z.x, z.y) ?? this.p;
    updateRig(st, z.x, z.y, z.face, S, this.clock, {
      windup,
      charge: z.boss?.state === 'charge',
      spent: (z.jug?.spent ?? 0) > 0,
      strikes: [z.attackCd, z.brood?.spit ?? 0, z.titan?.boulder ?? 0, z.zero?.tendril ?? 0],
      pumps: [kind === 'boss' ? (z.boss?.summon ?? 0) : 0, z.brood?.lay ?? 0, z.sludge?.mortar ?? 0, z.reap?.orbs ?? 0],
      look: Math.atan2(tgt.y - z.y, tgt.x - z.x) - st.face,
      phase: z.zero?.phase,
    });
    const ctx = this.ctx;
    ctx.save();
    ctx.rotate(-z.face);
    ctx.translate(-z.x, -z.y);
    ctx.globalAlpha = alpha;
    // Hits flash only the part that was struck (bossRig), so drop the whole-body flash.
    const ok = drawRig(ctx, st, S, tint === Tint.Hit ? Tint.None : tint, hurt);
    ctx.restore();
    return ok;
  }

  /** A shot landed on a rigged boss: flash + kick the part, sparks off chitin, goo off flesh. */
  private rigHitFx(z: Zombie, angle: number, dmg: number) {
    const st = z.rig!;
    const h = hitRig(st, z.r * swarmVis(z.def.kind), angle, dmg);
    if (!h || this.clock - st.fxT < 0.045) return;
    st.fxT = this.clock;
    const back = angle + Math.PI;
    if (h.hard) {
      const ice = z.def.kind === 'titan';
      for (let i = 0; i < 4; i++) {
        const a = back + rand(-0.9, 0.9);
        const sp = rand(220, 420);
        this.spawnParticle(h.x, h.y, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.1, 0.2), rand(1.8, 3.2), i % 2 ? (ice ? '#e8f8ff' : '#fff4c0') : ice ? '#9ae6ff' : '#ffc860', 7, false, true);
      }
      if (Math.random() < 0.35) this.addLight(h.x, h.y, 50, 0.07, ice ? '#bfe8ff' : '#ffd27a');
    } else {
      const goo = RIG_GOO[z.def.kind] ?? '#c8ff5a';
      for (let i = 0; i < 3; i++) {
        const a = angle + rand(-0.8, 0.8);
        const sp = rand(70, 220);
        this.spawnParticle(h.x, h.y, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.3, 0.55), rand(2.5, 5.5), goo, 6, i === 0, i === 1);
      }
    }
  }

  /** What state a zombie is in, for its looks. */
  private lookOf(z: Zombie) {
    const hit = z.flash > 0 && settings.flashes;
    const windup = z.boss?.state === 'windup' || z.leap?.state === 'crouch' || (z.jug?.windup ?? 0) > 0 || (z.titan?.windup ?? 0) > 0 || z.zapT > 0 || (z.yank?.windup ?? 0) > 0 || (z.zero ? z.zero.yankT > 0 || z.zero.laserW > 0 || z.zero.trans > 0 : false);
    const icy = this.active.freeze > 0 || z.frozenT > 0;
    const blink = windup && Math.floor(this.clock * 20) % 2 === 1;
    const tint = hit ? Tint.Hit : z.charm > 0 ? Tint.Charm : blink ? (z.zapT > 0 ? Tint.Zap : (z.yank?.windup ?? 0) > 0 ? Tint.Charm : Tint.Windup) : icy || z.slow > 0 ? Tint.Icy : z.burn > 0 ? Tint.Burn : Tint.None;
    const hurt = z.hp < z.maxHp * 0.4 || (z.stage && z.stage === STAGES[z.def.kind]?.length) ? 2 : z.hp < z.maxHp * 0.8 ? 1 : 0;
    return { hit, windup, icy, tint, hurt, alpha: this.crawlerAlpha(z) };
  }

  /** How wide its swarm sprite is right now, in world units: some pulse, bob or crouch. */
  private bugSize(z: Zombie) {
    const kind = z.def.kind;
    const pulse = kind === 'bloater' ? (z.fuse > 0 ? 1.16 : 1 + Math.sin(this.clock * 6 + z.id) * 0.05) : kind === 'screamer' && z.abilityCd < 0.6 ? 1.08 : kind === 'blob' ? 1 + Math.sin(this.clock * 7 + z.id) * 0.04 : 1;
    const bob = kind === 'psyker' || kind === 'wraith' ? 1 + Math.sin(this.clock * 3 + z.id) * 0.04 : 1;
    const lunge = z.leap?.state === 'crouch' ? 0.9 : 1;
    return swarmSpan(kind) * z.r * pulse * bob * lunge;
  }

  /** The short way to draw most of the horde: one picture, nothing moving on top. False if it takes more than that. */
  private drawPlain(z: Zombie): boolean {
    const kind = z.def.kind;
    if (!swarmOn(kind) || !hasSwarm(kind) || hasRig(kind) || LIVE_PARTS.has(kind) || z.lurk || (z.dig && z.dig.state !== 'walk') || (kind === 'roller' && z.leap?.state === 'leap')) return false;
    const { tint, windup, hurt, alpha } = this.lookOf(z);
    const bug = this.swarmSprite(z, tint, windup, hurt);
    if (!bug) return false;
    const s = this.bugSize(z);
    if (z.jolt) this.turnToHit(z, z.jolt, z.joltA!);
    else this.turnTo(z.x, z.y, z.face);
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(bug, -s / 2, -s / 2, s, s);
    this.ctx.globalAlpha = 1;
    return true;
  }

  private drawZombie(z: Zombie) {
    // Bosses go through even out of sight: their limbs keep walking.
    if (!isBoss(z) && !this.sees(z.x, z.y, z.r * 3.4)) return;
    if (z.elite && bitsReady()) {
      this.unturn();
      drawEliteRing(this.ctx, z.x, z.y, z.r * 1.35 + 9, ELITES[z.elite].color, this.clock + z.id, (0.75 + 0.2 * Math.sin(this.clock * 6 + z.id)) * this.crawlerAlpha(z));
      this.ctx.globalAlpha = 1;
    }
    if (this.drawPlain(z)) return this.drawMarks(z);
    this.unturn();
    const ctx = this.ctx;
    const r = z.r;
    const def = z.def;
    const kind = def.kind;
    const bits = swarmOn() && bitsReady();
    if (kind === 'egg') {
      this.drawEgg(z);
      return;
    }
    if (z.lurk) {
      this.drawMimicCrate(z);
      return;
    }
    if (z.def.kind === 'roller' && z.leap?.state === 'leap' && bits) {
      const { tint } = this.lookOf(z);
      this.turnTo(z.x, z.y, z.face);
      drawBit(ctx, ballBit(this.clock), r * 1.1, tint);
      return this.drawMarks(z);
    }
    if (z.def.kind === 'roller' && z.leap?.state === 'leap') {
      // Curled up into a rolling ball of frozen flesh.
      const spin = this.clock * 18;
      ctx.fillStyle = z.flash > 0 ? '#fff' : z.def.body;
      ctx.beginPath();
      ctx.arc(z.x, z.y, r * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = z.def.dark;
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(z.x, z.y, r * (0.35 + i * 0.25), spin + i, spin + i + 2.2);
        ctx.stroke();
      }
      ctx.fillStyle = '#eef3f6';
      for (let i = 0; i < 4; i++) {
        const a = spin * 0.7 + i * 1.57;
        ctx.beginPath();
        ctx.arc(z.x + Math.cos(a) * r * 0.75, z.y + Math.sin(a) * r * 0.75, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    if (z.dig && z.dig.state !== 'walk') {
      // A mound of churned earth moving under the floor.
      const rise = z.dig.state === 'rise';
      const wob = Math.sin(this.clock * 14 + z.id) * 2;
      if (bits) {
        this.turnTo(z.x, z.y, z.face);
        // It heaves, and swells right before something breaks out of it.
        drawBit(ctx, moundBit(this.clock + z.id), (r + wob * 0.4) * (rise ? 1.35 + 0.3 * (1 - clamp(z.dig.t / 0.5, 0, 1)) : 1.05));
        this.unturn();
      } else {
        ctx.fillStyle = '#4a3a28';
        ctx.beginPath();
        ctx.ellipse(z.x, z.y, r * (rise ? 1.4 : 1.1) + wob, r * (rise ? 1.2 : 0.8), z.face, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6a5236';
        for (let i = 0; i < 5; i++) {
          const a = i * 1.26 + this.clock * 3;
          ctx.beginPath();
          ctx.arc(z.x + Math.cos(a) * r * 0.55, z.y + Math.sin(a) * r * 0.45, r * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (!rise) return;
    }
    const pose = this.entrance && isBoss(z) ? this.entrance.pose() : null;
    if (pose && pose.alpha <= 0) return;
    this.turnTo(z.x, z.y, 0);
    if (pose) {
      ctx.translate(pose.dx, pose.dy);
      ctx.scale(pose.sx, pose.sy);
    }
    if (z.jolt) {
      // Knocked back and squashed along the shot, like in turnToHit.
      const a = z.joltA!;
      ctx.translate(Math.cos(a) * z.jolt, Math.sin(a) * z.jolt);
      ctx.rotate(a);
      ctx.scale(1 - z.jolt * 0.02, 1 + z.jolt * 0.0145);
      ctx.rotate(-a);
    }
    ctx.rotate(z.face);
    const { hit, windup, icy, tint, hurt: hurtLvl, alpha: solid } = this.lookOf(z);
    const alpha = solid * (pose?.alpha ?? 1);
    ctx.globalAlpha = alpha;
    const flat = (c: string) => (hit ? '#ffffff' : c);
    const swing = Math.sin(z.phase);
    const variant = z.id % VARIANTS;

    // Blender "swarm" bugs: one pre-rendered frame replaces feet, arms and body.
    const rigged = swarmOn() && hasRig(kind) && this.drawBossRig(z, tint, windup, hurtLvl, alpha);
    z.rigOn = rigged;
    const bug = !rigged && swarmOn(kind) && hasSwarm(kind) ? this.swarmSprite(z, tint, windup, hurtLvl) : null;
    if (bug) {
      const s = this.bugSize(z);
      ctx.drawImage(bug, -s / 2, -s / 2, s, s);
    }
    // 1. What sits under the body: feet, legs, shrouds.
    const art = rigged || !!bug;
    const lite = this.liteZombies;
    if (art) {
      /* the swarm sprite already has legs */
    } else if (!lite && hasFeet(kind)) {
      ctx.fillStyle = flat(icy ? '#3a5a6a' : '#1c1814');
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(swing * side * r * 0.34 - r * 0.08, side * r * 0.36, r * 0.27, r * 0.15, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (art) {
      /* legs, tendrils and wings are part of the swarm sprite */
    } else if (kind === 'dog') {
      // Four jointed legs with paws, trotting.
      const step = Math.sin(z.phase * 1.6) * r * 0.35;
      ctx.strokeStyle = flat(def.dark);
      ctx.lineWidth = r * 0.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const [x, side, s] of [[0.45, -1, 1], [0.45, 1, -1], [-0.85, -1, -1], [-0.85, 1, 1]] as const) {
        const fx = r * x + step * s;
        ctx.moveTo(r * x, side * r * 0.35);
        ctx.lineTo(fx + r * 0.05, side * r * 0.62);
        ctx.lineTo(fx + r * 0.15, side * r * 0.78);
      }
      ctx.stroke();
    } else if (kind === 'leaper') {
      // Long, folded frog-like back legs.
      const kick = z.leap?.state === 'leap' ? 0.5 : z.leap?.state === 'crouch' ? -0.2 : swing * 0.12;
      ctx.strokeStyle = flat(def.dark);
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.lineWidth = r * 0.26;
        ctx.beginPath();
        ctx.moveTo(-r * 0.4, side * r * 0.35);
        ctx.lineTo(-r * 0.6, side * r * (1.0 + kick * 0.3));
        ctx.stroke();
        ctx.lineWidth = r * 0.16;
        ctx.beginPath();
        ctx.moveTo(-r * 0.6, side * r * (1.0 + kick * 0.3));
        ctx.lineTo(-r * (1.35 + kick), side * r * 0.75);
        ctx.lineTo(-r * (1.55 + kick), side * r * 0.85);
        ctx.stroke();
      }
    } else if (kind === 'parasite') {
      // Eight scrabbling legs, much faster than they look.
      ctx.strokeStyle = flat('#3a2420');
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(1.4, r * 0.13);
      const fast = z.latch ? 3 : 2.4;
      for (const side of [-1, 1])
        for (let i = 0; i < 4; i++) {
          const a = side * (0.7 + i * 0.5) + Math.sin(z.phase * fast + i * 1.7 + (side > 0 ? 1 : 0)) * 0.22;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.35 - r * 0.25, Math.sin(a) * r * 0.35);
          ctx.lineTo(Math.cos(a) * r * 1.1 - r * 0.2, Math.sin(a) * r * 1.1);
          ctx.lineTo(Math.cos(a + side * 0.5) * r * 1.5 - r * 0.2, Math.sin(a + side * 0.5) * r * 1.5);
          ctx.stroke();
        }
    } else if (kind === 'zero') {
      // Writhing tendrils: more of them as it evolves.
      const Z = z.zero;
      const n = Z && Z.phase >= 2 ? 9 : 6;
      for (let i = 0; i < n; i++) {
        const base = Math.PI * 0.55 + (i / (n - 1)) * Math.PI * 0.9;
        const len = r * (1.25 + 0.25 * Math.sin(this.clock * 2.3 + i * 1.9));
        const pts: [number, number][] = [];
        for (let k = 0; k <= 6; k++) {
          const t = k / 6;
          const a = base + Math.sin(this.clock * 3 + i * 2.1 + t * 3) * 0.28 * t;
          pts.push([Math.cos(a) * (r * 0.55 + len * t), Math.sin(a) * (r * 0.55 + len * t)]);
        }
        for (let k = 0; k < 6; k++) {
          const t = k / 6;
          ctx.strokeStyle = flat(k % 2 ? '#a0404a' : '#8a3040');
          ctx.lineWidth = r * 0.2 * (1 - t * 0.8);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pts[k][0], pts[k][1]);
          ctx.lineTo(pts[k + 1][0], pts[k + 1][1]);
          ctx.stroke();
        }
        // Hooked tip
        ctx.fillStyle = flat('#f0e4c8');
        ctx.beginPath();
        ctx.arc(pts[6][0], pts[6][1], r * 0.045, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'webber' || kind === 'brood') {
      // Jointed spider / insect legs.
      const big = kind === 'brood';
      ctx.strokeStyle = flat(big ? '#3a2410' : '#20202a');
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = big ? r * 0.09 : 2.5;
      for (const side of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const a = side * (0.9 + i * 0.55) + Math.sin(z.phase * 1.4 + i + (side > 0 ? 1.5 : 0)) * 0.15;
          const k = big ? 1.25 : 1;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.5 - (big ? r * 0.2 : 0), Math.sin(a) * r * 0.5);
          ctx.lineTo(Math.cos(a) * r * 1.45 * k, Math.sin(a) * r * 1.45 * k);
          ctx.lineTo(Math.cos(a + side * 0.45) * r * 1.95 * k, Math.sin(a + side * 0.45) * r * 1.95 * k);
          ctx.stroke();
        }
    } else if (kind === 'wraith') {
      // Tattered trailing shroud, fading into nothing.
      const g = ctx.createLinearGradient(-r * 0.3, 0, -r * 2, 0);
      g.addColorStop(0, hit ? '#fff' : 'rgba(170,195,215,0.85)');
      g.addColorStop(1, 'rgba(120,255,234,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, -r * 0.9);
      for (let i = 0; i <= 4; i++) {
        const y = -r * 0.9 + (i / 4) * r * 1.8;
        ctx.lineTo(-r * (1.8 + 0.35 * Math.sin(this.clock * 8 + i * 1.7 + z.id)), y);
        if (i < 4) ctx.lineTo(-r * 1.0, y + r * 0.22);
      }
      ctx.lineTo(-r * 0.3, r * 0.9);
      ctx.fill();
    } else if (kind === 'reaper') {
      // Ragged hem of the robe whipping behind it.
      ctx.fillStyle = flat('#14141e');
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * 0.62 + (i / 6) * Math.PI * 0.76;
        const l = 1.45 + 0.12 * Math.sin(this.clock * 7 + i);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.16) * r * 0.9, Math.sin(a - 0.16) * r * 0.9);
        ctx.lineTo(Math.cos(a) * r * l, Math.sin(a) * r * l);
        ctx.lineTo(Math.cos(a + 0.16) * r * 0.9, Math.sin(a + 0.16) * r * 0.9);
        ctx.fill();
      }
    }

    // 2. Arms reaching forward, swinging as they shamble (pre-posed frames).
    // Only lasting states recolor the arms; quick flashes show on the body alone.
    const armTint = tint === Tint.Icy || tint === Tint.Burn ? tint : Tint.None;
    const arms = lite || art ? null : armsSprite(def, Math.round((z.phase / (Math.PI * 2)) * ARM_FRAMES), armTint);
    if (arms) stamp(ctx, arms, r, windup ? 1.08 : 1, 1);

    // 3. The detailed body, swaying a little, plus gore as it gets hurt.
    const crouch = z.leap?.state === 'crouch' ? 0.85 : 1;
    const pulse = (kind === 'bloater' ? (z.fuse > 0 ? 1.16 : 1 + Math.sin(this.clock * 6 + z.id) * 0.06) : kind === 'screamer' && z.abilityCd < 0.6 ? 1.1 : kind === 'zero' && z.zero && z.zero.trans > 0 ? 1 + Math.sin(this.clock * 30) * 0.05 : 1) * crouch;
    // Blobs jiggle; psykers bob as they float.
    const wob = kind === 'blob' ? Math.sin(this.clock * 7 + z.id) * 0.07 : 0;
    const bob = kind === 'psyker' ? 1 + Math.sin(this.clock * 3 + z.id) * 0.04 : 1;
    if (!art) {
      ctx.save();
      ctx.rotate(swing * (r >= 40 ? 0.02 : kind === 'blob' ? 0 : 0.05));
      stamp(ctx, bodySprite(def, variant, tint, kind === 'blob' ? 0 : hurtLvl), r, pulse * (1 + wob) * bob, pulse * (1 - wob) * bob);
      ctx.restore();
    }

    // 4. Live details on top.
    if (kind === 'titan' && z.titan?.enraged) {
      ctx.strokeStyle = 'rgba(223,246,255,0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
      ctx.stroke();
    }
    const guard = art && this.guardBit(z);
    if (guard) drawBit(ctx, guard, r, tint);
    else if (kind === 'shield' && z.guard !== 0) {
      // Scuffed riot shield held out front.
      const g = ctx.createLinearGradient(r * 0.9, -r, r * 1.5, r);
      g.addColorStop(0, hit ? '#fff' : 'rgba(200,220,235,0.95)');
      g.addColorStop(0.5, hit ? '#fff' : 'rgba(130,150,165,0.95)');
      g.addColorStop(1, hit ? '#fff' : 'rgba(70,85,100,0.95)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(r * 0.35, 0, r * 1.25, -1.05, 1.05);
      ctx.arc(r * 0.35, 0, r * 0.95, 1.05, -1.05, true);
      ctx.fill();
      ctx.strokeStyle = '#20262c';
      ctx.lineWidth = r * 0.06;
      ctx.stroke();
      ctx.fillStyle = 'rgba(20,30,40,0.7)';
      ctx.fillRect(r * 1.18, -r * 0.35, r * 0.16, r * 0.7);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = r * 0.04;
      ctx.beginPath();
      ctx.arc(r * 0.35, 0, r * 1.12, -0.85, -0.3);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(20,20,20,0.6)';
      ctx.lineWidth = r * 0.025;
      ctx.beginPath();
      ctx.moveTo(r * 1.4, r * 0.45);
      ctx.lineTo(r * 1.25, r * 0.6);
      ctx.lineTo(r * 1.32, r * 0.75);
      ctx.stroke();
    }
    if (kind === 'soldier' && z.plates > 0 && art && bits) {
      for (const { bit, x, y, a } of SCUTES.slice(0, z.plates)) under(ctx, place(x * r, y * r, a), () => drawBit(ctx, bit, r, tint));
    } else if (kind === 'soldier' && z.plates > 0) {
      // Armor plates, one per side and one on the back; they fall off as they break.
      const spots = [
        [0, -r * 0.62],
        [0, r * 0.62],
        [-r * 0.62, 0],
      ];
      for (let i = 0; i < z.plates; i++) {
        const [px, py] = spots[i];
        ctx.fillStyle = flat('#5a6268');
        ctx.fillRect(px - r * 0.35, py - r * 0.22, r * 0.7, r * 0.44);
        ctx.fillStyle = flat('#a8b0b8');
        ctx.fillRect(px - r * 0.35, py - r * 0.22, r * 0.7, r * 0.1);
        ctx.fillStyle = '#1c2024';
        ctx.fillRect(px - r * 0.28, py - r * 0.03, r * 0.04, r * 0.06);
        ctx.fillRect(px + r * 0.24, py - r * 0.03, r * 0.04, r * 0.06);
      }
    }
    if (kind === 'juggernaut' && !rigged) {
      // Glowing weak spot on the back.
      const pulseA = 0.6 + 0.4 * Math.sin(this.clock * 6);
      ctx.fillStyle = `rgba(255,${120 + Math.floor(60 * Math.sin(this.clock * 6))},40,1)`;
      ctx.beginPath();
      ctx.arc(-r * 0.62, 0, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255,240,180,${pulseA})`;
      ctx.beginPath();
      ctx.arc(-r * 0.64, -r * 0.04, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    if (kind === 'electric' && !art) {
      // Jagged sparks crawling over the body.
      ctx.strokeStyle = '#d8faff';
      ctx.lineWidth = Math.max(1.2, r * 0.08);
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = this.clock * 9 + i * 2.1 + z.id;
        let x = Math.cos(a) * r * 0.35;
        let y = Math.sin(a) * r * 0.35;
        ctx.moveTo(x, y);
        for (let k = 1; k <= 3; k++) {
          const d = r * (0.35 + k * 0.28);
          const j = Math.sin(this.clock * 40 + k * 3 + i) * 0.35;
          x = Math.cos(a + j) * d;
          y = Math.sin(a + j) * d;
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }
    if (kind === 'screamer' && !art) {
      // Gaping mouth that stretches wide right before a scream.
      const open = z.abilityCd < 0.6;
      ctx.fillStyle = '#1a0006';
      ctx.beginPath();
      ctx.ellipse(r * 0.66, 0, r * (open ? 0.24 : 0.14), r * (open ? 0.3 : 0.18), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8dcb0';
      for (const side of [-1, 1]) ctx.fillRect(r * 0.6, side * r * (open ? 0.24 : 0.13) - r * 0.03, r * 0.14, r * 0.06);
    }
    if (kind === 'bomber' && !art) {
      const lit = z.fuse > 0 ? Math.floor(this.clock * 24) % 2 : Math.floor(this.clock * 3) % 2;
      ctx.fillStyle = lit ? '#ff3a2a' : '#5a1a10';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
      if (z.fuse > 0) {
        // Sparking fuse
        ctx.fillStyle = '#ffe08a';
        for (let i = 0; i < 3; i++) {
          const a = this.clock * 30 + i * 2;
          ctx.fillRect(-r * 0.4 + Math.cos(a) * r * 0.15, -r * 0.55 + Math.sin(a) * r * 0.15, 2, 2);
        }
      }
    }
    if (kind === 'necro' && !art) {
      // Gnarled staff with a glowing skull orb.
      ctx.strokeStyle = flat('#5a4630');
      ctx.lineWidth = r * 0.16;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(r * 0.2, r * 0.7);
      ctx.quadraticCurveTo(r * 0.9, r * 0.6, r * 1.6, r * 0.72);
      ctx.stroke();
      ctx.fillStyle = '#d8d0b8';
      ctx.beginPath();
      ctx.arc(r * 1.75, r * 0.72, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5dffb0';
      ctx.beginPath();
      ctx.arc(r * 1.82, r * 0.66, r * 0.05, 0, Math.PI * 2);
      ctx.arc(r * 1.82, r * 0.78, r * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
    if (kind === 'reaper' && !art) {
      // The scythe swings back during the wind-up.
      const wind = z.reap && z.reap.windup > 0 ? -1.3 : 0.35 * Math.sin(z.phase * 0.5);
      ctx.save();
      ctx.rotate(wind);
      ctx.fillStyle = flat('#4a3624');
      ctx.fillRect(r * 0.2, r * 0.55, r * 1.9, r * 0.14);
      ctx.fillStyle = flat('#2a1e14');
      for (let i = 0; i < 4; i++) ctx.fillRect(r * (0.5 + i * 0.12), r * 0.55, r * 0.05, r * 0.14);
      const g = ctx.createLinearGradient(r * 1.0, -r * 0.9, r * 2.0, r * 0.5);
      g.addColorStop(0, hit ? '#fff' : '#f0f8ff');
      g.addColorStop(0.6, hit ? '#fff' : '#8a9aa8');
      g.addColorStop(1, hit ? '#fff' : '#3a4450');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(r * 2.05, r * 0.55);
      ctx.quadraticCurveTo(r * 2.0, -r * 0.6, r * 1.0, -r * 0.95);
      ctx.quadraticCurveTo(r * 1.7, -r * 0.3, r * 1.85, r * 0.55);
      ctx.fill();
      ctx.strokeStyle = 'rgba(122,255,234,0.6)';
      ctx.lineWidth = r * 0.03;
      ctx.beginPath();
      ctx.moveTo(r * 1.0, -r * 0.95);
      ctx.quadraticCurveTo(r * 1.7, -r * 0.3, r * 1.85, r * 0.55);
      ctx.stroke();
      ctx.restore();
    }
    if (kind === 'zero' && z.zero && !rigged) this.drawZeroParts(z, hit);
    if (kind === 'psyker') {
      // A ring of floating debris held up by its mind.
      ctx.fillStyle = flat('#8a7a90');
      const wind = (z.yank?.windup ?? 0) > 0;
      for (let i = 0; i < 5; i++) {
        const a = this.clock * (wind ? 6 : 1.5) + i * 1.26 + z.id;
        const rr = r * (wind ? 1.25 : 1.5) * (1 + 0.06 * Math.sin(this.clock * 3 + i * 2));
        if (!bits) {
          ctx.fillRect(Math.cos(a) * rr - 1.5, Math.sin(a) * rr - 1.5, 3 + (i % 2), 3);
          continue;
        }
        under(ctx, place(Math.cos(a) * rr, Math.sin(a) * rr, this.clock * (1 + i * 0.4) * (i % 2 ? 1 : -1) + i), () => drawBit(ctx, `debris${(i + z.id) % 4}` as 'debris0', r * (0.95 + 0.12 * (i % 3)), tint));
      }
    }
    if (kind === 'sludger' || kind === 'sludge') {
      // Fresh sludge bubbling up and dripping off.
      for (let i = 0; i < 3; i++) {
        const t = (this.clock * 0.8 + i / 3 + z.id * 0.37) % 1;
        const a = i * 2.1 + z.id;
        ctx.globalAlpha = alpha * Math.min(1, (1 - t) * 1.8);
        drawBubble(ctx, Math.cos(a) * r * (0.4 + t * 0.6), Math.sin(a) * r * (0.4 + t * 0.6), r * (rigged ? 0.13 : 0.18) * Math.min(1, t * 5) * (1 - t * 0.4));
      }
      ctx.globalAlpha = alpha;
    }
    this.unturn();
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    ctx.globalAlpha = 1;
    this.drawMarks(z);
  }

  /** What shows a zombie's state around it: stars, ice and rings. */
  private drawMarks(z: Zombie) {
    const bits = bitsReady();
    if (!((z.stun ?? 0) > 0) && z.frozenT <= 0 && z.charm <= 0 && (!z.elite || bits)) return;
    this.unturn();
    const ctx = this.ctx;
    const r = z.r;
    if ((z.stun ?? 0) > 0 && bits) drawStars(ctx, z.x, z.y - r - 5, r * 0.8, this.clock + z.id);
    else if ((z.stun ?? 0) > 0) {
      // Dizzy stars
      ctx.fillStyle = '#ffd23f';
      for (let i = 0; i < 3; i++) {
        const a = this.clock * 6 + (i / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(z.x + Math.cos(a) * r * 0.9, z.y - r - 6 + Math.sin(a) * r * 0.3, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (z.frozenT > 0 && bits) {
      this.turnTo(z.x, z.y, z.id * 1.7);
      ctx.globalAlpha = clamp(z.frozenT * 5, 0, 1);
      drawBit(ctx, 'ice', r * 1.12);
      ctx.globalAlpha = 1;
      this.unturn();
    } else if (z.frozenT > 0) {
      // Ice block
      ctx.fillStyle = 'rgba(190,235,255,0.45)';
      ctx.strokeStyle = 'rgba(230,250,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(z.x - r * 1.2, z.y - r * 1.2, r * 2.4, r * 2.4, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.moveTo(z.x - r * 0.9, z.y - r * 0.5);
      ctx.lineTo(z.x - r * 0.5, z.y - r * 0.9);
      ctx.stroke();
    }
    if (z.charm > 0 && bits) drawSwayed(ctx, z.x, z.y - r - 12, 11, this.clock);
    else if (z.charm > 0) {
      // A little spiral over its head while it fights for you.
      ctx.strokeStyle = '#d8a8ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k < 14; k++) {
        const a = this.clock * 8 + k * 0.6;
        const rr = 2 + k * 0.45;
        ctx.lineTo(z.x + Math.cos(a) * rr, z.y - r - 12 + Math.sin(a) * rr * 0.5);
      }
      ctx.stroke();
    }
    if (z.elite && !bits) {
      const c = ELITES[z.elite].color;
      ctx.strokeStyle = c;
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(this.clock * 8 + z.id);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(z.x, z.y, r + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  /** A bar over every enemy you just hurt. It goes away when you leave that one alone. A boss has its own at the top. */
  private drawLifeBars(dt: number) {
    const ctx = this.ctx;
    for (const z of this.zombies) {
      const now = clamp(z.hp / z.maxHp, 0, 1);
      if ((now === 1 && !z.bar && z.charm <= 0) || z.latch || isBoss(z)) continue;
      const b = (z.bar ??= { now: 1, was: 1, t: 0 });
      const big = z.r >= 24 || !!z.elite || z.def.kind === 'egg';
      if (now < b.now - 0.001) b.t = big ? 3 : 1.5;
      b.now = now;
      b.was = Math.max(now, b.was + (now - b.was) * Math.min(1, dt * 6));
      b.t -= dt;
      const shown = z.charm > 0 || z.healing ? 1 : clamp(b.t * 3, 0, 1);
      if (shown <= 0 || !this.sees(z.x, z.y, z.r * 2) || this.crawlerAlpha(z) <= 0.5) continue;
      const w = clamp(z.r * 1.5, 19, 64);
      const y = z.y - z.r * 1.3 - 9;
      // Turned: the bar shows how long until its brain fries.
      if (z.charm > 0) lifeBar(ctx, z.x, y, w, Math.min(1, z.charm / 7), 0, '#c77dff');
      else lifeBar(ctx, z.x, y, w, now, b.was, z.healing ? '#7aff5a' : z.def.kind === 'egg' ? '#ffcf5a' : '#f0503f', shown);
    }
  }

  /** A mimic still in disguise: drawn exactly like a loot crate, give or take a twitch. */
  private drawMimicCrate(z: Zombie) {
    const x = z.x + (Math.sin(this.clock * 1.3 + z.id) > 0.97 ? rand(-1.5, 1.5) : 0);
    const h = lootHeight(9 + this.clock, 0.5);
    this.unturn();
    drawLootShadow(this.ctx, 'crate', x, z.y, h);
    drawLoot(this.ctx, 'crate', x, z.y, h, 0, 0);
    if (z.flash > 0) this.addFlash(x, z.y, 0, 'glint', '#ffffff', 0.9, 0.05);
  }

  /** Patient Zero's moving parts: restraints (form 1), glowing cracks (form 2+), the eye (form 3). */
  private drawZeroParts(z: Zombie, hit: boolean) {
    const ctx = this.ctx;
    const r = z.r;
    const Z = z.zero!;
    const flat = (c: string) => (hit ? '#ffffff' : c);
    if (Z.phase === 1) {
      // Containment harness: steel collar, straps across the body, snapped chains.
      ctx.strokeStyle = flat('#5a6066');
      ctx.lineWidth = r * 0.09;
      ctx.beginPath();
      ctx.arc(r * 0.5, 0, r * 0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = flat('#a8b0b8');
      ctx.lineWidth = r * 0.03;
      ctx.beginPath();
      ctx.arc(r * 0.5, 0, r * 0.4, -1.2, -0.4);
      ctx.stroke();
      ctx.strokeStyle = flat('#3a3028');
      ctx.lineWidth = r * 0.12;
      for (const off of [-0.25, 0.15]) {
        ctx.beginPath();
        ctx.moveTo(r * off - r * 0.25, -r * 0.95);
        ctx.quadraticCurveTo(r * off, 0, r * off - r * 0.25, r * 0.95);
        ctx.stroke();
      }
      ctx.fillStyle = flat('#c8a020');
      for (const off of [-0.25, 0.15]) ctx.fillRect(r * off - r * 0.08, -r * 0.08, r * 0.14, r * 0.16);
      // Broken chain links swinging off the collar
      ctx.strokeStyle = flat('#8a9298');
      ctx.lineWidth = r * 0.035;
      for (const side of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
          const sw = Math.sin(this.clock * 4 + k + side) * 0.2;
          ctx.beginPath();
          ctx.ellipse(r * (0.3 - k * 0.2), side * r * (0.45 + k * 0.12 + sw * 0.2), r * 0.08, r * 0.05, k % 2 ? 0 : Math.PI / 2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    } else {
      // Cracks glowing hot pink through the skin.
      ctx.strokeStyle = hit ? '#fff' : `rgba(255,${120 + Math.floor(60 * Math.sin(this.clock * 5))},230,0.85)`;
      ctx.lineWidth = r * 0.035;
      ctx.lineCap = 'round';
      const cracks = [
        [-0.2, -0.7, 0.1, -0.3, 0.3, -0.45],
        [-0.7, 0.2, -0.35, 0.35, -0.1, 0.75],
        [0.1, 0.2, 0.25, 0.45, 0.05, 0.7],
        [-0.6, -0.5, -0.3, -0.35, -0.35, -0.1],
      ];
      for (const c of cracks) {
        ctx.beginPath();
        ctx.moveTo(c[0] * r, c[1] * r);
        ctx.lineTo(c[2] * r, c[3] * r);
        ctx.lineTo(c[4] * r, c[5] * r);
        ctx.stroke();
      }
    }
    if (Z.phase === 3) {
      // A huge eye splits open across its chest and tracks you.
      const open = Z.trans > 0 ? 1 - Z.trans / 1.5 : 1;
      ctx.save();
      ctx.translate(r * 0.05, 0);
      ctx.fillStyle = '#2a0408';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.34, r * 0.24 * open + 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.3, r * 0.2 * open + 0.3, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = flat('#f4e8e0');
      ctx.fillRect(-r * 0.35, -r * 0.25, r * 0.7, r * 0.5);
      const look = Z.laserW > 0 || Z.laserT > 0 ? 0 : Math.sin(this.clock * 1.7) * 0.4;
      ctx.fillStyle = flat('#ff3ad0');
      ctx.beginPath();
      ctx.arc(r * 0.12, r * look * 0.2, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a0010';
      ctx.beginPath();
      ctx.ellipse(r * 0.15, r * look * 0.2, r * 0.04, r * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
    }
  }

  private drawEgg(z: Zombie) {
    const ctx = this.ctx;
    const ripe = 1 - clamp(z.abilityCd / (z.brew ?? 3.6), 0, 1);
    const wob = Math.sin(this.clock * (8 + ripe * 20) + z.id) * ripe * 0.12;
    ctx.save();
    ctx.translate(z.x, z.y);
    ctx.rotate(wob);
    if (swarmOn() && bitsReady()) {
      ctx.rotate(z.id * 2.1);
      drawBit(ctx, eggBit(ripe), z.r * 1.2 * (1 + 0.05 * ripe * Math.sin(this.clock * 9 + z.id)), z.flash > 0 ? Tint.Hit : Tint.None);
    } else {
      stamp(ctx, eggSprite(z.def, z.flash > 0 ? Tint.Hit : Tint.None), z.r);
      // Whatever is inside darkens and twitches as it gets ready to hatch.
      ctx.fillStyle = `rgba(120,30,20,${ripe * 0.45})`;
      ctx.beginPath();
      ctx.ellipse(Math.sin(this.clock * 20 + z.id) * ripe * 2, 2, z.r * 0.45, z.r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** What somebody wears: your own jacket or skin, everybody else their squad color. */
  private clothesOf(who: number): Look {
    if (who < 0) return { jacket: this.skin?.[0] ?? DEFAULT_JACKET, rim: HERO_RIM };
    const light = (SUITS[who] ?? SUITS[0])[2];
    return { jacket: light, hair: HAIR[who], rim: [1, 3, 5].map((i) => Math.min(255, parseInt(light.slice(i, i + 2), 16) + 60)).join() };
  }

  /** Moves somebody's legs and shoulders along with them. Once a frame. */
  private bodyOf(who: number, x: number, y: number, aim: number): Body {
    let b = this.bodies.get(who);
    if (!b) this.bodies.set(who, (b = newBody(x, y, aim)));
    const foot = Math.floor(b.walked * 2 + 0.5);
    walk(b, x, y, aim, this.clock);
    if (who < 0 && this.live && Math.floor(b.walked * 2 + 0.5) !== foot) this.sfx.play('step', 0.6 + 0.4 * b.run);
    return b;
  }

  private drawPlayer() {
    const ctx = this.ctx;
    const p = this.p;
    const w = this.weapons[this.wi];
    const held = this.wheel?.gun ?? w.def;
    const body = this.bodyOf(-1, p.x, p.y, p.angle);
    const fx = fxFor(w.def.id);
    const heat = w.loaner === 'heat' ? this.drop.heat : 0;
    const since = this.clock - this.tossAt;
    const act: Act = {
      gun: held.id,
      length: held.length,
      kick: this.kick * this.kick * fx.recoil.back,
      twist: this.kickTwist * this.kick,
      draw: this.swapT > 0 ? 1 - this.swapT / SWAP_T : 1,
      reload: w.reloadT > 0 ? this.reloaded(w) : -1,
      toss: since < TOSS_T ? since / TOSS_T : -1,
      flash: fx.flash === 'none' ? 0 : (1 - (this.clock - this.shotAt) / FLASH_T) * Math.min(1, 0.4 + fx.size * 0.45),
      glow: fx.glow,
      hit: this.hurtFlash > 0 && settings.flashes && Math.floor(this.hurtFlash * 30) % 2 === 0,
      lite: this.liteZombies,
      extra: held.id === 'minigun' ? () => this.drawSpin(w.def, this.spin, heat) : undefined,
    };
    if (this.ghosts.length && soldierReady()) {
      const size = GHOST_UNITS * HERO_SCALE;
      for (const g of this.ghosts) {
        g.pic ??= ghostOf(body, this.clothesOf(-1), act, this.clock, this.skin?.[2] ?? '#5ae1ff');
        ctx.globalAlpha = 0.6 * (g.life / GHOST_T) ** 1.4;
        ctx.drawImage(g.pic, g.x - size / 2, g.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
    }
    if (!this.down && this.ropeHeight() === 0) this.drawRing();
    if (heat > 0.65) this.addLight(p.x + Math.cos(p.angle) * w.def.length * 0.8, p.y + Math.sin(p.angle) * w.def.length * 0.8, 30 + 57 * (heat - 0.3), 0.03, '#ff5a2a');
    this.putSoldier(p.x, p.y, body, this.clothesOf(-1), act, this.down, this.reviveProg, (this.skin ?? SUITS[this.slot]) as string[]);
    if (!this.down) this.drawOrbitals(p, this.boons, this.bladeAngle, (i) => this.droneLook[i] ?? p.angle);
  }

  /** Find yourself in the middle of a horde at a glance. After a dash the ring is dim and fills up again: full means ready. */
  private drawRing() {
    const ctx = this.ctx;
    const { x, y, hp } = this.p;
    // Never red: red outlines mean enemies. Low health blinks the ring white (the HUD bar and screen edge go red).
    const rgb = hp < this.stats.maxHp * 0.3 && Math.sin(this.clock * 12) > 0 ? RING_LOW : RING;
    const ready = clamp(1 - this.dashCd / DASH_COOLDOWN, 0, 1);
    if (ready < 1) ctx.globalAlpha = 0.5;
    ctx.drawImage(ringSprite(rgb), x - RING_BOX, y - RING_BOX, RING_BOX * 2, RING_BOX * 2);
    ctx.globalAlpha = 1;
    if (ready >= 1) return;
    ctx.strokeStyle = `rgb(${rgb})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, RING_R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ready);
    ctx.stroke();
  }

  private drawAllies() {
    for (const a of this.allies) {
      const def = WEAPON_BY_ID.get(a.weapon) ?? WEAPONS[0];
      const beat = a.firing ? 0.5 + 0.5 * Math.sin(this.clock * 40) : 0;
      const fx = fxFor(def.id);
      const act: Act = {
        ...IDLE, gun: def.id, length: def.length, kick: beat * beat * fx.recoil.back, flash: fx.flash === 'none' ? 0 : beat * 0.7, glow: fx.glow, lite: this.liteZombies,
        extra: def.id === 'minigun' ? () => this.drawSpin(def, a.firing ? 1 : 0, 0) : undefined,
      };
      if (absent(a)) this.ctx.globalAlpha = 0.45;
      this.putSoldier(a.x, a.y, this.bodyOf(a.slot, a.x, a.y, a.angle), this.clothesOf(a.slot), act, a.down, a.revive, SUITS[a.slot] ?? SUITS[0]);
      this.ctx.globalAlpha = 1;
      if (!a.down && !absent(a)) this.drawOrbitals(a, a.boons, this.clock * BLADE_SPIN, (i) => a.droneLook[i] ?? a.angle);
    }
  }

  /** Names and health bars over teammates, drawn above the darkness, equally big on every screen. */
  private drawAllyTags() {
    const ctx = this.ctx;
    const u = 1 / this.zoom;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    for (const a of this.allies) {
      const y = a.y - 30;
      const gone = absent(a);
      const text = a.down ? `${a.name} · DOWN` : gone ? `${a.name} · AWAY` : a.name;
      ctx.font = `700 ${13 * u}px ${TEXT}`;
      ctx.lineWidth = 3.5 * u;
      ctx.strokeStyle = 'rgba(5,8,12,0.85)';
      ctx.strokeText(text, a.x, y - 8 * u);
      ctx.fillStyle = a.down ? '#ff7a68' : gone ? '#b9c4cc' : (SUIT_NAMES[a.slot] ?? '#ffffff');
      ctx.fillText(text, a.x, y - 8 * u);
      if (a.down || gone) continue;
      const f = clamp(a.hp / a.maxHp, 0, 1);
      lifeBar(ctx, a.x, y - 3 * u, 40, f, trailing(`tag ${a.id}`, f, this.clock), f > 0.3 ? '#6fd05a' : '#f0503f');
    }
  }

  /** One soldier on the field, standing or down. */
  private putSoldier(x: number, y: number, body: Body, look: Look, act: Act, down: boolean, revive: number, suit: string[]) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    if (down) {
      // Knocked down: a pulsing ring to get to, and how far the rescue has come.
      ctx.strokeStyle = `rgba(${helpRgb()},${0.35 + 0.25 * Math.sin(this.clock * 6)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, REVIVE_RANGE, 0, Math.PI * 2);
      ctx.stroke();
      if (revive > 0) {
        ctx.strokeStyle = `rgb(${goalRgb()})`;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, 52, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * revive);
        ctx.stroke();
      }
      ctx.rotate(body.aim);
      this.bloodPool();
    }
    if (!soldierReady()) this.plainSoldier(down ? 0 : body.aim, suit, !down);
    else if (down) drawDowned(ctx, look, this.clock);
    else {
      ctx.scale(HERO_SCALE, HERO_SCALE);
      drawSoldier(ctx, body, look, act, this.clock);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /** Light sliding over the minigun's barrels as they spin, and their glow as the borrowed one heats up. */
  private drawSpin(def: WeaponDef, spin: number, heat: number) {
    const ctx = this.ctx;
    const gl = def.length;
    const roll = (this.clock * 60 * spin) % 3;
    if (spin > 0.05) {
      ctx.fillStyle = `rgba(255,255,255,${0.3 * spin})`;
      for (let i = -1; i <= 1; i++) ctx.fillRect(18, i * 3 - 1.4 + roll, gl - 14, 0.9);
    }
    if (heat > 0.3) {
      // Flickers near the end.
      const k = (heat - 0.3) / 0.7;
      const fl = heat > 0.85 ? 0.75 + 0.25 * Math.sin(this.clock * 40) : 1;
      ctx.fillStyle = `rgba(255,${Math.round(150 - 90 * k)},40,${(0.25 + 0.6 * k) * fl})`;
      for (let i = -1; i <= 1; i++) ctx.fillRect(gl * 0.55, i * 3 - 1 + roll * 0.3, gl * 0.45 + 4, 1.7);
    }
  }

  /** Flat shapes until the soldier's pictures are in. */
  private plainSoldier(aim: number, [body, pack, head]: string[], gun: boolean) {
    const ctx = this.ctx;
    const blob = (x: number, y: number, rx: number, ry: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    ctx.rotate(aim);
    if (gun) {
      ctx.fillStyle = '#1c1c1c';
      ctx.fillRect(8, -3.5, 36, 7);
      blob(14, 5, 4, 4, '#c9a27e');
      blob(20, -1, 4, 4, '#c9a27e');
    }
    blob(0, 0, 13, 17, body);
    blob(-9, 0, 4, 9, pack);
    blob(1, 0, 10, 10, head);
  }

  /** What circles around somebody. `spin`: how far their blades have turned, `look`: where each drone points. */
  private drawOrbitals(p: { x: number; y: number }, { blades: n, halo, drones }: Boons, spin: number, look: (i: number) => number) {
    if (!n && !drones) return;
    const ctx = this.ctx;
    const R = bladeRadius(halo);
    const ice = halo > 0;
    if (n) {
      // The streak each blade cuts through the air, fading out behind it.
      this.unturn();
      ctx.lineCap = 'butt';
      ctx.strokeStyle = ice ? '#9fe4ff' : '#dfe8f0';
      ctx.lineWidth = 17;
      for (let k = 0; k < 4; k++) {
        ctx.globalAlpha = 0.13 - k * 0.03;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const a = spin + (i * Math.PI * 2) / n - k * 0.17;
          ctx.moveTo(p.x + Math.cos(a - 0.17) * R, p.y + Math.sin(a - 0.17) * R);
          ctx.arc(p.x, p.y, R, a - 0.17, a);
        }
        ctx.stroke();
      }
    }
    for (let i = 0; i < n; i++) {
      const a = spin + (i * Math.PI * 2) / n;
      this.putTool(ice ? 'saw_ice' : 'saw', p.x + Math.cos(a) * R, p.y + Math.sin(a) * R, this.clock * 20, 9);
    }
    for (let i = 0; i < drones; i++) {
      const d = this.dronePos(p, i, drones);
      this.putTool(Math.floor(this.clock * 30 + i) % 2 ? 'drone_a' : 'drone_b', d.x, d.y + Math.sin(this.clock * 3 + i * 2) * 1.5, look(i), 24, 0.9);
    }
    this.unturn();
    ctx.globalAlpha = 1;
  }

  /** Co-op: teammates' health on the left, arrows to anyone off screen, and the downed overlay. */
  private drawSquadHud(x0: number, y: number) {
    const ctx = this.ctx;
    const { l, r } = this.edge;
    const top = y + this.allies.length * 18 + 40;
    ctx.textAlign = 'left';
    for (const a of this.allies) {
      const f = a.down ? a.revive : clamp(a.hp / a.maxHp, 0, 1);
      const suit = SUITS[a.slot][2];
      mateBadge(ctx, x0 + 6, y, 9, suit);
      bar(ctx, x0 + 19, y - 2.5, 44, 5, f, a.down ? '#5dff7a' : f > 0.3 ? '#8fd64f' : '#e0483e', a.down ? 0 : trailing(a.id, f, this.clock));
      label(ctx, a.down ? `${a.name} DOWN` : !a.landed ? `${a.name} JOINING` : a.away ? `${a.name} AWAY` : a.name, x0 + 70, y, 12, a.down ? '#ff6a5a' : absent(a) ? '#aab4ba' : '#eef0e6', MONO, 90);
      y += 18;
      if (absent(a)) continue;
      // Off-screen arrow
      const sp = this.toScreen(a.x, a.y);
      const m = 28;
      const side = m + Math.max(l, r);
      if (sp.x < side || sp.y < m || sp.x > this.w - side || sp.y > this.h - m) {
        const cx = this.w / 2;
        const cy = this.h / 2;
        const ang = Math.atan2(sp.y - cy, sp.x - cx);
        const t = Math.min(Math.abs((cx - side) / (Math.cos(ang) || 1e-6)), Math.abs((cy - m) / (Math.sin(ang) || 1e-6)));
        // Beside the readouts in the corner, not on them.
        const [ax, ay] = [cx + Math.cos(ang) * t, Math.max(70, cy + Math.sin(ang) * t)];
        const at = ay < top ? Math.max(l + 192, ax) : ax;
        pointer(ctx, at, this.clearY(at, ay), ang, a.down ? (Math.sin(this.clock * 8) > 0 ? hexOf(helpRgb()) : '#701010') : suit);
      }
    }
    ctx.textAlign = 'center';
    if (this.down && this.state === 'playing') {
      // Above whoever is on the radio.
      const y = Math.min(this.h * 0.7, (this.radioBox?.y ?? this.h) - 48);
      const helped = this.reviveProg > 0;
      dim(ctx, this.w / 2, y + 12, 320, 92);
      label(ctx, helped ? 'GETTING REVIVED…' : "YOU'RE DOWN", this.w / 2, y, 20, helped ? '#5dff7a' : '#ff5a4a', FONT);
      label(ctx, helped ? 'They have to stay next to you' : 'A teammate has to stand next to you', this.w / 2, y + 19, 13, '#ffffff', `600 ${TEXT}`);
      bar(ctx, this.w / 2 - 80, y + 29, 160, 9, this.reviveProg, '#5dff7a');
    }
    if (this.hostPaused || this.hostAway) {
      const y = this.h * 0.42;
      dim(ctx, this.w / 2, y, 460, 110);
      label(ctx, this.hostPaused ? 'HOST PAUSED' : 'NO CONNECTION', this.w / 2, y, 28, '#ffd23f', FONT);
      label(ctx, this.hostPaused ? 'It goes on when they are back' : 'Trying to reach your friend…', this.w / 2, y + 22, 14, '#ffffff', `600 ${TEXT}`);
    }
  }

  /** Story mode objective progress for the HUD. */
  private opHudLine() {
    const g = this.op!.goal;
    const S = this.opS;
    const left = (n: number) => `${Math.max(0, Math.ceil(n - S.t))}s`;
    switch (g.type) {
      case 'survive':
        return `SURVIVE  ·  ${left(g.time)} LEFT`;
      case 'kill':
        return `${(g.kind ?? 'zombie').toUpperCase()}S  ${Math.min(S.n, g.n)} / ${g.n}`;
      case 'collect':
        return `DATA DRIVES  ${S.n} / ${g.n}`;
      case 'nests':
        return `NESTS BURNED  ${S.n} / ${g.n}`;
      case 'defend':
        return `DEFEND THE GENERATOR  ·  ${left(g.time)} LEFT`;
      case 'evac':
        return S.zone ? `HOLD THE LANDING ZONE  ${S.zone.hold.toFixed(1)} / ${g.hold}s` : `CHOPPER INBOUND  ·  ${left(g.after)}`;
      case 'boss':
        return 'KILL PATIENT ZERO';
    }
  }

  /** An arrow at the screen's edge, `size` big: how high it can be seen, clear of the thumb buttons and all readouts. */
  private clearY(x: number, y: number, size = 20): number {
    const { l, t, b } = this.edge;
    // Not on the wave, the boss, or what somebody is saying.
    if (Math.abs(x - this.w / 2) < this.w * 0.28 + size) y = Math.max(y, this.hudTop + size);
    if (this.combo >= 3 && x < l + 130) y = Math.max(y, t + 90 + this.allies.length * 18 + size);
    const talk = this.radioBox;
    if (talk && x > talk.x - size && x < talk.x + talk.w + size) y = Math.min(y, talk.y - size);
    for (const btn of this.input.buttons) {
      const near = btn.r + size;
      if (btn.hidden || Math.abs(x - btn.x) >= near || Math.abs(y - btn.y) >= near) continue;
      const [over, under] = [btn.y - near, btn.y + near];
      y = under > this.h - b - size || (y < btn.y && over > t + 70 + size) ? over : under;
    }
    return y;
  }

  /** Arrows at the screen edge pointing to off-screen objectives. */
  private drawObjectiveArrows() {
    const ctx = this.ctx;
    // Off-screen arrows to objectives
    const marks: { x: number; y: number; color: string; hot?: boolean }[] = [];
    // A boss you can't see is the one that gets you: the arrow swells and turns the color of danger when it winds up.
    for (const z of this.zombies) {
      if (!isBoss(z)) continue;
      const hot = this.lookOf(z).windup || z.boss?.state === 'charge';
      marks.push({ x: z.x, y: z.y, color: hot ? hexOf(DANGER.impact) : BOSS_COLORS[z.def.kind]!, hot });
    }
    if (this.op) {
      const S = this.opS;
      if (S.drives.length) {
        let best = S.drives[0];
        for (const d of S.drives) if (Math.hypot(d.x - this.p.x, d.y - this.p.y) < Math.hypot(best.x - this.p.x, best.y - this.p.y)) best = d;
        marks.push({ x: best.x, y: best.y, color: hexOf(goalRgb()) });
      }
      if (S.zone) marks.push({ x: S.zone.x, y: S.zone.y, color: hexOf(goalRgb()) });
      if (S.gen) marks.push({ x: S.gen.x, y: S.gen.y, color: S.gen.hurt > 0 ? '#ff5a4a' : '#ffd23f' });
    }
    if (this.event) marks.push(...this.event.marks());
    const { l, t, r, b } = this.edge;
    for (const m of marks) {
      const s = this.toScreen(m.x, m.y);
      const mg = 46;
      if (s.x > l + mg && s.x < this.w - r - mg && s.y > t + mg && s.y < this.h - b - mg) continue;
      const a = Math.atan2(s.y - this.h / 2, s.x - this.w / 2);
      const ex = clamp(s.x, l + mg, this.w - r - mg);
      const ey = this.clearY(ex, clamp(s.y, t + mg + 40, this.h - b - mg));
      const bob = Math.sin(this.clock * 6) * 4;
      pointer(ctx, ex + Math.cos(a) * bob, ey + Math.sin(a) * bob, a, m.color, m.hot ? 1.6 + 0.2 * Math.sin(this.clock * 24) : 1);
    }
  }

  /**
   * Whoever is on the radio, with their face. In a fight you have to see yourself, so it is where a film has its
   * subtitles: at the lower edge, between your thumbs. `falling`: on the way down that is where you hang on the rope,
   * so it goes to the upper left.
   */
  private drawRadio(falling = false) {
    const sb = this.subtitle;
    this.radioBox = null;
    if (sb.t <= 0 || this.state !== 'playing') return;
    const ctx = this.ctx;
    const who = speakerOf(sb.who);
    const color = COLORS[who];
    const said = { who, text: sb.text, t: sb.all - sb.t, left: sb.t, clock: this.clock };
    const { l, b } = this.edge;
    const mid = this.w / 2;
    let [from, to] = falling ? [l + 14, l + 14 + Math.min(290, this.w * 0.36)] : [mid - 175, mid + 175];
    if (!falling) {
      const keepOff = (x: number, r: number) => (x < mid ? (from = Math.max(from, x + r)) : (to = Math.min(to, x - r)));
      for (const q of this.input.buttons) if (!q.hidden && q.y + q.r > this.h - 100) keepOff(q.x, q.r + 10);
      if (this.input.touchMode) {
        keepOff(this.thumbX('move'), 54);
        // With a second thumb on the glass a small phone has little room left: better a word at its edge than five lines.
        if (!settings.autoFire) keepOff(this.thumbX('aim'), Math.min(70, Math.abs(this.thumbX('aim') - this.thumbX('move')) - 54 - 230));
      }
    }
    const face = 54;
    const beside = face + 9;
    ctx.font = `600 13px ${TEXT}`;
    const lines = evenLines(ctx, sb.text, to - from - beside - 11);
    const long = Math.max(...lines.map((t) => widthOf(ctx, t)));
    const w = beside + Math.max(long, 150) + 11;
    const h = Math.max(face, 25 + lines.length * 15);
    const x = falling ? from : clamp(mid - w / 2, from, Math.max(from, to - w));
    const y = falling ? this.h * 0.11 + 8 : this.h - Math.max(10, b) - h;
    this.radioBox = { x, y, w, h };
    ctx.save();
    ctx.textAlign = 'left';
    ctx.globalAlpha = Math.min(1, sb.t * 2, said.t * 5);
    plate(ctx, x, y, w, h);
    this.drawSet(x, y, face, said, color);
    const tx = x + beside;
    const ty = y + (h - (15 + lines.length * 15)) / 2;
    const nameW = label(ctx, sb.who, tx, ty + 7, 11, color, FONT);
    // The voice, as loud as the mouth is open.
    ctx.fillStyle = color;
    const loud = [0, 0.5, 1, 0.75][mouthAt(sb.text, said.t)];
    for (let i = 0; i < 9; i++) {
      const high = 1 + 5 * loud * Math.abs(Math.sin(this.clock * (9 + (i % 4) * 2.3) + i * 1.9));
      ctx.fillRect(tx + 9 + nameW + i * 4, ty + 7 - high, 2, high * 2);
    }
    ctx.font = `600 13px ${TEXT}`;
    ctx.fillStyle = '#eef2e6';
    lines.forEach((t, i) => ctx.fillText(t, tx, ty + 23 + i * 15));
    ctx.restore();
  }

  /** The little screen with somebody's face on it, in a frame of their color. */
  private drawSet(x: number, y: number, size: number, said: Said, color: string) {
    const ctx = this.ctx;
    const cut = 7;
    ctx.beginPath();
    ctx.moveTo(x + cut, y);
    ctx.lineTo(x + size, y);
    ctx.lineTo(x + size, y + size);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x, y + cut);
    ctx.closePath();
    ctx.fillStyle = '#0a1218';
    ctx.fill();
    drawFace(ctx, x, y, size, this.dpr, said, cut);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  private drawHud() {
    const ctx = this.ctx;
    // The corners start inside of what the phone's own corners and notch take.
    const { l, t, r } = this.edge;
    const [x0, y0] = [l + 12, t + 12];
    const mid = this.w / 2;
    const touch = this.input.touchMode;
    ctx.textBaseline = 'middle';
    topShade(ctx, this.w, t + 64);

    // Top left: the level badge, health with XP under it, then what you are carrying.
    const left = x0 + 36;
    const hw = Math.min(150, this.w * 0.185);
    const maxHp = this.stats.maxHp;
    const frac = clamp(this.p.hp / maxHp, 0, 1);
    const low = frac <= 0.3;
    const blink = Math.sin(this.clock * 9) > 0;
    badge(ctx, x0 + 15, y0 + 14, 18, low && blink ? 'red' : this.xpPulse > 0 ? 'cyan' : 'steel');
    ctx.textAlign = 'center';
    if (this.levels) label(ctx, String(this.level), x0 + 15, y0 + 15, 16, '#fff', FONT, 24);
    else label(ctx, '❤', x0 + 15, y0 + 15, 14, '#fff');
    ctx.textAlign = 'left';
    bar(ctx, left, y0, hw, 11, frac, low ? (blink ? '#ff5a4a' : '#b3261e') : '#8fd64f', trailing('hp', frac, this.clock), Math.min(10, Math.round(maxHp / 25)));
    label(ctx, String(Math.ceil(Math.max(0, this.p.hp))), left + hw + 7, y0 + 6, 15, low ? '#ff6a5a' : '#fff');
    // A full XP bar is a perk pick.
    if (this.levels) bar(ctx, left - 6, y0 + 16, hw - 4, this.xpPulse > 0 ? 5 : 4, this.xp / this.xpNeed(), XP_BLUE);
    // Perks that wait for you.
    if (this.picks > 0) label(ctx, `+${this.picks}`, left + hw - 3, y0 + 19, this.xpPulse > 0 ? 15 : 13, XP_BLUE, FONT);
    let lx = left - 6;
    const ly = y0 + 31;
    if (!this.op) {
      drawLoot(ctx, 'coin', lx + 8, ly - 0.5, 0, this.coinTurn, 0);
      lx += 18 + label(ctx, String(Math.floor(this.cash)), lx + 18, ly, this.cashPulse > 0 ? 17 : 15, '#ffd23f', FONT) + 12;
    }
    lx += label(ctx, `🧠 ${this.report.brains}${this.extractable() && this.choppersPassed ? ` ×${this.haulMult()}` : ''}${this.reviveLeft ? ' 👼' : ''}`, lx, ly, this.brainsPulse > 0 ? 15 : 13, '#ff8ad8') + 12;

    // Squad, then the combo, stacked down the left edge.
    let leftY = y0 + 53;
    if (this.allies.length) {
      // Not under the perks and the shop.
      if (this.state !== 'between') this.drawSquadHud(x0, leftY);
      leftY += this.allies.length * 18;
    }
    if (this.combo >= 3) {
      const pop = 1 + Math.max(0, this.comboPop) * 1.6;
      const hot = this.combo >= 50 ? '#ff5a4a' : this.combo >= 25 ? '#ffb347' : '#ffd23f';
      ctx.textAlign = 'left';
      const cw = label(ctx, `x${this.combo}`, x0, leftY + 6, 22 * pop, hot, FONT);
      if (!this.op) label(ctx, `+${Math.min(this.combo, 100)}% 🪙`, x0 + cw + 7, leftY + 7, 12, '#e8e4d0');
      bar(ctx, x0, leftY + 21, 74, 4, this.comboT / COMBO_TIME, hot);
    }

    // Top middle: one line for the wave or the mission, the boss under it, then power-ups.
    ctx.textAlign = 'center';
    // Whatever is free between the health bar and the gun label (its size is from the last frame).
    const room = 2 * Math.min(mid - left - hw - 40, mid - r - 70 - this.plateW);
    if (this.op) {
      const wide = label(ctx, this.opHudLine(), mid, y0 + 4, 15, '#ffd23f', FONT, room);
      // A boss has a bar of its own.
      if (this.op.goal.type !== 'boss') {
        ctx.textAlign = 'left';
        bar(ctx, mid - wide / 2, y0 + 16, wide, 3, this.opS.done ? 1 : this.goalShare(this.op.goal), '#ffd23f');
        ctx.textAlign = 'center';
      }
    } else {
      const still = this.toSpawn + this.zombies.length;
      if (this.waveSeen.wave !== this.wave) this.waveSeen = { wave: this.wave, most: 1 };
      this.waveSeen.most = Math.max(this.waveSeen.most, still);
      const count = `${still} LEFT`;
      const goal = this.challenge ? (this.wave > this.challenge.wave ? '  ✓ BEATEN' : `  BEAT ${this.challenge.wave / (this.rush ? 10 : 1)}`) : '';
      const wave = this.waveTitle();
      ctx.font = `17px ${FONT}`;
      const w1 = widthOf(ctx, wave);
      ctx.font = `13px ${MONO}`;
      const w2 = widthOf(ctx, count);
      const w3 = goal ? widthOf(ctx, goal) : 0;
      ctx.textAlign = 'left';
      const all = w1 + 10 + w2 + w3;
      const x = mid - all / 2;
      label(ctx, wave, x, y0 + 4, 17, '#fff', FONT);
      label(ctx, count, x + w1 + 10, y0 + 5, 13, '#c9d1b8');
      // How far the wave is.
      bar(ctx, x, y0 + 16, all, 3, 1 - still / this.waveSeen.most, '#d9e2e6');
      if (goal) label(ctx, goal, x + w1 + 10 + w2, y0 + 5, 13, goal.includes('✓') ? '#5dff7a' : '#ffd23f');
    }
    let top = y0 + 22;
    const boss = this.zombies.find(isBoss);
    if (boss) {
      const face = 40; // room for its face
      const all = Math.min(320, room);
      const bx = mid - all / 2 + face;
      const bw = all - face;
      const kind = boss.def.kind;
      const color = BOSS_COLORS[kind] ?? '#b05bd6';
      const zero = boss.zero;
      const state = kind === 'brood' && this.countKind('egg') > 0 ? 'SHIELDED' : zero ? (zero.trans > 0 ? 'MUTATING!' : `FORM ${zero.phase}/3`) : boss.titan?.enraged ? 'ENRAGED' : boss.stage ? 'WOUNDED' : '';
      const f = boss.hp / boss.maxHp;
      ctx.textAlign = 'left';
      label(ctx, BOSS_NAMES[kind]!, bx, top + 9, 13, '#fff', FONT, state ? bw * 0.64 : bw);
      ctx.textAlign = 'right';
      if (state) label(ctx, state, bx + bw, top + 9, 12, color, MONO, bw * 0.32);
      // The marks are where it will change.
      bar(ctx, bx, top + 19, bw, 9, f, zero && zero.trans > 0 && Math.sin(this.clock * 30) > 0 ? '#fff' : color, trailing('boss', f, this.clock), STAGES[kind]!.length + 1);
      faceBadge(ctx, kind, bx - 21, top + 16, 20, color);
      top += 35;
    }
    // Power-ups: the icon in a ring that runs out. The name was on the banner when you grabbed it.
    const act = (Object.keys(this.active) as PowerKind[]).filter((k) => this.active[k] > 0);
    if (act.length) {
      ctx.textAlign = 'center';
      act.forEach((k, i) => {
        const def = POWERUPS[k];
        const x = mid + (i - (act.length - 1) / 2) * 40;
        const rest = this.active[k];
        disc(ctx, x, top + 17, 16);
        timeRing(ctx, x, top + 17, 14.5, rest / def.duration, def.color);
        // The last two seconds blink.
        if (rest > 2 || Math.sin(this.clock * 16) > -0.3) label(ctx, def.icon, x, top + 18, 14, def.color, TEXT);
      });
      top += 37;
    }
    const strip = this.state === 'playing' ? this.event?.strip() : null;
    if (strip) {
      if (strip.title !== this.stripIs) (this.stripIs = strip.title), (this.stripAt = this.clock);
      top = drawStrip(ctx, strip, mid, top, room, t + 54, this.clock - this.stripAt, this.clock);
    } else this.stripIs = '';

    // Top right: the gun. On touch it is also the swap button, so it gets a faint outline there.
    const w = this.weapons[this.wi];
    const right = this.w - r - 66;
    const canSwap = this.weapons.length > 1;
    const turning = this.wheel?.turning ? this.wheel.gun : null;
    const wName = (turning ? turning.name : `${w.def.name}${w.level > 1 ? ` Lv${w.level}` : ''}`).toUpperCase();
    ctx.font = `12px ${FONT}`;
    const nameW = Math.min(widthOf(ctx, wName), this.w * 0.2);
    const swap = touch && canSwap ? 20 : 0;
    const boxW = Math.max(118, nameW + swap) + 16;
    this.plateW = boxW;
    gunPlate(ctx, right + 8 - boxW, t + 5, boxW, 49, touch && canSwap);
    if (touch && canSwap) {
      ctx.textAlign = 'left';
      label(ctx, '⇄', right + 15 - boxW, t + 16, 15, HUD_AMBER);
    }
    drawGunSide(ctx, (turning ?? w.def).id, right - boxW + 48, t + 32, 70);
    ctx.textAlign = 'right';
    label(ctx, wName, right, t + 15, 12, '#fff', FONT, nameW);
    const mag = this.weaponMag(w);
    const barW = boxW - 16;
    if (w.loaner === 'heat') {
      // The borrowed minigun has heat instead of ammo: amber, then red and flashing near the top.
      const ht = this.drop.heat;
      const danger = ht > 0.75;
      label(ctx, danger ? 'TOO HOT!' : `HEAT ${Math.round(ht * 100)}%`, right, t + 34, 14, danger ? (Math.floor(this.clock * 6) % 2 ? '#ff6a4a' : '#fff') : '#e8e4d0');
      bar(ctx, right - barW, t + 45, barW, 4, ht, danger ? '#ff4a2a' : ht > 0.5 ? '#ff9a3a' : '#ffd23f');
    } else if (w.reloadT > 0) {
      label(ctx, 'RELOAD', right, t + 34, 15, '#ffb347');
      bar(ctx, right - barW, t + 45, barW, 4, 1 - w.reloadT / (w.def.reload * this.stats.reload), '#ffb347');
    } else if (this.active.ammo > 0) {
      label(ctx, '∞', right, t + 34, 20, '#ffd23f');
      bar(ctx, right - barW, t + 45, barW, 4, 1, '#ffd23f');
    } else {
      const few = w.ammo <= mag * 0.25;
      const rest = `/${mag}`;
      label(ctx, rest, right, t + 35, 12, '#aab29c');
      ctx.font = `12px ${MONO}`;
      label(ctx, String(w.ammo), right - widthOf(ctx, rest) - 1, t + 34, 18, few ? '#ff6a5a' : '#fff');
      bar(ctx, right - barW, t + 45, barW, 4, w.ammo / mag, few ? '#ff5a4a' : '#d9e2e6', 0, mag <= 30 ? mag : 0); // small magazines show every bullet
    }

    this.drawObjectiveArrows();
    const dark = !!this.map.powercut && this.power.out > 0;
    if (settings.meter && speed.now) {
      ctx.textAlign = 'right';
      label(ctx, `${speed.now} FPS · LOW ${speed.low || speed.now}`, this.w - r - 12, t + (dark ? 82 : 66), 12, speed.now >= 50 ? '#a8e08a' : speed.now >= 35 ? '#ffb347' : '#ff6a5a');
    }
    if (dark) {
      ctx.textAlign = 'right';
      label(ctx, `⚡ POWER OUT ${Math.ceil(this.power.out)}s`, this.w - r - 12, t + 66, 12, Math.sin(this.clock * 8) > 0 ? '#ff6a5a' : '#a8443a', FONT);
    }
    this.drawRadio();
    this.hudTop = top;

    this.drawTouchControls();
    this.drawMessages(Math.max(top, t + 54));
    ctx.textBaseline = 'alphabetic';
  }

  /** Thumb buttons, sticks, or the crosshair with a mouse. */
  private drawTouchControls() {
    const ctx = this.ctx;
    const inp = this.input;
    const latched = this.latchedCount() > 0;
    for (const b of inp.buttons) {
      if (b.hidden) continue;
      const held = inp.heldButtons.has(b.id);
      const empty = b.id === 'nade' && this.grenadeCount === 0;
      // Parasite on you: the way out flashes.
      const urge = b.id === 'dash' && latched && this.dashCd <= 0 && Math.sin(this.clock * 14) > 0;
      const mood = held ? 'held' : urge ? 'urge' : empty ? 'empty' : 'idle';
      ctx.textAlign = 'center';
      if (b.id === 'pause') {
        disc(ctx, b.x, b.y, 17, mood);
        ctx.fillStyle = '#fff';
        ctx.fillRect(b.x - 5.5, b.y - 6, 3.5, 12);
        ctx.fillRect(b.x + 2, b.y - 6, 3.5, 12);
        continue;
      }
      disc(ctx, b.x, b.y, b.r, mood);
      // Pressed in while your thumb is on it.
      const size = b.r * (held ? 1.24 : 1.36);
      if (b.id === 'deploy') {
        hudPic(ctx, this.kit[0], b.x, b.y, size);
        if (this.kit.length > 1) this.countBadge(b, String(this.kit.length), '#fff');
        if (b.key) keyCap(ctx, b.key, b.x, b.y + b.r + 1);
        continue;
      }
      const cooling = b.id === 'dash' && this.dashCd > 0;
      ctx.globalAlpha = cooling || empty ? 0.32 : 1;
      hudPic(ctx, b.id as 'dash' | 'nade', b.x, b.y - (b.key ? 0 : b.r * 0.12), size);
      ctx.globalAlpha = 1;
      if (b.key) keyCap(ctx, b.key, b.x, b.y + b.r + 1);
      else label(ctx, b.id === 'dash' ? 'DASH' : 'NADE', b.x, b.y + b.r * 0.62, 11, empty ? 'rgba(255,255,255,0.4)' : '#fff');
      if (b.id === 'nade') this.countBadge(b, String(this.grenadeCount), empty ? '#ff6a5a' : '#fff');
      if (cooling) timeRing(ctx, b.x, b.y, b.r - 1.5, 1 - this.dashCd / DASH_COOLDOWN, '#8fc0ff', 3.5);
      else if (b.id === 'dash' && this.dashCd > -0.3) {
        // Ready again: a ring runs off the button.
        const k = -this.dashCd / 0.3;
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = '#d7e9ff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + k * 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    if (inp.touchMode && this.live) {
      for (const s of [inp.move, inp.aim]) {
        if (!s) continue;
        const v = stickVec(s);
        stick(ctx, s.ox, s.oy, STICK_RADIUS, s.ox + v.x * STICK_RADIUS, s.oy + v.y * STICK_RADIUS, s === inp.aim);
      }
      if (this.coach?.guiding) this.drawGuide(this.coach);
    } else if (this.live && !inp.pad) {
      const m = inp.mouse;
      ctx.strokeStyle = this.active.rage > 0 ? '#ff5a4a' : '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 9, 0, Math.PI * 2);
      ctx.moveTo(m.x - 15, m.y);
      ctx.lineTo(m.x - 5, m.y);
      ctx.moveTo(m.x + 5, m.y);
      ctx.lineTo(m.x + 15, m.y);
      ctx.moveTo(m.x, m.y - 15);
      ctx.lineTo(m.x, m.y - 5);
      ctx.moveTo(m.x, m.y + 5);
      ctx.lineTo(m.x, m.y + 15);
      ctx.stroke();
    }
  }

  /** Where that thumb rests on the glass, clear of the buttons. */
  private thumbX(k: 'move' | 'aim') {
    const x = this.w * (k === 'move' ? 0.2 : 0.66);
    return settings.leftHanded ? this.w - x : x;
  }

  /** First run: a thumb on the glass shows how to move (and to aim, if the gun doesn't do that by itself). */
  private drawGuide(C: Coach) {
    const ctx = this.ctx;
    const y = this.h * 0.68;
    ctx.textAlign = 'center';
    for (const [k, title, sub] of [['move', 'MOVE', settings.autoFire ? 'Your gun fires by itself' : ''], ['aim', 'AIM + SHOOT', '']] as const) {
      const { shown } = C.guide[k];
      if (shown <= 0) continue;
      const x = this.thumbX(k);
      ctx.globalAlpha = shown;
      dim(ctx, x, y + STICK_RADIUS + (sub ? 25 : 17), 220, sub ? 74 : 56);
      guideStick(ctx, x, y, STICK_RADIUS, (this.clock / 2.6) % 1, x < this.w / 2 ? -1 : 1, k === 'aim');
      label(ctx, title, x, y + STICK_RADIUS + 16, 18, '#ffffff', FONT);
      if (sub) label(ctx, sub, x, y + STICK_RADIUS + 35, 14, '#ffe2a0', `700 ${TEXT}`);
    }
    ctx.globalAlpha = 1;
  }

  /** How many you have, on a small badge at the upper right of its button. */
  private countBadge(b: TouchButton, n: string, color: string) {
    const [x, y] = [b.x + b.r * 0.76, b.y - b.r * 0.72];
    badge(this.ctx, x, y, 11);
    label(this.ctx, n, x, y + 0.5, 13, color, FONT, 16);
  }

  /**
   * The one lane for big messages, between the readouts at the top and the soldier. A warning beats a
   * banner, a banner beats praise, and only one of them shows. Small news goes to the bottom edge, in a break up here.
   */
  private drawMessages(top: number) {
    const ctx = this.ctx;
    const mid = this.w / 2;
    const maxW = this.w * 0.6;
    const { banner, shout } = this;
    const showing = this.live && (shout.t > 0 || banner.t > 0);
    this.textTop = showing ? top + (shout.t > 0 && shout.warn ? 40 : banner.t > 0 && banner.sub ? 66 : 46) : this.hudTop;
    ctx.textAlign = 'center';
    if (this.live) {
      if (shout.t > 0 && shout.warn) {
        const age = 1.6 - shout.t;
        ctx.save();
        ctx.globalAlpha = Math.min(1, shout.t * 3);
        ctx.translate(mid, top + 22);
        if (age < 0.12) ctx.scale(1.25 - age * 2, 1.25 - age * 2);
        warningStrip(ctx, shout.text, 0, 0, shout.color, maxW);
        ctx.restore();
      } else if (banner.t > 0) {
        const age = 2.4 - banner.t;
        const scale = age < 0.2 ? 1.4 - age * 2 : 1;
        const size = clamp(this.h * 0.1, 30, 52);
        ctx.save();
        ctx.globalAlpha = Math.min(1, banner.t * 2);
        ctx.translate(mid, top + 8 + size / 2);
        ctx.scale(scale, scale);
        label(ctx, banner.text, 0, 0, size, banner.color, FONT, maxW);
        if (banner.sub) {
          // It says what to do, so it has to be readable on any floor.
          const y = size / 2 + 11;
          dim(ctx, 0, y, Math.min(maxW, labelWidth(ctx, banner.sub, 14, FONT)) * 1.4, 36);
          label(ctx, banner.sub, 0, y, 14, banner.subColor, FONT, maxW);
        }
        ctx.restore();
      } else if (shout.t > 0) {
        const age = 1.6 - shout.t;
        const scale = age < 0.15 ? 1.4 - age * 2.7 : 1;
        ctx.save();
        ctx.globalAlpha = Math.min(1, shout.t * 2);
        ctx.translate(mid, top + 26);
        ctx.rotate(-0.04);
        ctx.scale(scale, scale);
        label(ctx, shout.text, 0, 0, clamp(this.h * 0.08, 26, 44), shout.color, FONT, maxW);
        ctx.restore();
      }
      if (this.latchedCount() > 0) {
        const s = this.toScreen(this.p.x, this.p.y);
        label(ctx, 'DASH!', s.x, s.y + 52, 17, Math.sin(this.clock * 14) > 0 ? '#fff' : '#ff4a6a', FONT);
      }
    }
    if (this.state === 'playing' || this.state === 'between') {
      // The break between waves has its bar down there, and nothing to shout about up here.
      if (this.calm) this.news.draw(ctx, mid, this.textTop + 4, this.w * 0.6, true);
      else this.news.draw(ctx, mid, this.h - Math.max(10, this.edge.b) - 6 - this.newsUp, this.w * 0.6);
    }
  }
}
