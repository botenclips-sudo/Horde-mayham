# The soldier (Blender)

You, as the game shows you: straight from above, cut into parts that the game moves by itself
(`src/soldier.ts`). Modelled, dressed and posed in Python with the `bpy` module (tested with 5.3).
Same person and clothes as on the title (`art/keyart/hero.py`).

```bash
export SMP=32 PX=12 THREADS=1                  # samples, pixels per game unit, cores: run a few lines side by side
python soldier.py out/ torso upperL upperR foreL foreR handL handR head
python soldier.py out/ leg0 leg1 ... leg11 stand
python soldier.py out/ civtorso civhead civfore mag
python soldier.py out/ down
python soldier.py out/ civdown
python soldier.py out/ joints                  # only the joints, without rendering
python pack_soldier.py out/ ../..              # src/assets/soldier/*.webp and src/soldierMeta.ts
python soldier.py out/ look 0.1                # all of it together with a rifle, to judge a pose
```

- Every part is rendered in its place with the rest of the body around it, half see-through: shade where
  they meet, no black gaps when they move apart.
- Three pictures per part: the color, a mask of what can be colored (jacket, hair), and the light of a shot
  at the muzzle alone.
- `leg0` to `leg11` are half a walk. The other half is the same mirrored. One whole stride is 90 world units;
  then the foot on the floor stays where it is.
- Arms are bent by the game: `joints.json` holds the joints as seen from above and the real lengths.
  Where the left hand holds each gun is in `HOLD` in `src/soldier.ts`.
- `civ...` is the survivor of the hot drop: backpack, ponytail, bare hands. `down` and `civdown` lie on the floor.
- `build_operator.py` has the clothes, the gear and the materials. `showcase` renders the first version
  of the character in a studio.
