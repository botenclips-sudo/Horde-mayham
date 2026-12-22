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

1. Boss waves are the thinnest on screen (2 to 5 zombies): the boss has to fill that gap, or the crowd has to grow with it
2. First-run deaths at waves 6 to 10: check that they read as fair, not cheap (poison and rollers lead the killers)
3. Dead air is still 20 to 25%, most of it at the start and end of a wave
4. Mission goals are easy now that runs have twice the kills (Kill 500 is one run)
5. Mode cards cut their descriptions off after two lines

## Cycles

(newest first)

### Cycle 5: a ladder to climb, and a horde that can kill you (reasons to return 5, difficulty 3)
- Options: danger levels, day streak, start at a later wave, weekly goal, better "so close" lines on the end screen.
- Picked danger levels (Brotato and Slay the Spire keep winners playing this way): five rungs, each adds a twist and 20% brains,
  beat wave 10 to open the next. No save format change: the level rides on the run's mutators.
- Measuring it showed that runs past wave 14 never ended. Every run that got to wave 30 had Vampire (14 of 14), no run without it
  passed wave 12: it healed per kill with no limit. It now heals at a rate per second; medkit and power-up drops are rarer per kill.
- Result, average player, 40 runs: median wave by run 10/18/12/21/36 -> 9/12/10/13/17, runs that hit the wave 35 test cap 12 -> 4 of 40,
  run length 6-20 min -> 5-14 min, deaths now spread from wave 5 to 25.
- `npm run test:danger` added.

### Cycle 4: tips that help instead of cover (first 3 minutes 6, clarity 5)
- Options: time limits on the old box, smaller box, contextual tips, a separate tutorial level, no tips.
- Picked contextual tips (src/coach.ts): each waits for its moment, points at the real button, leaves after 5 seconds.
- Result: the old box covered the middle of the screen for up to 3 waves; the new one shows 4 short lines in total.

### Cycle 3: fair deaths (clarity 5, difficulty 3)
- Options: weaker poison, poison feedback, killer and tip on the end screen, brief invulnerability after a hit, louder hit effects.
- Picked feedback plus killer and tip. Poison was the top killer and made no sound and no number.
- PLAY AGAIN and Upgrades moved to the top bar: they covered the rewards.

### Cycle 2: the shop (clarity 5)
- Options: guns first in the same grid, tabs, three columns, a "best buy" row, smaller cards.
- Picked three columns (upgrade, new guns, supplies) with NEXT WAVE in the top bar.
- Result: guns on the first screen at 740x360 went from 0 to 3, upgrades from 0 to all.

### Cycle 1: an actual horde (core fun 4, first 3 minutes 6)
- Options: more zombies per wave, zoom out, spawn just off screen, faster zombies, smaller maps.
- Picked spawning just off screen up to a target crowd (src/pacing.ts), with more and weaker fodder. Shots end at the screen edge.
- Result: zombies on screen (average) wave 1 1.0 -> 3.1, wave 3 6.8, wave 10 3.3 -> 4.9, wave 24 about 5 -> 11.
  Nobody on screen 27-37% -> 20-24% of the time. Kills off screen in wave 1 40% -> 6%. Waves that never end: none in 200 runs.
- Failed on the way: raising wave size alone left the crowd dying at the screen edge; paying full cash per kill flooded the shop.

## For Tomer (not touched, needs you)

- Payments and ads are still test adapters: real packs and ads need your accounts.
- Leaderboard: the SQL has to be re-run in Supabase before scores post.
- Analytics is built but off until the GameAnalytics keys are added.
- Danger levels are remembered per device, outside the save code. Moving them into the save is a one-line format change: your call.
- Only a real phone can tell: frame rate with 60+ zombies, thumb comfort, vibration, sound by ear, co-op over the internet.
