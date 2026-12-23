"""Renders the tools from straight above. Usage: SMP=48 python render.py <out dir> [name...]
FROM=../fx/pieces.py renders the things in that file instead."""
import importlib.util
import json
import math
import os
import sys

here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
spec = importlib.util.spec_from_file_location('pieces', os.path.join(here, os.environ.get('FROM', 'things.py')))
pieces = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pieces)  # brings bpy along
THINGS, kit = pieces.THINGS, pieces.kit
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

out, only = sys.argv[1], sys.argv[2:]
os.makedirs(out, exist_ok=True)
PX = int(os.environ.get('PX', 6))


def extent():
    dg = bpy.context.evaluated_depsgraph_get()
    lo, hi = [1e9] * 3, [-1e9] * 3
    for o in bpy.context.scene.objects:
        if o.type in ('MESH', 'CURVE', 'FONT'):
            e = o.evaluated_get(dg)
            me = e.to_mesh()
            for v in me.vertices:
                p = e.matrix_world @ v.co
                for i in range(3):
                    lo[i], hi[i] = min(lo[i], p[i]), max(hi[i], p[i])
            e.to_mesh_clear()
    return lo, hi


def sky():
    """Bright in the upper left, dark in the lower right: metal needs something to mirror."""
    t = bpy.context.scene.world.node_tree
    bg, tc, d, r = t.nodes['Background'], t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeVectorMath'), t.nodes.new('ShaderNodeValToRGB')
    d.operation = 'DOT_PRODUCT'
    d.inputs[1].default_value = Vector((-0.45, 0.50, 0.74)).normalized()
    t.links.new(tc.outputs['Generated'], d.inputs[0])
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0.05, (0.03, 0.045, 0.08, 1)
    e[1].position, e[1].color = 1.0, (1.6, 1.62, 1.66, 1)
    e.new(0.55).color = (0.18, 0.22, 0.30, 1)
    e.new(0.82).color = (0.56, 0.63, 0.74, 1)
    t.links.new(d.outputs['Value'], r.inputs['Fac'])
    t.links.new(r.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.85


for name, (build, turns) in THINGS.items():
    if only and name not in only:
        continue
    kit.start()
    s = bpy.context.scene
    build()
    bpy.context.view_layer.update()
    lo, hi = extent()
    # Everything keeps its pivot in the middle of the picture, so the game can turn it.
    hw, hh = max(-lo[0], hi[0]) + 1.5, max(-lo[1], hi[1]) + 1.5
    cam = bpy.data.cameras.new('c')
    cam.type, cam.clip_end = 'ORTHO', 1000
    cam.ortho_scale = 2 * max(hw, hh)
    o = bpy.data.objects.new('c', cam)
    o.location = (0, 0, hi[2] + 200)
    s.collection.objects.link(o)
    s.camera = o
    top = hi[2] + 60
    k = 0.75 if turns else 1.0
    kit._area((-46 * k, 52 * k, top), (0, 0, 0), (40, 40), 52000, (1.0, 0.96, 0.90))
    kit._area((58, -34, top - 10), (0, 0, 0), (30, 50), 17000, (0.70, 0.84, 1.0))
    if turns:
        kit._area((0, 0, top + 40), (0, 0, 0), (60, 60), 15000)
    sky()
    s.view_settings.exposure = 0.12
    s.render.resolution_x, s.render.resolution_y = round(2 * hw * PX), round(2 * hh * PX)
    s.render.image_settings.file_format, s.render.image_settings.color_mode = 'PNG', 'RGBA'
    s.render.filepath = f'{out}/{name}.png'
    bpy.ops.render.render(write_still=True)
    json.dump({'px': PX, 'turns': turns}, open(f'{out}/{name}.json', 'w'))
    print('rendered', name, math.ceil(2 * hw), math.ceil(2 * hh))
