# Guns (Blender)

All 24 guns, modelled from small parts in Python and rendered in Blender (tested with the `bpy`
module 5.3).

```bash
VIEW=side SMP=26 W=760 python build_guns.py out/ pistol smg ...   # menu pictures
VIEW=top SMP=22 W=5 python build_guns.py out/ pistol smg ...      # as held, straight from above
python pack.py out/ ../../src/assets ../../src/gunAtlas.ts        # both atlases and their map
```

- `kit.py`: paints, glows, part helpers (`B` box, `C` barrel, `grip`, `mag`, `scope`...), lights, render.
- `models.py`: one function per gun. +X is the muzzle, +Z is up, units are centimetres.
- `pack.py`: adds the glow halo (side views), crops, and places top views so the muzzle sits where the game fires
  from (`6 + length` in `src/data.ts`) and the grip in the soldier's hand.

Each gun is rendered twice, once with only its glowing parts, so the halo keeps its colour.
`src/gunArt.ts` shows them and draws the line of light around the top views, in the color of whoever holds the gun. A new gun needs a function in `models.py` and a row in `src/data.ts`.
