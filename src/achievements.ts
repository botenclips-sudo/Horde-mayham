// Badges: one-off achievements with silly names. Each pays brains once and shows on the share card.

import type { RunReport } from './meta';

export interface BadgeCtx {
  r: RunReport;
  mode: string;
  totals: { runs: number; kills: number; bosses: number };
  challengeBeaten: boolean;
}

export interface BadgeDef {
  id: string;
  icon: string;
  name: string;
  desc: string;
  reward: number;
  check: (c: BadgeCtx) => boolean;
  /** Badges that count something: how many it takes, and how many this run (or career) has. */
  goal?: number;
  of?: (c: BadgeCtx) => number;
}

const count = (goal: number, of: (c: BadgeCtx) => number) => ({ goal, of, check: (c: BadgeCtx) => of(c) >= goal });

/** No other gun of your own. The minigun from the chopper is lent to everybody. */
const onlyGun = (r: RunReport, id: string) => Object.entries(r.killsByWeapon).reduce((n, [k, v]) => n + (k === id ? 0 : v), 0) <= (r.loanKills ?? 0);

/** Boss Rush numbers its bosses in tens: its third boss is no "wave 30" for a badge or a mission. */
export const inWaves = (r: RunReport, mode: string): RunReport => (mode === 'bossrush' ? { ...r, wave: 0 } : r);

export const BADGES: BadgeDef[] = [
  { id: 'first', icon: '🩸', name: 'First Blood', desc: 'Kill your first zombie', reward: 10, ...count(1, (c) => c.r.kills) },
  { id: 'w5', icon: '🐣', name: 'Warm-Up Lap', desc: 'Reach wave 5', reward: 15, ...count(5, (c) => c.r.wave) },
  { id: 'w10', icon: '🔟', name: 'Double Digits', desc: 'Reach wave 10', reward: 30, ...count(10, (c) => c.r.wave) },
  { id: 'w20', icon: '🥈', name: 'Twenty Questions', desc: 'Reach wave 20', reward: 60, ...count(20, (c) => c.r.wave) },
  // Their ids are from when a strong build could go on forever.
  { id: 'w30', icon: '🥇', name: 'Quarter Century', desc: 'Reach wave 25', reward: 100, ...count(25, (c) => c.r.wave) },
  { id: 'w50', icon: '👑', name: 'Dirty Thirty', desc: 'Reach wave 30', reward: 200, ...count(30, (c) => c.r.wave) },
  { id: 'fast10', icon: '⏱️', name: 'Speedrunner', desc: 'Reach wave 10 in under 5 minutes', reward: 60, check: (c) => c.r.wave >= 10 && c.r.time < 300 },
  { id: 'boss', icon: '🎯', name: 'Big Game Hunter', desc: 'Kill a boss', reward: 30, ...count(1, (c) => c.r.bosses) },
  { id: 'boss3', icon: '🍖', name: 'Boss Buffet', desc: 'Kill 3 bosses in one run', reward: 80, ...count(3, (c) => c.r.bosses) },
  { id: 'c50', icon: '⛓️', name: 'Chain Reaction', desc: 'Chain a x50 combo', reward: 30, ...count(50, (c) => c.r.bestCombo) },
  { id: 'c100', icon: '💯', name: 'Combo Breaker? Never', desc: 'Chain a x100 combo', reward: 60, ...count(100, (c) => c.r.bestCombo) },
  { id: 'c250', icon: '🥩', name: 'Meat Grinder', desc: 'Chain a x250 combo', reward: 120, ...count(250, (c) => c.r.bestCombo) },
  { id: 'm10', icon: '🎳', name: 'Ten Pin Bowling', desc: 'Kill 10 zombies at once', reward: 40, ...count(10, (c) => c.r.bestBurst) },
  { id: 'm25', icon: '🌪️', name: 'Weapon of Mass Digestion', desc: 'Kill 25 zombies at once', reward: 100, ...count(25, (c) => c.r.bestBurst) },
  { id: 'train', icon: '🚆', name: 'Mind the Gap', desc: 'Let trains flatten 10 zombies in one run', reward: 40, ...count(10, (c) => c.r.trainKills) },
  { id: 'barrel', icon: '🛢️', name: 'Barrel of Laughs', desc: 'Kill 15 zombies with barrels and pumps in one run', reward: 40, ...count(15, (c) => c.r.barrelKills) },
  { id: 'nade', icon: '🍍', name: 'Pineapple Express', desc: 'Kill 50 zombies with grenades in one run', reward: 50, ...count(50, (c) => c.r.grenadeKills) },
  { id: 'flawless', icon: '🕊️', name: 'Untouchable', desc: 'Clear 5 waves without a scratch in one run', reward: 50, ...count(5, (c) => c.r.flawlessWaves) },
  { id: 'revive', icon: '🧟', name: 'Not Today', desc: 'Get back up with Second Wind', reward: 20, ...count(1, (c) => c.r.revives) },
  { id: 'pistol', icon: '🔫', name: 'Pea Shooter Pro', desc: 'Reach wave 15 with only the pistol. Loans are fine', reward: 80, check: (c) => c.r.wave >= 15 && onlyGun(c.r, 'pistol') },
  { id: 'elite', icon: '💀', name: 'Elite Beat Down', desc: 'Kill 10 elite zombies in one run', reward: 40, ...count(10, (c) => c.r.elites) },
  { id: 'necro', icon: '✝️', name: 'Exorcist', desc: 'Kill 5 necromancers in one run', reward: 40, ...count(5, (c) => c.r.killsByKind.necro ?? 0) },
  { id: 'reaper', icon: '⚰️', name: "Don't Fear the Reaper", desc: 'Kill The Reaper', reward: 80, ...count(1, (c) => c.r.killsByKind.reaper ?? 0) },
  { id: 'bomber', icon: '🧨', name: 'Defused', desc: 'Kill 12 bombers in one run', reward: 40, ...count(12, (c) => c.r.killsByKind.bomber ?? 0) },
  { id: 'wraith', icon: '👻', name: 'Ghostbuster', desc: 'Kill 10 wraiths in one run', reward: 40, ...count(10, (c) => c.r.killsByKind.wraith ?? 0) },
  { id: 'sludge', icon: '🤢', name: 'King of the Hill', desc: 'Kill The Sludge King', reward: 80, ...count(1, (c) => c.r.killsByKind.sludge ?? 0) },
  { id: 'medic', icon: '🩺', name: 'Malpractice', desc: 'Kill 8 medics in one run', reward: 40, ...count(8, (c) => c.r.killsByKind.medic ?? 0) },
  { id: 'webber', icon: '🕸️', name: 'Spider Squasher', desc: 'Kill 15 webbers in one run', reward: 40, ...count(15, (c) => c.r.killsByKind.webber ?? 0) },
  { id: 'titan', icon: '🧊', name: 'Ice Breaker', desc: 'Kill The Frost Titan', reward: 80, ...count(1, (c) => c.r.killsByKind.titan ?? 0) },
  { id: 'mimic', icon: '📦', name: 'Trust Issues', desc: 'Kill 4 mimics in one run', reward: 40, ...count(4, (c) => c.r.killsByKind.mimic ?? 0) },
  { id: 'roller', icon: '🎳', name: 'Strike!', desc: 'Kill 12 rollers in one run', reward: 40, ...count(12, (c) => c.r.killsByKind.roller ?? 0) },
  { id: 'pin', icon: '📌', name: 'Pinned', desc: 'Kill 10 zombies by slamming them into walls', reward: 40, ...count(10, (c) => c.r.pinKills ?? 0) },
  { id: 'vent', icon: '♨️', name: 'Steam Cleaned', desc: 'Let steam vents kill 15 zombies in one run', reward: 40, ...count(15, (c) => c.r.ventKills ?? 0) },
  { id: 'hard15', icon: '🦾', name: 'Iron Stomach', desc: 'Reach wave 15 in Hardcore', reward: 100, check: (c) => c.mode === 'hardcore' && c.r.wave >= 15 },
  { id: 'rush7', icon: '👑', name: 'Seven Down', desc: 'Beat all seven bosses in one Boss Rush', reward: 150, check: (c) => c.mode === 'bossrush' && c.r.bosses >= 7 },
  { id: 'rush5', icon: '🚨', name: 'Boss Rush Hour', desc: 'Kill 5 bosses in one Boss Rush', reward: 80, check: (c) => c.mode === 'bossrush' && c.r.bosses >= 5 },
  { id: 'daily', icon: '📅', name: 'Daily Grind', desc: 'Play a Daily Run', reward: 15, check: (c) => c.mode === 'daily' && c.r.wave >= 1 },
  { id: 'challenge', icon: '⚔️', name: 'Called Out', desc: "Beat a friend's challenge", reward: 50, check: (c) => c.challengeBeaten },
  { id: 'squad', icon: '👥', name: 'Squad Goals', desc: 'Reach wave 10 in online co-op', reward: 40, check: (c) => c.r.coop && c.r.wave >= 10 },
  { id: 'revive3', icon: '🚑', name: 'No Zombie Left Behind', desc: 'Revive 3 teammates in one co-op run', reward: 40, ...count(3, (c) => c.r.teamRevives) },
  { id: 'zero', icon: '🧬', name: 'Cure Found', desc: 'Kill Patient Zero', reward: 100, ...count(1, (c) => c.r.killsByKind.zero ?? 0) },
  { id: 'laser', icon: '🔴', name: 'Grid Lock', desc: 'Kill 15 zombies with lab lasers in one run', reward: 40, ...count(15, (c) => c.r.laserKills ?? 0) },
  { id: 'turned', icon: '🌀', name: 'Mind Over Matter', desc: 'Turn 20 zombies with the Mind Ray in one run', reward: 45, ...count(20, (c) => c.r.turned ?? 0) },
  { id: 'shaken', icon: '🪳', name: 'Get It Off!', desc: 'Shake off 10 parasites with a dash in one run', reward: 35, ...count(10, (c) => c.r.shaken ?? 0) },
  { id: 'blobs', icon: '🫧', name: 'Cell Division', desc: 'Pop 40 Mitosis blobs in one run', reward: 40, ...count(40, (c) => c.r.killsByKind.blob ?? 0) },
  { id: 'runs25', icon: '🔁', name: 'Glutton for Punishment', desc: 'Play 25 runs', reward: 50, ...count(25, (c) => c.totals.runs) },
  { id: 'k10k', icon: '🧮', name: 'Zombie Accountant', desc: 'Kill 10,000 zombies in total', reward: 150, ...count(10000, (c) => c.totals.kills) },
];

export const badgeById = (id: string) => BADGES.find((b) => b.id === id);

/** Badges still to earn that this run got somewhere on, closest first. */
export function badgesInReach(have: string[], c: BadgeCtx) {
  return BADGES.filter((b) => b.goal && b.goal > 1 && !have.includes(b.id))
    .map((def) => ({ def, n: def.of!(c), frac: def.of!(c) / def.goal! }))
    .filter((x) => x.n > 0 && x.frac < 1)
    .sort((a, b) => b.frac - a.frac);
}
