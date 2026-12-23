# Effects (Blender and numpy)

What bosses throw at you, light, and the props of story missions, seen from straight above.

```bash
cd ../tools && FROM=../fx/pieces.py SMP=44 PX=6 python render.py /tmp/fx/raw && cd ../fx   # models, or: ... raw ice_a boulder
python paint.py /tmp/fx/paint             # lightning, black hole, beam, shock wave, crack, web (numpy, scipy)
python pack.py /tmp/fx/raw /tmp/fx/paint ../../src/assets/fx.webp ../../src/assets/fx-light.webp ../../src/fxAtlas.ts
```

- `pieces.py`: ice crystals (3), bone spikes (3), boulder, slime, the plate under a power-up, data drive,
  generator and its fan. x is the way a thing points, one unit is one unit in the game.
- `paint.py`: light is painted white. The game gives it a color and the brightest spots stay white. Beam
  and crack repeat along x; lightning always starts and ends in the middle of its picture, so pieces can follow each other.
- `fx-light.webp` is white on black without transparency (a quarter of the size): only draw it with `lighter`.
- `src/fx.ts` draws all of it. Where an attack hurts is decided in `src/game.ts`; the pictures are placed on exactly that spot.
