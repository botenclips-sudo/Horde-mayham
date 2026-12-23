# Perk pictures (Blender)

The object on each level-up card: 30 of them, built in Python and rendered in Blender (`pip install bpy pillow
numpy`; 4 to 5 minutes on 4 cores).

```bash
SMP=40 W=336 python render.py out/                 # all of them
SMP=40 W=336 python render.py out/ pyre drone      # just these
python pack.py out/ ../../src/assets/perks.webp ../../src/perkAtlas.ts
```

- `objects.py`: one function per perk, named by its id in `src/data.ts`. The table at the end gives each one its
  light and the side it is seen from. A new perk needs a function and a row there.
- `parts.py`: what they share, such as rounds, fire, ice, a skull, the drone. Paints come from `../guns/kit.py`.
- `render.py`: camera and lights. The camera moves until the object fills the picture.

`src/perkCards.ts` shows them.
