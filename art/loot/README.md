# Loot (Blender)

What the swarm drops, seen from above: a coin with a skull, an XP crystal and the big cluster bosses leave, a medkit, a
supply crate.

```bash
SMP=40 PX=8 python loot.py out              # all, or: loot.py out coin gem
python pack.py out ../..                    # -> src/assets/loot.webp + src/lootAtlas.ts
```

- `loot.py`: the models. One unit is one unit in the game. Coins and crystals turn around the axis that points up the
  screen until they look the same again (`THINGS` at the end), so 8 to 12 pictures make an endless spin.
- Gold and stone get their color from paints of their own (`gilt`, `stone`): real gold turns olive in the dark.
- `src/loot.ts` draws them, with their shadow, their bounce and the beam of light over a crate; `lightPickups()` in
  `src/game.ts` lights them. One glow per heap of crystals: added up they would burn to white.
- A Gobbler in disguise uses the same picture, light and shadow as a crate. Keep it that way, or it gives itself away.
