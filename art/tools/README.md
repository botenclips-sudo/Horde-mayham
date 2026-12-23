# Tools (Blender)

What the soldier puts down, throws and fires, seen from straight above: turret, mine, sandbags,
healing station, drones, saw blades, grenades, rockets, glaive, harpoon.

```bash
SMP=56 PX=6 python render.py out             # all, or: render.py out mine rocket
python pack.py out ../../src/assets/tools.webp ../../src/toolAtlas.ts
```

- `things.py`: the models. x is forward, one unit is one unit in the game. Shapes and paints come
  from `../perks/parts.py` and `../guns/kit.py`. The table at the end lists them; a thing that turns
  in the game (`True`) is lit from above, one that never turns from the upper left like the maps.
- `pack.py`: cuts them out, trails the spin behind the blades and adds a soft shadow for each.
- `src/toolArt.ts` draws them, `putTool()` in `src/game.ts` puts them in the world with their shadow.
- `FROM=../fx/pieces.py python render.py out` renders the boss attacks of `../fx` with the same light.
