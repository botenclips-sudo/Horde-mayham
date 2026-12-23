"""Shapes the perk models share: rounds, flames, ice, hearts, skulls, drones. Paints and basic parts come
from ../guns/kit.py. x is right, z is up, the camera looks along +y; an object is about 40 units wide.
"""
import math
import os
import random
import sys

import bpy  # first: it brings bmesh along
import bmesh

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'guns'))
import kit  # noqa: E402
from kit import B, C, CY, CZ, F, M, P, S, T, ring  # noqa: E402,F401

kit.PAINT.update({
    'BONE': ((0.62, 0.52, 0.36), 0.0, 0.42, 0.5, (0.80, 0.74, 0.60)),
    'NOTE': ((0.16, 0.30, 0.13), 0.0, 0.70, 0.0, (0, 0, 0)),
    'NOTE2': ((0.42, 0.56, 0.34), 0.0, 0.70, 0.0, (0, 0, 0)),
    'PAPER': ((0.72, 0.66, 0.52), 0.0, 0.75, 0.0, (0, 0, 0)),
    'EMERALD': ((0.012, 0.26, 0.055), 0.25, 0.16, 0.0, (0, 0, 0)),
    'BLOOD': ((0.46, 0.008, 0.012), 0.0, 0.13, 0.0, (0, 0, 0)),
    'PLATE': ((0.30, 0.33, 0.37), 0.2, 0.46, 0.9, (0.70, 0.72, 0.75)),
    'STEELBLUE': ((0.22, 0.31, 0.42), 1.0, 0.22, 0.4, (0.75, 0.82, 0.90)),
})
# Dimmer than on the guns: a wide shape that glows loses its color when it is too bright.
kit.GLOWS.update({
    'G_FUSE': ((1.0, 0.62, 0.12), 6.0), 'G_BOLT': ((1.0, 0.50, 0.02), 1.25), 'G_RED': ((1.0, 0.012, 0.008), 1.0),
    'G_GREEN': ((0.10, 0.85, 0.05), 0.95), 'G_CYAN': ((0.02, 0.55, 1.0), 1.25), 'G_VIOLET': ((0.34, 0.05, 1.0), 1.5),
})

tau = math.tau


def put(f, loc=(0, 0, 0), rot=(0, 0, 0), s=1.0):
    """Builds something with `f`, then moves, turns (degrees) and scales all of it."""
    sc = bpy.context.scene.collection
    before = set(sc.objects)
    f()
    e = bpy.data.objects.new('group', None)
    sc.objects.link(e)
    for o in set(sc.objects) - before - {e}:
        if o.parent is None:
            o.parent = e
    e.location, e.rotation_euler, e.scale = loc, [math.radians(a) for a in rot], (s, s, s)
    return e


def lathe(pts, m, seg=64):
    """A round shape around the x axis from (x, radius) points."""
    bm = bmesh.new()
    rings = [[bm.verts.new((x, math.cos(k / seg * tau) * max(r, 0.01), math.sin(k / seg * tau) * max(r, 0.01))) for k in range(seg)] for x, r in pts]
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1][::-1])
    return kit._mesh(bm, m, 0)


def loft(st, m, power=2.0, seg=48):
    """A smooth body through (x, middle y, middle z, half width, half height) stations."""
    bm = bmesh.new()
    rings = []
    n = (len(st) - 1) * 10
    for r in range(n + 1):
        u = r / n * (len(st) - 1)
        i = min(int(u), len(st) - 2)
        t = u - i
        p = [st[max(0, min(len(st) - 1, i + k))] for k in (-1, 0, 1, 2)]
        x, y, z, w, h = [0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t ** 3) for a, b, c, d in zip(*p)]
        w, h = max(w, 0.05), max(h, 0.05)
        ringv = []
        for k in range(seg):
            c, s = math.cos((k + 0.5) / seg * tau), math.sin((k + 0.5) / seg * tau)
            ringv.append(bm.verts.new((x, y + math.copysign(abs(c) ** (2 / power), c) * w, z + math.copysign(abs(s) ** (2 / power), s) * h)))
        rings.append(ringv)
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1][::-1])
    return kit._mesh(bm, m, 0)


def cartridge(L=26.0, r=4.0, tip='COPPER', case='BRASS', hollow=False):
    """A round lying along +x, its base at 0."""
    k = L * 0.60
    lathe([(0, r * 0.93), (0.5, r * 1.04), (1.5, r * 1.04), (1.9, r * 0.84), (2.9, r * 0.84), (3.3, r), (k * 0.86, r * 0.97), (k * 0.94, r * 0.80), (k, r * 0.78)], case)
    C(-0.06, 0.1, 0, r * 0.36, 'COPPER')
    b = r * 0.74
    if hollow:
        lathe([(k - 0.5, b), (k + (L - k) * 0.45, b * 0.96), (L - 1.2, b * 0.70), (L, b * 0.58), (L, b * 0.44), (L - 3.0, b * 0.22), (L - 3.2, 0.01)], tip)
        lathe([(L - 3.1, 0.02), (L - 0.35, b * 0.42)], 'DARK')
        for i in range(6):
            a = i / 6 * tau + 0.3
            T([(L - 3.6, math.cos(a) * b * 0.83, math.sin(a) * b * 0.83), (L + 0.1, math.cos(a) * b * 0.52, math.sin(a) * b * 0.52)], 0.2, 'DARK', sharp=True)
    else:
        lathe([(k - 0.5, b)] + [(k + (L - k) * t, b * (1 - t ** 2.3) ** 0.62) for t in [i / 14 for i in range(15)]], tip)


def slug(L=15.0, r=4.0, m='COPPER'):
    """A fired bullet, its point at +x."""
    lathe([(-L * 0.5, r * 0.84), (-L * 0.42, r)] + [(-L * 0.40 + L * 0.9 * t, r * (1 - t ** 2.4) ** 0.6) for t in [i / 16 for i in range(17)]], m)
    ring(-L * 0.28, 0, r * 0.97, 0.22, 'DARK')


def trail(x0, x1, r, col):
    """A streak of light that thins out to the left (x0)."""
    o = lathe([(x0 + (x1 - x0) * t, r * t ** 1.5) for t in [i / 24 for i in range(25)]], col)
    fade(o, x0, x1, 'x')


def fade(o, lo, hi, axis='z', power=1.0):
    """Turns an object to light that gets see-through from `hi` to `lo`, softest at its outline."""
    base = o.data.materials[0]
    m = bpy.data.materials.new('fade')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.clear()
    col = base.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value
    power *= base.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value
    out, mix, clear, em = (N.new(f'ShaderNode{k}') for k in ('OutputMaterial', 'MixShader', 'BsdfTransparent', 'Emission'))
    em.inputs[0].default_value, em.inputs[1].default_value = col, power
    tc, sp, r = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeMapRange')
    r.interpolation_type = 'SMOOTHSTEP'
    r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = lo, hi
    lw, inv, mul = N.new('ShaderNodeLayerWeight'), N.new('ShaderNodeMath'), N.new('ShaderNodeMath')
    lw.inputs[0].default_value = 0.35
    inv.operation, mul.operation = 'SUBTRACT', 'MULTIPLY'
    inv.inputs[0].default_value = 1
    L.new(tc.outputs['Object'], sp.inputs[0])
    L.new(sp.outputs['XYZ'.index(axis.upper())], r.inputs['Value'])
    L.new(lw.outputs['Facing'], inv.inputs[1])
    L.new(inv.outputs[0], mul.inputs[0])
    L.new(r.outputs[0], mul.inputs[1])
    L.new(mul.outputs[0], mix.inputs[0])
    L.new(clear.outputs[0], mix.inputs[1])
    L.new(em.outputs[0], mix.inputs[2])
    L.new(mix.outputs[0], out.inputs[0])
    o.data.materials.clear()
    o.data.materials.append(m)
    return o


def _fire(name, cols, h):
    """Fire: white-hot low inside, then the colors up to the tips, see-through at the outline."""
    if name in kit._mats:
        return kit._mats[name]
    m = kit._mats[name] = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.clear()
    out, mix, clear, em = (N.new(f'ShaderNode{k}') for k in ('OutputMaterial', 'MixShader', 'BsdfTransparent', 'Emission'))
    tc, sp, r, ramp = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeMapRange'), N.new('ShaderNodeValToRGB')
    r.inputs['From Max'].default_value = h
    L.new(tc.outputs['Object'], sp.inputs[0])
    L.new(sp.outputs[2], r.inputs['Value'])
    lw, add = N.new('ShaderNodeLayerWeight'), N.new('ShaderNodeMath')
    lw.inputs[0].default_value = 0.5
    L.new(lw.outputs['Facing'], add.inputs[0])
    add.operation = 'MULTIPLY_ADD'
    add.inputs[1].default_value = 0.45
    L.new(r.outputs[0], add.inputs[2])
    L.new(add.outputs[0], ramp.inputs[0])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.10, (*cols[0], 1)
    e[1].position, e[1].color = 1.0, (*cols[-1], 1)
    for i, c in enumerate(cols[1:-1]):
        e.new(0.10 + 0.9 * (i + 1) / (len(cols) - 1)).color = (*c, 1)
    L.new(ramp.outputs[0], em.inputs[0])
    em.inputs[1].default_value = 1.5
    fac = N.new('ShaderNodeMath')
    fac.operation = 'SUBTRACT'
    fac.inputs[0].default_value = 1.12
    L.new(lw.outputs['Facing'], fac.inputs[1])
    L.new(fac.outputs[0], mix.inputs[0])
    L.new(clear.outputs[0], mix.inputs[1])
    L.new(em.outputs[0], mix.inputs[2])
    L.new(mix.outputs[0], out.inputs[0])
    return m


FIRE = ((1.0, 0.80, 0.32), (1.0, 0.42, 0.04), (0.95, 0.12, 0.01), (0.45, 0.02, 0.01))
BLUEFIRE = ((0.80, 0.95, 1.0), (0.20, 0.72, 1.0), (0.03, 0.28, 1.0), (0.05, 0.06, 0.55))


def flame(h=20.0, r=5.0, seed=0, cols=FIRE, wild=1.0):
    """One tongue of fire standing on z = 0, licking to a side."""
    rng = random.Random(seed)
    seg, rows = 28, 34
    a0, a1, side = rng.uniform(0, tau), rng.uniform(0, tau), rng.choice((-1, 1))
    bm = bmesh.new()
    rings = []
    for j in range(rows + 1):
        u = j / rows
        w = r * (math.sin(math.pi * min(1, u * 1.12 + 0.13) ** 0.72) ** 0.9) * (1 - u) ** 0.35 if u < 1 else 0.02
        x = wild * r * (0.55 * math.sin(u * 5 + a0) * u + side * 0.55 * u * u)
        y = wild * r * 0.3 * math.sin(u * 4 + a1) * u
        rings.append([bm.verts.new((x + math.cos(k / seg * tau) * w * (1 + 0.16 * wild * math.sin(3 * k / seg * tau + u * 7 + a0)), y + math.sin(k / seg * tau) * w, u * h)) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    o = kit._mesh(bm, 'G_WHITE', 0)
    o.data.materials.clear()
    o.data.materials.append(_fire(f'fire{h}{cols[1]}', cols, h))
    return o


def spark(x, y, z, r=1.0, n=7, reach=4.0, seed=1, m='G_FUSE'):
    """A fizzing point of light."""
    rng = random.Random(seed)
    S(x, z, r, m, y=y)
    for _ in range(n):
        a, b, d = rng.uniform(0, tau), rng.uniform(-0.6, 1.3), reach * rng.uniform(0.6, 1.2)
        T([(x, y, z), (x + math.cos(a) * math.cos(b) * d, y + math.sin(a) * math.cos(b) * d, z + math.sin(b) * d)], 0.13 * r, m, sharp=True)


def crystal(h=14.0, r=3.0, m='T_ICE', sides=6):
    """An ice crystal growing up from z = 0."""
    bm = bmesh.new()
    lv = [[bm.verts.new((math.cos(k / sides * tau) * q, math.sin(k / sides * tau) * q, z)) for k in range(sides)] for q, z in ((r * 0.62, 0), (r, h * 0.35), (r * 0.86, h * 0.74))]
    top = bm.verts.new((r * 0.12, 0, h))
    for a, b in zip(lv, lv[1:]):
        for k in range(sides):
            bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    for k in range(sides):
        bm.faces.new((lv[-1][k], lv[-1][(k + 1) % sides], top))
    bm.faces.new(lv[0][::-1])
    return kit._mesh(bm, m, 0.12)


def heart(R=13.0, m='RED', grow=1.0, keep=None):
    """A full, round heart. `keep` = (point, normal): only the part on that side of a plane stays."""
    nu, nv = 120, 72

    def f(x, y, z):
        a = x * x + 2.25 * y * y + z * z - 1
        return a * a * a - x * x * z ** 3 - 0.1125 * y * y * z ** 3
    bm = bmesh.new()
    rows = []
    for j in range(nv + 1):
        v = math.pi * j / nv
        row = []
        for i in range(nu if 0 < j < nv else 1):
            u = i / nu * tau
            d = (math.sin(v) * math.cos(u), math.sin(v) * math.sin(u), math.cos(v))
            lo, hi = 0.02, 1.6
            for _ in range(26):
                mid = (lo + hi) / 2
                if f(*(c * mid for c in d)) < 0:
                    lo = mid
                else:
                    hi = mid
            row.append(bm.verts.new([c * lo * R * grow for c in d]))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(nu):
            p = [a[i % len(a)], a[(i + 1) % len(a)], b[(i + 1) % len(b)], b[i % len(b)]]
            q = list(dict.fromkeys(p))
            if len(q) > 2:
                bm.faces.new(q)
    if keep:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=keep[0], plane_no=keep[1], clear_inner=True)
    return kit._mesh(bm, m, 0)


def glass(name, col, glow=1.0, grain=0.12):
    """Filled glass with slow swirls, for things bigger than a gun's tank."""
    if name not in kit._mats:
        m = kit._mats[name] = kit._glass(name, col, glow)
        next(n for n in m.node_tree.nodes if n.type == 'TEX_NOISE').inputs['Scale'].default_value = grain
    return name


def leaf(R, w, m, bev=1.6):
    """A flat heart standing on its point at the origin, facing the camera."""
    pts = []
    for i in range(72):
        t = i / 72 * tau
        pts.append((R * 0.0625 * 16 * math.sin(t) ** 3 * 0.62, R * 0.0625 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t) + 17) * 0.60))
    return P(pts, w, m, bev)


def skull(eyes='DARK', jaw=True, bone='BONE'):
    """A skull looking at the camera, about 24 wide."""
    S(0, 5, 11.5, bone, y=2.5, sx=0.94, sy=1.05, sz=0.92)
    S(0, 1.0, 8.6, bone, y=-3.2, sx=1.02, sy=0.72, sz=0.72)
    for s in (1, -1):
        S(s * 6.6, -3.2, 3.6, bone, y=-6.0, sx=1.15, sy=0.75, sz=0.8)
        T([(s * 1.4, -8.9, 2.4), (s * 4.8, -9.6, 3.6), (s * 8.4, -6.6, 1.8)], 1.15, bone)
        S(s * 4.5, -0.6, 3.05, 'DARK', y=-8.6, sx=1.08, sy=0.72, sz=0.98)
        if eyes != 'DARK':
            S(s * 4.4, -0.8, 1.5, eyes, y=-10.4, sy=0.5)
        T([(s * 9.2, -4.0, 1.5), (s * 9.6, 0.5, -4.5), (s * 7.6, 1.0, -9.5)], 1.2, bone)
    P([(0, -2.2), (1.9, -6.2), (0.5, -5.7), (0, -6.2), (-0.5, -5.7), (-1.9, -6.2)], 3, 'DARK', 0.2, y=-9.4)
    P([(-5.6, -5.4), (5.6, -5.4), (4.8, -9.4), (-4.8, -9.4)], 6.5, bone, 1.5, y=-6.4)
    for i in range(6):
        x = (i - 2.5) * 1.62
        P([(x - 0.72, -8.4), (x + 0.72, -8.4), (x + 0.6, -11.2), (x - 0.6, -11.2)], 1.5, 'WHITE', 0.4, y=-9.7 + abs(i - 2.5) ** 2 * 0.17)
    if jaw:
        P([(-6.4, -10.6), (6.4, -10.6), (5.0, -16.2), (2.4, -17.6), (-2.4, -17.6), (-5.0, -16.2)], 7, bone, 1.8, y=-4.6)
        for i in range(6):
            x = (i - 2.5) * 1.5
            P([(x - 0.66, -11.7), (x + 0.66, -11.7), (x + 0.66, -13.9), (x - 0.66, -13.9)], 1.4, 'WHITE', 0.35, y=-8.3 + abs(i - 2.5) ** 2 * 0.16)


def coin(x, y, z, r=3.4, tilt=(0, 0, 0)):
    def one():
        CZ(0, -0.45, 0.45, r, 'GOLD', b=0.2)
        ring(0, 0.42, r * 0.80, 0.18, 'GOLD', axis='z')
        F([(math.cos(i / 10 * tau + 0.3) * r * (0.52 if i % 2 else 0.24), math.sin(i / 10 * tau + 0.3) * r * (0.52 if i % 2 else 0.24)) for i in range(10)], 0.4, 0.62, 'GOLD', 0.05)
    put(one, (x, y, z), tilt)


def sawblade(R=15.0, teeth=16, w=1.1, m='STEEL'):
    """A circular saw facing the camera."""
    pts = []
    for i in range(teeth):
        a = -i / teeth * tau
        s = tau / teeth
        for da, r in ((0, R * 0.84), (-s * 0.18, R * 1.0), (-s * 0.34, R * 0.99), (-s * 0.62, R * 0.86)):
            pts.append((math.cos(a + da) * r, math.sin(a + da) * r))
    P(pts, w, m, 0.12)
    for i in range(5):  # cooling slots and the hub
        a = i / 5 * tau
        T([(math.cos(a + k * 0.1) * R * (0.78 - k * 0.05), -w * 0.5, math.sin(a + k * 0.1) * R * (0.78 - k * 0.05)) for k in range(4)], 0.24, 'DARK')
    CY(0, 0, R * 0.36, w + 0.5, 'GUN')
    CY(0, 0, R * 0.17, w + 2.0, 'ORANGE')
    CY(0, 0, R * 0.08, w + 2.5, 'STEEL', seg=6)


def bomb(r=7.0, seed=1):
    S(0, 0, r, 'BLACK')
    ring(0, 0, r * 1.005, 0.32, 'GUN', axis='z')

    def cap():
        CZ(0, r * 0.9, r * 1.24, r * 0.34, 'BRASS')
        T([(0, 0, r * 1.2), (r * 0.1, 0, r * 1.6), (r * 0.5, 0, r * 1.75), (r * 0.72, 0, r * 2.05)], r * 0.07, 'PAPER')
        spark(r * 0.74, 0, r * 2.1, r * 0.15, 9, r * 0.62, seed)
    put(cap, rot=(12, 18, 0))


def drone(eye='G_RED', blades=True):
    """The gun drone, looking at you. Without blades when the game spins them itself."""
    loft([(-8.5, 0, 0, 1.5, 1.2), (-6.5, 0, 0.3, 5.4, 3.2), (0, 0, 0.8, 6.8, 4.0), (6.5, 0, 0.3, 5.4, 3.2), (8.5, 0, 0, 1.5, 1.2)], 'GREY', 2.6)
    P([(-4, 3.6), (4, 3.6), (3, 5.6), (-3, 5.6)], 7, 'ORANGE', 0.5)
    S(0, 0.2, 3.1, 'BLACK', y=-5.6)
    S(0, 0.2, 2.0, eye, y=-7.6, sy=0.6)
    ring(0, 0.2, 2.7, 0.35, 'STEEL', axis='y', y=-7.4)
    for s in (1, -1):
        for q in (1, -1):
            x, y = s * 15.5, q * 11.5
            T([(s * 5, q * 3, 1), (x, y, 2.6)], 1.0, 'BLACK')
            CZ(x, 0.4, 4.4, 1.7, 'GUN', y=y)
            ring(x, 4.4, 7.2, 0.5, 'GREY', axis='z', y=y)
            for a in (0.5 + s, 0.5 + s + math.pi) if blades else ():
                F([(x + math.cos(a) * 1 - math.sin(a) * 0.5, y + math.sin(a) * 1 + math.cos(a) * 0.5), (x + math.cos(a - 0.12) * 6.6, y + math.sin(a - 0.12) * 6.6), (x + math.cos(a + 0.12) * 6.6, y + math.sin(a + 0.12) * 6.6)], 4.9, 5.2, 'STEEL', 0)
        put(lambda: (C(0, 11, 0, 0.9, 'GUN'), C(-3, 3, 0, 1.6, 'BLACK'), C(10.6, 11.2, 0, 0.6, 'DARK')), (s * 4.4, -4.0, -4.2), (0, 0, -90))
