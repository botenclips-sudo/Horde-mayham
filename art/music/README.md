# The band

Every instrument of the soundtrack: one mp3 with 93 single notes and hits (`src/assets/music/band.mp3`) and a table of
where each of them lies in it (`src/music/bank.ts`). The songs are not in here: they are written down in
`src/music/songs.ts` and played live by the game, so that they can follow the fight.

```bash
pip install numpy scipy
apt install ffmpeg fluidsynth fluid-soundfont-gm
python band.py /tmp/band             # everything, 20 s
python band.py /tmp/band gtr kick    # only some, as wav files to listen to
```

- `real.py`: notes of recorded instruments, dry, from the Fluid (R3) SoundFont (MIT). Its notice is in
  `src/assets/music/LICENSE.txt` and has to stay in the game: Settings shows it under "All licences".
- `band.py`: what happens to them. Guitars go string by string through an amp and a cabinet, drums get a room, strings are a
  section with two soloists in front. Synths, risers and the steel things somebody hits are calculated.
- `dsp.py`: filters, amp, rooms.
- A name that ends in B or C is another take of the same note (`snare`, `snareB`, `snareC`). The band plays the takes in
  turn: the same recording twice in a row sounds like a machine gun, not like a drummer.
- The keys of each instrument were picked from what the songs play: no note is moved by more than 4 half steps.
- The table counts from a click at the start of the file, because every browser puts a different bit of silence there.

## Songs

`src/music/songs.ts` explains its own signs at the top. `src/music/conductor.ts` decides what is played and when,
`src/music/band.ts` holds the channels and their levels. `npm run test:audio` checks that no line has a hole or a wrong
length, that every song and gear comes out clean, and that no song drowns another.

Levels were set by measuring, once in full and once without everything below 400 Hz, which is all a phone plays: fights
about -21 / -24 LUFS, breaks 4 dB below, boss gears a little louder each time, the guns 8 to 10 dB above all of it.
