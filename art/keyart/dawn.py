"""The end of the story: the sun comes up over the street of the title, the swarm lies there, the helicopter is here.

  python dawn.py build <file.blend>                          models everything once
  python dawn.py <out.exr> <file.blend> <layer>              lights it and renders one layer:
      all     everything, for a look
      bg      the street without the helicopter, but with its shadow and its light
      air     the part of the sky with the helicopter in it, and `ghost` its outline: comp.py cuts it out with those
      hero, mask   the soldier, and their jacket

The same camera and the same layers as scene.py, so comp.py, pack.py and the game treat both pictures alike.
"""
import math
import os
import random
import sys

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '..', 'chopper')]
import scene as S  # noqa: E402
import hero  # noqa: E402
import model  # noqa: E402
from model import kit  # noqa: E402

op, env = S.op, S.env
OUT, BLEND, LAYER = S.OUT, S.BLEND, S.LAYER
HERO = Vector((-0.62, 2.7, 0))
FACE = math.radians(58)
SUN = Vector((0.255, 1.0, env('SUNZ', 0.098))).normalized()
CHOPPER = Vector((9.6, 34, 5.6))
UNIT = 0.078  # one game unit of the helicopter in metres


def dead():
    """On their backs or on their side, most of them where the last fight was."""
    out = []
    for k, x, y, s, pose, yaw, roll, z in [
        ('tank', 3.3, 7.4, 0.85, 0, 2.2, 2.9, 0.46),
        ('walker', 1.25, 5.6, 0.60, 0, 0.9, 3.0, 0.30),
        ('runner', 2.35, 5.0, 0.55, 1, 4.0, 2.7, 0.24),
        ('soldier', -1.9, 6.9, 0.64, 1, 1.4, 3.3, 0.32),
        ('dog', 0.35, 7.9, 0.5, 0, 5.2, 2.8, 0.24),
        ('leaper', 5.1, 6.1, 0.58, 1, 0.4, 3.1, 0.28),
        ('mutant', -3.6, 9.4, 0.8, 0, 2.7, 2.8, 0.42),
        ('walker', 1.7, 10.8, 0.62, 1, 3.3, 2.9, 0.30),
        ('soldier', 5.4, 10.2, 0.66, 0, 5.8, 3.2, 0.32),
        ('runner', -0.7, 11.8, 0.56, 0, 0.2, 2.8, 0.25),
        ('tank', -1.9, 15.0, 0.9, 0, 4.4, 3.0, 0.48),
        ('walker', 3.4, 14.6, 0.62, 0, 1.9, 3.2, 0.30),
        ('screamer', 7.6, 13.8, 0.62, 0, 2.4, 2.9, 0.30),
    ]:
        e = S.bug(k, x, y, s, pose)
        e.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(roll, 4, 'X') @ Matrix.Scale(s, 4)
        out.append(e)
    return out


def facade():
    """Walls with rows of windows, most of them black, some broken, a few with somebody at home."""
    m = bpy.data.materials.new('facade')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    geo = N.new('ShaderNodeNewGeometry')
    p, q = N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeSeparateXYZ')
    L.new(geo.outputs['Position'], p.inputs[0])
    L.new(geo.outputs['Normal'], q.inputs[0])

    def f(kind, a, b=0.0, c=0.0):
        n = N.new('ShaderNodeMath')
        n.operation = kind
        for i, v in enumerate((a, b, c)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L.new(v, n.inputs[i])
        return n.outputs[0]
    front = f('GREATER_THAN', f('ABSOLUTE', q.outputs[1]), 0.5)
    wall = f('LESS_THAN', f('ABSOLUTE', q.outputs[2]), 0.5)
    u = f('ADD', f('MULTIPLY', p.outputs[0], front), f('MULTIPLY', p.outputs[1], f('SUBTRACT', 1.0, front)))
    a, h = f('DIVIDE', u, 1.25), f('DIVIDE', p.outputs[2], 1.75)
    hole = lambda v, lo, hi: f('MULTIPLY', f('GREATER_THAN', f('FRACT', v), lo), f('LESS_THAN', f('FRACT', v), hi))  # noqa: E731
    win = f('MULTIPLY', f('MULTIPLY', hole(a, 0.22, 0.80), hole(h, 0.30, 0.86)), wall)
    cell = N.new('ShaderNodeCombineXYZ')
    L.new(f('FLOOR', a), cell.inputs[0])
    L.new(f('FLOOR', h), cell.inputs[1])
    L.new(f('FLOOR', f('DIVIDE', p.outputs[1], 9.0)), cell.inputs[2])
    dice = N.new('ShaderNodeTexWhiteNoise')
    L.new(cell.outputs[0], dice.inputs['Vector'])
    stain = N.new('ShaderNodeTexNoise')
    stain.inputs['Scale'].default_value, stain.inputs['Detail'].default_value = 0.35, 8
    L.new(geo.outputs['Position'], stain.inputs['Vector'])
    col = N.new('ShaderNodeValToRGB')
    e = col.color_ramp.elements
    e[0].position, e[0].color = 0.32, (0.045, 0.042, 0.042, 1)
    e[1].position, e[1].color = 0.70, (0.17, 0.155, 0.145, 1)
    L.new(stain.outputs[0], col.inputs[0])
    paint = N.new('ShaderNodeMix')
    paint.data_type = 'RGBA'
    L.new(win, paint.inputs[0])
    L.new(col.outputs[0], paint.inputs[6])
    paint.inputs[7].default_value = (0.006, 0.007, 0.010, 1)
    L.new(paint.outputs[2], b.inputs['Base Color'])
    # Glass where it is still whole: it shines, holes do not.
    whole = f('MULTIPLY', win, f('GREATER_THAN', dice.outputs[0], 0.45))
    L.new(f('SUBTRACT', 0.92, f('MULTIPLY', whole, 0.80)), b.inputs['Roughness'])
    b.inputs['Emission Color'].default_value = (1.0, 0.56, 0.22, 1)
    L.new(f('MULTIPLY', f('MULTIPLY', win, f('GREATER_THAN', dice.outputs[0], 0.975)), 1.6), b.inputs['Emission Strength'])
    return m


def city():
    """Towers at both sides, and a gap between them for the sun, the helicopter and a raised fist."""
    rnd = random.Random(int(env('CITY', 11)))
    wall, metal = facade(), op.mat('pole', (0.05, 0.055, 0.06), rough=0.5, metal=0.7)
    box = lambda x, y, z, w, d, h, m=wall: op.prim_box('house', (x, y, z + h / 2), (w, d, h), m, bevel=0, sub=0)  # noqa: E731

    def most(at):
        """The highest a roof may be, by direction (sideways per metre of distance)."""
        if -0.43 < at < -0.02:
            return 0.055
        if -0.02 <= at < 0.52:
            return 0.075
        return 0.36
    for y, wide, low in ((104, 94, 0.45), (74, 66, 0.55), (50, 46, 0.6)):
        x = -wide
        while x < wide:
            w = rnd.uniform(5, 10) * (1 + (y - 50) / 90)
            top = min(most(x / y), most((x + w) / y), most((x + w / 2) / y))
            h = 1.22 + y * top * rnd.uniform(low, 1.0)
            cx, d = x + w / 2, rnd.uniform(5, 9)
            box(cx, y, 0, w * 0.95, d, h)
            box(cx, y, h, w * 0.98, d + 0.3, 0.35)
            if h > 9:
                k = rnd.uniform(0.45, 0.75)
                up = rnd.uniform(1.5, 5)
                box(cx + w * rnd.uniform(-0.1, 0.1), y, h, w * k, d * k, up)
                h += up
                if rnd.random() < 0.6:
                    ax = cx + w * rnd.uniform(-0.15, 0.15)
                    op.tube('mast', [(ax, y, h), (ax, y, h + 2.4), (ax, y, h + 4.8)], 0.07, metal)
                    op.tube('arm', [(ax - 0.6, y, h + 3.2), (ax, y, h + 3.2), (ax + 0.6, y, h + 3.2)], 0.045, metal)
            for _ in range(rnd.choice((1, 2, 3))):  # boxes, vents and tanks on the roof
                a = cx + w * rnd.uniform(-0.36, 0.36)
                if rnd.random() < 0.35:
                    op.prim_cyl('tank', (a, y - 1, h + 0.9), 0.7, 1.3, metal, bevel=0.03)
                else:
                    box(a, y - rnd.uniform(0, 2), h + 0.2, rnd.uniform(0.6, 1.6), 1.2, rnd.uniform(0.4, 1.0), metal)
            x += w * rnd.uniform(1.0, 1.12)
    # Far away, a crane that stopped in the middle of its work.
    x, y, h = 5.0, 106, 13.5
    bar = lambda *pts, r=0.14: op.tube('crane', [Vector(v) for v in pts], r, metal)  # noqa: E731
    for s in (-0.6, 0.6):
        bar((x + s, y, 0), (x + s, y, h / 2), (x + s, y, h))
    for i in range(12):
        z = i * h / 12
        bar((x - 0.6, y, z), (x, y, z + h / 24), (x + 0.6, y, z + h / 12), r=0.08)
    for a, b in ((0.2, 0.2), (1.4, 0.4)):
        bar((x + 5, y, h + a), (x - 6, y, h + (a + b) / 2), (x - 17, y, h + b))
    for i in range(17):
        a = x + 3 - i * 1.15
        bar((a, y, h + 0.2), (a - 0.3, y, h + 0.7), (a - 0.58, y, h + 1.2), r=0.06)
    bar((x, y, h), (x, y, h + 1.8), (x, y, h + 3.6))
    bar((x, y, h + 3.6), (x - 7, y, h + 2.4), (x - 14, y, h + 0.9), r=0.05)
    bar((x - 13, y, h), (x - 13, y, h - 2), (x - 13, y, h - 4), r=0.05)
    box(x + 4, y, h - 1.5, 2.0, 1.2, 1.7, metal)
    # Street lamps, all of them out.
    for px, py in ((-11.5, 19), (12.8, 21), (-13.5, 33), (15.5, 36)):
        s = 1 if px < 0 else -1
        op.tube('pole', [(px, py, 0), (px, py, 3.4), (px, py, 5.2), (px + s * 0.5, py, 5.75), (px + s * 1.5, py, 5.8)], 0.07, metal)
        op.prim_box('head', (px + s * 1.7, py, 5.76), (0.7, 0.26, 0.12), metal, bevel=0.03)


def chopper():
    """Coming in along the street, nose to the left and a little down. Its blades turn too fast to be seen."""
    kit._mats.clear()
    before = set(bpy.data.objects)
    model.body()
    still = [o for o in bpy.data.objects if o not in before]
    blades = [o for o in model.rotor() if o.name]
    hub = [o for o in bpy.data.objects if o not in before and o not in still and o not in blades]
    for m in kit._mats.values():
        for n in m.node_tree.nodes:
            if n.type == 'BEVEL':
                n.inputs['Radius'].default_value *= UNIT
            if n.type == 'AMBIENT_OCCLUSION':
                n.inputs['Distance'].default_value *= UNIT
    # Each blade is there many times, each time nearly see-through, until they are one even disc: ending.css turns it.
    air = bpy.data.materials.new('blur')
    air.use_nodes = True
    N, L = air.node_tree.nodes, air.node_tree.links
    mix, clear, dark = N.new('ShaderNodeMixShader'), N.new('ShaderNodeBsdfTransparent'), N['Principled BSDF']
    dark.inputs['Base Color'].default_value = (0.03, 0.03, 0.035, 1)
    dark.inputs['Roughness'].default_value = 0.5
    mix.inputs[0].default_value = env('DISC', 0.07)
    L.new(clear.outputs[0], mix.inputs[1])
    L.new(dark.outputs[0], mix.inputs[2])
    L.new(mix.outputs[0], N['Material Output'].inputs['Surface'])
    copies = []
    n = 37
    for o in blades:
        o.data.materials.clear()
        o.data.materials.append(air)
        for i in range(1, n):
            q = o.copy()
            q.rotation_euler.z += math.radians(i * 90 / n)
            op.link(q)
            copies.append(q)
    root = op.link(bpy.data.objects.new('chopper', None))
    every = still + blades + hub + copies
    for o in every:
        o.parent = root
    root.matrix_world = Matrix.Translation(CHOPPER) @ Matrix.Rotation(math.radians(env('CY', 218)), 4, 'Z') @ Matrix.Rotation(math.radians(7), 4, 'Y') @ Matrix.Rotation(math.radians(env('CR', -9)), 4, 'X') @ Matrix.Scale(UNIT, 4)
    return [root, *every]


def sky():
    """Gold at the edge, rose above it, still night at the top, and thin clouds that catch the light from below."""
    op.world((0, 0, 0), 1.0)
    t = bpy.context.scene.world.node_tree
    N, L = t.nodes, t.links
    bg = N['Background']
    ray = N.new('ShaderNodeTexCoord').outputs['Generated']
    xyz = N.new('ShaderNodeSeparateXYZ')
    L.new(ray, xyz.inputs[0])

    def ramp(v, stops):
        r = N.new('ShaderNodeValToRGB')
        e = r.color_ramp.elements
        while len(e) < len(stops):
            e.new(0.5)
        for q, (at, col) in zip(e, stops):
            q.position, q.color = at, (*col, 1)
        L.new(v, r.inputs[0])
        return r.outputs[0]

    def math_(kind, a, b=None, c=None):
        m = N.new('ShaderNodeMath')
        m.operation = kind
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                m.inputs[i].default_value = v
            else:
                L.new(v, m.inputs[i])
        return m.outputs[0]

    def mix(kind, k, a, b):
        m = N.new('ShaderNodeMix')
        m.data_type, m.blend_type = 'RGBA', kind
        for i, v in ((0, k), (6, a), (7, b)):
            if isinstance(v, (int, float, tuple)):
                m.inputs[i].default_value = v
            else:
                L.new(v, m.inputs[i])
        return m.outputs[2]
    z = xyz.outputs[2]
    base = ramp(z, [(0.0, (1.25, 0.46, 0.13)), (0.07, (1.05, 0.45, 0.20)), (0.17, (0.62, 0.34, 0.30)), (0.34, (0.20, 0.23, 0.36)), (0.8, (0.03, 0.06, 0.15))])
    dot = N.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = SUN
    L.new(ray, dot.inputs[0])
    near = math_('MAXIMUM', dot.outputs['Value'], 0.0)
    halo = math_('ADD', math_('MULTIPLY', math_('POWER', near, 90.0), 1.5), math_('MULTIPLY', math_('POWER', near, 900.0), 5.0))
    disc = math_('MULTIPLY', math_('GREATER_THAN', near, math.cos(math.radians(1.15))), env('DISC', 60))
    lit = mix('ADD', 1.0, base, mix('MULTIPLY', 1.0, (1.0, 0.52, 0.20, 1), halo))
    lit = mix('ADD', 1.0, lit, mix('MULTIPLY', 1.0, (1.0, 0.72, 0.42, 1), disc))
    # Clouds lie flat: what is low in the sky is far away.
    flat = N.new('ShaderNodeCombineXYZ')
    low = math_('ADD', math_('MAXIMUM', z, 0.0), 0.07)
    L.new(math_('DIVIDE', xyz.outputs[0], low), flat.inputs[0])
    L.new(math_('DIVIDE', xyz.outputs[1], low), flat.inputs[1])
    n = N.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Roughness'].default_value = 0.42, 8, 0.58
    n.inputs['Distortion'].default_value = 0.5
    L.new(flat.outputs[0], n.inputs['Vector'])
    much = N.new('ShaderNodeMapRange')
    much.interpolation_type = 'SMOOTHSTEP'
    much.inputs[1].default_value, much.inputs[2].default_value, much.inputs[4].default_value = 0.50, 0.70, 0.85
    L.new(n.outputs[0], much.inputs[0])
    cloud = ramp(z, [(0.0, (1.9, 0.70, 0.22)), (0.10, (1.7, 0.56, 0.26)), (0.24, (0.95, 0.38, 0.32)), (0.5, (0.22, 0.20, 0.30)), (1.0, (0.10, 0.12, 0.2))])
    L.new(mix('MIX', much.outputs[0], lit, cloud), bg.inputs[0])
    bg.inputs[1].default_value = env('SKY', 1.0)


def build(path):
    op.reset()
    S.faces.wear()
    g = hero.build(os.environ.get('GUN', 'minigun'), 'won')
    root = op.link(bpy.data.objects.new('soldier', None))
    for o in [o for o in bpy.data.objects if o is not root and o.parent is None]:
        o.parent = root
    root.matrix_world = Matrix.Translation(HERO) @ Matrix.Rotation(FACE, 4, 'Z')
    bpy.context.view_layer.update()
    S.bake_all(list(bpy.data.objects))
    S.tag('hero', list(bpy.data.objects))
    if env('ONLY', 0):  # the pose on its own, in seconds
        for c in ('street', 'swarm', 'chopper'):
            S.tag(c, [])
        return bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(path))
    n = set(bpy.data.objects)

    def fresh():
        nonlocal n
        new = [o for o in bpy.data.objects if o not in n]
        n = set(bpy.data.objects)
        return new
    S.ground((0.40, 0.55))
    city()
    coal = op.mat('coal', (0.035, 0.02, 0.016), rough=0.55, metal=0.3, bump=0.5, bump_scale=30)
    S.wreck(-6.6, 11.5, 0.5, coal)
    S.wreck(11.5, 15.0, -0.6, coal)
    new = fresh()
    S.bake_all(new)
    S.tag('street', new)
    S.tag('swarm', dead())
    n = set(bpy.data.objects)
    S.tag('chopper', chopper())
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(path))


def shoot():
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(BLEND))
    sc = op.setup_cycles(S.W, S.H, samples=S.SMP)
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = int(os.environ.get('THREADS', 4))
    sc.cycles.max_bounces, sc.cycles.volume_bounces = 5, 0
    sc.cycles.diffuse_bounces, sc.cycles.glossy_bounces, sc.cycles.transmission_bounces = 2, 3, 4
    sc.cycles.transparent_max_bounces = 40
    sc.cycles.sample_clamp_indirect, sc.cycles.sample_clamp_direct = 4, 30
    sc.render.film_transparent = LAYER in ('hero', 'mask', 'ghost')
    if LAYER in ('air', 'ghost'):
        sc.render.use_border = True
        sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = 0.50, 0.95, 0.55, 0.97
    layer = {c.name: c for c in bpy.data.collections}
    for m in bpy.data.materials:
        name = m.name.split('.')[0]
        if name == 'eyeball':  # nobody is home
            m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
    sky()
    if LAYER in ('all', 'bg', 'air') and env('FOG', 0.012) > 0:
        S.fog(env('FOG', 0.012))
        bpy.data.materials['fog'].node_tree.nodes['Volume Scatter'].inputs['Color'].default_value = (1.0, 0.86, 0.72, 1)
    d = bpy.data.lights.new('sun', 'SUN')
    d.energy, d.angle, d.color = env('SUN', 5), math.radians(1.4), (1.0, 0.56, 0.24)
    o = op.link(bpy.data.objects.new('sun', d))
    o.rotation_euler = (-SUN).to_track_quat('-Z', 'Y').to_euler()
    # The helicopter looks for a place to land.
    nose = CHOPPER + Vector((-3.4, -3.4, -0.6))
    S.lamp('SPOT', nose, (1.5, 13, 0), env('LAND', 9000), 0.15, (1.0, 0.93, 0.80), 22)
    # On the soldier: the morning from behind, the last of the night from the camera side.
    for q in (S.lamp('AREA', (0.9, 5.0, 2.6), HERO + Vector((0, 0, 1.4)), 170 * env('RIM', 1), 0.8, (1.0, 0.60, 0.26)),
              S.lamp('AREA', (-2.4, 4.4, 2.7), HERO + Vector((0, 0, 1.4)), 60 * env('RIM', 1), 0.8, (1.0, 0.50, 0.34)),
              S.lamp('AREA', (-0.9, 0.3, 2.3), HERO + Vector((0, 0, 1.2)), env('FILL', 26), 1.6, (0.70, 0.80, 1.0))):
        q.light_linking.receiver_collection = layer['hero']
    cam = op.camera(S.CAM, S.CAM + Vector((0, 5, env('TILT', 0.17))), lens=env('LENS', 26))
    cam.data.dof.use_dof = LAYER not in ('hero', 'mask')
    cam.data.dof.focus_distance = 6.0
    cam.data.dof.aperture_fstop = 2.8
    seen = {'all': layer, 'hero': ('hero',), 'mask': ('hero',), 'bg': ('street', 'swarm'), 'air': ('street', 'swarm', 'chopper'), 'ghost': ('chopper',)}[LAYER]
    for c in {'street', 'swarm', 'chopper', 'hero'}.difference(seen):
        for o in list(layer[c].all_objects):
            o.visible_camera = False
    if LAYER == 'mask':
        S.only_jacket(layer['hero'])
        sc.cycles.use_denoising = False
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '16'
    sc.render.filepath = os.path.abspath(OUT)
    bpy.ops.render.render(write_still=True)


if OUT == 'build':
    build(BLEND)
else:
    shoot()
