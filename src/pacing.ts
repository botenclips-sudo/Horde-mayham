// How the horde is paced: how many zombies a wave brings, how many are after you at once, and how
// the run's economy keeps up. Tune these with `npm run playtest`, not by feel alone.

/** Zombies in a normal wave (boss and mini-boss waves bring a share of this). */
export function waveSize(wave: number) {
  if (wave <= 3) return [0, 28, 42, 56][wave];
  return Math.round(Math.min(520, 26 + 11 * wave + 7 * Math.max(0, wave - 6)));
}

/** How many should be alive at once. Spawning tops the crowd up to this, so there's always someone coming. */
export function crowdSize(wave: number) {
  return Math.min(95, 15 + 4 * wave + 2 * Math.max(0, wave - 5));
}

/** The crowd swells and thins every nine seconds or so: a surge, a moment to breathe, another surge. */
export function surge(t: number) {
  return 0.8 + 0.35 * Math.sin(t * 0.7);
}

/** Share of a wave's crowd that boss fights keep, so the boss stays the star. */
export const BOSS_CROWD = 0.5;
export const MINI_CROWD = 0.75;

/**
 * From here on it compounds. Builds come together around the first boss, and since every perk works with every gun they
 * would outrun the horde for good: this way everyone meets the wave that is too much for them.
 */
const LAST_STAND = 12;
const late = (wave: number, by: number) => by ** Math.max(0, wave - LAST_STAND);
/** Walkers and runners are fodder: they toughen up slower than everything else, so a crowd melts. */
export const hpScale = (wave: number) => (1 + 0.16 * (wave - 1) + 0.008 * (wave - 1) ** 2) * late(wave, 1.09);
export const fodderHp = (wave: number) => (1 + 0.1 * (wave - 1) + 0.0055 * (wave - 1) ** 2) * late(wave, 1.09);
/** How hard they hit. Steeper once your build has come together, or the waves past the first boss are a stroll. */
export const dmgScale = (wave: number) => (1 + 0.07 * (wave - 1) + 0.075 * Math.max(0, wave - 10)) * late(wave, 1.055);

/** Share of the old special-zombie odds: with far more bodies per wave, the same number of specials stand out in a crowd of fodder. */
export const SPECIAL_SHARE = 0.48;

/** Bigger crowds pay less per head, so a wave still earns about what it should. */
export const KILL_CASH = 0.45;
/** What a surprise in the middle of a wave pays around. Worth a detour, but the kills stay your income: a wave earns about 110 at first. */
export const eventPurse = (wave: number) => 24 + 10 * wave;
/** Account XP per kill. */
export const KILL_XP = 0.5;
/** Kills per brain dropped. */
export const KILLS_PER_BRAIN = 22;
/** XP for the next run level: the first comes in seconds, then a bit more than one a wave. */
export const xpForLevel = (level: number) => (level === 0 ? 12 : 30 + 11 * level);

/**
 * Share of your health that a level gives back on the spot. The perk itself comes later, after the wave: this keeps a
 * level worth something in the fight, and makes up for the perks you have to do without until then. Without it and with
 * the later shop, 15 of 48 first runs ended by wave 6 instead of 5; with both as they are now it is 6 to 8, and whole runs
 * get as far as before (mean wave 13.7 and 18.3 in the first and second run, it was 12.3 and 18.3).
 */
export const LEVEL_HEAL = 0.15;

/** Chance a normal kill drops a medkit or a power-up: rarer per kill than before, because there are far more kills. */
export const HEALTH_DROP = 0.012;
/** On a mission, which has no shop and no break to patch you up. */
export const MISSION_HEALTH = 0.02;
export const POWER_DROP = 0.013;
/** Seconds of kill healing (Vampire) that can be saved up, so one big blast can't refill the whole bar. */
export const LIFESTEAL_BANK = 6;

/**
 * Seconds of fighting between two screens that come up by themselves (perks, shop, chopper). They only come between
 * waves, never in a fight: level-ups are saved until then and picked in one go. On a mission, which has no waves, they
 * wait this long too. Before this rule a screen came every 18 seconds, one in four within 10 seconds of the last.
 */
export const STOP_GAP = 45;
/** The first stop of a mission comes sooner: some are won in under a minute, and what you earned there should count. */
export const MISSION_STOP = 25;
/** On a mission a stop waits for a moment with few of them around, but not longer than this many seconds more. */
export const STOP_PATIENCE = 12;

/** The shop opens by itself after this wave and after every 5th. This early, because most first runs used to end before anyone held a second gun (with 3, 6 of 48 first runs ended in the first three waves instead of 1 or 2). */
export const FIRST_SHOP = 2;

/** Your first three Endless runs go easier on you: this share of the damage gets through. */
export const ROOKIE = [0.6, 0.75, 0.9];

/** Different perks one build can hold. Once full, level-ups deepen what you have, so no two builds end up the same. */
export const PERK_SLOTS = 8;

/**
 * The first full boss is a lesson, not a wall: this share of its health and of its damage. The ones who throw things
 * at you are let off more, so that every map has a first boss that is about as hard.
 */
export const FIRST_BOSS = {
  wave: 10,
  // prettier-ignore
  ease: { boss: [0.65, 0.7], brood: [0.6, 0.6], juggernaut: [0.6, 0.5], reaper: [0.65, 0.55], sludge: [0.65, 0.7], titan: [0.55, 0.5], zero: [0.45, 0.45] } as Record<string, [hp: number, damage: number]>,
};

/** While a boss is up, fodder keeps trickling in to this many, so the fight never empties out into a slow duel. */
export const bossAdds = (wave: number) => Math.min(30, 7 + 0.65 * wave);

/** Seconds in a poison pool before it starts to burn: walking through one is free, standing in it is not. It never kills by itself. */
export const POOL_GRACE = 0.4;
