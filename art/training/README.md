# Training pictures (Blender)

HQ > Training borrows most of its pictures from the perks, the gear and the thumb buttons. The three here are its own: a
target (Sharpshooter), a piggy bank (Savings) and a syringe (Second Wind), 336 x 252 each. They are rendered and packed
by the scripts of `../perks`:

```bash
cd art/perks
FROM=../training/training.py SMP=48 W=336 python render.py out                  # 20 seconds each
FROM=../training/training.py NAME=TRAINING python pack.py out ../../src/assets/training.webp ../../src/trainingAtlas.ts
```

`src/trainingPage.ts` says which training shows which picture.
