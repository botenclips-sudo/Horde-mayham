# Button and supply pictures (Blender)

The pictures on the thumb buttons (dash, grenade, what you can put down) and on the supplies in the shop.

```bash
SMP=56 python buttons.py out                # all, about 10 s each; or: buttons.py out nade armor
python pack.py out ../..                    # -> src/assets/hud.webp
```

- `buttons.py`: the models come from `../tools` and `../loot`, only the chevrons, the vest and the pile of sandbags are
  built here. `ALL` = which way each is turned and how high the camera stands. The light is hard and comes from behind on
  both sides: the picture has to stand out on dark glass, one centimeter wide.
- The order on the sheet is `HUD_PICS` in `src/hudArt.ts`. A new picture: a line there and one in `ALL`.
- `src/hudArt.ts` draws everything solid on the screen during a run: glass buttons, badges, boss faces (cut out of the
  portraits in `src/foes.ts`), sticks, the frame around your gun. `src/hud.ts` has the text and the bars.
