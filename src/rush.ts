/**
 * Boss Rush: the bosses back to back. You draft a build and shop with a purse before the first one, and do
 * both again after every kill. Its waves are numbered 10, 20, 30 (records and challenge codes use those),
 * but it gets harder at its own pace. Tune it with `MODE=bossrush npm run playtest`.
 */
import { BOSS_ORDER } from './data';

/** Perks you pick before the first boss, and after each one. */
export const DRAFT = 5;
export const SPOILS = 3;
/** Coins to spend before the first. */
export const PURSE = 1500;
/** One round: every boss once. */
export const ROUND = BOSS_ORDER.length;

/**
 * How hard a fight is, as the wave of a normal run it compares to. It starts low, because you come in with five
 * perks and one gun, and climbs faster later, because a build that got this far snowballs.
 */
export function rushGrade(wave: number) {
  const beaten = Math.max(0, wave / 10 - 1);
  return 4 + 1.5 * beaten + 0.5 * beaten ** 2;
}
/** The share of the damage that gets through. */
export const RUSH_HURT = 0.65;

/** "Boss 2 of 7", and which round when it is not the first. */
export function rushStep(wave: number) {
  const n = Math.max(0, wave / 10 - 1);
  const round = Math.floor(n / ROUND);
  return { round: round + 1, no: (n % ROUND) + 1, of: ROUND };
}
