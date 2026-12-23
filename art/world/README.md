# World art (Blender)

Everything solid on the maps, the floors and the decals are made by scripts: props are sculpted as
height pictures and rendered from straight above in Blender 5.3 (`pip install bpy`), floors and
decals are baked with numpy. The light always comes from the upper left.

```bash
python build_world.py out/props car_red crypt     # render props by name (SMP=28 samples; DRAFT=1 keeps the old shadow)
python ground.py out/ground snow ice acid foam    # floor materials and liquids, tiles without a seam
python decals.py out/decals puddle_a frost        # cracks, puddles, stains, spray paint
SMP=48 python litter.py out/decals teddy cart     # things lying flat: luggage, a parachute, stretchers, road signs
python pack.py out/props out/decals out/ground ../../src/assets/world ../../src/world/atlas.ts
```

- `kit.py`: the sculpting tools (`Relief`: height, color, roughness, metal, coat, glow) and the camera.
- `props.py`: parking lot and street things. `props_maps.py`: the other six maps.
- `litter.py`: small meshes saved as floor decals with their shadow. They have no collision and cost nothing per frame.
- `sets.py`: which picture goes into which atlas. `street` is shared; `evac` belongs to the lot and the gas station; each map has its own.
- Sizes are world units, the same numbers as the collision boxes in `src/maps.ts`.

A prop is stored in layers: each has a picture, the height of its bottom and top, and the color of
its sides. `src/world/scene.ts` stacks them, so tall things lean away from the middle of the screen.
What goes where on a map is in `src/world/places/`. Lights whose lamp is painted on the floor (flares,
beacons) are a map's `glow` list.
