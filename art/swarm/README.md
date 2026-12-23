# Swarm enemies (Blender)

Every enemy kind has an original alien-bug design, modelled, shaded and posed procedurally in
Blender (tested with Blender 5.3 via the `bpy` Python module). The look is a chitinous hive
swarm kept friendly: chunky rounded shell plates, big glossy eyes with catchlights, ivory claws
and spines, soft glowing sacs, no gore.

```bash
python build_swarm.py sprites out/            # all kinds: walk0..walk5 + attack, top-down
python build_swarm.py sprites out/ walker tank # just some kinds (CELL=, SMP=, ONLY= env vars)
python build_swarm.py showcase out/ drones    # HD 3/4 lineup: drones | specials | heavies | bosses
python build_swarm.py turn out/ reaper -35    # HD close-up of one creature (ATTACK=1 for the attack pose)
python pack_swarm.py out/ ../..               # -> src/assets/swarm/<kind>.webp + src/swarmMeta.ts
```

Models are built in R units (1 Blender unit = the enemy's collision radius), facing +X. Each
kind in `KINDS` has a builder, a palette, the sprite span in R units and a cell size in pixels.
The sun is nearly overhead on purpose: sprites rotate with the enemy, so the baked shadow must
stay a soft pool under the body.

Each frame also gets an emission-only `_glow` render (glowing sacs, bio-light markings,
crystals; everything else held out). The game adds it in its glow pass, after the flashlight
darkness, so the swarm stays readable in the dark (skipped in the low-fps lite mode).

In game (`src/swarmArt.ts`) a frame is one drawImage plus a soft cool rim baked around the body. Hit/frozen/burn tints, three hue
variants and the wounded look (cracks + ichor) are baked lazily per frame. The pause menu has
an "Enemies: Swarm / Classic" switch; classic is also the fallback while a strip loads.

## Boss rigs (animated parts)

The seven bosses are not sprite strips any more: `build_rig.py` builds each one as separate HD
parts (body, abdomen / shell / brain, head, mandible, each leg's femur and tibia, scythe or claw
segments and pincer fingers, wings, elytra, tendril segments) and renders every part on its own
with a tight top-down camera at `PPU` pixels per R unit (200 by default, the old strips were
~147). `pack_rig.py` packs them into one atlas per boss plus a half-size glow atlas.

```bash
python build_rig.py out/rig                 # all bosses (one bpy process per boss is safest)
python build_rig.py out/rig titan reaper    # just some
python build_rig.py out/rig --preview titan # HD 3/4 shot of the assembled rest pose
python pack_rig.py out/rig ../..            # -> src/assets/rig/<boss>.webp + src/rigMeta.ts
```

Only the right-hand copy of a mirrored limb is rendered; the game flips it. `src/bossRig.ts`
puts the parts back together: legs use 2-bone IK onto feet planted on the floor, everything else
sits on springs (idle sway, windup, strike, overshoot), and a shot flashes and kicks the part it
hit while the game sprays sparks (hard parts) or goo (soft parts). `build_swarm.py` still lists
the bosses in `KINDS` for the HD showcase renders, but their sprite strips are no longer shipped.

## Portraits (results and revive screens)

`portraits.py` poses every enemy as a villain: angry eyes, lit from both sides, from its own camera
(`OWN` in the script for the ones that need it). `src/foes.ts` decides whose picture a death gets.

```bash
SMP=64 SIZE=512 python portraits.py out/foes                     # all 33, about 10 minutes; or name some
cd ../results && SMP=80 SIZE=512 python hazards.py out/foes      # the subway train, a barrel, a grenade
python art/swarm/pack_portraits.py out/foes .                    # from the repo root -> src/assets/foes/*.webp
```
