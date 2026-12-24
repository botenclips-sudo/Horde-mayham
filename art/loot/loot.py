"""What the swarm drops: a coin, two sizes of XP crystal, a medkit and a supply crate.

    SMP=48 python loot.py <out dir> [name ...]     # <out dir>/<name>_<frame>.png
    python pack.py <out dir> <repo root>

Coins and crystals turn around the axis that points up the screen; TURN is how far until they look the same again,
so a few pictures make an endless spin. Shapes and paints come from ../perks/parts.py and ../guns/kit.py,
one unit is one unit in the game, the camera looks straight down (z).
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'perks'))
import parts  # noqa: E402  (brings bpy along)
import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
from parts import B, CZ, F, S, T, kit, ring  # noqa: E402

tau = math.tau
PX = int(os.environ.get('PX', 8))

kit.PAINT.update({
    'COIN': ((1.0, 0.63, 0.12), 1.0, 0.20, 0.0, (1.0, 0.85, 0.50)),
    'COINLOW': ((0.86, 0.40, 0.045), 1.0, 0.32, 0.0, (1.0, 0.85, 0.50)),
    'CASE': ((0.92, 0.93, 0.94), 0.0, 0.30, 0.4, (0.35, 0.37, 0.40)),
    'CRATE': ((0.105, 0.150, 0.055), 0.0, 0.46, 0.9, (0.45, 0.46, 0.44)),
    'CORNER': ((0.10, 0.11, 0.13), 0.7, 0.34, 0.9, (0.66, 0.69, 0.74)),
})
kit.GLOWS.update({'G_CROSS': ((0.02, 0.62, 0.16), 0.9), 'G_LOOT': ((1.0, 0.40, 0.03), 3.0), 'G_STAR': ((1.0, 0.46, 0.03), 1.15)})


def disc(r, z0, z1, m, b=0.2, seg=72):
    CZ(0, z0, z1, r, m, seg=seg, b=b)


def gilt():
    """Gold as you imagine it, not as it is: real gold turns olive wherever it mirrors the night."""
    for name, col, k in (('COIN', (1.0, 0.46, 0.03), 0.34), ('COINLOW', (1.0, 0.33, 0.01), 0.20)):
        b = kit.M(name).node_tree.nodes['Principled BSDF']
        b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (*col, 1), k


def coin():
    """A chunky gold coin, the same on both sides: a notched edge, a raised rim and a skull."""
    gilt()
    R = 7.2
    n = 44
    F([(math.cos(i / n / 2 * tau) * (R if i % 2 else R - 0.16), math.sin(i / n / 2 * tau) * (R if i % 2 else R - 0.16)) for i in range(n * 2)], -1.25, 1.25, 'COIN', 0.22)
    for s in (1, -1):
        disc(R * 0.80, *sorted((s * 1.20, s * 1.27)), 'COINLOW', b=0.0)
        ring(0, s * 1.25, R * 0.86, 0.34, 'COIN', axis='z')
        z = s * 1.25
        S(0, z, 3.35, 'COIN', y=0.75, sx=1.0, sy=0.92, sz=0.24)  # the skull's dome
        F([(-1.9, -1.2), (1.9, -1.2), (1.65, -3.9), (-1.65, -3.9)], *sorted((z, z + s * 0.62)), 'COIN', 0.25)
        for q in (1, -1):
            S(q * 1.35, z + s * 0.72, 0.98, 'DARK', y=0.15, sz=0.22)
        F([(0, -0.8), (0.55, -1.9), (-0.55, -1.9)], *sorted((z + s * 0.55, z + s * 0.80)), 'DARK', 0.0)
        for q in (-0.75, 0, 0.75):
            F([(q - 0.12, -2.7), (q + 0.12, -2.7), (q + 0.12, -3.9), (q - 0.12, -3.9)], *sorted((z + s * 0.5, z + s * 0.66)), 'DARK', 0.0)


def stone(name, deep, mid, hot):
    """Cut crystal: bright where it faces you, as if the light came from inside, and every facet has a tone of its own."""
    if name in kit._mats:
        return name
    m = kit._mats[name] = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.05
    b.inputs['Coat Weight'].default_value = 1.0
    b.inputs['Coat Roughness'].default_value = 0.02
    b.inputs['Specular IOR Level'].default_value = 0.9
    lw, geo, dot = N.new('ShaderNodeLayerWeight'), N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeVectorMath')
    lw.inputs['Blend'].default_value = 0.40
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = Vector((-0.66, 0.42, 0.40)).normalized()
    L.new(geo.outputs['True Normal'], dot.inputs[0])
    away = N.new('ShaderNodeMapRange')  # 0 for facets that look to the upper left, 1 for those that look away
    for k, x in zip(('From Min', 'From Max', 'To Min', 'To Max'), (0.95, -0.35, 0.0, 1.0)):
        away.inputs[k].default_value = x
    L.new(dot.outputs['Value'], away.inputs['Value'])
    mix = N.new('ShaderNodeMath')
    mix.operation = 'MULTIPLY_ADD'
    mix.inputs[1].default_value = 0.62
    half = N.new('ShaderNodeMath')
    half.operation = 'MULTIPLY'
    half.inputs[1].default_value = 0.42
    L.new(lw.outputs['Facing'], half.inputs[0])
    L.new(away.outputs[0], mix.inputs[0])
    L.new(half.outputs[0], mix.inputs[2])
    r = N.new('ShaderNodeValToRGB')
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0.10, (*hot, 1)
    e[1].position, e[1].color = 0.80, (*deep, 1)
    e.new(0.40).color = (*mid, 1)
    L.new(mix.outputs[0], r.inputs[0])
    L.new(r.outputs[0], b.inputs['Base Color'])
    L.new(r.outputs[0], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 0.55
    return name


def cut(r, up, low, waist, m, bev=0.10, sides=6):
    """A crystal along y: a long point, two cut rows, a short point."""
    bm = bmesh.new()
    rows = [[bm.verts.new((math.cos((k + o) / sides * tau) * q, y, math.sin((k + o) / sides * tau) * q)) for k in range(sides)]
            for q, y, o in ((r * 0.70, up * 0.62, 0.5), (r, waist, 0.0), (r * 0.74, -low * 0.56, 0.5))]
    top, tip = bm.verts.new((0, up, 0)), bm.verts.new((0, -low, 0))
    for k in range(sides):
        j = (k + 1) % sides
        bm.faces.new((rows[0][k], rows[0][j], top))
        bm.faces.new((rows[2][j], rows[2][k], tip))
        # Between two rows that are turned against each other: triangles, that is what makes it glitter.
        bm.faces.new((rows[1][j], rows[0][k], rows[1][k]))
        bm.faces.new((rows[0][k], rows[1][j], rows[0][j]))
        bm.faces.new((rows[1][k], rows[2][k], rows[1][j]))
        bm.faces.new((rows[2][k], rows[2][j], rows[1][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit._mesh(bm, m, bev, 2)


def xp():
    return stone('XP', (0.0, 0.035, 0.24), (0.0, 0.33, 0.84), (0.36, 0.97, 1.0))


def gem():
    cut(5.0, 8.6, 7.0, 0.9, xp())


def gem_big():
    """The one bosses drop: a heavy crystal with a crown of small ones around it."""
    cut(6.4, 12.6, 8.4, 0.4, xp(), 0.14)
    for k in range(6):
        a = 60 * k + 30
        # Each one leans out from the root of the big one.
        parts.put(lambda: parts.put(lambda: cut(2.7, 7.4, 4.2, 0.6, xp()), (5.4, -3.6, 0), (0, 0, -38)), (0, 0, 0), (0, a, 0))


def box(w, d, h, r, m, z0=0.0, b=0.9):
    """A box with round corners, seen from above: w along x, d along y."""
    pts = []
    for sx, sy, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
        for i in range(7):
            a = (a0 + i / 6) * tau / 4
            pts.append((sx * (w / 2 - r) + math.cos(a) * r, sy * (d / 2 - r) + math.sin(a) * r))
    return F(pts, z0, z0 + h, m, b)


def medkit():
    """A field medic's hard case: rubber corners, steel latches, a cross that lights up."""
    W, D, H = 31.0, 22.0, 10.0
    box(W, D, H * 0.52, 3.0, 'CASE', 0, 0.9)
    box(W, D, H * 0.44, 3.0, 'CASE', H * 0.56, 1.3)
    box(W - 1.2, D - 1.2, H * 0.2, 2.6, 'DARK', H * 0.45, 0.0)
    for sx in (1, -1):
        for sy in (1, -1):
            parts.put(lambda: box(6.2, 6.2, H + 0.9, 2.8, 'RUBBER', 0, 1.0), (sx * (W / 2 - 2.6), sy * (D / 2 - 2.6), -0.3))
        parts.put(lambda: (box(4.0, 2.4, 4.2, 0.6, 'STEEL', 0, 0.35), box(2.4, 2.9, 1.6, 0.4, 'BLACK', 1.2, 0.2)), (sx * 7.6, -D / 2, 3.2))
    # Handle at the back
    T([(-5.2, D / 2 - 0.4, 5.2), (-5.0, D / 2 + 3.0, 5.6), (-3.2, D / 2 + 4.3, 5.8), (3.2, D / 2 + 4.3, 5.8), (5.0, D / 2 + 3.0, 5.6), (5.2, D / 2 - 0.4, 5.2)], 0.95, 'BLACK')
    z = H + 0.0
    CZ(0, z - 0.2, z + 0.35, 8.3, 'CORNER', seg=64, b=0.2)
    CZ(0, z, z + 0.55, 7.4, 'CASE', seg=64, b=0.2)
    a, c = 2.0, 5.6
    F([(-a, -c), (a, -c), (a, -a), (c, -a), (c, a), (a, a), (a, c), (-a, c), (-a, a), (-c, a), (-c, -a), (-a, -a)], z + 0.3, z + 1.5, 'G_CROSS', 0.35)


def crate():
    """A supply crate that can't keep its light in: golden seams, straps, a star on the lid."""
    gilt()
    W, D, H = 38.0, 27.0, 17.0
    box(W, D, H * 0.58, 2.2, 'CRATE', 0, 0.8)
    box(W - 1.4, D - 1.4, H * 0.24, 1.6, 'G_LOOT', H * 0.52, 0.0)
    box(W, D, H * 0.30, 2.2, 'CRATE', H * 0.68, 1.0)
    top = H * 0.98
    for sx in (1, -1):
        parts.put(lambda: box(4.6, D + 1.0, H + 0.7, 0.8, 'CORNER', 0, 0.5), (sx * 10.6, 0, 0))
        for sy in (1, -1):
            parts.put(lambda: box(6.4, 6.4, H + 0.9, 2.0, 'CORNER', 0, 0.8), (sx * (W / 2 - 2.6), sy * (D / 2 - 2.6), -0.1))
        parts.put(lambda: box(3.4, 1.8, 5.0, 0.4, 'COIN', 0, 0.3), (sx * 10.6, -D / 2 - 0.7, 6.4))
        for y in (-6.4, 6.4):
            CZ(sx * 10.6, top + 0.5, top + 1.3, 1.0, 'STEEL', y=y, seg=6, b=0.2)
    box(13.2, 15.0, 0.9, 1.2, 'CORNER', top - 0.3, 0.3)
    star = [(math.sin(i / 10 * tau) * (5.7 if i % 2 == 0 else 2.5), math.cos(i / 10 * tau) * (5.7 if i % 2 == 0 else 2.5)) for i in range(10)]
    F(star, top + 0.4, top + 1.6, 'G_STAR', 0.3)


# name: (build, how far it turns until it looks the same, pictures, how far it leans towards you, all in degrees)
THINGS = {
    'coin': (coin, 180, 12, 14), 'gem': (gem, 60, 8, 16), 'gem_big': (gem_big, 60, 8, 16),
    'medkit': (medkit, 0, 1, -24), 'crate': (crate, 0, 1, -24),
}


def sky():
    """Polished gold and cut stone need something to mirror: a bright band, a dark one, a cold floor."""
    t = bpy.context.scene.world.node_tree
    bg, tc, d, r = t.nodes['Background'], t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeVectorMath'), t.nodes.new('ShaderNodeValToRGB')
    d.operation = 'DOT_PRODUCT'
    d.inputs[1].default_value = Vector((-0.42, 0.52, 0.74)).normalized()
    t.links.new(tc.outputs['Generated'], d.inputs[0])
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0.05, (0.03, 0.045, 0.08, 1)
    e[1].position, e[1].color = 1.0, (1.7, 1.7, 1.7, 1)
    for at, col in ((0.36, (0.10, 0.12, 0.17)), (0.50, (0.55, 0.60, 0.68)), (0.58, (0.16, 0.18, 0.23)), (0.72, (0.85, 0.86, 0.88)), (0.86, (0.62, 0.64, 0.68))):
        e.new(at).color = (*col, 1)
    t.links.new(d.outputs['Value'], r.inputs['Fac'])
    t.links.new(r.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.95


def shoot(out, name):
    build, turn, n, lean = THINGS[name]
    kit.start()
    s = bpy.context.scene
    e = parts.put(build)
    e.rotation_mode = 'YXZ'
    e.rotation_euler = (math.radians(lean), 0, 0)
    bpy.context.view_layer.update()
    lo, hi = kit.bounds()
    half = max(abs(v) for v in (*lo[:2], *hi[:2])) + 1.5
    cam = bpy.data.cameras.new('c')
    cam.type, cam.ortho_scale, cam.clip_end = 'ORTHO', half * 2, 500
    o = bpy.data.objects.new('c', cam)
    o.location = (0, 0, 200)
    s.collection.objects.link(o)
    s.camera = o
    kit._area((-34, 40, 60), (0, 0, 0), (26, 26), 26000, (1.0, 0.96, 0.90))
    kit._area((46, -22, 40), (0, 0, 0), (20, 34), 9000, (0.70, 0.84, 1.0))
    sky()
    s.view_settings.exposure = 0.1
    s.render.resolution_x = s.render.resolution_y = round(half * 2 * PX)
    s.render.image_settings.file_format, s.render.image_settings.color_mode = 'PNG', 'RGBA'
    for i in range(n):
        e.rotation_euler = (math.radians(lean), math.radians(turn * i / n), 0)
        s.render.filepath = f'{out}/{name}_{i}.png'
        bpy.ops.render.render(write_still=True)
    json.dump({'px': PX, 'frames': n}, open(f'{out}/{name}.json', 'w'))
    print('rendered', name, round(half * 2), 'units,', n, 'pictures', flush=True)


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for name in sys.argv[2:] or THINGS:
        shoot(sys.argv[1], name)
