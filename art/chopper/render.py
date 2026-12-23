"""Renders the helicopter from straight above. Usage: SMP=40 PX=3 python render.py <out dir> [body] [rotor]"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import model  # noqa: E402
from model import kit  # noqa: E402

out, what = sys.argv[1], sys.argv[2:] or ['body', 'rotor']
PX = float(os.environ.get('PX', 3))
os.makedirs(out, exist_ok=True)
# The game always turns it by this much, so the light has to come from further back to end up in the upper left.
TURN = 0.42


def sun(d, power, soft, color, mirrored=True):
    l = bpy.data.lights.new('s', 'SUN')
    l.energy, l.angle, l.color = power, math.radians(soft), color
    o = bpy.data.objects.new('s', l)
    o.rotation_euler = (-Vector(d)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_glossy = mirrored
    bpy.context.scene.collection.objects.link(o)


def on_screen(x, y, z):
    """A direction given as seen on the screen (x right, y up), in the model's own space."""
    c, s = math.cos(TURN), math.sin(TURN)
    return (x * c - y * s, x * s + y * c, z)


def sky(t):
    """Bright where the moon is and dark across from it, so paint and glass have something to mirror."""
    bg, tc, d, r = t.nodes['Background'], t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeVectorMath'), t.nodes.new('ShaderNodeValToRGB')
    d.operation = 'DOT_PRODUCT'
    d.inputs[1].default_value = Vector(on_screen(-0.45, 0.5, 0.74)).normalized()
    t.links.new(tc.outputs['Generated'], d.inputs[0])
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0.10, (0.015, 0.024, 0.045, 1)
    e[1].position, e[1].color = 1.0, (0.95, 1.10, 1.40, 1)
    e.new(0.62).color = (0.10, 0.15, 0.25, 1)
    e.new(0.86).color = (0.30, 0.42, 0.62, 1)
    t.links.new(d.outputs['Value'], r.inputs['Fac'])
    t.links.new(r.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 1.0


for w in what:
    kit.start()
    s = bpy.context.scene
    s.view_settings.exposure = 0.1
    s.cycles.use_adaptive_sampling = True
    if w == 'body':
        model.body()
        x0, x1, y1 = -142, 74, 54
    else:
        model.rotor()
        x0, x1, y1 = -109, 109, 109
    sun(on_screen(-0.62, 0.62, 0.75), 3.4, 8, (0.86, 0.93, 1.0))
    sun(on_screen(0.8, -0.7, 0.42), 1.8, 14, (1.0, 0.60, 0.28), mirrored=False)  # it would leave a blob in the windscreen
    sky(s.world.node_tree)
    cam = bpy.data.cameras.new('c')
    cam.type, cam.clip_end, cam.ortho_scale = 'ORTHO', 2000, max(x1 - x0, 2 * y1)
    o = bpy.data.objects.new('c', cam)
    o.location = ((x0 + x1) / 2, 0, 500)
    s.collection.objects.link(o)
    s.camera = o
    s.render.resolution_x, s.render.resolution_y = round((x1 - x0) * PX), round(2 * y1 * PX)
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.render.filepath = f'{out}/{w}.png'
    bpy.ops.render.render(write_still=True)
    print('rendered', w, s.render.resolution_x, s.render.resolution_y)
