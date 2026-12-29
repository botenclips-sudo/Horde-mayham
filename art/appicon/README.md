# App icon

The hive queen, face to face: what the game looks like on a phone's home screen and in a browser tab.
Needs `pip install bpy pillow numpy` in a venv. Two minutes on 4 cores.

```sh
SIZE=1024 SMP=64 python icon.py face.png     # the head, see-through behind it
python pack.py face.png ../../public          # backdrop, glow, all sizes
```

`icon-mask-512.png` is for phones that cut icons to a circle or a drop: the face is smaller there, so
nothing gets lost.

`shortcuts.py` makes the icons of the shortcuts (hold the game's icon on the home screen) from the game's symbols.
What they open is in `public/manifest.webmanifest` and at `go=` in `src/main.ts`.

`app-1.jpg` to `app-4.jpg` are the pictures in Chrome's install window: real scenes at 740x360, twice as sharp, taken
with `npm run film` and `tests/screens.mjs` (`SHOTS=`). At least 320 pixels, no more than 2.3 times as long as high,
all of one shape, JPEG or PNG; `tests/phones.mjs` checks it.
