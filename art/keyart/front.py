"""The soldier of the title picture from the front, for the results screen when you make it out.

  python scene.py build scene.blend                       # once, see README
  python front.py scene.blend out/front.png               # the picture (transparent)
  python front.py scene.blend out/front-jacket.png mask   # white where the jacket is, for skins

W=, SMP= set the size and quality. ANG= (degrees off the soldier's nose), UP=, DIST=, LENS= move the camera.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hero  # noqa: E402

op = hero.op
BLEND, OUT = sys.argv[1:3]
MASK = 'mask' in sys.argv[3:]


def env(name, d):
    return float(os.environ.get(name, d))


HERO = Vector((-0.34, 2.75, 0))
FACE = math.radians(33)

bpy.ops.wm.open_mainfile(filepath=os.path.abspath(BLEND))
W = int(env('W', 560))
sc = op.setup_cycles(W, W, samples=int(env('SMP', 72)))
sc.cycles.max_bounces, sc.cycles.volume_bounces = 5, 0
sc.render.film_transparent = True
sc.view_settings.view_transform = 'Khronos PBR Neutral'
sc.view_settings.look = 'None'
sc.view_settings.exposure = env('EXP', 0)
C = {c.name: c for c in bpy.data.collections}
for name in ('street', 'swarm', 'flash', 'casings'):
    for o in list(C[name].all_objects):
        bpy.data.objects.remove(o, do_unlink=True)
for o in [o for o in bpy.data.objects if o.type == 'LIGHT']:
    bpy.data.objects.remove(o, do_unlink=True)
op.world((0.05, 0.065, 0.09), env('SKY', 0.35))

look = HERO + Vector((0, 0, env('LOOK', 1.33)))
a = FACE + math.radians(env('ANG', -20))


def at(deg, r, z):
    """Around the soldier, in degrees from the camera."""
    t = a + math.radians(deg)
    return HERO + Vector((math.cos(t) * r, math.sin(t) * r, z))


def lamp(loc, power, size, color):
    d = bpy.data.lights.new('l', 'AREA')
    d.energy, d.size, d.color = power, size, color
    o = op.link(bpy.data.objects.new('l', d))
    o.location = loc
    o.rotation_euler = (look - loc).to_track_quat('-Z', 'Y').to_euler()


lamp(at(env('KEYA', -56), 2.4, 2.7), env('KEY', 230), 0.7, (1.0, 0.92, 0.80))
lamp(at(-50, 2.6, 1.3), env('FILL', 28), 1.6, (0.62, 0.80, 1.0))
lamp(at(150, 2.2, 2.4), env('RIM', 1100), 0.7, (0.36, 0.95, 0.66))
lamp(at(-140, 2.2, 2.2), env('RIM', 1100) * 0.8, 0.7, (1.0, 0.72, 0.36))
op.camera(at(0, env('DIST', 1.6), env('UP', 1.12)), look, lens=env('LENS', 42))
if MASK:
    on = op.mat('on', (1, 1, 1), emit=(1, 1, 1), emit_str=1)
    for o in list(C['hero'].all_objects):
        if o.type in ('MESH', 'CURVE'):
            if o.data.materials and o.data.materials[0].name.startswith('puffer'):
                o.data.materials[0] = on
            else:
                o.is_holdout = True
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = 0
    sc.cycles.use_denoising = False
    sc.cycles.samples = 16
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
sc.render.filepath = os.path.abspath(OUT)
bpy.ops.render.render(write_still=True)
