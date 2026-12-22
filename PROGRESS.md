# Progress log: make Horde Mayhem the best in its genre on mobile

Read this first in every session and update it after every cycle. Brief: one improvement at a time, lowest score first,
measure, judge harshly, revert what isn't clearly better. Stop at 8+ everywhere or after 3 cycles without a real gain.

- Branch: `claude/project-thread-3kkwu2`, based on the live branch at 6430c23. **Never merged or deployed from here.**
- Off limits: payments, ads, accounts, save format (see "For Tomer" at the end).
- Another thread owns the visual brief (HUD, guns, hits, camera, bosses, maps, sound). Message it before touching those.

## How things are measured

- `npm run playtest` (tests/playtest.mjs): a human-like bot plays whole runs from a fresh save through the real menus on a
  740x360 phone screen. It only sees what is on screen, reacts 0.17-0.42 s late, misses some warnings, wobbles, picks perks
  and shops like a person, and spends brains between runs. `CAREERS=8 RUNS=4 SKILL=novice|average|good`, `SHOTS=dir`.
- `npm run audit`: map/boss screenshots and frame time with 100 zombies (no GPU here: only compare before/after).
- `npm test`: the regression suite.
- What this can't measure: fun, sound quality by ear, thumb comfort, real phone frame rate. Scores that lean on those are capped at 7.

## Scores

| Area | Baseline | Evidence for the baseline |
|---|---|---|
| First 3 minutes | 6 | One tap to play, chopper drop, first perk at 8 s. But 10 of wave 1's 16 seconds have nobody on screen and the tip box sits over the fight |
| Core fun | 4 | It's a horde game without a horde: 1-3 zombies on screen on average in waves 1-5, 4-8 by wave 25 |
| Controls | 6 | Auto-fire works and two buttons is right, but it shoots things you can't see: 40% of wave 1 kills and 35-43% of late kills happen off screen |
| Visuals | 6 | Readability pass landed. Floor clutter, plain maps. Owned by the visual thread |
| Sound | 6 | Rebuilt engine passes its loudness/clipping test. Nobody has judged it by ear |
| Clarity | 5 | Shop opens on armor and sandbags with every gun hidden under the NEXT WAVE button; tips stay up for whole waves |
| Difficulty | 3 | Upside down: deaths cluster in waves 5-10, then an average player almost can't die from wave 13 to 25+ (lowest health 80-90%) |
| Progression | 6 | Clear NEXT goal, guns and training every run or two. Runs 2-4 hit the wave 30 test cap, so nothing is left to climb |
| Reasons to return | 5 | Missions, daily, badges exist. The extraction gamble is hollow because staying is never risky |
| Performance | 6 | About 46 ms a frame with 100 zombies in software rendering (21 ms on Low). No phone measurement |

### Baseline numbers (average player, 8 fresh saves x 4 runs)

| | |
|---|---|
| Median wave, run 1 / 2 / 3 / 4 | 10 / 31 / 31 / 31 (31 = test cap) |
| Run length | 6 / 12 / 19 / 17 min |
| Seconds with nobody on screen | 27-37% |
| Zombies on screen, average (peak), waves 1 / 5 / 10 / 20 / 29 | 1.0 (8) / 1.9 (7) / 3.3 (12) / 3.3 (17) / 9.8 (36) |
| Kills off screen, waves 1 / 10 / 20 | 40% / 20% / 39% |
| Deaths by wave | 6-13: 11 of 32 runs. 14-30: 3 of 32 runs |

Screens: /mnt/project-files/best-in-genre/00-baseline/

## Research

- Survivors-likes put the crowd on the player: Vampire Survivors "wildly escalates the assaults" late so your power has targets
  ([PC Gamer](https://www.pcgamer.com/great-moments-in-pc-gaming-reaching-the-dps-singularity-in-vampire-survivors)).
- Difficulty climbs right after each power gain, with a reward about every 23 seconds; small frequent gains beat rare big ones
  ([Secret Sauce of Vampire Survivors](https://jboger.substack.com/p/the-secret-sauce-of-vampire-survivors)).
- Brotato waves run 20 s at the start to 60 s by wave 9, 17.5 minutes for a whole 20-wave run
  ([Brotato wiki](https://brotato.wiki.spellsandguns.com/Waves)).
- Survivor.io builds hordes toward a boss every 5 minutes, one-finger control, auto-aim, zoomed-out view. A too-early power spike is
  called out as its flaw: players hit the wall in a week or two ([Naavik](https://naavik.co/deep-dives/survivorio-archeros-footsteps/)).
- Habby opens only the core loop first and unlocks features over days ([mobilegamer.biz](https://mobilegamer.biz/the-design-secrets-powering-habbys-hit-machine/)).
- SAS 4 (4.7 stars, 22K ratings) is loved for shooting and loot, criticised for slow late progression, loot luck and late guns that
  are only stronger copies ([App Store](https://apps.apple.com/app/id899159669)). Zombie Waves reviews: pay pressure, slow upgrades,
  wanting better visibility ([AppGamer](https://www.appgamer.com/zombie-waves/reviews/)).
- Top-quartile mobile sessions average about 5 minutes ([GameAnalytics 2026 summary](https://gamedevreports.substack.com/p/gameanalytics-mobile-and-pc-game)),
  so a 20 minute run you can't lose is a bad fit.

## Backlog

1. Horde density: bring the crowd on screen, cut dead air (core fun, first minutes)
2. Difficulty curve: soften 5-8, make 12+ dangerous; the extraction choice has to hurt
3. Auto-fire only at what you can see (controls)
4. Shop: guns first, readable at phone height (clarity)
5. Waves that rarely never end (seen twice in about 100 runs: 5,461 s and roughly 6 min)
6. Tutorial box covers the fight for whole waves (first minutes, clarity)
7. Cash piles up unspent ($12,000 by wave 17)

## Cycles

(newest first)
