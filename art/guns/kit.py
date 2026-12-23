"""Building blocks for the gun models: parts, materials, lights, cameras.

Numbers are centimetres. x points at the muzzle, z is up, the barrel runs along z = 0. The camera
looks at the right-hand side (-y), so side details only go there.
"""
import math
import os

import bpy  # first: it brings bmesh along
import bmesh

VIEW = os.environ.get('VIEW', 'side')
SMP = int(os.environ.get('SMP', 40))

# name: color (linear), metal, rough, wear (0 = none), color under the wear
PAINT = {
    'STEEL': ((0.40, 0.41, 0.43), 1.0, 0.30, 0.35, (0.80, 0.81, 0.84)),
    'GUN': ((0.185, 0.197, 0.220), 0.80, 0.34, 1.0, (0.66, 0.69, 0.74)),
    'BLACK': ((0.062, 0.067, 0.076), 0.0, 0.42, 0.7, (0.30, 0.32, 0.35)),
    'RUBBER': ((0.030, 0.031, 0.035), 0.0, 0.70, 0.4, (0.13, 0.13, 0.14)),
    'GREY': ((0.17, 0.18, 0.195), 0.2, 0.48, 0.8, (0.50, 0.52, 0.55)),
    'WHITE': ((0.66, 0.69, 0.71), 0.0, 0.34, 0.9, (0.20, 0.21, 0.23)),
    'OLIVE': ((0.092, 0.112, 0.048), 0.0, 0.52, 1.0, (0.42, 0.43, 0.42)),
    'TAN': ((0.33, 0.225, 0.118), 0.0, 0.55, 0.9, (0.10, 0.085, 0.07)),
    'ORANGE': ((0.72, 0.165, 0.018), 0.0, 0.38, 1.0, (0.42, 0.42, 0.42)),
    'RED': ((0.46, 0.022, 0.016), 0.0, 0.36, 1.0, (0.45, 0.44, 0.43)),
    'YELLOW': ((0.78, 0.40, 0.020), 0.0, 0.40, 1.0, (0.30, 0.29, 0.28)),
    'BLUE': ((0.030, 0.130, 0.330), 0.1, 0.36, 0.9, (0.50, 0.55, 0.62)),
    'VIOLET': ((0.105, 0.040, 0.235), 0.2, 0.34, 0.9, (0.48, 0.42, 0.60)),
    'GREEN': ((0.045, 0.175, 0.040), 0.0, 0.40, 0.9, (0.42, 0.45, 0.42)),
    'BRASS': ((0.78, 0.47, 0.14), 1.0, 0.24, 0.3, (0.95, 0.80, 0.50)),
    'COPPER': ((0.72, 0.29, 0.13), 1.0, 0.26, 0.3, (0.95, 0.60, 0.42)),
    'GOLD': ((0.88, 0.56, 0.16), 1.0, 0.17, 0.2, (1.0, 0.85, 0.50)),
    'CHROME': ((0.74, 0.76, 0.80), 1.0, 0.10, 0.0, (0.9, 0.9, 0.9)),
    'PINKFLESH': ((0.62, 0.16, 0.20), 0.0, 0.28, 0.0, (0, 0, 0)),
    'DARK': ((0.004, 0.004, 0.005), 0.0, 0.9, 0.0, (0, 0, 0)),
    'STENCIL': ((0.70, 0.70, 0.66), 0.0, 0.6, 0.0, (0, 0, 0)),
}
# name: color, strength
GLOWS = {
    'G_CYAN': ((0.02, 0.62, 1.0), 1.7), 'G_BLUE': ((0.03, 0.22, 1.0), 2.4), 'G_GREEN': ((0.16, 1.0, 0.02), 1.3),
    'G_ORANGE': ((1.0, 0.20, 0.01), 1.9), 'G_RED': ((1.0, 0.015, 0.01), 1.7), 'G_PINK': ((1.0, 0.05, 0.42), 1.6),
    'G_VIOLET': ((0.36, 0.05, 1.0), 2.2), 'G_WHITE': ((0.85, 0.95, 1.0), 2.4), 'G_YELLOW': ((1.0, 0.55, 0.06), 1.8),
    'G_ICE': ((0.30, 0.80, 1.0), 1.5),
}
_mats = {}
# Where the trigger hand sits, for lining the gun up with the player's hands.
GRIP = [0.0]


def _paint(name):
    col, metal, rough, wear, under = PAINT[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    N, L = t.nodes, t.links
    b = N['Principled BSDF']
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    b.inputs['Base Color'].default_value = (*col, 1)
    if name == 'DARK' or name == 'STENCIL':
        return m
    tc = N.new('ShaderNodeTexCoord')

    def noise(scale, detail=4, rgh=0.6):
        n = N.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rgh
        L.new(tc.outputs['Object'], n.inputs['Vector'])
        return n.outputs[0]

    def math_(op, a, c):
        n = N.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, c)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L.new(v, n.inputs[i])
        return n.outputs[0]

    def ramp(v, lo, hi):
        n = N.new('ShaderNodeMapRange')
        n.interpolation_type = 'SMOOTHSTEP'
        n.inputs['From Min'].default_value = lo
        n.inputs['From Max'].default_value = hi
        L.new(v, n.inputs['Value'])
        return n.outputs[0]

    def mix(f, a, c):
        n = N.new('ShaderNodeMix')
        n.data_type = 'RGBA'
        L.new(f, n.inputs[0])
        for i, v in ((6, a), (7, c)):
            if isinstance(v, tuple):
                n.inputs[i].default_value = (*v, 1)
            else:
                L.new(v, n.inputs[i])
        return n.outputs[2]

    # Edges: where the rounded normal and the true one disagree. Broken up by noise it reads as worn paint.
    bev = N.new('ShaderNodeBevel')
    bev.samples = 6
    bev.inputs['Radius'].default_value = 0.42
    geo = N.new('ShaderNodeNewGeometry')
    dot = N.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    L.new(bev.outputs[0], dot.inputs[0])
    L.new(geo.outputs['Normal'], dot.inputs[1])
    edge = math_('SUBTRACT', 1.0, dot.outputs['Value'])
    chips = math_('ADD', math_('MULTIPLY', edge, 9.0), math_('SUBTRACT', noise(0.55, 6, 0.7), 0.62))
    worn = math_('MULTIPLY', ramp(chips, 0.10, 0.34), wear)
    # Grime in the corners and slow tone changes, so no surface is one flat color.
    ao = N.new('ShaderNodeAmbientOcclusion')
    ao.samples = 5
    ao.inputs['Distance'].default_value = 2.4
    dirt = ramp(ao.outputs['AO'], 0.25, 0.95)
    tone = ramp(noise(0.16, 5, 0.65), 0.25, 0.78)
    base = mix(tone, tuple(c * 0.66 for c in col), tuple(min(1, c * 1.18) for c in col))
    base = mix(dirt, tuple(c * 0.22 for c in col), base)
    L.new(mix(worn, base, under), b.inputs['Base Color'])
    L.new(math_('ADD', math_('MULTIPLY', worn, 1 - metal), metal) if wear > 0.5 and name not in ('BLACK', 'RUBBER', 'TAN', 'WHITE') else _val(N, metal), b.inputs['Metallic'])
    L.new(math_('ADD', rough - 0.09, math_('MULTIPLY', noise(0.9, 5, 0.6), 0.2)), b.inputs['Roughness'])
    return m


def _val(N, v):
    n = N.new('ShaderNodeValue')
    n.outputs[0].default_value = v
    return n.outputs[0]


def _wood():
    m = bpy.data.materials.new('WOOD')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    tc, mp = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (0.10, 0.9, 0.9)
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    n = N.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = 1.5
    n.inputs['Detail'].default_value = 7
    n.inputs['Distortion'].default_value = 1.4
    L.new(mp.outputs[0], n.inputs['Vector'])
    r = N.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position, r.color_ramp.elements[0].color = 0.32, (0.050, 0.017, 0.006, 1)
    r.color_ramp.elements[1].position, r.color_ramp.elements[1].color = 0.68, (0.300, 0.115, 0.036, 1)
    L.new(n.outputs[0], r.inputs[0])
    L.new(r.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.32
    b.inputs['Coat Weight'].default_value = 0.35
    return m


def _hazard():
    m = _paint('YELLOW').copy()
    m.name = 'HAZARD'
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    src = b.inputs['Base Color'].links[0].from_socket
    tc = N.new('ShaderNodeTexCoord')
    s = N.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['Object'], s.inputs[0])

    def op(o, a, c):
        n = N.new('ShaderNodeMath')
        n.operation = o
        for i, v in enumerate((a, c)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L.new(v, n.inputs[i])
        return n.outputs[0]

    k = op('GREATER_THAN', op('FRACT', op('MULTIPLY', op('ADD', s.outputs[0], s.outputs[2]), 0.30), 0), 0.5)
    x = N.new('ShaderNodeMix')
    x.data_type = 'RGBA'
    L.new(k, x.inputs[0])
    L.new(src, x.inputs[6])
    x.inputs[7].default_value = (0.012, 0.012, 0.013, 1)
    L.new(x.outputs[2], b.inputs['Base Color'])
    return m


def _glass(name, col, glow):
    """A filled glass tank: bright in the middle, dark at the rim, with a wet shine."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[c * 0.25 for c in col], 1)
    b.inputs['Roughness'].default_value = 0.06
    b.inputs['Coat Weight'].default_value = 1
    lw = N.new('ShaderNodeLayerWeight')
    lw.inputs[0].default_value = 0.45
    tc = N.new('ShaderNodeTexCoord')
    n = N.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = 0.5
    n.inputs['Detail'].default_value = 3
    n.inputs['Distortion'].default_value = 2
    L.new(tc.outputs['Object'], n.inputs['Vector'])
    r = N.new('ShaderNodeMapRange')
    r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = 0.30, 0.72
    r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = 0.25 * glow, 1.5 * glow
    L.new(n.outputs[0], r.inputs[0])
    x = N.new('ShaderNodeMath')
    x.operation = 'MULTIPLY'
    inv = N.new('ShaderNodeMath')
    inv.operation = 'SUBTRACT'
    inv.inputs[0].default_value = 1
    L.new(lw.outputs['Facing'], inv.inputs[1])
    L.new(inv.outputs[0], x.inputs[0])
    L.new(r.outputs[0], x.inputs[1])
    b.inputs['Emission Color'].default_value = (*col, 1)
    L.new(x.outputs[0], b.inputs['Emission Strength'])
    return m


def M(name):
    if name in _mats:
        return _mats[name]
    if name == 'WOOD':
        m = _wood()
    elif name == 'HAZARD':
        m = _hazard()
    elif name == 'LENS':
        m = _glass(name, (0.05, 0.22, 0.60), 0.35)
    elif name.startswith('T_'):
        c, s = GLOWS['G_' + name[2:]]
        m = _glass(name, c, 1.15)
    elif name.startswith('G_'):
        c, s = GLOWS[name]
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*c, 1)
        b.inputs['Emission Color'].default_value = (*c, 1)
        b.inputs['Emission Strength'].default_value = s
    else:
        m = _paint(name)
    _mats[name] = m
    return m


# ------------------------------------------------------------------ parts

def _add(me, m, bev, seg=3):
    o = bpy.data.objects.new('part', me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(M(m))
    for p in me.polygons:
        p.use_smooth = True
    me.set_sharp_from_angle(angle=0.55)
    if bev:
        b = o.modifiers.new('b', 'BEVEL')
        b.width = bev
        b.segments = seg
        b.limit_method = 'ANGLE'
        b.angle_limit = 0.5
        b.harden_normals = True
    return o


def _mesh(bm, m, bev, seg=3):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('part')
    bm.to_mesh(me)
    bm.free()
    return _add(me, m, bev, seg)


def B(x0, x1, z0, z1, w=4.0, m='GUN', b=0.3, y=0.0):
    """A box from x0 to x1 and z0 to z1, `w` wide."""
    return P([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], w, m, b, y)


def P(pts, w=4.0, m='GUN', b=0.3, y=0.0):
    """A side profile given as (x, z) points, `w` wide."""
    bm = bmesh.new()
    lo = [bm.verts.new((x, y - w / 2, z)) for x, z in pts]
    hi = [bm.verts.new((x, y + w / 2, z)) for x, z in pts]
    n = len(pts)
    bm.faces.new(lo)
    bm.faces.new(hi[::-1])
    for i in range(n):
        bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
    return _mesh(bm, m, min(b, w * 0.24))


def F(pts, z0, z1, m='GUN', b=0.3):
    """A flat shape seen from above, given as (x, y) points, from z0 to z1."""
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, z0)) for x, y in pts]
    hi = [bm.verts.new((x, y, z1)) for x, y in pts]
    n = len(pts)
    bm.faces.new(lo)
    bm.faces.new(hi[::-1])
    for i in range(n):
        bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
    return _mesh(bm, m, min(b, abs(z1 - z0) * 0.3))


def _cone(r1, r2, depth, seg):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=max(r1, 0.01), radius2=max(r2, 0.01), depth=depth)
    return bm


def C(x0, x1, z, r, m='GUN', y=0.0, r2=None, seg=48, b=0.16):
    """A cylinder along the barrel; `r2` = its radius at x1."""
    bm = _cone(r, r if r2 is None else r2, x1 - x0, seg)
    for v in bm.verts:
        a, c, d = v.co
        v.co = ((x0 + x1) / 2 + d, y + a, z + c)
    return _mesh(bm, m, min(b, abs(x1 - x0) * 0.3), 2)


def CY(x, z, r, w, m='GUN', y=0.0, seg=48, b=0.16, r2=None):
    """A cylinder across the gun: pins, drums, wheels."""
    bm = _cone(r, r if r2 is None else r2, w, seg)
    for v in bm.verts:
        a, c, d = v.co
        v.co = (x + a, y + d, z + c)
    return _mesh(bm, m, min(b, w * 0.3), 2)


def CZ(x, z0, z1, r, m='GUN', y=0.0, r2=None, seg=40, b=0.16):
    bm = _cone(r, r if r2 is None else r2, z1 - z0, seg)
    for v in bm.verts:
        v.co = (x + v.co.x, y + v.co.y, (z0 + z1) / 2 + v.co.z)
    return _mesh(bm, m, min(b, abs(z1 - z0) * 0.3), 2)


def S(x, z, r, m, y=0.0, sx=1.0, sy=1.0, sz=1.0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=r)
    for v in bm.verts:
        v.co = (x + v.co.x * sx, y + v.co.y * sy, z + v.co.z * sz)
    return _mesh(bm, m, 0)


def T(pts, r, m='GUN', closed=False, sharp=False):
    """A tube through (x, z) or (x, y, z) points: hoses, guards, wire."""
    cu = bpy.data.curves.new('tube', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = 5
    cu.resolution_u = 14
    cu.use_fill_caps = True
    p3 = [(p[0], 0.0, p[1]) if len(p) == 2 else p for p in pts]
    if sharp:
        s = cu.splines.new('POLY')
        s.points.add(len(p3) - 1)
        for a, p in zip(s.points, p3):
            a.co = (*p, 1)
    else:
        s = cu.splines.new('BEZIER')
        s.bezier_points.add(len(p3) - 1)
        for a, p in zip(s.bezier_points, p3):
            a.co = p
            a.handle_left_type = a.handle_right_type = 'AUTO'
    s.use_cyclic_u = closed
    o = bpy.data.objects.new('tube', cu)
    bpy.context.scene.collection.objects.link(o)
    cu.materials.append(M(m))
    return o


def ring(x, z, R, r, m='GUN', axis='x', y=0.0):
    a = [i / 24 * math.tau for i in range(24)]
    if axis == 'x':
        pts = [(x, y + math.cos(t) * R, z + math.sin(t) * R) for t in a]
    elif axis == 'y':
        pts = [(x + math.cos(t) * R, y, z + math.sin(t) * R) for t in a]
    else:
        pts = [(x + math.cos(t) * R, y + math.sin(t) * R, z) for t in a]
    return T(pts, r, m, closed=True)


def coil(x0, x1, z, R, r, turns, m, y=0.0):
    """Wire wound around the barrel axis."""
    n = turns * 14
    return T([(x0 + (x1 - x0) * i / n, y + math.cos(i / 14 * math.tau) * R, z + math.sin(i / 14 * math.tau) * R) for i in range(n + 1)], r, m)


# ------------------------------------------------------------------ details

def slots(x0, dx, n, z0, z1, w, size=0.8, slant=0.0, m='DARK', y=0.0):
    """A row of cuts in the side of something `w` wide."""
    for i in range(n):
        x = x0 + i * dx
        P([(x, z0), (x + size, z0), (x + size + slant, z1), (x + slant, z1)], w + 0.06, m, 0.02, y)


def screw(x, z, w, r=0.55, m='STEEL', y=0.0):
    CY(x, z, r, w + 0.34, m, y, seg=24, b=0.08)
    B(x - r * 0.75, x + r * 0.75, z - 0.09, z + 0.09, w + 0.38, 'DARK', 0, y)


def rail(x0, x1, z, w=2.2, m='BLACK'):
    """A picatinny rail."""
    B(x0, x1, z, z + 0.45, w, m, 0.08)
    n = int((x1 - x0) / 1.25)
    d = (x1 - x0) / n
    for i in range(n):
        B(x0 + i * d + 0.12, x0 + i * d + 0.74, z + 0.4, z + 1.0, w + 0.5, m, 0.08)


def trigger(x, z, m='BLACK', s=1.0):
    """Guard and trigger, hanging from z, the grip on its left."""
    T([(x - 0.4 * s, z), (x + 0.3 * s, z - 2.9 * s), (x + 2.6 * s, z - 3.7 * s), (x + 5.0 * s, z - 2.8 * s), (x + 5.6 * s, z)], 0.36 * s, m)
    T([(x + 2.7 * s, z), (x + 2.1 * s, z - 1.3 * s), (x + 2.7 * s, z - 2.7 * s)], 0.32 * s, 'STEEL')


def grip(x, z, h=9.5, w=3.2, m='BLACK', lean=3.4, d=5.4, panel='RUBBER'):
    """A pistol grip hanging from z, its front edge at x + d."""
    GRIP[0] = x + d / 2
    P([(x, z), (x + d, z), (x + d - 0.6 - lean * 0.35, z - h * 0.42), (x + d - lean, z - h), (x - lean - 0.7, z - h), (x - lean * 0.75 - 0.2, z - h * 0.55)], w, m, 0.7)
    if panel:
        P([(x + 0.7 - lean * 0.2, z - h * 0.20), (x + d - 1.2 - lean * 0.25, z - h * 0.20), (x + d - 1.0 - lean * 0.85, z - h * 0.88), (x - lean * 0.85 + 0.2, z - h * 0.88)], w + 0.35, panel, 0.35)
        for i in range(5):
            k = 0.29 + i * 0.12
            B(x + 1.1 - lean * k, x + d - 1.6 - lean * k, z - h * k - 0.14, z - h * k + 0.14, w + 0.44, 'DARK', 0.02)
    B(x - lean - 0.9, x + d - lean + 0.2, z - h - 0.7, z - h, w + 0.2, 'GUN', 0.2)


def mag(x, z, h=14.0, d=5.0, w=2.8, m='STEEL', bend=3.5, ribs=4):
    """A curved magazine hanging from z; it swings toward the muzzle as it goes down."""
    n = 8
    a = [(x + bend * (i / n) ** 1.7, z - h * i / n) for i in range(n + 1)]
    P(a + [(px + d, pz + (0.9 if i < 1 else 0.9) * (1 - i / n) - 0.9) for i, (px, pz) in reversed(list(enumerate(a)))], w, m, 0.35)
    for j in range(ribs):
        u = 0.24 + j * 0.19
        px, pz = x + bend * u ** 1.7, z - h * u
        P([(px + 0.8, pz), (px + d - 0.7, pz - 0.45), (px + d - 0.6, pz - 0.95), (px + 0.9, pz - 0.5)], w + 0.3, m, 0.12)
    P([(a[-1][0] - 0.5, a[-1][1] + 0.4), (a[-1][0] + d + 0.4, a[-1][1] - 0.6), (a[-1][0] + d + 0.4, a[-1][1] - 1.7), (a[-1][0] - 0.5, a[-1][1] - 0.7)], w + 0.6, 'BLACK', 0.2)


def scope(x0, x1, z, r=1.7, bell=2.5, m='BLACK', base=1.6, dials=True):
    """A telescopic sight, its axis at z, on two mounts reaching down `base`."""
    C(x0 + 4.5, x1 - 5.5, z, r, m)
    C(x0, x0 + 3.6, z, bell * 0.86, m)
    C(x0 + 3.4, x0 + 5, z, bell * 0.86, m, r2=r)
    C(x1 - 6.5, x1 - 4.2, z, r, m, r2=bell)
    C(x1 - 4.4, x1, z, bell, m)
    C(x1 - 0.35, x1 + 0.05, z, bell * 0.84, 'LENS')
    C(x0 - 0.05, x0 + 0.3, z, bell * 0.7, 'LENS')
    L = x1 - x0
    for k in (0.33, 0.62):
        xm = x0 + L * k
        ring(xm, z, r + 0.1, 0.55, 'GUN')
        B(xm - 1.0, xm + 1.0, z - r - base, z - r + 0.4, 2.2, 'GUN', 0.2)
    if dials:
        xm = x0 + L * 0.475
        CZ(xm, z + r - 0.3, z + r + 1.7, 1.15, m)
        CY(xm, z, 1.15, r * 2 + 2.6, m)


def dot(x, z, m='BLACK', glow='G_RED'):
    """A small red dot sight standing on z."""
    B(x, x + 5.4, z, z + 1.1, 3.0, m, 0.2)
    P([(x + 3.0, z + 0.8), (x + 5.3, z + 0.8), (x + 5.0, z + 5.0), (x + 3.7, z + 5.0)], 3.8, m, 0.3)
    P([(x + 3.75, z + 1.5), (x + 4.85, z + 1.5), (x + 4.75, z + 4.3), (x + 3.95, z + 4.3)], 4.0, 'LENS', 0.05)
    B(x + 0.8, x + 2.0, z + 1.1, z + 1.7, 1.2, glow, 0.1)


def flash(x, z, r, n=5, L=5.0, m='GUN'):
    """A muzzle brake with ports, ending at x + L."""
    C(x, x + L, z, r, m)
    for i in range(n):
        u = x + L * (0.18 + 0.66 * i / max(1, n - 1))
        B(u - 0.28, u + 0.28, z - r * 0.55, z + r * 0.55, r * 2 + 0.08, 'DARK', 0.02)
        B(u - 0.28, u + 0.28, z + r - 0.3, z + r + 0.05, r * 1.1, 'DARK', 0.02)
    C(x + L - 0.02, x + L + 0.05, z, r * 0.55, 'DARK')


def txt(s, x, z, size, w, m='STENCIL', y=0.0):
    cu = bpy.data.curves.new('txt', 'FONT')
    cu.body = s
    cu.size = size
    cu.extrude = 0.03
    f = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
    if os.path.exists(f):
        cu.font = bpy.data.fonts.load(f, check_existing=True)
    o = bpy.data.objects.new('txt', cu)
    o.location = (x, y - w / 2 - 0.03, z)
    o.rotation_euler = (math.pi / 2, 0, 0)
    bpy.context.scene.collection.objects.link(o)
    cu.materials.append(M(m))
    return o


# ------------------------------------------------------------------ studio

def _area(loc, target, size, power, color=(1, 1, 1)):
    d = bpy.data.lights.new('a', 'AREA')
    d.shape = 'RECTANGLE'
    d.size, d.size_y = size
    d.energy = power
    d.color = color
    o = bpy.data.objects.new('a', d)
    o.location = loc
    from mathutils import Vector
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)


def bounds():
    from mathutils import Vector
    dg = bpy.context.evaluated_depsgraph_get()
    lo, hi = [1e9] * 3, [-1e9] * 3
    for o in bpy.context.scene.objects:
        if o.type not in ('MESH', 'CURVE', 'FONT'):
            continue
        for c in o.evaluated_get(dg).bound_box:
            p = o.matrix_world @ Vector(c)
            for i in range(3):
                lo[i], hi[i] = min(lo[i], p[i]), max(hi[i], p[i])
    return lo, hi


def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = SMP
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 5
    s.render.film_transparent = True
    s.render.threads_mode = 'FIXED'
    s.render.threads = int(os.environ.get('THREADS', 1))
    # Keeps paint and glows as saturated as they are mixed; AgX washes them out.
    s.view_settings.view_transform = 'Khronos PBR Neutral'
    s.view_settings.exposure = 0.55
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.20, 0.24, 0.30, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.55


def shoot(path, width):
    """Lights the model and takes its picture. Side: a three-quarter beauty shot. Top: straight down."""
    from mathutils import Vector
    s = bpy.context.scene
    lo, hi = bounds()
    mid = [(a + b) / 2 for a, b in zip(lo, hi)]
    L = max(hi[0] - lo[0], (hi[2] - lo[2]) * 1.6)
    k = (L / 60) ** 2
    cam = bpy.data.cameras.new('c')
    o = bpy.data.objects.new('c', cam)
    s.collection.objects.link(o)
    s.camera = o
    if VIEW == 'side':
        _area((mid[0] - L * 0.35, -L * 0.9, mid[2] + L * 0.95), mid, (L * 0.9, L * 0.35), 31000 * k, (1.0, 0.95, 0.88))
        _area((mid[0] + L * 0.9, -L * 0.75, mid[2] + L * 0.05), mid, (L * 0.3, L * 0.9), 8200 * k, (0.72, 0.86, 1.0))
        _area((mid[0] - L * 0.1, L * 0.7, mid[2] + L * 0.85), mid, (L * 1.5, L * 0.25), 62000 * k, (0.86, 0.94, 1.0))
        _area((mid[0], -L * 0.8, mid[2] - L * 0.8), mid, (L * 1.4, L * 0.3), 4200 * k, (1.0, 0.70, 0.45))
        yaw, pitch = math.radians(24), math.radians(13)
        d = Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch)))
        cam.lens = 95
        cam.sensor_width = 36
        o.location = Vector(mid) + d * L * 3.2
        o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        cam.clip_end = 5000
        s.render.resolution_x = width
        s.render.resolution_y = int(width * 0.62)
        cam.angle = 2 * math.atan(0.60 / 3.2)
    else:
        for q in s.collection.objects:
            if q.type in ('MESH', 'CURVE', 'FONT'):
                q.scale.y = WIDE
        bpy.context.view_layer.update()
        lo, hi = bounds()
        _area((mid[0] - L * 0.3, L * 0.7, hi[2] + L * 1.0), mid, (L * 1.2, L * 0.5), 26000 * k, (1.0, 0.97, 0.92))
        _area((mid[0] + L * 0.2, -L * 0.9, hi[2] + L * 0.7), mid, (L * 1.2, L * 0.4), 9000 * k, (0.75, 0.87, 1.0))
        cam.type = 'ORTHO'
        cam.clip_end = 5000
        W, H = hi[0] - lo[0] + 2, hi[1] - lo[1] + 2
        cam.ortho_scale = max(W, H)
        o.location = ((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2] + 200)
        o.rotation_euler = (0, 0, 0)
        s.render.resolution_x = round(W * width)
        s.render.resolution_y = round(H * width)
        return_box = (lo[0] - 1, hi[0] + 1, lo[1] - 1, hi[1] + 1)
    s.render.filepath = path
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    bpy.ops.render.render(write_still=True)
    # Again in the dark: only what glows, for the halo the packer adds.
    for q in s.collection.objects:
        if q.type == 'LIGHT':
            q.hide_render = True
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0
    s.cycles.samples = 6
    s.render.filepath = path.replace('.png', '_glow.png')
    bpy.ops.render.render(write_still=True)
    return None if VIEW == 'side' else return_box


WIDE = 1.45
