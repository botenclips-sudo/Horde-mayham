# The swarm (Blender)

Every enemy and boss of the game: sculpted, painted, posed and rendered by scripts, no .blend files.
Needs `pip install bpy numpy scipy pillow` in a venv (tested with `bpy` 5.3). The look: a wet, armored alien
hive under moonlight. Mean, not gory.

Models are built in R units (1 Blender unit = the enemy's collision radius), facing +X, feet on z = 0, so one
model fits any size.

| file | what it is |
| --- | --- |
| `stage.py` | lights, camera, rendering |
| `chitin.py` | the material box: shells, horns, flesh, eyes, slime, ice, and meshes with relief carved into them |
| `bosses.py` | the seven bosses, as separate parts (`RIGS`) |
| `drones.py` | the 26 normal enemies (`BUGS`), as functions of the walking phase |
| `bits.py` | what they carry or turn into: bone shield, plates, rolling ball, mound of earth, eggs, ice |
| | and what is left when one bursts: grey splinters of shell, flesh, legs, a jaw. `src/gibs.ts` dyes them in the colors of the kind |
| `wounds.py`, `spots.py` | broken shell: craters with splinters and blood in them, and the places where they go |
| `heads.py` | a head of its own for every kind: wasp, toad, lamprey, crab, deer skull, ... Used by the game and the portraits |
| `faces.py` | for pictures that look them in the face: lids, eyes that find you, and the classic toothy head from the front |

Rules that keep them readable:

- **One shape per kind.** No two may share a body plan or a head. Put them side by side in one color: if you can't tell
  them apart by the outline alone, the new one is not done. Only the Drone, the Gilded one and the Brood Queen have the
  classic head with the pincers. `heads.py` has one function per head; a new kind gets a new one.
- **Bone is armor.** Pale bone on an enemy has to be shot off first (the Bastion's shield, the Guard's plates).
  Thorns on legs stay in the color of the shell; pale points mark the end that bites.
- A normal enemy is 40 to 50 pixels per R on a phone, a boss 100 to 150. Small ones need big, calm shapes: few
  ribs, few thorns, no sharpening, or they turn into noise.
- Sprites rotate in the game, so the light comes from almost straight above.
- `*_glow` pictures hold only what shines by itself. The game adds them after the darkness, so eyes and
  sacs burn in the night.

## Normal enemies

```sh
python render_drones.py out/drones              # all: 6 steps and a bite each, about a minute per picture on one core
python render_drones.py out/drones tank         # one kind; ONLY=walk0,attack SMP=12 for a quick look
python pack_swarm.py out/drones ../..           # -> src/assets/swarm/<kind>.webp + src/swarmMeta.ts
python bits.py out/bits && python pack_bits.py out/bits ../..   # -> src/assets/bits*.webp + src/bitsAtlas.ts
python wounds.py ../../src/assets/wounds.webp
```

Run one process per kind, one thread each, as many as there are cores. `pack_swarm.py` says if something touches the edge of
its frame: then the kind needs a bigger span in `BUGS` (and a bigger cell, or it gets blurry). In the game: `src/swarmArt.ts` (pictures, tints, outlines),
`src/bugBits.ts` (loose parts), `src/wounds.ts`.

## Bosses

`build_rig.py` renders every part of a boss alone, straight from above, at 200 pixels per R. `src/bossRig.ts` puts them
back together: legs find the ground by themselves, everything else hangs on springs, and a shot kicks the
part it hit.

```sh
python build_rig.py out/rig titan               # one boss; PARTS='head|jaw' renders only these parts again
python build_rig.py out/rig --preview titan     # the whole boss from an angle
python pack_rig.py out/rig ../..                # -> src/assets/rig/<boss>.webp + src/rigMeta.ts
```

Only the right-hand copy of a limb is rendered; the game mirrors it.

## Portraits

The same models with faces, posed as villains, for the results, "Revive?" and mission screens.

```sh
SMP=64 SIZE=560 python portraits.py out/foes                     # all 33; or name some
cd ../results && SMP=80 SIZE=512 python hazards.py out/foes      # the subway train, a barrel, a grenade
python art/swarm/pack_portraits.py out/foes .                    # from the repo root -> src/assets/foes/*.webp
```

It prints a first guess of where the face is: that goes into `FACE` in `src/foes.ts` (guide, boss health bar), once you
have looked at the tile. `src/foes.ts` also decides whose picture a death gets. The title picture (`../keyart`) and the app icon (`../appicon`) are
made from the same models.
