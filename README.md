# Horde Mayhem

A top-down zombie horde shooter for the phone browser, inspired by SAS: Zombie Assault 4. Play it at <https://botenclips-sudo.github.io/Horde-mayham/>.

A helicopter drops you into a horde. Level up in the fight, pick your perks and shop between waves, and get out by chopper after a boss, or stay for more.

- **Seven maps**, each with a danger of its own (trains, exploding fuel pumps, steam, ice and blizzards, lasers) and a boss who lives there and waits at wave 10.
- **33 enemies**, seven of them bosses with several stages. From wave 4 on many waves are led by somebody: a pack of leapers, a wall of shields, a choir. You are told who is coming, so you can shop for it.
- **Surprises inside a wave**: a fleeing treasure bug, a supply drop, a nest, a blackout, a stampede, a bounty.
- **24 guns** with an upgrade tree, 22 perks, and 8 evolutions that need the right two perks.
- **Light and shadow**: monsters throw long shadows in your flashlight, next to lamps and around explosions, bosses with all their limbs.
- **A soundtrack that follows the fight**: twelve songs, one for every map, played live by a band that knows about killing streaks, slow motion and the stages of a boss.
- **Seven ways to play**: Endless, Story, the Daily Run (the same for everyone, new every day), the Weekly Run, Boss Rush, Hardcore, and online co-op for up to four.
- **A story** in eight missions, told by two people on the radio who look at you while they talk, with a morning after at the end of it.
- **A different rule every week**: a random gun every wave, a boss in every wave, half as many zombies but giants, three saw blades and a pistol. Eight of them take turns, each week on another map.
- Between runs you keep **brains** 🧠 for guns and training, XP levels that unlock maps and modes, gear from boss crates, daily missions and 47 badges. A run can be saved between waves and continued later.
- **For all eyes and hands**: colors for the color-blind, soft flashes, a steady picture, left-handed controls and three sizes of buttons.
- Every boss kill and last stand can be saved as a video clip, and "Challenge a friend" makes a link with the same map, mode and mutators and your wave as the target.

## Controls

- **Phone:** left thumb moves, the gun fires by itself. Buttons for dash, grenade, swap and reload. To aim yourself, drag on the right half (or switch auto-fire off in Settings).
- **PC:** WASD to move, mouse to aim, left click to fire, Space or right click to dash, G for a grenade, Q / 1-4 / mouse wheel to swap, R to reload, F to put things down, P or Esc to pause.
- **Controller:** sticks to move and aim, and every menu works with it too.

## Develop

```sh
npm install
npm run dev          # local server, also reachable from your phone on the same Wi-Fi
npm run build        # production build in dist/ (installable PWA)
npm run build:single # whole game in one HTML file in dist-single/
npm test             # types, then every suite in tests/, each in a headless browser
npm run playtest     # a test player plays whole runs through the real menus: how far does it get, what kills it?
npm run measure -- guns   # or perks, casts, bosses: how good is a gun, how dangerous are they?
```

Every file in `tests/` says at the top what it checks and which switches it takes; `npm run test:soak` for example takes `SOAK_MAPS=lot,lab` and `SOAK_WAVES=1,9`. The most important suites run on every push (`.github/workflows/test.yml`). After changing numbers that make the game easier or harder, use `playtest` and `measure`: the comments next to the numbers say what they were measured with.

Pushes to the default branch deploy to GitHub Pages (`.github/workflows/deploy.yml`).

## Leaderboards

Endless runs and Daily Runs can be posted to global leaderboards on Supabase. One-time setup: run `supabase/leaderboard.sql` in the Supabase SQL editor, then put the project's publishable key in `SUPABASE_KEY` in `src/leaderboard.ts` (never a secret key). Leaderboards stay hidden while the key is empty, and HQ > Ranks says "not open yet" until the SQL has been run. `npm run test:ranks` plays the table with the same rules.

## Co-op

Online co-op for 2 to 4 players: one phone hosts a room and the others join with its 4-letter code. Players find each other through Supabase Realtime broadcast (no database tables needed), then talk over direct WebRTC data channels; if a direct link can't be made, messages go through Supabase instead at a lower rate. The host runs the zombies; each player runs their own soldier, shooting and loadout and sends hits to the host. Downed players are revived by a teammate standing next to them; the run ends when everyone is down.

To test without the internet, open two tabs with `?local` (add `&relay` to force the slow path).

## Code map

Every file in `src/` starts with a line that says what it is for. The big picture:

- `game.ts` – the state of a run, the update loop and the drawing. What it uses: `input.ts`, `pad.ts` (controller), `steer.ts` and `paths.ts` (how a crowd walks), `camera.ts`, `hud.ts`, `vfx.ts`, `audio.ts` (sounds, recorded and synthesized), `world/` (the maps' floors, props and light).
- **Balance:** `data.ts` (guns, enemies, perks), `pacing.ts` (how many, how hard), `casts.ts` (who comes in a wave), `bossPlan.ts` and `rush.ts` (which boss when), `events/` (surprises), `weekly.ts` (the rule of the week), `maps.ts`.
- **The story:** `campaign.ts` (the missions and everything that is said), `radio.ts` and `radioVoice.ts` (faces and voices), `ending.ts`.
- **Between runs:** `meta.ts` (the save), `upgrades.ts`, `gear.ts`, `achievements.ts`, `danger.ts`, `guide.ts` (the monster guide).
- **Menus:** `main.ts` and one module per page (`settingsPage.ts`, `storePage.ts`, `gearPage.ts`, `pausePage.ts`, `results.ts` ...), each with its own css. At an update worth telling, give `newThings` in `main.ts` its cards and `whatsNew.ts` a new `ISSUE`: then the title offers "What's new" to everybody who has played before.
- **What a color means:** `readability.ts` (danger, goals, help, for usual and for color-blind eyes).
- **Every phone:** `safeArea.ts` (notch, large letters), `filter.ts` (Safari), `old.ts` (browsers from before 2023; `vite.config.ts` writes a plain color behind every mixed one).
- **Online:** `net.ts` (co-op rooms), `leaderboard.ts` (table and rules in `supabase/leaderboard.sql`).
- **Pictures** are rendered in Blender by the scripts in `art/`; each folder there has a README with the commands.

## License

All rights reserved. The source is public to read, not to reuse; see [LICENSE](LICENSE). Fonts, icon shapes and the recorded instruments of the soundtrack keep licences of their own: they are listed in the game under Settings and in `src/licences.ts`.
