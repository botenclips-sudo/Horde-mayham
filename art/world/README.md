# World art (Blender)

Everything solid on the maps, the floors and the decals are made by scripts: props are sculpted as
height pictures and rendered from straight above in Blender 5.3 (`pip install bpy`), floors and
decals are baked with numpy. The light always comes from the upper left.

```bash
python build_world.py out/props car_red crypt     # render props by name (SMP=28 samples; DRAFT=1 keeps the old shadow)
python ground.py out/ground snow ice acid foam    # floor materials and liquids, tiles without a seam
python decals.py out/decals puddle_a frost        # cracks, puddles, stains, litter, signs
python pack.py out/props out/decals out/ground ../../src/assets/world ../../src/world/atlas.ts
```

- `kit.py`: the sculpting tools (`Relief`: height, color, roughness, metal, coat, glow) and the camera.
- `props.py`: parking lot and street things. `props_maps.py`: the other six maps.
- `sets.py`: which picture goes into which atlas. `street` is shared; each map has its own.
- Sizes are world units, the same numbers as the collision boxes in `src/maps.ts`.

A prop is stored in layers: each has a picture, the height of its bottom and top, and the color of
its sides. `src/world/scene.ts` stacks them, so tall things lean away from the middle of the screen.
What goes where on a map is in `src/world/places/`.
