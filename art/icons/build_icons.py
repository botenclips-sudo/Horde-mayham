"""Turns flat icon pictures into small 3D emblems.

Usage: python build_icons.py <icons.json> <out dir> [emoji...]
icons.json is the one in the npm package @iconify-json/game-icons.
"""
import json
import math
import os
import sys

import bpy
import addon_utils

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from icons import ICONS

src, out = sys.argv[1:3]
only = sys.argv[3:]
art = json.load(open(src))['icons']
os.makedirs(out, exist_ok=True)
SIZE = int(os.environ.get('W', 128))

bpy.ops.wm.read_factory_settings(use_empty=True)
addon_utils.enable('io_curve_svg')
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = int(os.environ.get('SMP', 32))
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 4
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = SIZE
sc.view_settings.view_transform = 'Khronos PBR Neutral'


def material(name, color, rough, metal=0.0, coat=0.0, facets=0.0):
    """Paint, lighter toward the top. `facets` gives every separate piece its own shade."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    if coat:
        pos, sep = t.nodes.new('ShaderNodeNewGeometry'), t.nodes.new('ShaderNodeSeparateXYZ')
        ramp, mix = t.nodes.new('ShaderNodeMapRange'), t.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        ramp.inputs['From Min'].default_value, ramp.inputs['From Max'].default_value = -0.5, 0.5
        mix.inputs['A'].default_value = (*(c ** 1.5 * 0.62 for c in color), 1)
        mix.inputs['B'].default_value = (*(min(1, c * 1.12 + 0.03) for c in color), 1)
        t.links.new(pos.outputs['Position'], sep.inputs[0])
        t.links.new(sep.outputs['Y'], ramp.inputs['Value'])
        k = ramp.outputs[0]
        if facets:
            add = t.nodes.new('ShaderNodeMath')
            add.operation = 'MULTIPLY_ADD'
            t.links.new(pos.outputs['Random Per Island'], add.inputs[0])
            add.inputs[1].default_value = facets
            t.links.new(k, add.inputs[2])
            k = add.outputs[0]
        t.links.new(k, mix.inputs['Factor'])
        t.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.12
    return m


def light(loc, energy, size, color):
    d = bpy.data.lights.new('l', 'AREA')
    d.energy, d.size, d.color = energy, size, color
    o = bpy.data.objects.new('l', d)
    sc.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (-o.location).to_track_quat('-Z', 'Y').to_euler()


world = bpy.data.worlds.new('w')
sc.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.75, 0.85, 1.0, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 0.5
light((-1.5, 1.9, 1.5), 85, 0.7, (1, 0.96, 0.88))
light((1.9, -1.4, 0.7), 26, 0.8, (0.6, 0.8, 1.0))
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 1.16
cam.location = (0, 0, 5)
sc.collection.objects.link(cam)
sc.camera = cam
back = material('back', (0.006, 0.008, 0.01), 0.6)


def emblem(name, color):
    """Loads one picture as a filled outline, one unit across, and gives it depth."""
    f = f'{out}/{name}.svg'
    open(f, 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">{art[name]["body"].replace("currentColor", "#000")}</svg>')
    before = set(bpy.data.objects)
    bpy.ops.import_curve.svg(filepath=f)
    os.remove(f)
    obs = [o for o in bpy.data.objects if o not in before]
    pts = [o.matrix_world @ p.co for o in obs for s in o.data.splines for p in s.bezier_points]
    x0, x1 = min(p.x for p in pts), max(p.x for p in pts)
    y0, y1 = min(p.y for p in pts), max(p.y for p in pts)
    k = 1 / max(x1 - x0, y1 - y0)
    paint = material(name, color, 0.3, coat=0.8, facets=0.7 if name == 'cut-diamond' else 0)
    for o in obs:
        for s in o.data.splines:
            for p in s.bezier_points:
                for a in ('co', 'handle_left', 'handle_right'):
                    v = getattr(p, a)
                    setattr(p, a, ((v.x - (x0 + x1) / 2) * k, (v.y - (y0 + y1) / 2) * k, 0))
        d = o.data
        d.materials.clear()
        d.materials.append(paint)
        d.dimensions = '2D'
        d.fill_mode = 'BOTH'
        d.extrude = 0.05
        d.bevel_depth = 0.02
        d.bevel_resolution = 3
        if name == 'brain':
            d.offset = -0.011  # wider folds, or it is a pink blob at text size
        # The dark plate behind it: the same shape, a little fatter.
        b = o.copy()
        b.data = d.copy()
        sc.collection.objects.link(b)
        b.data.materials.clear()
        b.data.materials.append(back)
        b.data.bevel_depth = 0.0
        b.data.offset = 0.036
        b.data.extrude = 0.02
        b.location.z = -0.08
        obs = obs + [b]
    return obs


for e, (name, color) in ICONS.items():
    if (only and e not in only) or not color:
        continue
    obs = emblem(name, color)
    sc.render.filepath = f'{out}/{ord(e[0]):x}.png'
    bpy.ops.render.render(write_still=True)
    for o in obs:
        bpy.data.objects.remove(o)
    print('icon', e, name, flush=True)
