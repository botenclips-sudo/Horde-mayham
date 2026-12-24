# Wave events (Blender)

The pictures of the surprises in the middle of a wave (`src/events/`): the supply pod, shut and open, its parachute, and
the nest that breaks out of the floor, alive and burned out.

```bash
FROM=../events/pieces.py SMP=40 PX=8 python ../tools/render.py out pod pod_open chute
SMP=64 python nest.py out-nest
python pack.py out out-nest ../..                 # -> src/assets/events.webp + src/eventAtlas.ts
```

- `pieces.py`: pod and parachute. One unit is one unit in the game. Shapes and paints come from `../tools/things.py`.
- `nest.py`: made with the material box of the swarm (`../swarm/chitin.py`), so it looks grown by the same creatures. It
  also renders the light in it by itself: the game lets it breathe on top of the picture.
- The golden loot bug is a drone of the swarm: `b_goldback` in `../swarm/drones.py`, packed by `../swarm/pack_swarm.py`.
  It has no Classic picture, so it always wears this one.
- `src/events/art.ts` loads and draws them. A surprise loads its pictures as soon as the wave starts, not when it comes.
