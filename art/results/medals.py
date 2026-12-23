"""The metal of the results screen: an empty gold medal, an empty steel plate, and a mission star, won and not won.

  SMP=96 W=256 python medals.py out/ [name ...]     # -> out/<name>.png
  python pack.py out/ ../../src/assets/medals.webp

The game puts its own icon (or a perk, or a gun) on the medal and the plate.
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

out, only = sys.argv[1], sys.argv[2:]
os.makedirs(out, exist_ok=True)
W = int(os.environ.get('W', 256))
TAU = math.tau


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = int(os.environ.get('SMP', 96))
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = W
    sc.view_settings.view_transform = 'Khronos PBR Neutral'
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 2.3
    cam.location = (0, 0, 6)
    sc.collection.objects.link(cam)
    sc.camera = cam
    # Metal needs something to mirror: a bright band of sky above a dark ground.
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    t = w.node_tree
    bg, tc, d, r = t.nodes['Background'], t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeVectorMath'), t.nodes.new('ShaderNodeValToRGB')
    d.operation = 'DOT_PRODUCT'
    d.inputs[1].default_value = Vector((-0.45, 0.75, 0.5)).normalized()
    t.links.new(tc.outputs['Generated'], d.inputs[0])
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0.05, (0.10, 0.09, 0.09, 1)
    e[1].position, e[1].color = 1.0, (2.6, 2.45, 2.2, 1)
    e.new(0.5).color = (0.30, 0.30, 0.34, 1)
    e.new(0.78).color = (0.95, 0.95, 1.0, 1)
    t.links.new(d.outputs['Value'], r.inputs['Fac'])
    t.links.new(r.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.9
    for loc, energy, size, color in (((-2.2, 2.8, 2.6), 260, 0.9, (1, 0.95, 0.85)), ((2.6, -2.0, 1.4), 70, 1.0, (0.5, 0.72, 1.0))):
        l = bpy.data.lights.new('l', 'AREA')
        l.energy, l.size, l.color = energy, size, color
        o = bpy.data.objects.new('l', l)
        sc.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (-o.location).to_track_quat('-Z', 'Y').to_euler()


def metal(name, color, rough=0.28, worn=0.35, metallic=1.0):
    """Metal with fine scratches, darker where it is handled less."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    b.inputs['Metallic'].default_value = metallic
    tc, n, mix, rr = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeTexNoise'), t.nodes.new('ShaderNodeMix'), t.nodes.new('ShaderNodeMapRange')
    n.inputs['Scale'].default_value = 5
    n.inputs['Detail'].default_value = 8
    mix.data_type = 'RGBA'
    mix.inputs['A'].default_value = (*color, 1)
    mix.inputs['B'].default_value = (*(c * (1 - worn) for c in color), 1)
    t.links.new(tc.outputs['Object'], n.inputs['Vector'])
    t.links.new(n.outputs['Fac'], mix.inputs['Factor'])
    t.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    rr.inputs['To Min'].default_value, rr.inputs['To Max'].default_value = rough - 0.08, rough + 0.16
    t.links.new(n.outputs['Fac'], rr.inputs['Value'])
    t.links.new(rr.outputs[0], b.inputs['Roughness'])
    bump = t.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.08
    t.links.new(n.outputs['Fac'], bump.inputs['Height'])
    t.links.new(bump.outputs[0], b.inputs['Normal'])
    return m


def cloth(name, stripes):
    """Woven ribbon: (from, to, color) stripes across its width."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.75
    b.inputs['Sheen Weight'].default_value = 0.4
    tc, sep, r = t.nodes.new('ShaderNodeUVMap'), t.nodes.new('ShaderNodeSeparateXYZ'), t.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.interpolation = 'CONSTANT'
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0, (*stripes[0][1], 1)
    e.remove(e[1])
    for at, c in stripes[1:]:
        e.new(at).color = (*c, 1)
    t.links.new(tc.outputs[0], sep.inputs[0])
    t.links.new(sep.outputs['X'], r.inputs['Fac'])
    t.links.new(r.outputs[0], b.inputs['Base Color'])
    w, bump = t.nodes.new('ShaderNodeTexWave'), t.nodes.new('ShaderNodeBump')
    w.bands_direction = 'Y'
    w.inputs['Scale'].default_value = 26
    bump.inputs['Strength'].default_value = 0.35
    t.links.new(tc.outputs[0], w.inputs['Vector'])
    t.links.new(w.outputs['Fac'], bump.inputs['Height'])
    t.links.new(bump.outputs[0], b.inputs['Normal'])
    return m


def rings(name, prof, mat, n=192, shape=lambda t: 1.0, at=(0, 0, 0), cap=False):
    """A round thing from (radius, height, how much of the outline shape it follows) rings, outside to centre."""
    verts, faces = [], []
    for r, z, k in prof:
        for i in range(n):
            t = i / n * TAU
            q = r * (1 + (shape(t) - 1) * k)
            verts.append((math.cos(t) * q, math.sin(t) * q, z))
    for j in range(len(prof) - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    if cap:
        faces.append(tuple(range((len(prof) - 1) * n, len(prof) * n)))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.location = at
    for p in me.polygons:
        p.use_smooth = len(p.vertices) == 4
    me.set_sharp_from_angle(angle=math.radians(32))
    return o


def band(name, mat, pts, width, thick=0.03):
    """A ribbon through points, facing the camera."""
    verts, faces, uv = [], [], []
    for i, p in enumerate(pts):
        p = Vector(p)
        d = Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])
        side = Vector((d.y, -d.x, 0)).normalized() * width / 2
        for k in range(9):
            u = k / 8
            verts.append(p + side * (u * 2 - 1) + Vector((0, 0, -0.05 * (u * 2 - 1) ** 2)))
            uv.append((u, i / (len(pts) - 1)))
    for i in range(len(pts) - 1):
        for k in range(8):
            a = i * 9 + k
            faces.append((a, a + 1, a + 10, a + 9))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    lay = me.uv_layers.new(name='UVMap')
    for l in me.loops:
        lay.data[l.index].uv = uv[l.vertex_index]
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    s = o.modifiers.new('t', 'SOLIDIFY')
    s.thickness = thick
    for p in me.polygons:
        p.use_smooth = True
    return o


def enamel(name, color):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = 0.32
    b.inputs['Coat Weight'].default_value = 0.7
    b.inputs['Coat Roughness'].default_value = 0.1
    return m


GOLD = (1.0, 0.68, 0.26)
STEEL = (0.42, 0.48, 0.55)
NIGHT = (0.012, 0.02, 0.032)


def medal():
    gold = metal('gold', GOLD, 0.24)
    y = -0.2
    band('ribbon', cloth('ribbon', [(0, NIGHT), (0.16, (0.85, 0.42, 0.03)), (0.3, NIGHT), (0.42, (0.62, 0.05, 0.03)), (0.58, NIGHT), (0.7, (0.85, 0.42, 0.03)), (0.84, NIGHT)]),
         [(0, 1.02, -0.12), (0, 0.7, -0.08), (0, 0.4, -0.1), (0, 0.1, -0.16)], 0.92)
    bar = metal('bar', GOLD, 0.3)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 1.0, 0))
    o = bpy.context.active_object
    o.scale = (1.06, 0.13, 0.14)
    o.data.materials.append(bar)
    bv = o.modifiers.new('b', 'BEVEL')
    bv.width, bv.segments = 0.03, 3
    # A cog of twelve soft teeth around a sunk disc.
    teeth = lambda t: 1 + 0.045 * math.tanh(3 * math.cos(12 * t))
    rings('rim', [(0.86, -0.14, 1), (0.9, -0.1, 1), (0.9, 0.0, 1), (0.85, 0.07, 1), (0.8, 0.08, 0.6), (0.745, 0.06, 0), (0.735, 0.03, 0), (0.7, 0.03, 0), (0.69, 0.09, 0), (0.655, 0.115, 0), (0.615, 0.09, 0), (0.6, -0.02, 0)], gold, shape=teeth, at=(0, y, 0))
    rings('disc', [(0.62, -0.03, 0), (0.3, -0.045, 0), (0.0005, -0.05, 0)], enamel('night', (0.02, 0.035, 0.055)), at=(0, y, 0))
    dots = metal('dots', (1.0, 0.75, 0.32), 0.2, 0.1)
    for i in range(24):
        t = (i + 0.5) / 24 * TAU
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.022, location=(math.cos(t) * 0.718, y + math.sin(t) * 0.718, 0.035))
        bpy.context.active_object.data.materials.append(dots)


def plate():
    """Six corners, steel, four screws: what a new perk or gun is mounted on."""
    steel = metal('steel', STEEL, 0.34, 0.45)
    def six(t):
        a = (t + TAU / 12) % (TAU / 6) - TAU / 12
        return math.cos(TAU / 12) / math.cos(a)
    rings('rim', [(0.98, -0.12, 1), (1.02, -0.08, 1), (1.02, 0.0, 1), (0.97, 0.06, 1), (0.9, 0.07, 1), (0.85, 0.045, 1), (0.83, -0.03, 1)], steel, shape=six)
    rings('disc', [(0.85, -0.035, 1), (0.4, -0.045, 1), (0.0005, -0.05, 1)], enamel('night', (0.022, 0.036, 0.052)), shape=six)
    amber = metal('amber', GOLD, 0.25)
    for i in range(6):
        t = (i + 0.5) / 6 * TAU
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.036, location=(math.cos(t) * 0.92, math.sin(t) * 0.92, 0.06))
        bpy.context.active_object.data.materials.append(amber)


def star_mesh(name, mat, r, low, high, base):
    """Five points folded along their ridges, like a sheriff's star."""
    verts = [(0, 0, high)]
    for i in range(10):
        t = i / 10 * TAU + TAU / 4
        q = r if i % 2 == 0 else r * 0.47
        verts.append((math.cos(t) * q, math.sin(t) * q, low))
    verts += [(x, yy, base) for x, yy, _ in verts[1:]]
    faces = [(0, i + 1, (i + 1) % 10 + 1) for i in range(10)]
    faces += [(i + 1, i + 11, (i + 1) % 10 + 11, (i + 1) % 10 + 1) for i in range(10)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments, b.limit_method, b.angle_limit = 0.03, 3, 'ANGLE', math.radians(20)
    return o


def star_on():
    star_mesh('back', metal('dark', (0.16, 0.1, 0.03), 0.5), 1.1, -0.1, -0.1, -0.2)
    star_mesh('star', metal('gold', GOLD, 0.2, 0.2), 1.0, 0.02, 0.36, -0.1)


def star_off():
    star_mesh('back', metal('steel', (0.2, 0.24, 0.29), 0.5), 1.1, -0.1, -0.1, -0.2)
    star_mesh('hole', enamel('night', (0.008, 0.013, 0.02)), 0.94, -0.06, -0.09, -0.12)


ALL = {'medal': medal, 'plate': plate, 'star_on': star_on, 'star_off': star_off}
for name, build in ALL.items():
    if only and name not in only:
        continue
    reset()
    build()
    bpy.context.scene.render.filepath = os.path.join(out, name + '.png')
    bpy.ops.render.render(write_still=True)
    print('done', name, flush=True)
