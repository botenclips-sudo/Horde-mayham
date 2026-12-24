/**
 * Boss Rush: the bosses back to back. You draft a build and shop with a purse before the first one, and do
 * both again after every kill. Its waves are numbered 10, 20, 30 (records and challenge codes use those),
 * but it gets harder at its own pace. Tune it with `MODE=bossrush npm run playtest`.
 */
import { BOSS_ORDER, type ZombieKind } from './data';

/** Perks you pick before the first boss, and after each one. */
export const DRAFT = 5;
export const SPOILS = 3;
/** Coins to spend before the first. */
export const PURSE = 1500;
/** One round: every boss once. */
export const ROUND = BOSS_ORDER.length;
/** The order they come in. A map with a boss of its own opens with that one. */
export const bossesOn = (home?: ZombieKind) => (home ? [home, ...BOSS_ORDER.filter((k) => k !== home)] : BOSS_ORDER);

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

/** How many bosses a best wave stands for: whoever is on the field at the end is still standing. */
export const beaten = (best: number, all: boolean) => (all ? ROUND : Math.min(ROUND, Math.max(0, best / 10 - 1)));

/** What a wave is called: "wave 12", or "boss 2" in a Boss Rush. */
export const waveName = (mode: string, wave: number) => (mode === 'bossrush' ? `boss ${Math.round(wave / 10)}` : `wave ${wave}`);
/** The same at the start of a line. */
export const WaveName = (mode: string, wave: number) => waveName(mode, wave).replace(/^./, (c) => c.toUpperCase());

/** The wave after this one: Boss Rush goes straight from boss to boss. */
export const waveAfter = (mode: string, wave: number) => (mode === 'bossrush' ? (Math.floor(wave / 10) + 1) * 10 : wave + 1);
