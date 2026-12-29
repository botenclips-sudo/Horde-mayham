# The people on the radio

Commander Hale and Dr. Okafor: their faces talk to you in a fight, in the briefings and at the end of the story
(`src/radio.ts`). Modelled and rendered in Blender, then cut into one small sheet: a whole face each, and only the
parts that move, which are three mouths and shut eyes.

The heads come from MakeHuman, by way of the Python package [`anny`](https://pypi.org/project/anny/) (NAVER Labs
Europe): its body model, its skins and eyes and the "Face Units" for the mouths are MakeHuman and MPFB2 assets, all
CC0. Hair, beard, brows, clothes, the beret and the headsets are made here.

```sh
pip install bpy numpy pillow anny            # in a venv
D=$(python -c "import anny, os; print(os.path.dirname(anny.__file__) + '/data')")
for who in hale okafor; do
  SIZE=384 SAMPLES=56 python faces.py $D /tmp/faces $who 0 1 2 3 blink    # about 10 minutes on 4 cores
done
Q=74 python pack.py /tmp/faces ../../src/assets/radio.webp ../../src/radioAtlas.ts
```

- `faces.py` shapes and poses the heads, lights them and renders. `0 1 2 3` are the mouths of `Mouth` in
  `src/radio.ts`: shut, a little open, wide, round
- `dress.py` has the hair, the clothes and what they wear on their heads
- `pack.py` compares the renders, keeps what differs, and writes the sheet and its map
