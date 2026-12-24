# Icons (Blender)

The game's text uses plain symbols (`'🧠 120'`); on screen each one becomes a small 3D emblem.

```bash
npm pack @iconify-json/game-icons && tar xzf iconify-json-game-icons-*.tgz
python build_icons.py package/icons.json out/          # all of them, about 40 s
python build_icons.py package/icons.json out/ 🧠 💎     # just these
python ../loot/loot.py loot/ coin                      # 🪙 is the coin you pick up
python pack.py out/ ../../src/assets/icons.webp ../../src/iconAtlas.ts loot/
```

- `icons.py`: which picture and paint each symbol gets. Add a line here for a new symbol.
- `src/icons.ts`: swaps symbols for pictures in every menu, and draws them on the canvas.

The flat shapes come from [game-icons.net](https://game-icons.net) by Lorc, Delapouite, Skoll and
contributors, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The credit in the Settings
screen is required by that license: keep it.
