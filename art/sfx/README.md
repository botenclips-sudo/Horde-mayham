# The recorded sounds

Shots, explosions, voices, gore, metal, reloads, footsteps and what is heard far away: one mp3
(`src/assets/sfx/kit.mp3`) and a table of where every take of every sound lies in it (`src/sfx/bank.ts`).

```bash
pip install numpy scipy
sh fetch.sh                        # the recordings, 94 MB, into /tmp/sfx-sources (npm, apt, dpkg, ffmpeg)
python kit.py /tmp/kit             # everything, 20 s, also as wav files to listen to
python kit.py /tmp/kit pistol boom # only some, only as wav files
```

- `sources.py` reads the three collections. `kit.py` has one short recipe per sound: which recordings, how fast, how loud,
  pressed together so that a phone's speaker can play them.
- `src/sfx/recorded.ts` says which of them the game plays for what, and how loud. `src/sfx/ambience.ts` has the
  background of every map, `src/sfx/horde.ts` how deep somebody sounds. Until the file has arrived, and where it can't be
  loaded, `src/audio.ts` plays its own synthesized versions.

## Rules that came out of measuring

- What makes a shot a shot is its crack and the way it dies away out of doors. Cut short, with a low note under it or with an
  artificial echo it turns into a drum or a door.
- Every gun has several takes and never plays the same one twice in a row. The next shot fades the one before it out in
  40 ms, so that rapid fire stays clear.
- The table brings every sound to the same loudness (its loudest tenth of a second), so a level in `recorded.ts` means the
  same everywhere.
- Loops go on for 60 ms before and after themselves in the file, because an mp3 smears the edges of a sound.
- The playable single-file version has room for 16 MB: this file counts one and a third times in there.

They were judged with YAMNet, a sound classifier by Google, in the mix of the game: the guns before these recordings were
heard as drums, doors and clapping hands, now as gunshots. A flamethrower is the one it still takes for water.

## Where they come from

All of it may be used in a game that is sold. The notices are in `src/assets/sfx/LICENSE.txt` and have to stay in the
game: Settings shows them under "All licences".

- [Freedoom](https://freedoom.github.io) 0.13 (BSD-3-Clause), from the Ubuntu package `freedoom`.
- [Fluid (R3) GS](https://packages.ubuntu.com/fluid-soundfont-gs) by Frank Wen (MIT), from the package `fluid-soundfont-gs`.
- The npm package `game-sound-effects` 0.2.5: recordings by Kenney and by authors on OpenGameArt and Freesound (FSD50K),
  all CC0 1.0 according to the package. Its list of authors file by file is not part of the package, so only this
  statement could be checked.
