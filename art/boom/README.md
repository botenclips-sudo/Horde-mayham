# Explosions

`boom.py` marches through a ball of noise, pixel by pixel from straight above: fire that glows in the
creases, cools into smoke from the outside in, tears open and thins out. No Blender needed.

```bash
pip install numpy scipy pillow
python boom.py ../../src/assets            # fire and poison, about a minute and a half on 4 cores
PX=128 STEPS=26 python boom.py /tmp/out fire   # quick look
```

It writes `boom-fire.webp` and `boom-poison.webp`: 16 pictures each, 4 to a row, more of them for the
fast first moments (`PACE`, the same number as in `src/boom.ts`, which plays them). Colors are the two
tables `FIRE` and `POISON`.
