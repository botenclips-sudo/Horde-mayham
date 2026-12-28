"""The gear you find in crates (GEAR in src/gear.ts), and the crate, whole and in two parts.

One function per piece, named by its id. x is right, z is up, the camera looks along +y; a piece is about 40 units
wide. Paints and shapes come from ../guns/kit.py, ../perks/parts.py, ../tools/things.py and ../loot/loot.py.
"""
import math
import os
import random
import sys

for d in ('perks', 'tools', 'loot'):
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', d))
import things  # noqa: E402  (brings bpy along)
import loot  # noqa: E402
import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector, noise  # noqa: E402
from parts import B, C, CY, CZ, P, S, T, kit, leaf, put, ring, tau  # noqa: E402

kit.PAINT.update({
    'COIN': ((1.0, 0.70, 0.17), 1.0, 0.20, 0.0, (1.0, 0.85, 0.50)),
    'NAVY': ((0.040, 0.075, 0.165), 0.0, 0.32, 1.0, (0.50, 0.58, 0.70)),
    'SHELL': ((0.050, 0.055, 0.064), 0.0, 0.40, 0.5, (0.25, 0.27, 0.30)),
    'LEATHER': ((0.030, 0.027, 0.028), 0.0, 0.30, 0.5, (0.17, 0.14, 0.13)),
    'CELL': ((0.030, 0.032, 0.038), 0.0, 0.30, 0.6, (0.30, 0.32, 0.36)),
    'LID': ((0.42, 0.43, 0.46), 1.0, 0.24, 0.5, (0.85, 0.86, 0.90)),
})
kit.GLOWS.update({'G_CHARGE': ((0.12, 1.0, 0.20), 1.7), 'G_HEAT': ((1.0, 0.62, 0.20), 7.0)})


# ------------------------------------------------------------------ cloth and bodies

def made(f):
    """Runs `f` and returns what it built, every part moved to where it stands in the world."""
    sc = bpy.context.scene.collection
    had = set(sc.objects)
    f()
    bpy.context.view_layer.update()
    got = [o for o in sc.objects if o not in had and o.type in ('MESH', 'CURVE')]
    at = {o: o.matrix_world.copy() for o in got}
    for o in got:
        o.parent = None
        o.matrix_world = Matrix()
        o.data.transform(at[o])
    return got


def around(f, R, step=1.1):
    """Builds something flat (its face toward -y) and lays it around a body of radius R."""
    def lay(p):
        a, r = p.x / R, R - p.y
        return Vector((math.sin(a) * r, R - math.cos(a) * r, p.z))
    for o in made(f):
        if o.type == 'CURVE':
            for sp in o.data.splines:
                for p in sp.bezier_points:
                    p.co = lay(p.co)
                    p.handle_left_type = p.handle_right_type = 'AUTO'
                for p in sp.points:
                    p.co = (*lay(p.co.xyz), 1)
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        x0, x1 = min(v.co.x for v in bm.verts), max(v.co.x for v in bm.verts)
        for i in range(1, int((x1 - x0) / step) + 1):
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(x0 + i * step, 0, 0), plane_no=(1, 0, 0))
        for v in bm.verts:
            v.co = lay(v.co)
        bm.to_mesh(o.data)
        bm.free()


def smooth(pts, n):
    """`n` steps between each two points of a list of equal tuples."""
    out = []
    for i in range(len(pts) - 1):
        p = [pts[max(0, min(len(pts) - 1, i + k))] for k in (-1, 0, 1, 2)]
        for j in range(n + (i == len(pts) - 2)):
            t = j / n
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t ** 3) for a, b, c, d in zip(*p)))
    return out


def tube(pts, m, power=2.0, seg=64, folds=0.0, stripes=(), size=0.22, n=9, ends=True):
    """A soft body through (x, y, z, half width, half depth) points. `stripes` = (from, to, paint): around it, 0 = out
    to the side, a quarter = the front."""
    path = smooth(pts, n)
    bm = bmesh.new()
    rings = []
    for i, (x, y, z, w, h) in enumerate(path):
        a, b = Vector(path[max(0, i - 1)][:3]), Vector(path[min(len(path) - 1, i + 1)][:3])
        t = (b - a).normalized()
        front = Vector((0, -1, 0))
        side = front.cross(t).normalized()
        front = t.cross(side).normalized()
        row = []
        for k in range(seg):
            c, s = math.cos(k / seg * tau), math.sin(k / seg * tau)
            u = side * math.copysign(abs(c) ** (2 / power), c) * w + front * math.copysign(abs(s) ** (2 / power), s) * h
            p = Vector((x, y, z)) + u
            if folds:
                p += u.normalized() * noise.noise(Vector((p.x * size * 0.6, p.y * size * 0.6, p.z * size * 1.7))) * folds
            row.append(bm.verts.new(p))
        rings.append(row)
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            f = bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
            for j, (lo, hi, _) in enumerate(stripes):
                if lo <= (k + 0.5) / seg < hi:
                    f.material_index = j + 1
    if ends:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1][::-1])
    o = kit._mesh(bm, m, 0)
    for _, _, paint in stripes:
        o.data.materials.append(kit.M(paint))
    return o


def webbing(x0, x1, z, m, y):
    """A sewn band with loops."""
    B(x0, x1, z, z + 1.5, 0.7, m, 0.2, y)
    n = round((x1 - x0) / 3.1)
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        B(x - 0.16, x + 0.16, z - 0.05, z + 1.55, 0.95, 'DARK', 0.04, y)


def block(x, z, w, h, d, m, y=0.0, r=1.2, b=0.8):
    """A box with round corners as seen from the front."""
    pts = []
    for sx, sz, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
        for i in range(6):
            a = (a0 + i / 5) * tau / 4
            pts.append((x + sx * (w / 2 - r) + math.cos(a) * r, z + sz * (h / 2 - r) + math.sin(a) * r))
    return P(pts, d, m, b, y)


# ------------------------------------------------------------------ armor

def vest():
    """A plate carrier that has already stopped one."""
    things.cloth('CORDURA', (0.300, 0.330, 0.145))
    things.cloth('CORDURA2', (0.185, 0.205, 0.085))
    half = [(12.6, -13.5), (13.6, -5), (11.6, 1.5), (9.6, 5.5), (9.2, 11.5), (5.2, 12.6), (4.6, 8.6), (2.4, 6.4)]
    shape = half + [(-x, z) for x, z in half[::-1]]

    def front():
        P(shape, 5.0, 'CORDURA', 1.8)
        block(0, 2.2, 15.5, 5.6, 1.4, 'CORDURA2', -2.7, 1.0, 0.5)
        for z in (-2.9, -5.6):
            webbing(-11.0, 11.0, z, 'CORDURA2', -2.7)
        for x in (-7.6, 0, 7.6):
            block(x, -9.9, 6.6, 8.4, 4.6, 'CORDURA', -4.4, 1.0, 1.2)
            block(x, -6.7, 6.9, 3.4, 5.2, 'CORDURA2', -4.5, 0.9, 0.9)
            CY(x, -7.6, 0.75, 0.6, 'BRASS', -7.2)
        # The one it stopped.
        CY(3.4, 2.4, 1.9, 0.3, 'DARK', -3.35)
        ring(3.4, 2.4, 2.0, 0.28, 'CORDURA', 'y', -3.5)
        S(3.4, 2.4, 1.25, 'COPPER', -3.7, sy=0.6)
    around(front, 17)
    put(lambda: around(lambda: P(shape, 3.6, 'CORDURA2', 1.4), 15), (0, 19, 0.6), (0, 0, 180))
    for s in (1, -1):
        # Over the shoulder, and around the waist.
        tube([(s * 7.0, -0.6, 10.4, 2.4, 1.0), (s * 7.2, 0.8, 13.6, 2.6, 1.2), (s * 7.3, 5.6, 16.0, 2.7, 1.3), (s * 7.3, 12.0, 15.2, 2.6, 1.2), (s * 7.2, 17.0, 11.8, 2.4, 1.0)], 'CORDURA', 3.0)
        for z in (-11.0, -6.2):
            tube([(s * 12.0, 4.2, z, 0.6, 1.7), (s * 14.4, 8.6, z, 0.6, 1.7), (s * 12.0, 14.6, z, 0.6, 1.7)], 'CORDURA2', 3.0)
        block(s * 7.1, 10.2, 3.4, 2.0, 1.0, 'BLACK', -0.6, 0.4, 0.3)
    # Radio on the left strap.
    put(lambda: (block(0, 0, 3.6, 6.4, 2.6, 'SHELL', 0, 0.7, 0.6), CZ(-0.9, 3, 10.5, 0.34, 'RUBBER'), CZ(0.9, 3, 4.0, 0.6, 'SHELL'), block(0, 0.6, 2.2, 1.4, 2.8, 'G_CHARGE', 0, 0.2, 0.1)), (-7.4, -3.0, 8.6), (-8, 0, 6))


def riot():
    """Hard plates over a padded suit."""
    things.cloth('PADDING', (0.075, 0.085, 0.105))

    def front():
        for s in (1, -1):
            P([(s * x, z) for x, z in ((0.45, 0.2), (9.2, -0.4), (12.4, 3.4), (12.0, 8.4), (8.2, 11.2), (3.0, 9.8), (0.45, 7.6))], 5.0, 'NAVY', 1.7)
            for k, (x, z) in enumerate(((1.4, -3.0), (1.3, -7.2), (1.2, -11.4))):
                P([(s * a, z + b) for a, b in ((0.35, -1.75), (9.8 - k * 0.9, -1.75), (10.9 - k * 0.9, 0.1), (10.2 - k * 0.9, 1.75), (0.35, 1.75))], 4.4 - k * 0.2, 'NAVY', 1.2)
        block(0, 4.9, 14.0, 4.8, 0.7, 'WHITE', -2.6, 0.5, 0.2)
    around(front, 15.5)
    t = kit.txt('RIOT', 0, 3.25, 4.6, 6.1, 'SHELL')
    t.data.align_x = 'CENTER'
    t.location.y = -3.15
    tube([(0, 7.4, -15.2, 10.0, 6.0), (0, 7.4, -13.0, 11.4, 7.0), (0, 7.4, -4, 11.6, 7.2), (0, 7.4, 5, 12.6, 7.2), (0, 7.4, 10, 10.8, 6.2), (0, 7.6, 12.2, 6.8, 5.2)], 'PADDING', 2.5, folds=0.7)
    for s in (1, -1):
        # Three plates over each shoulder, the lower ones tucked under.
        for k in range(3):
            w, h = 15.0 - k * 1.6, 7.0 - k * 0.8
            plate = [(-w / 2, -h * 0.3), (-w * 0.3, -h * 0.62), (0, -h * 0.72), (w * 0.3, -h * 0.62), (w / 2, -h * 0.3), (w * 0.44, h * 0.36), (w * 0.2, h * 0.5), (-w * 0.2, h * 0.5), (-w * 0.44, h * 0.36)]
            put(lambda: around(lambda: P(plate, 1.7, 'NAVY', 0.75), 6.2), (s * (14.6 + k * 0.7), 6.6, 8.4 - k * 4.5), (0, s * (26 - k * 9), s * 84), 1.0)
            put(lambda: around(lambda: P([(x * 0.9, z * 0.9) for x, z in plate[:5]] + [(x * 0.9, z * 0.9 + 0.5) for x, z in plate[4::-1]], 0.5, 'STEEL', 0.1, -0.95), 6.2), (s * (14.6 + k * 0.7), 6.6, 8.4 - k * 4.5), (0, s * (26 - k * 9), s * 84), 1.0)
        tube([(s * 9.0, 7.0, 9.0, 4.6, 5.0), (s * 13.0, 6.8, 5.0, 4.4, 5.0), (s * 14.6, 6.6, -1.5, 4.0, 4.6), (s * 14.8, 6.2, -5.4, 3.7, 4.3)], 'PADDING', 2.0, folds=0.6)
    # The collar that keeps teeth out.
    tube([(0, 7.0, 10.6, 7.6, 6.0), (0, 7.0, 12.6, 6.9, 5.7), (0, 7.2, 14.4, 7.3, 6.0)], 'NAVY', 2.3, ends=False)
    tube([(0, 7.0, 10.2, 6.6, 5.2), (0, 7.2, 14.1, 6.7, 5.4)], 'DARK', 2.3)


def jacket(m, lining, stripes=(), arms=1.0, folds=0.9, power=2.4):
    """A jacket on nobody. Returns how deep its front is at a height."""
    rows = [(-15.0, 9.4, 5.6), (-13.4, 10.3, 6.2), (-7.0, 10.4, 6.4), (0.0, 11.0, 6.6), (5.0, 11.8, 6.4), (9.0, 11.0, 5.6), (11.6, 7.8, 4.6), (12.8, 5.4, 3.9)]
    tube([(0, 0, z, w, d) for z, w, d in rows], m, power, folds=folds)
    for s in (1, -1):
        k = [(a, b, p) if s > 0 else ((0.5 - b) % 1.0, (0.5 - a) % 1.0 or 1.0, p) for a, b, p in stripes]
        tube([(s * 7.4, 0.4, 8.6, 4.4, 4.4), (s * 11.6, 0.2, 6.2, 4.6, 4.6), (s * (15.0 * arms), -0.4, -0.6, 4.1, 4.2), (s * (16.4 * arms), -1.6, -7.0, 3.6, 3.7), (s * (15.8 * arms), -3.0, -12.6, 3.0, 3.1)], m, 2.0, folds=folds, stripes=k)
    tube([(0, 0.3, 11.4, 5.6, 4.2), (0, 0.6, 13.4, 5.0, 4.0), (0, 0.9, 15.6, 5.3, 4.3)], m, 2.2, ends=False)
    tube([(0, 0.6, 11.4, 4.6, 3.4), (0, 1.1, 15.2, 4.7, 3.7)], lining, 2.2)

    def deep(z):
        for (z0, _, d0), (z1, _, d1) in zip(rows, rows[1:]):
            if z0 <= z <= z1:
                return -(d0 + (d1 - d0) * (z - z0) / (z1 - z0))
        return -rows[-1][2]
    return deep


def track():
    """A running jacket with a lucky clover on the heart."""
    things.cloth('TRACK', (0.62, 0.030, 0.026))
    things.cloth('PIPING', (0.80, 0.80, 0.78))
    kit._mats['TRACK'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.42
    kit._mats['TRACK'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.5
    deep = jacket('TRACK', 'DARK', ((0.030, 0.075, 'PIPING'), (0.110, 0.155, 'PIPING')))
    for s in (1, -1):
        tube([(s * 16.0, -2.7, -11.2, 3.35, 3.45), (s * 15.6, -3.2, -13.8, 2.9, 3.0)], 'PIPING', 2.0, folds=0.3, size=0.9)
    tube([(0, 0, -15.8, 9.9, 6.0), (0, 0, -14.6, 11.0, 6.9), (0, 0, -13.0, 11.1, 7.0)], 'PIPING', 2.4, folds=0.2, size=0.9)
    T([(0, deep(z) - 0.15, z) for z in (-15, -10, -5, 0, 5, 9, 12)] + [(0, -4.0, 14.8)], 0.42, 'CHROME')
    block(0, 8.0, 1.0, 2.6, 0.7, 'STEEL', deep(8) - 0.8, 0.3, 0.2)

    def clover():
        for i in range(4):
            put(lambda: leaf(4.4, 1.0, 'EMERALD', 0.5), rot=(0, i * 90 + 45, 0))
        CY(0, 0, 0.8, 1.6, 'COIN')
        T([(0, 0, 0), (0.7, 0, -3.2), (2.2, 0, -5.0)], 0.4, 'EMERALD')
    put(clover, (5.6, deep(4) - 0.1, 3.6), (0, 0, 14), 0.92)
    # Pockets.
    for s in (1, -1):
        put(lambda: B(-0.4, 0.4, -2.8, 2.8, 0.7, 'PIPING', 0.2), (s * 6.4, deep(-8) + 0.75, -8.4), (0, s * -16, s * 26))


def spikes():
    """Black leather, and nobody hugs you."""
    deep = jacket('LEATHER', 'DARK', arms=1.02, folds=1.1, power=2.5)
    for s in (1, -1):
        # Lapels lie open on a red lining.
        put(lambda: P([(0.4, -4), (6.4, 6.6), (5.2, 10.2), (2.6, 12.0)], 1.1, 'LEATHER', 0.35) if s > 0 else P([(-0.4, -4), (-6.4, 6.6), (-5.2, 10.2), (-2.6, 12.0)], 1.1, 'LEATHER', 0.35), (0, deep(2) - 0.35, 0), (-3, 0, 0))
        for x, z in ((3.6, 3.4), (5.0, 6.4), (4.0, 9.4)):
            S(s * x, z, 0.62, 'CHROME', deep(4) - 1.0)
        # Cuffs and shoulders.
        tube([(s * 16.5, -2.4, -10.4, 3.35, 3.45), (s * 16.2, -3.0, -12.4, 3.15, 3.25)], 'RUBBER', 2.0)
        for a in range(3):
            t = math.radians(40 + a * 50)
            S(s * (16.4 + math.cos(t) * 3.3), -11.4, 0.6, 'CHROME', -2.7 - math.sin(t) * 3.4)
        for r in range(3):
            for i in range(4 - (r == 2)):
                u = i / 3 + (0.16 if r % 2 else 0)
                a = math.radians(62 - r * 34)  # from the top of the shoulder to its side
                x, z = 8.6 + u * 0.0 + math.cos(a) * 6.0 + (r == 0) * 0.4, 5.6 + math.sin(a) * 5.4
                y = -4.6 + i * 3.1 + (1.5 if r % 2 else 0)
                if y > 4.8:
                    continue
                d = Vector((s * math.cos(a), y * 0.13, math.sin(a))).normalized()
                q = Vector((1, 0, 0)).rotation_difference(d).to_euler()
                put(lambda: (C(-0.6, 0.5, 0, 1.35, 'STEEL'), C(0.4, 5.6, 0, 1.05, 'CHROME', r2=0.04, b=0.0)), (s * x, y, z), [math.degrees(v) for v in q])
    P([(-2.4, 11.4), (2.4, 11.4), (0.2, -3.4), (-0.2, -3.4)], 0.8, 'RED', 0.2, deep(3) + 0.2)
    T([(0.6, deep(-4) - 0.3, -3.8), (1.0, deep(-9) - 0.3, -9), (1.2, deep(-14) - 0.2, -14.6)], 0.42, 'CHROME')
    block(0.7, -5.0, 1.0, 2.4, 0.6, 'STEEL', deep(-5) - 0.8, 0.3, 0.2)
    tube([(0, 0, -15.6, 9.9, 6.0), (0, 0, -13.2, 10.8, 6.6)], 'RUBBER', 2.5)
    block(0, -14.4, 4.0, 3.2, 1.0, 'CHROME', -6.6, 0.6, 0.3)


# ------------------------------------------------------------------ trinkets

def gilt():
    """Gold with a little light of its own, too little to get a halo."""
    b = kit.M('COIN').node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (1.0, 0.60, 0.06, 1), 0.15


def fur(o, n, length, paints, seed=1, gravity=(0, 0, -1)):
    """Covers `o` with hair that lies down along `gravity`."""
    rng = random.Random(seed)
    me = o.data
    faces = list(me.polygons)
    total = [0.0]
    for f in faces:
        total.append(total[-1] + f.area)
    lots = [([], []) for _ in paints]
    import bisect
    for _ in range(n):
        f = faces[min(len(faces) - 1, bisect.bisect(total, rng.uniform(0, total[-1])) - 1)]
        vs = [me.vertices[i].co for i in f.vertices]
        a, b = rng.random(), rng.random()
        p = vs[0].lerp(vs[1], a).lerp(vs[-1].lerp(vs[-2], a), b)
        nm = f.normal
        g = Vector(gravity)
        lie = (g - nm * g.dot(nm))
        w = noise.noise_vector(p * 0.22) * 0.55 + Vector([rng.uniform(-0.28, 0.28) for _ in range(3)])
        d = (nm * 0.42 + lie * 0.95 + w).normalized()
        L = length * rng.uniform(0.65, 1.15)
        side = d.cross(nm if abs(d.dot(nm)) < 0.95 else Vector((1, 0, 0))).normalized()
        up = side.cross(d)
        v, fs = lots[min(len(paints) - 1, int(rng.random() ** 1.6 * len(paints)))]
        i0 = len(v)
        for t, r in ((0.0, 0.17), (0.55, 0.12)):
            c = p + d * L * t + lie * (0.35 * t * t * L)
            for k in range(3):
                q = k / 3 * tau
                v.append(c + side * math.cos(q) * r + up * math.sin(q) * r)
        v.append(p + d * L + lie * (0.35 * L))
        for k in range(3):
            k1 = (k + 1) % 3
            fs.append((i0 + k, i0 + k1, i0 + 3 + k1, i0 + 3 + k))
            fs.append((i0 + 3 + k, i0 + 3 + k1, i0 + 6))
    for (v, fs), m in zip(lots, paints):
        h = bpy.data.meshes.new('fur')
        h.from_pydata(v, [], fs)
        h.materials.append(kit.M(m))
        for p in h.polygons:
            p.use_smooth = True
        bpy.context.scene.collection.objects.link(bpy.data.objects.new('fur', h))


def chain(pts, r, m):
    """Links from point to point."""
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        a, b = Vector(a), Vector(b)
        d = b - a
        e = Vector((1, 0, 0)).rotation_difference(d).to_euler()
        L = d.length * 0.5 + r
        put(lambda: T([(-L, 0, 0), (-L * 0.6, 0, r * 2.3), (L * 0.6, 0, r * 2.3), (L, 0, 0), (L * 0.6, 0, -r * 2.3), (-L * 0.6, 0, -r * 2.3)], r, m, closed=True), (a + b) / 2, (math.degrees(e.x) + (90 if i % 2 else 0), math.degrees(e.y), math.degrees(e.z)))


def foot():
    """A rabbit's foot on a chain."""
    gilt()
    for name, col in (('FUR1', (0.86, 0.72, 0.54)), ('FUR2', (0.58, 0.40, 0.24)), ('FUR3', (0.95, 0.90, 0.82))):
        m = kit._mats[name] = bpy.data.materials.new(name)
        m.use_nodes = True
        q = m.node_tree.nodes['Principled BSDF']
        q.inputs['Base Color'].default_value, q.inputs['Roughness'].default_value = (*col, 1), 0.6
        q.inputs['Emission Color'].default_value, q.inputs['Emission Strength'].default_value = (*col, 1), 0.10
    leg = tube([(-3.4, 0, 9.0, 3.6, 3.4), (-3.4, 0.4, 5.0, 4.8, 4.6), (-2.4, 0.4, -1.5, 5.4, 5.0), (0.2, -0.8, -8.0, 6.4, 5.4), (3.0, -2.4, -12.4, 6.2, 5.2), (4.6, -3.2, -15.2, 3.4, 3.2)], 'FUR2')
    toes = [S(x, z, 2.9, 'FUR2', y, 1.0, 1.1, 1.15) for x, z, y in ((-0.4, -13.0, -5.8), (3.6, -14.6, -6.8), (7.6, -13.4, -5.4))]
    fur(leg, 9000, 2.9, ('FUR3', 'FUR1', 'FUR2'), 3, (0.25, -0.12, -1))
    for i, t in enumerate(toes):
        fur(t, 1300, 1.5, ('FUR3', 'FUR1'), 5 + i, (0.2, -0.3, -1))
    cap = [(8.2, 4.5), (8.9, 4.7), (9.5, 4.5), (11.5, 4.1), (12.3, 4.4), (13.0, 4.1), (14.4, 3.0), (15.2, 1.4)]
    for (z0, r0), (z1, r1) in zip(cap, cap[1:]):
        CZ(-3.4, z0, z1 + 0.05, r0, 'COIN', r2=r1, b=0.0)
    ring(-3.4, 16.4, 1.6, 0.5, 'COIN', 'y')
    chain([(-3.4, 0, 17.6), (-1.2, 0, 19.8), (1.8, 0, 21.0), (5.0, 0, 20.6), (7.6, 0, 18.6)], 0.42, 'COIN')
    ring(11.4, 13.4, 5.6, 0.62, 'COIN', 'y')


def pouch():
    """Three grenades, the pin within reach."""
    things.cloth('CORDURA', (0.300, 0.330, 0.145))
    things.cloth('CORDURA2', (0.185, 0.205, 0.085))
    for x, y, a in ((-8.6, 0.6, 28), (0, -0.4, -12), (8.6, 0.6, -40)):
        put(lambda: put(things.nade, rot=(0, -90, 0)), (x, y, 6.2), (0, 0, a + 70), 1.32)
    block(0, -7.0, 30.0, 17.5, 12.0, 'CORDURA', 0, 2.6, 2.6)
    block(0, 0.8, 30.4, 2.4, 12.6, 'CORDURA2', 0, 1.0, 0.9)
    for x in (-8.8, 0, 8.8):
        block(x, -7.6, 7.6, 13.6, 2.2, 'CORDURA2', -6.4, 1.2, 0.9)
        block(x, -2.2, 3.4, 9.0, 1.0, 'CORDURA', -7.6, 0.5, 0.4)
        block(x, -5.6, 4.6, 2.8, 1.4, 'SHELL', -8.0, 0.5, 0.4)
        block(x, -5.6, 2.2, 1.2, 1.7, 'STEEL', -8.0, 0.3, 0.2)
    webbing(-14.4, 14.4, -14.6, 'CORDURA2', -6.2)


def battery():
    """A field battery, fully charged."""
    block(0, -1.5, 24, 25, 13, 'YELLOW', 0, 2.4, 1.5)
    for z, h in ((-13.4, 5.4), (10.6, 5.0)):
        block(0, z, 25.4, h, 14.4, 'CELL', 0, 2.2, 1.2)
    # The window: four bars and a bolt.
    block(-3.6, -1.4, 12.4, 15.6, 1.4, 'CELL', -6.7, 1.2, 0.5)
    for i in range(4):
        block(-3.6, -6.7 + i * 3.55, 9.6, 2.6, 0.9, 'G_CHARGE', -7.2, 0.5, 0.25)
    put(lambda: P([(0.9, 5.2), (-2.6, -0.9), (-0.4, -0.9), (-1.2, -5.2), (2.8, 1.3), (0.5, 1.3), (2.5, 5.2)], 0.9, 'CELL', 0.15, -6.6), (7.4, 0, -1.4), s=1.0)
    for i in range(7):
        x = -10.8 + i * 3.6
        P([(x - 1.2, -15.0), (x + 0.6, -15.0), (x + 2.0, -11.8), (x + 0.2, -11.8)], 0.4, 'YELLOW', 0.05, -7.25)
    # Poles and cables.
    for s, m in ((-1, 'RED'), (1, 'BLACK')):
        CZ(s * 6.4, 13.0, 15.2, 3.0, m)
        CZ(s * 6.4, 15.0, 17.6, 1.5, 'BRASS')
        CZ(s * 6.4, 15.8, 16.6, 2.2, 'STEEL', seg=6)
        T([(s * 6.4, 0, 16.6), (s * 11.0, -1.0, 18.4), (s * 15.8, -3.0, 14.6), (s * 16.4, -4.0, 5.0), (s * 14.4, -3.0, -4.0), (s * 12.6, -1.0, -8.0)], 1.05, m)
        CZ(s * 6.4, 16.4, 18.0, 1.9, m)


def melted(f, voxel=0.42, rounds=10):
    """Fuses overlapping shapes into one smooth body."""
    got = made(f)
    base = got[0]
    bm = bmesh.new()
    for o in got:
        bm.from_mesh(o.data)
    bm.to_mesh(base.data)
    bm.free()
    for o in got[1:]:
        bpy.data.objects.remove(o)
    r = base.modifiers.new('r', 'REMESH')
    r.mode, r.voxel_size, r.use_smooth_shade = 'VOXEL', voxel, True
    k = base.modifiers.new('s', 'SMOOTH')
    k.factor, k.iterations = 0.5, rounds
    return base


def tooth():
    """A gold molar."""
    gilt()

    def body():
        tube([(0, 0, -4.0, 6.4, 6.0), (0, 0, -1.0, 8.0, 7.4), (0, 0, 3.0, 9.6, 8.8), (0, 0, 7.0, 9.7, 8.9), (0, 0, 9.4, 8.6, 7.8)], 'COIN', 2.9)
        for x, y, r in ((-4.7, -4.1, 4.3), (4.7, -4.1, 4.5), (-4.5, 4.2, 4.6), (4.5, 4.2, 4.4)):
            S(x, 8.4, r, 'COIN', y, 1.0, 0.96, 0.78)
        for s, y in ((1, 0.6), (-1, 0.6)):
            tube([(s * 4.4, y, -2.0, 4.4, 5.6), (s * 5.7, y, -8.0, 3.5, 4.3), (s * 6.4, y, -13.6, 2.3, 2.7), (s * 5.6, y, -18.6, 0.8, 0.9)], 'COIN')
    melted(body, 0.40, 9)


def jar():
    """A brain that still thinks."""
    glow, clear, back = (kit._mats.setdefault(n, bpy.data.materials.new(n)) for n in ('BRINE', 'JARGLASS', 'BACKLIGHT'))
    for m in (glow, clear, back):
        m.use_nodes = True

    def shell(m, tint, shine, light):
        """See-through, with a bright rim: no real refraction, or the picture would show the dark behind it."""
        N, L = m.node_tree.nodes, m.node_tree.links
        N.clear()
        out, add, mix, tr, gl, em, lw = (N.new(f'ShaderNode{k}') for k in ('OutputMaterial', 'AddShader', 'MixShader', 'BsdfTransparent', 'BsdfGlossy', 'Emission', 'LayerWeight'))
        tr.inputs[0].default_value = (*tint, 1)
        gl.inputs['Roughness'].default_value = 0.04
        em.inputs[0].default_value = (*light[:3], 1)
        lw.inputs[0].default_value = shine
        mul = N.new('ShaderNodeMath')
        mul.operation = 'MULTIPLY'
        mul.inputs[1].default_value = light[3]
        L.new(lw.outputs['Facing'], mul.inputs[0])
        L.new(mul.outputs[0], em.inputs[1])
        L.new(lw.outputs['Fresnel'], mix.inputs[0])
        L.new(tr.outputs[0], mix.inputs[1])
        L.new(gl.outputs[0], mix.inputs[2])
        L.new(mix.outputs[0], add.inputs[0])
        L.new(em.outputs[0], add.inputs[1])
        L.new(add.outputs[0], out.inputs[0])
    shell(clear, (0.96, 1.0, 1.0), 0.42, (0.55, 0.85, 1.0, 0.16))
    shell(glow, (0.86, 1.0, 0.90), 0.30, (0.10, 0.95, 0.35, 0.16))
    b = back.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.01, 0.10, 0.04, 1)
    lw, dim = back.node_tree.nodes.new('ShaderNodeLayerWeight'), back.node_tree.nodes.new('ShaderNodeMapRange')
    lw.inputs[0].default_value = 0.5
    dim.inputs['To Min'].default_value, dim.inputs['To Max'].default_value = 0.34, 0.03
    back.node_tree.links.new(lw.outputs['Facing'], dim.inputs[0])
    b.inputs['Emission Color'].default_value = (0.04, 0.85, 0.28, 1)
    back.node_tree.links.new(dim.outputs[0], b.inputs['Emission Strength'])
    kit.PAINT['BRAIN'] = ((1.0, 0.36, 0.46), 0.0, 0.26, 0.0, (0, 0, 0))
    q = kit.M('BRAIN').node_tree.nodes['Principled BSDF']
    q.inputs['Emission Color'].default_value, q.inputs['Emission Strength'].default_value = (1.0, 0.10, 0.22, 1), 0.14
    # A lit wall behind the brain: half a tube, open toward the camera.
    bm = bmesh.new()
    lo, hi = ([bm.verts.new((math.cos(i / 40 * math.pi) * 10.6, math.sin(i / 40 * math.pi) * 10.6, z)) for i in range(41)] for z in (-15.2, 11.6))
    for i in range(40):
        bm.faces.new((lo[i], lo[i + 1], hi[i + 1], hi[i]))
    kit._mesh(bm, 'BACKLIGHT', 0)
    CZ(0, -15.6, 9.6, 11.2, 'BRINE', seg=72, b=1.6)
    CZ(0, -16.4, 12.4, 12.2, 'JARGLASS', seg=72, b=2.0)
    CZ(0, 12.0, 13.6, 10.2, 'JARGLASS', seg=72, b=0.3)
    CZ(0, 12.6, 18.4, 11.2, 'LID', seg=72, b=0.8)
    CZ(0, 18.3, 19.2, 9.2, 'LID', seg=72, b=0.4)
    for i in range(36):
        a = i / 36 * tau
        CZ(math.cos(a) * 11.2, 13.2, 17.6, 0.34, 'LID', math.sin(a) * 11.2, seg=10, b=0.1)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1.0)
    for v in bm.verts:
        p = v.co.normalized()
        # Folds follow the contour lines of a warped noise field.
        f = noise.noise(p * 2.1 + noise.noise_vector(p * 1.7) * 0.55)
        fold = abs(math.sin(f * 13.0)) ** 0.55
        split = 1 - 0.30 * math.exp(-(p.x / 0.085) ** 2)
        r = (0.80 + 0.20 * fold) * split
        v.co = Vector((p.x * 8.4, p.y * 9.0, p.z * 7.0 - 0.9 * (p.z < 0) * abs(p.z))) * r
    put(lambda: kit._mesh(bm, 'BRAIN', 0), (0, 0, -2.6), (-14, 0, 24))
    put(lambda: tube([(0, 2, -6, 2.0, 2.0), (0.4, 3, -10, 1.6, 1.6), (0.2, 2.6, -13, 1.2, 1.2)], 'BRAIN'), (0, 0, -1.6))
    rng = random.Random(4)
    for _ in range(16):
        a = rng.uniform(0, tau)
        x = math.cos(a) * rng.uniform(8.8, 10)
        if abs(x) > 6:
            S(x, rng.uniform(-10, 8), rng.uniform(0.28, 0.65), 'G_WHITE', math.sin(a) * 6)


# ------------------------------------------------------------------ the crate

W, D, H = 38.0, 27.0, 17.0
SEAM = H * 0.655
# All three pictures are taken from the same spot, so the lid can lift off the crate.
BOX = [Vector((x, y, z)) for x in (-W / 2 - 1, W / 2 + 1) for y in (-D / 2 - 1.6, D / 2 + 1) for z in (0, H + 1.6)]


def part(up):
    """What is above or below the seam. Below it the crate is hollow."""
    for o in made(loot.crate):
        if o.type != 'MESH':
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, SEAM), plane_no=(0, 0, -1 if up else 1), clear_outer=True)
        if not up:
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if abs(f.normal.z) > 0.9 and f.calc_area() > 200 and f.calc_center_median().z > 3], context='FACES')
        bm.to_mesh(o.data)
        bm.free()
        if not o.data.polygons:
            bpy.data.objects.remove(o)


def crate_lid():
    part(True)


def crate_base():
    part(False)
    w = 1.7
    for s in (1, -1):
        put(lambda: loot.box(W - 0.6, w, 1.2, 0.5, 'CORNER', 0, 0.3), (0, s * (D / 2 - w / 2 - 0.2), SEAM - 1.0))
        put(lambda: loot.box(w, D - 0.6, 1.2, 0.5, 'CORNER', 0, 0.3), (s * (W / 2 - w / 2 - 0.2), 0, SEAM - 1.0))
    loot.box(W - 2.0, D - 2.0, 1.0, 1.4, 'G_HEAT', 4.0, 0.2)


# name: (build, light from behind, angle off its front, how high the camera stands[, what has to fit])
PERKS = {
    'vest': (vest, 'steel', 16, 10), 'riot': (riot, 'steel', -14, 12), 'track': (track, 'steel', 14, 12), 'spikes': (spikes, 'steel', -12, 14),
    'foot': (foot, 'steel', 0, 6), 'pouch': (pouch, 'steel', 18, 18), 'battery': (battery, 'steel', -16, 14), 'tooth': (tooth, 'steel', 14, 24),
    'jar': (jar, 'steel', 0, 9),
    'crate': (loot.crate, 'gold', -24, 26, BOX), 'crate_base': (crate_base, 'gold', -24, 26, BOX), 'crate_lid': (crate_lid, 'gold', -24, 26, BOX),
}
