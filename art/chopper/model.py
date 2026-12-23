"""The helicopter: one model for the opening, the extraction and their pictures.

Numbers are game units (the soldier is about 30 wide). +x is the nose, +z is up, -y is its right-hand side,
where the hoist and the rope are. Parts and paints come from ../guns/kit.py.
"""
import math
import os
import sys

import bpy
import bmesh

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'guns'))
import kit  # noqa: E402
from kit import B, C, CY, CZ, F, P, S, T, M  # noqa: E402

kit.PAINT.update({
    'HULL': ((0.078, 0.096, 0.088), 0.0, 0.46, 0.9, (0.40, 0.43, 0.42)),
    'HULL2': ((0.052, 0.064, 0.062), 0.0, 0.50, 0.9, (0.34, 0.37, 0.37)),
    'SOOT': ((0.020, 0.020, 0.021), 0.0, 0.75, 0.3, (0.10, 0.10, 0.10)),
    'BLADE': ((0.150, 0.165, 0.190), 0.0, 0.50, 0.6, (0.34, 0.36, 0.40)),
    'HELMET': ((0.16, 0.18, 0.15), 0.0, 0.30, 0.6, (0.40, 0.40, 0.40)),
    'KHAKI': ((0.13, 0.12, 0.075), 0.0, 0.85, 0.0, (0, 0, 0)),
})
kit.PAINT['VISOR'] = ((0.62, 0.30, 0.05), 1.0, 0.16, 0.0, (0, 0, 0))
kit.GLOWS['G_HOT'] = ((1.0, 0.22, 0.03), 1.2)

HOIST = (-4.0, -35.0)  # where the rope hangs from


def canopy():
    """Cockpit glass: nearly black, a hard shine, and the instruments glowing somewhere underneath."""
    if 'CANOPY' in kit._mats:
        return kit._mats['CANOPY']
    m = kit._mats['CANOPY'] = bpy.data.materials.new('CANOPY')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.010, 0.020, 0.030, 1)
    b.inputs['Roughness'].default_value = 0.10
    b.inputs['Specular IOR Level'].default_value = 0.9
    b.inputs['Coat Weight'].default_value = 1
    b.inputs['Coat Roughness'].default_value = 0.04
    tc, sp = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['Object'], sp.inputs[0])
    r = N.new('ShaderNodeMapRange')
    r.interpolation_type = 'SMOOTHSTEP'
    r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = 41, 52
    r.inputs['To Max'].default_value = 0.09
    L.new(sp.outputs[0], r.inputs['Value'])
    b.inputs['Emission Color'].default_value = (0.05, 0.75, 0.80, 1)
    L.new(r.outputs[0], b.inputs['Emission Strength'])
    return m


def spline(st, u):
    """Smooth values between stations (Catmull-Rom over a table of tuples)."""
    n = len(st) - 1
    i = min(int(u * n), n - 1)
    t = u * n - i
    p = [st[max(0, min(n, i + k))] for k in (-1, 0, 1, 2)]
    return [0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t ** 3) for a, b, c, d in zip(*p)]


def loft(st, m, y=0.0, power=2.7, rows=150, seg=96, paint=None):
    """A smooth hull through stations (x, half width, bottom, top). `paint(x, a)` can pick another paint per face;
    a = 0 on the right-hand side, 90 on top, 180 on the left, in degrees."""
    bm = bmesh.new()
    rings, xs = [], []
    for r in range(rows + 1):
        x, w, lo, hi = spline(st, r / rows)
        w, h, z = max(w, 0.05), max((hi - lo) / 2, 0.05), (hi + lo) / 2
        ring = []
        for k in range(seg):
            a = (k + 0.5) / seg * math.tau
            c, s = math.cos(a), math.sin(a)
            ring.append(bm.verts.new((x, y - math.copysign(abs(c) ** (2 / power), c) * w, z + math.copysign(abs(s) ** (2 / power), s) * h)))
        rings.append(ring)
        xs.append(x)
    names = [m]
    for r in range(rows):
        for k in range(seg):
            f = bm.faces.new((rings[r][k], rings[r][(k + 1) % seg], rings[r + 1][(k + 1) % seg], rings[r + 1][k]))
            if paint:
                p = paint((xs[r] + xs[r + 1]) / 2, (k + 1) / seg * 360)
                if p:
                    if p not in names:
                        names.append(p)
                    f.material_index = names.index(p)
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1][::-1])
    o = kit._mesh(bm, m, 0)
    for n in names[1:]:
        o.data.materials.append(M(n))
    return o


def seam(pts, r=0.22):
    T(pts, r, 'DARK', sharp=True)


def mirror(f):
    for s in (1, -1):
        f(s)


def body():
    # ---- hull and glass
    hull = [(-52, 17, 10, 33), (-44, 22, 3, 35), (-30, 25, 0, 36), (-8, 25.5, -1, 36), (14, 25.5, -1, 36), (30, 24.5, 0, 34.5), (41, 22.5, 1.5, 30), (50, 19.5, 3, 23), (57, 15, 5, 17.5), (61.5, 9, 7.5, 13.5), (63, 1, 10, 11)]

    def glazing(x, a):
        side = min(a, 180 - a) if a < 180 else -1
        # Windscreen: two panes with a post between them. Roof windows above, door windows beside.
        if 35.5 < x < 52.5 and 24 < side < 86.5:
            return 'CANOPY'
        if 23.5 < x < 32.5 and 38 < side < 80:
            return 'CANOPY'
        if 22 < x < 33.5 and 4 < side < 24:
            return 'CANOPY'
        return None

    canopy()
    loft(hull, 'HULL', paint=glazing)
    # Frames around the panes catch the light.
    for s in (1, -1):
        T([(52.6, s * 2.6, 22.6), (45, s * 2.8, 28.6), (35.4, s * 3.0, 33.4)], 0.62, 'BLACK')
        T([(52.8, s * 2.4, 22.4), (52.4, s * 9.5, 21.0), (50.8, s * 15.5, 17.0)], 0.6, 'BLACK')
        T([(35.2, s * 3, 33.6), (35.0, s * 13, 32.6), (34.6, s * 20.3, 28.0)], 0.7, 'BLACK')
        T([(43.6, s * 3, 29.4), (43.4, s * 11, 28.4), (42.8, s * 18.2, 23.0)], 0.4, 'BLACK')
    T([(53, 0, 22.6), (45, 0, 28.8), (35, 0, 33.7)], 0.8, 'HULL2')
    # Wipers, sensor ball and a probe under the nose.
    for s in (1, -1):
        T([(52.2, s * 6, 22.8), (46.5, s * 9, 27.4)], 0.32, 'STEEL')
    S(62, 5.5, 4.6, 'BLACK')
    S(64.6, 5.8, 2.2, 'LENS')
    C(58, 72, 9.5, 0.5, 'STEEL', y=6)

    # ---- roof: rotor fairing, two engines, their mouths and exhausts
    loft([(34, 1, 34, 34.6), (30, 6.5, 33, 38.5), (20, 9, 32, 44), (4, 9.6, 32, 48.5), (-12, 9, 32, 48), (-26, 7.4, 32, 44), (-40, 5.4, 30, 39), (-50, 3.6, 30, 35.5)], 'HULL2', power=2.4, rows=80, seg=48)

    def engine(s):
        y = s * 16.6
        loft([(18, 6.2, 34.5, 45.5), (14, 7.2, 33.5, 47), (2, 7.8, 33, 48), (-14, 7.8, 33, 48), (-28, 7.0, 33, 46.5), (-36, 6.0, 33.5, 45)], 'HULL', y=y, power=2.9, rows=70, seg=48)
        # Mouth with a mesh over it
        C(17.4, 19.8, 40, 5.9, 'STEEL', y=y, r2=5.0)
        C(19.6, 20.0, 40, 4.5, 'DARK', y=y)
        S(19.2, 40, 2.0, 'GUN', y=y)
        for i in range(-2, 3):
            B(19.9, 20.3, 36.2, 43.8, 0.3, 'STEEL', 0, y + i * 1.7)
        # Exhaust: turned outward, dark, still hot
        o = [C(-49.0, -35.0, 39.6, 5.9, 'GUN', y=y, r2=6.0), C(-49.6, -48.6, 39.6, 5.2, 'SOOT', y=y), C(-49.8, -49.4, 39.6, 3.2, 'G_HOT', y=y)]
        for q in o:
            for v in q.data.vertices:
                k = max(0.0, (-35 - v.co.x) / 14)
                v.co.y += s * k * k * 6
        # Louvres, latches, seams, a hatch
        for i in range(7):
            B(-24 + i * 2.6, -22.8 + i * 2.6, 47.0, 48.35, 7.0, 'DARK', 0, y)
        for x in (12, -0.5, -27):
            T([(x, y - 7.9, 38), (x, y - 6.6, 46.5), (x, y, 48.2), (x, y + 6.6, 46.5), (x, y + 7.9, 38)], 0.24, 'DARK')
        for x in (9.5, 3):
            CZ(x, 47.6, 48.6, 0.8, 'STEEL', y=y + 4, seg=16)
            CZ(x, 47.6, 48.6, 0.8, 'STEEL', y=y - 4, seg=16)
        F([(2.5, y - 3), (10, y - 3), (10, y + 3), (2.5, y + 3)], 47.4, 48.45, 'HULL2', 0.2)
    mirror(engine)
    # Oil cooler grille behind the rotor
    F([(-24, -5), (-13, -5.6), (-13, 5.6), (-24, 5)], 45.5, 48.4, 'GUN', 0.4)
    for i in range(5):
        B(-22.8 + i * 2.1, -21.6 + i * 2.1, 47.8, 48.55, 8.6, 'DARK', 0)

    # ---- roof plates, rivets, walkway
    for s in (1, -1):
        F([(-28, s * 24.4), (16, s * 24.8), (16, s * 26.6), (-28, s * 26.2)], 33.4, 35.2, 'HULL2', 0.3)  # door rail
        for x in (-28, -6, 16, 21.6):
            seam([(x, s * 9, 36.6), (x, s * 18, 35.6), (x, s * 23.6, 31), (x, s * 25.4, 24)])
        for i in range(16):
            CZ(-30 + i * 3.2, 34.9, 35.5, 0.32, 'STEEL', y=s * 23.0, seg=8)

    # ---- doors slid back, cabin floor edge, steps, wheels
    def side(s):
        F([(-48, s * 26.4), (-23, s * 27.2), (-23, s * 28.6), (-48, s * 27.8)], 5, 31, 'HULL', 0.5)
        F([(-22, s * 22), (14, s * 22), (14, s * 29.4), (-22, s * 29.4)], 0.5, 2.2, 'GUN', 0.4)  # sill you stand on
        B(-20, 12, 2.0, 2.5, 5.4, 'HAZARD', 0, s * 26.4)
        T([(26, s * 23, 8), (25, s * 30, 4), (25, s * 34, -1)], 2.0, 'HULL2')
        CY(25, -3, 6.4, 5.2, 'RUBBER', y=s * 35)
        CY(25, -3, 3.2, 5.6, 'STEEL', y=s * 35)
    mirror(side)

    # ---- stub wings with rocket pods
    def wing(s):
        F([(23, s * 21), (20.5, s * 45), (10.5, s * 45), (8, s * 21)], 30.5, 33.0, 'HULL', 0.7)
        F([(20.9, s * 41), (20.5, s * 45), (10.5, s * 45), (10.2, s * 41)], 30.3, 33.3, 'ORANGE', 0.5)
        seam([(18, s * 22, 33.1), (16.6, s * 44, 33.1)], 0.18)
        C(2, 30, 24.5, 5.6, 'HULL2', y=s * 40)
        C(29.9, 32.4, 24.5, 5.6, 'BLACK', y=s * 40, r2=5.0)
        for i in range(7):
            a = i / 6 * math.tau
            r = 0 if i == 6 else 3.1
            C(31.6, 33.6, 24.5 + math.sin(a) * r, 1.05, 'RED', y=s * 40 + math.cos(a) * r, r2=0.5, seg=16)
        for x in (8, 24):
            kit.ring(x, 24.5, 5.65, 0.4, 'STEEL', y=s * 40)
        CZ(14, 28, 31, 2.0, 'GUN', y=s * 40)
    mirror(wing)

    # ---- tail
    loft([(-44, 20, 6, 34.5), (-54, 14.5, 12, 34), (-66, 10, 16, 33), (-84, 7.8, 18.5, 31.5), (-104, 6, 20.5, 30), (-120, 4.8, 21.5, 29), (-126, 2.0, 23, 28)], 'HULL', rows=90, seg=56, power=2.5)
    for i in range(6):  # drive shaft cover, in sections
        x = -106 + i * 9.4
        z = 30.2 + (x + 106) / 62 * 3.2
        B(x, x + 8.7, z - 1, z + 1.9, 4.4, 'HULL2', 0.6)
        B(x + 8.0, x + 8.5, z + 1.6, z + 2.1, 3.0, 'STEEL', 0)
    for x0, x1, m in ((-79, -73, 'ORANGE'), (-71.2, -69.4, 'STENCIL'), (-82.6, -80.8, 'STENCIL')):
        # A band around the boom: the hull's own shape, a touch wider.
        w = [10.0 + (x + 66) * 0.125 for x in (x1, x0)]
        loft([(x1, w[0] + 0.5, 16.0, 33.6), (x0, w[1] + 0.5, 17.6, 32.8)], m, rows=6, seg=56, power=2.5)
    P([(-103, 27), (-113, 27), (-131, 66), (-131, 71), (-124, 71)], 3.2, 'HULL', 0.9)  # fin
    P([(-109, 40), (-113.4, 40), (-128.6, 68), (-126, 68)], 3.5, 'HULL2', 0.2)
    F([(-109, 0), (-111, 26), (-114, 28.5), (-123, 28.5), (-124, 26), (-124, -26), (-123, -28.5), (-114, -28.5), (-111, -26)], 23.5, 26, 'HULL', 0.8)  # tailplane
    for s in (1, -1):
        F([(-111, s * 22), (-111.6, s * 26), (-114, s * 28.7), (-123, s * 28.7), (-124.2, s * 26), (-124.2, s * 22)], 23.3, 26.3, 'ORANGE', 0.5)
        seam([(-119, s * 4, 26.1), (-119, s * 27, 26.1)], 0.2)
        CZ(-117, 25.4, 26.5, 0.7, 'STEEL', y=s * 14, seg=12)
    CY(-127, 64, 2.6, 5.5, 'GUN', y=-3.2)  # tail rotor: edge-on from above
    P([(-141, 64.4), (-113, 64.4), (-113, 63.0), (-141, 63.0)], 1.5, 'BLADE', 0.2, y=-6.2)
    # Aerials and flare boxes
    for x, z in ((-60, 33.4), (-92, 31.6)):
        P([(x, z - 1), (x + 5, z - 1), (x + 2.6, z + 6), (x + 0.8, z + 6)], 0.9, 'BLACK', 0.2)
    T([(-52, 8, 33), (-84, 9.4, 30), (-112, 7.6, 29)], 0.22, 'STEEL')
    for s in (1, -1):
        F([(-64, s * 9.5), (-55, s * 12.6), (-55, s * 15.4), (-64, s * 12.4)], 21, 29, 'GUN', 0.4)
        for i in range(3):
            CZ(-62 + i * 3, 28.6, 29.3, 0.9, 'DARK', y=s * (11.4 + i * 0.95), seg=12)

    # ---- people: a door gunner on the left, the crew chief at the hoist on the right
    def head(x, y, z, turn):
        S(x, z, 5.0, 'HELMET', y=y, sx=1.12)
        S(x + math.cos(turn) * 2.6, z - 0.2, 3.9, 'VISOR', y=y + math.sin(turn) * 2.6)
        S(x - math.cos(turn) * 1.4, z - 7.0, 7.0, 'KHAKI', y=y - math.sin(turn) * 1.4, sx=0.85, sy=1.15, sz=0.8)
        B(x - 1.2, x + 1.2, z + 4.0, z + 5.6, 1.4, 'BLACK', 0.3, y)
    head(5, -28.5, 24, -1.9)
    T([(4, -30, 17), (0, -35, 18), (-3.6, -34.4, 24)], 2.0, 'KHAKI')
    S(-3.7, 24.6, 1.9, 'RUBBER', y=-34.4)
    head(-3, 27.5, 23, 1.8)
    T([(-3, 30, 17), (-7, 33.5, 18.6), (-9, 34, 19.5)], 2.0, 'KHAKI')
    ax, ay = -0.56, 0.83  # where the minigun on its mount points: outward and back
    along = lambda d, side=0.0, z=20.0: (-8.4 + ax * d - ay * side, 31 + ay * d + ax * side, z)  # noqa: E731
    for i in range(6):
        a = i / 6 * math.tau
        T([along(6, math.cos(a) * 1.1, 20 + math.sin(a) * 1.1), along(22.5, math.cos(a) * 1.1, 20 + math.sin(a) * 1.1)], 0.48, 'STEEL')
    T([along(0), along(8.5)], 2.7, 'GUN')
    T([along(19), along(20.8)], 1.9, 'GUN')

    # ---- hoist
    x, y = HOIST
    B(x - 1.8, x + 1.8, 36.0, 39.4, 14.5, 'YELLOW', 0.6, y + 7.4)
    CZ(x, 34.6, 40.4, 3.0, 'GUN', y=y)
    C(x - 3.4, x + 3.4, 37.4, 2.7, 'STEEL', y=y + 4.6)
    CZ(x, 30, 35, 0.9, 'STEEL', y=y)

    # ---- mast (the blades are a picture of their own)
    CZ(0, 47, 58, 4.6, 'GUN', r2=3.4)
    CZ(0, 49.5, 51.4, 7.4, 'STEEL')
    for i in range(4):
        a = i / 4 * math.tau + 0.4
        T([(math.cos(a) * 6.6, math.sin(a) * 6.6, 50), (math.cos(a + 0.2) * 6.0, math.sin(a + 0.2) * 6.0, 58)], 0.6, 'STEEL')
    number()


def number():
    """HM-07 on the stub wings, read from behind like on a real one."""
    for s, word in ((1, 'HM'), (-1, '07')):
        cu = bpy.data.curves.new('n', 'FONT')
        cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y = word, 9, 0.05, 'CENTER', 'CENTER'
        f = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
        if os.path.exists(f):
            cu.font = bpy.data.fonts.load(f, check_existing=True)
        o = bpy.data.objects.new('n', cu)
        o.location = (14.2, s * 33.2, 33.1)
        o.rotation_euler = (0, 0, -math.pi / 2)
        bpy.context.scene.collection.objects.link(o)
        cu.materials.append(M('STENCIL'))


def rotor():
    """Hub and four blades, still. pack.py smears them into motion."""
    CZ(0, 58, 63, 5.2, 'GUN')
    CZ(0, 62.6, 65.5, 3.2, 'GREY', r2=2.2)
    objs = []
    for i in range(4):
        a = i * math.pi / 2
        parts = [
            B(4, 19, 59.4, 62.4, 5.2, 'GUN', 0.8),
            B(15, 24, 59.0, 62.0, 7.0, 'GUN', 0.8),
            F([(22, -2.6), (30, -4.2), (96, -4.2), (107, 0.4), (107, 3.0), (98, 4.2), (30, 4.2), (22, 2.6)], 59.9, 61.0, 'BLADE', 0.3),
            F([(88, -4.25), (92, -4.25), (92, 4.25), (88, 4.25)], 59.88, 61.06, 'YELLOW', 0),
            F([(100, -2.6), (107.1, 0.4), (107.1, 3.05), (100, 4.1)], 59.88, 61.06, 'YELLOW', 0),
        ]
        for o in parts:
            o.rotation_euler = (0, 0, a)
        objs += parts
    return objs
