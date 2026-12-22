// How the horde is paced: how many zombies a wave brings, how many are after you at once, and how
// the run's economy keeps up. Tune these with `npm run playtest`, not by feel alone.

/** Zombies in a normal wave (boss and mini-boss waves bring a share of this). */
export function waveSize(wave: number) {
  if (wave <= 3) return [0, 28, 40, 52][wave];
  return Math.round(Math.min(420, 26 + 10 * wave + 5 * Math.max(0, wave - 6)));
}

/** How many should be alive at once. Spawning tops the crowd up to this, so there's always someone coming. */
export function crowdSize(wave: number) {
  return Math.min(92, 15 + 4 * wave);
}

/** The crowd swells and thins every nine seconds or so: a surge, a moment to breathe, another surge. */
export function surge(t: number) {
  return 0.8 + 0.35 * Math.sin(t * 0.7);
}

/** Share of a wave's crowd that boss fights keep, so the boss stays the star. */
export const BOSS_CROWD = 0.5;
export const MINI_CROWD = 0.75;

/** Walkers and runners are fodder: they toughen up slower than everything else, so a crowd melts. */
export const hpScale = (wave: number) => 1 + 0.16 * (wave - 1) + 0.006 * (wave - 1) ** 2;
export const fodderHp = (wave: number) => 1 + 0.1 * (wave - 1) + 0.004 * (wave - 1) ** 2;

/** Share of the old special-zombie odds: with far more bodies per wave, the same number of specials stand out in a crowd of fodder. */
export const SPECIAL_SHARE = 0.55;

/** Bigger crowds pay less per head, so a wave still earns about what it should. */
export const KILL_CASH = 0.5;
/** Account XP per kill. */
export const KILL_XP = 0.55;
/** Kills per brain dropped. */
export const KILLS_PER_BRAIN = 20;
/** XP for the next run level: the first comes in seconds, then a bit more than one a wave. */
export const xpForLevel = (level: number) => (level === 0 ? 12 : 28 + 10 * level);

/** Chance a normal kill drops a medkit or a power-up: rarer per kill than before, because there are far more kills. */
export const HEALTH_DROP = 0.013;
export const POWER_DROP = 0.014;
/** Seconds of kill healing (Vampire) that can be saved up, so one big blast can't refill the whole bar. */
export const LIFESTEAL_BANK = 6;

/** Different perks one build can hold. Once full, level-ups deepen what you have, so no two builds end up the same. */
export const PERK_SLOTS = 8;

/** While a boss is up, fodder keeps trickling in to this many, so the fight never empties out into a slow duel. */
export const bossAdds = (wave: number) => Math.min(26, 7 + 0.6 * wave);
