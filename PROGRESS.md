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

Re-scored after cycle 20 from a fresh-save replay (40 average runs, 24 novice runs, 5 filmed runs). Anything only a person can
judge is capped at 7. **Nothing is at 8 yet, so the "all 8+" goal is not met.**

| Area | Start | Now | Evidence for the new score, and what holds it back |
|---|---|---|---|
| First 3 minutes | 6 | 7 | Wave 1 has nobody on screen for 4 s instead of 10. Four short tips replace a box over the fight. Not watched with a new player |
| Core fun | 4 | 7 | About 2 to 3 times the zombies on screen in waves 1 to 12. A bot can't tell if it's fun |
| Controls | 6 | 7 | Kills off screen in wave 1: 40% to 3%. Thumb comfort untested |
| Visuals | 6 | 6 | Not touched here: the visual thread owns it |
| Sound | 6 | 6 | Only a poison hiss added. Nobody has judged it by ear |
| Clarity | 5 | 7 | Guns and upgrades on the shop's first screen, killer and tip on the end screen. The HUD itself was cleaned up by PR #39, not here |
| Difficulty | 3 | 7 | Deaths spread over waves 2 to 34 instead of an unkillable player. Wave 10 still kills 23% of the runs that reach it (30% before cycle 14). Your own launcher no longer hurts you |
| Progression | 6 | 7 | 8-perk builds that differ, missions sized to the horde and never used up (runs with none left: 21 of 40 to 0). No proof over weeks of play |
| Reasons to return | 5 | 6 | Danger levels 1 to 5 give a ladder, today's run is on the title screen, the end screen shows the 3 closest goals, badges show progress. No player data, no weekly event, leaderboard broken until the SQL is re-run |
| Performance | 6 | 6 | 100 zombies: 46 to 39 ms a frame in software rendering, but 2 to 3 times more zombies. Auto now lowers the resolution when a phone lags. Needs a real phone |

PR #39 (clean-screen HUD) went live during the loop and is merged into this branch. All 13 suites pass on the merge, but the 58-run
replay above was done just before it.

### What it costs

Returning players feel the change most. Average player, median wave by run: 10/31/31/31 (31 was the test cap) -> 7/10/14/12/16.
A typical run went from 15 to 7 minutes, and brains per run from about 890 to 640. First runs are harder too (10 -> 7).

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

1. Explosions are the biggest damage source in waves 7 to 10 (about a quarter), mostly single blasts: check they read clearly
2. Reasons to return: weekly event or working leaderboard (needs the SQL re-run)
3. End of a wave still has 6% empty time while the last few zombies walk in
4. Boss waves are thinner than normal waves (about 4 on screen in wave 5, 7 in wave 10)

## Cycles

(newest first; the options weighed in cycles 6 to 11 were not written down at the time)

### Cycle 20: fresh-save replay and re-score
- Played: one filmed career of 5 runs (waves 5, 5, 10, 11, 15), 8 average careers x 5 runs, 8 novice careers x 3 runs. No page errors.
- The end screens offered real near misses in the filmed runs: barrels 14 of 15, 21 of 25 zombies at once, 4 of 5 flawless waves.
- Something affordable on 98% of average and 96% of novice end screens; a goal at least 70% done on 65% and 63%.
- Harsh look at my own work: the tiles cut off the word that mattered ("Clear 5 waves without a s..."). They now wrap, and a test tries every mission and badge text at 640x320.
- Seen but not mine: from wave 12 on, big blasts, rings and "MASSACRE" text pile up over the player. The visuals thread owns that.
- **No score moved.** What is left at 6 and 7 can't be proven without real players or a real phone.

### Cycle 19: missions that don't run out (reasons to return, progression)
- Found with the bot: 21 of 40 runs started with all three daily missions already done, usually from the third run on. The bigger horde clears them faster.
- Options: bigger goals, a new set once a set is cleared, hourly refresh, one endless bounty, chained tiers.
- Picked a new set once a set is cleared. Bigger goals would only move the hole and punish weaker players.
- Later sets pay brains only: diamonds are a paid currency, so what a day pays in diamonds stays as it was. The set number lives in its own key ('horde-mission-set'), the save format is unchanged. Clearing the browser's storage key by hand could earn a set of diamonds twice.
- Result: runs that start with nothing to work on 21 of 40 -> 0 of 40 (8 fresh saves x 5 runs each time). Brains per run were higher in the second batch (650 against 436), but those runs also got further by luck and only 2 extra sets were cleared, so that is not from this change.

### Cycle 18: badges you can see coming (reasons to return)
- Judged: 46 badges as identical padlocks in a fixed order, no progress anywhere. Being one kill short of one was never mentioned.
- Options: progress bars closest first, near misses on the end screen, badge of the day, badge tiers, a claim button per badge.
- Picked the first two together (same data). 39 of 46 badges count something, so they now say how far the last run, best wave or career got. The end screen offers one badge at most, and only from 60% of the way.
- Nothing new is saved: "Last run" numbers are gone after a reload, best wave and career totals stay.
- Proof: 20,000 random run reports give exactly the same badges before and after (0 mismatches). tests/progress.mjs covers the near miss, the order and small screens.

### Cycle 17: your own launcher can't hurt you (difficulty)
- Found with the bot: in the 6 of 40 runs that ended holding a Grenade Launcher or Cluster Bomb, 26% of all damage taken came from the player's own blasts (up to 733 in one run). Auto-fire chooses when those guns shoot, so it was not the player's mistake. Rocket guns never hurt the shooter, so it was also inconsistent.
- Options: no self damage from guns, half damage, auto-fire holds launchers at close range, a minimum arming distance, a warning tip.
- Picked no self damage from guns. Holding fire at close range would leave the player defenceless exactly when surrounded. A grenade you throw yourself still costs 18.
- Proof: tests/danger.mjs, own blast at your feet: launcher 8 -> 0, cluster 8 -> 0, thrown 18 -> 18. Effect on how far runs get: not measured, too few runs use these guns.

### Cycle 16: the end screen leads with what is almost yours (reasons to return)
- Judged as a new player: with a mission at 942 of 1,000 the end screen never said so, and the one "Next" line was below the fold.
- Research: Vampire Survivors keeps its unlock list in the open as a checklist ([Loop and Ledger](https://loopandledger.beehiiv.com/p/the-overlooked-but-humble-magic-sauce-of-vampire-survivors)); every run should visibly add lasting progress ([Bugnet](https://bugnet.io/blog/how-to-design-a-roguelite-meta-progression)).
- Options: closest goals on the end screen, weekly event, progress bars on badges, daily streak, previews of locked perks.
- Picked the closest goals: up to 3 tiles (something affordable first, then missions, level, next gun, best wave), each opening the right HQ tab. The old "Next" line and a repeated cash line were removed.
- Measured over 40 bot runs: 83% of end screens now show something the player can buy right away, 60% show a goal at least 70% done.
- Caught on the way: a tile opened HQ without putting the finished run away or leaving co-op. It now shares the UPGRADES button's path.
- Score stays 6: only real players can show that they come back more.

### Cycle 15: today's run on the title screen (reasons to return)
- The daily run (+50 brains) sat inside the mode picker. Meanwhile the title screen spent its best corner on "Status: Ready" and
  "Threat: Extreme", which never change.
- Options: weekly event, daily streak, today's run on the title screen, danger ladder on the title screen, comeback bonus.
- Picked today's run: it improves something that exists and needs no save change. It names the map and twists, and once played says when
  the next one comes. Hidden for a brand-new player. GameRefinery lists refresh timing and task-based rewards as what makes such
  loops work ([GameRefinery](https://www.gamerefinery.com/keep-your-players-in-game-with-appointment-mechanics/)).
- Not proven: whether anyone comes back for it. That needs analytics keys and real players.

### Cycle 14: the wave 10 boss
- Two of my own ideas were wrong. Healing to full before the boss: 30% to 27% of runs that reach it die there (448 runs), dropped. Healing 45%
  between waves instead of 25%: deaths in waves 7 to 10 stayed at 60%, dropped. Chain explosions are only 10% of blast damage.
- Picked a weaker first boss: 65% health, hits for 70% (`FIRST_BOSS` in src/pacing.ts), only in normal runs at wave 10.
- Result: 29 of 97 die there before, 20 of 87 after (30% to 23%). The right direction, but a gap this size can still be luck.
- Lesson: the same build scored 62% and 50% in two batches of 64 runs. Earlier balance results in this log that come from one batch are
  rough. Compare at least three batches (`SEED=101`, `201`, `301`) before believing a small change.
- Brains: per minute 68 now against 66 in the old game. Per run they are lower only because runs are shorter, so payouts stay as they are.

### Cycle 13: smoothness on phones that lag (performance)
- After the merge with the gun effects, frames in real waves took 30 to 60% longer than the live game before it, from about twice the
  zombies on screen. The cost per zombie had not changed.
- Options: skip what is off screen, pre-paint pickups, merge full-screen passes, fewer pixels, smaller crowds.
- Skipping off-screen zombies, coins and particles: 27.9 against 28.1 ms in a paired test. Reverted.
- Picked fewer pixels: filling the screen is most of a frame. Auto graphics now steps down 1.5, 1.2, 1.0 pixels when a phone stays under
  45 fps for two seconds. Same scene: 18.5 ms at full, 15.4 with the old "lighter zombies" fallback, 10.4 at the lowest step.
- High never steps down, Low is unchanged. Test added to test:feel. A real phone still has to confirm it.

### Cycle 12: poison pools that play fair (difficulty)
- Poison pools killed 18 of 58 bot runs. They landed under your feet and burned at once.
- Options: less damage, a slow fade-in, pools that can't kill, no pool after a direct hit, a short grace time.
- Picked grace: a pool hisses at once and burns only after 0.4 s in it. Crossing is nearly free, standing is not. Applies in every mode.
- Result: 18 -> 10 of 58 runs, average player's damage from poison 9% -> 3%.
  Still the top single killer for the average bot (8 of 40), partly because the bot never sees some pools at all. Test added to test:feel.

### Cycle 11: denser again (core fun)
- Picked bigger crowds spawning closer, with weaker walkers and runners and less cash and XP per kill.
- Two tries failed first: one killed first runs at wave 5, one made wave 10 a wall.
- Result against the live game: average on screen 4.2 -> 9.6 in wave 8, 3.3 -> 6.7 in wave 10, 5.1 -> 12.4 in wave 12 (2.0 to 2.9 times
  over waves 8 to 12). The commit title says "3x": that was too generous.

### Cycle 10: missions and XP for the bigger horde (progression)
- Picked bigger goals and less XP per kill: "Kill 500" was a single run. Old saves from the live build load and continue.

### Cycle 9: wave ends stop dragging (first 3 minutes, core fun)
- Picked pulling the last few in after 1.8 s of nobody in sight. Empty time inside waves 16% -> 13%.

### Cycle 8: pre-painted enemies (performance) - REVERTED
- Pre-painting did not help: slow frames went from 7 to 15 of 2,600. Reverted.

### Cycle 7: a crowd around every boss (core fun)
- Picked a steady trickle. Boss waves are no longer empty, though still thinner than normal ones.

### Cycle 6: builds that differ (progression)
- Picked 8 perk slots and better odds for evolution partners. Two builds shared 47% of their perks, now 24%.
  Runs with an evolution: 23% after cycle 5, 45% now. The live game had 56% (18 of 32), but its runs were twice as long.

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
