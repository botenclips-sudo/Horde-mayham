# Results screen (Blender)

```bash
SMP=110 W=336 python medals.py out/medals
python pack.py out/medals ../../src/assets/medals.webp           # medal, plate, star, empty star
```

- `medals.py`: a gold medal on a ribbon, a steel plate and the mission stars. The symbol in the middle
  is one of the icons (`art/icons`), put there by the game.
- `hazards.py`: the things that can kill you besides an enemy, for the same place as the portraits
  (see `art/swarm/README.md`).
- The soldier in the light is `front.py` in `art/keyart`.
