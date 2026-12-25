# Gear pictures (Blender)

The nine things in `GEAR` (src/gear.ts) and the crate they come in, 300 x 300 each. They are rendered and packed by the
scripts of `../perks`, with another list of models:

```bash
cd art/perks
FROM=../gear/gear.py TALL=1 SMP=40 W=300 python render.py out                  # all (5 minutes on one core), or add names
FROM=../gear/gear.py NAME=GEAR python pack.py out ../../src/assets/gear.webp ../../src/gearAtlas.ts
```

- `gear.py`: one function per piece, named by its id. A new piece needs a function and a row in `PERKS` at the end.
- `crate`, `crate_base` and `crate_lid` are taken from the same spot (`BOX`), so the lid lifts off exactly.
- Helpers worth knowing: `around` lays flat parts around a body, `tube` makes soft bodies with folds and stripes, `fur`,
  `melted` fuses shapes into one.
- `src/gearPage.ts` shows them, and plays the opening of a crate.
