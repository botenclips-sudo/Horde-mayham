# The helicopter

Drops you off at the start of a run, picks up survivors and flies you home. Built and rendered in Blender
(`pip install bpy pillow numpy`), drawn by `src/chopper.ts`.

```
SMP=48 PX=3 python render.py /tmp/chop          # body.png and rotor.png, seen from straight above
python pack.py /tmp/chop ../../src/assets/chopper.webp
```

- `model.py`: the aircraft, in game units, nose along +x. It borrows the shapes and materials kit of `../guns`.
- `render.py`: camera and light. The game turns the helicopter by `TURN`, so the light is turned back by the
  same angle to end up in the upper left like everything else on the map.
- `pack.py`: smears the four blades into a spinning rotor and adds the shadows, the dust ring and the position
  lights. The cells of the sheet are listed at the top of `src/chopper.ts`.
