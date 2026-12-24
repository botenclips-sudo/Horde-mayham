# Enemy shots (Blender)

What enemies throw at you: a glob of acid, a spear of ice, a knot of silk and the Reaper's burning skulls.

```bash
SMP=36 PX=8 python shots.py out             # all, or: shots.py out acid
python pack.py out ../..                    # -> src/assets/shots.webp + src/shotsAtlas.ts
```

- `shots.py`: the models, flying towards +x, in an endless loop of 8 pictures. Paints and shapes come from
  `../swarm/chitin.py`. Each one burns at its rim in the color of its danger (`DANGER` in `src/readability.ts`).
- `src/shots.ts` draws them. The game draws them after the dark and the glow, so you always see what is coming.
