"""The app icon: the hive queen, face to face. Built for one angle, from the swarm's own materials.

  SIZE=1024 SMP=96 python icon.py face.png      renders the head, see-through behind it
  python pack.py face.png ../../public          backdrop, glow, and every size the phone asks for
"""
import math
import os
import sys

OUT = sys.argv[1]
sys.argv = [sys.argv[0], '', '']
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'swarm'))
import bpy  # noqa: E402
import build_swarm as sw  # noqa: E402

SIZE, SMP = int(os.environ.get('SIZE', 512)), int(os.environ.get('SMP', 32))
SIDES = (-1, 1)

sw.reset()
k = sw.Kit(dict(sw.PAL['queen'], shell='#7a2f9a', groove='#240c34', accent='#e88aff', skin='#c46a9a', eye='#ffd23a'))
lava = sw.mat('lava', '#ff8a00', rough=0.15, coat=1.0, emit='#ff5a00', emit_str=1.3)
core = sw.mat('core', '#ffd000', rough=0.15, coat=1.0, emit='#ffc400', emit_str=2.0)
brow = sw.mat('brow', '#b04ad6', rough=0.3, coat=0.8, coat_rough=0.1, sss=0.05, fine=0.25, ao=0.7, edge=('#ffb8ff', 0.7))
slit = sw.mat('slit', '#140402', rough=0.1, coat=1.0)
maw = sw.mat('maw', '#d01a08', rough=0.6, emit='#e01800', emit_str=0.8)
gum = sw.mat('gum', '#6a1230', rough=0.35, coat=0.8, sss=0.3)

# Skull, and the plates that overlap up the forehead.
sw.ellipsoid('skull', (0, 0, 0.05), (1.0, 1.12, 0.92), k.shell, seg=64)
sw.ellipsoid('snout', (0.42, 0, -0.34), (0.72, 0.80, 0.52), k.plate, seg=48)
for i, (x, z, w) in enumerate([(-0.30, 0.52, 1.02), (0.05, 0.50, 0.84), (0.36, 0.42, 0.60)]):
    sw.armor(f'crest{i}', (x, 0, z), (0.62, w, 0.52), k.plate, cut=-0.1, thick=0.09, rot=(0, 0.42 + i * 0.12, 0))
for s in SIDES:
    # Eyes: burning, slit, and cut off by a heavy brow that slopes to the nose.
    at = (0.80, s * 0.46, 0.18)
    sw.ellipsoid(f'socket{s}', (0.70, s * 0.46, 0.17), (0.30, 0.40, 0.33), k.groove, rot=(s * 0.35, 0, 0))
    sw.ellipsoid(f'eye{s}', at, (0.27, 0.335, 0.255), lava, rot=(s * 0.35, 0, 0))
    sw.ellipsoid(f'core{s}', (0.88, s * 0.44, 0.17), (0.215, 0.215, 0.17), core, rot=(s * 0.35, 0, 0))
    sw.ellipsoid(f'slit{s}', (1.045, s * 0.415, 0.16), (0.07, 0.042, 0.155), slit, rot=(s * 0.12, 0, 0))
    sw.skin(f'brow{s}', [(0.98, s * 0.10, 0.20), (1.02, s * 0.32, 0.39), (0.88, s * 0.68, 0.60), (0.50, s * 1.02, 0.80)], [(0.08, 0.11), (0.14, 0.18), (0.15, 0.19), (0.02, 0.03)], brow, sub=3)
    # Two small eyes higher up: this is a bug.
    for y, z, r in ((0.17, 0.60, 0.075), (0.36, 0.74, 0.055)):
        sw.ellipsoid(f'small{s}{y}', (0.86 - z * 0.12, s * y, z), (r, r, r), core, seg=20)
    # Cheeks and their spikes.
    sw.ellipsoid(f'cheek{s}', (0.42, s * 0.80, -0.26), (0.46, 0.34, 0.34), k.plate, rot=(s * -0.4, 0, 0))
    for y, z, dy, dz, r in ((1.02, -0.08, 0.46, 0.04, 0.12), (0.98, 0.26, 0.50, 0.30, 0.13), (0.98, -0.42, 0.34, -0.20, 0.10)):
        sw.cone(f'spike{s}{z}', (0.25, s * y, z), (0.20, s * (y + dy), z + dz), r, k.bone, tip_r=0.012)
    # The big horns sweep up and in.
    sw.skin(f'horn{s}', [(0.02, s * 0.60, 0.62), (-0.02, s * 1.00, 0.94), (0.06, s * 1.12, 1.30), (0.22, s * 0.92, 1.62)], [0.25, 0.20, 0.125, 0.016], k.bone, sub=3)
    # Jaws: hooks that close under the teeth.
    sw.skin(f'jaw{s}', [(0.55, s * 0.74, -0.52), (1.02, s * 0.88, -0.78), (1.30, s * 0.62, -1.10), (1.34, s * 0.20, -1.20)], [0.21, 0.19, 0.13, 0.02], k.claw, sub=3)
    sw.cone(f'barb{s}', (1.22, s * 0.70, -0.98), (1.40, s * 0.44, -0.88), 0.075, k.claw, tip_r=0.01)

# The mouth, wide open, lit from inside.
sw.ellipsoid('lips', (0.86, 0, -0.52), (0.28, 0.56, 0.36), gum, seg=48)
sw.ellipsoid('maw', (1.02, 0, -0.53), (0.18, 0.46, 0.265), maw, seg=48)
for i in range(6):
    y = (i - 2.5) * 0.158
    drop = 0.27 - abs(i - 2.5) * 0.035
    top = -0.285 - (y / 0.5) ** 2 * 0.13
    sw.cone(f'up{i}', (1.13 - abs(y) * 0.18, y, top), (1.21 - abs(y) * 0.18, y * 0.92, top - drop), 0.062, k.claw, tip_r=0.01)
for i in range(5):
    y = (i - 2) * 0.165
    low = -0.79 + (y / 0.5) ** 2 * 0.12
    sw.cone(f'low{i}', (1.12 - abs(y) * 0.18, y, low), (1.20 - abs(y) * 0.18, y * 0.92, low + 0.20), 0.055, k.claw, tip_r=0.01)

sw.cycles(SIZE, SIZE, SMP)
# The filmic curve turns hot orange into peach; an icon wants it loud.
bpy.context.scene.view_settings.view_transform = 'Standard'
bpy.context.scene.view_settings.look = 'None'
bpy.context.scene.view_settings.exposure = -0.75
sw.world((0.05, 0.09, 0.16), 0.55)
sw.light('AREA', 'key', (4.2, -2.6, -1.2), (0.6, 0, 0), 520, 1.8, (1.0, 0.42, 0.10))
sw.light('AREA', 'fill', (4.4, 2.2, 3.2), (0.6, 0, 0.2), 520, 2.2, (0.72, 0.84, 1.0))
sw.light('AREA', 'rimL', (-1.8, -3.8, 2.4), (0, 0, 0.4), 1250, 1.2, (1.0, 0.78, 0.35))
sw.light('AREA', 'rimR', (-1.8, 3.8, 2.4), (0, 0, 0.4), 1250, 1.2, (0.30, 0.85, 1.0))
sw.camera((8.6, 0, 0.5), (0.4, 0, 0.15), 84)
sw.render(os.path.abspath(OUT))
