# Title picture

The scene behind the title and HQ: the player's soldier against the swarm. It ships as two layers, so
they drift against each other and the soldier can wear the skin the player owns (`src/title.ts`).

Needs `pip install bpy shapely fonttools brotli pillow numpy` in a venv. About 20 minutes on 4 cores.

```sh
python scene.py build scene.blend                                  # models the scene once
export W=2000 H=900 FOG=0.009 BACK=0.30 MOON=2.1 EYES=2.2 FLASH=330 RIM=2.2 FILL=12 GUNL=22
SMP=56 python scene.py bg.exr scene.blend bg                       # street, swarm, queen, moon
SMP=72 python scene.py hero.exr scene.blend hero                   # soldier, muzzle flash, casings
SMP=12 python scene.py mask.exr scene.blend mask                   # the jacket, for skins
FONT=black-ops-one.woff2 python logo.py logo.png                   # the 3D logo
EXPOSE=1.5 python comp.py layers bg.exr hero.exr layers            # glow, tone, color
python pack.py layers mask.exr logo.png ../../src/assets           # writes the webp files
```

`pack.py` prints where the soldier's layer sits: copy it to `HERO_BOX` in `src/title.ts`.

A quick look while changing things: `W=900 H=405 SMP=16 python scene.py all.exr scene.blend`, then
`EXPOSE=1.5 python comp.py preview all.exr all.png` (40 seconds).

`python share.py ../../src/assets ../../public/share.jpg` makes the picture chat apps show under a link to
the game. Run it again after changing the title.

- `hero.py` poses the soldier from `art/operator` with the minigun from `art/guns`: `fight` for the title, `won` for
  the end of the story
- `scene.py` builds the street and the swarm (bodies from `art/swarm`, faces from its `faces.py`), lights them,
  renders the layers. After a change to the enemies only `bg.exr` and what follows it has to run again
- `logo.py` cuts the letters, makes them steel and amber, and adds the claw marks

`dawn.py` is the end of the story (`src/ending.ts`): the same camera on the morning after, with the swarm on its back,
the sun up and the helicopter from `art/chopper` in front of it. It hangs in the air in a layer of its own. About
15 minutes:

```sh
python dawn.py build dawn.blend
export W=2000 H=900
SMP=56 python dawn.py bg.exr dawn.blend bg
SMP=64 python dawn.py air.exr dawn.blend air
SMP=300 python dawn.py ghost.exr dawn.blend ghost
SMP=72 python dawn.py hero.exr dawn.blend hero
SMP=12 python dawn.py mask.exr dawn.blend mask
EXPOSE=1.05 python comp.py layers bg.exr hero.exr dawn air.exr ghost.exr
python pack.py dawn mask.exr - ../../src/assets dawn               # both boxes go into src/ending.ts
```

`front.py` shows the same soldier from the front, for the results screen, the skin cards and the picture
to share. It needs the `scene.blend` from above:

```sh
W=640 SMP=96 python front.py scene.blend front.png
W=640 SMP=16 python front.py scene.blend front-jacket.png mask
python pack_front.py front.png front-jacket.png ../../src/assets
```
