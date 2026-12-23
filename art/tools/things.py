"""What a soldier uses in a fight, seen from straight above: turret, mine, sandbags, medic station, drone,
saw blades, grenades, rockets. x is forward, z is up, one unit here is one unit in the game.
Shapes and paints come from ../perks/parts.py and ../guns/kit.py.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'perks'))
import parts  # noqa: E402  (brings bpy along)
import bmesh  # noqa: E402
import bpy  # noqa: E402
from parts import B, C, CZ, F, P, S, T, crystal, kit, lathe, loft, put, ring, sawblade  # noqa: E402

kit.PAINT.update({
    'ARMY': ((0.115, 0.165, 0.040), 0.0, 0.42, 0.9, (0.45, 0.46, 0.44)),
    'BRUSHED': ((0.46, 0.50, 0.56), 0.55, 0.40, 0.6, (0.80, 0.83, 0.88)),
})
tau = math.tau


def cloth(name, col):
    """Sackcloth. It darkens toward its sides and deep into the folds, so it looks round whichever way the
    game turns it."""
    if name in kit._mats:
        return name
    m = kit._mats[name] = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.92
    b.inputs['Specular IOR Level'].default_value = 0.15

    def node(kind, **values):
        n = N.new('ShaderNode' + kind)
        for k, v in values.items():
            setattr(n, k, v)
        return n

    def times(a, c):
        n = node('Math', operation='MULTIPLY')
        L.new(a, n.inputs[0])
        L.new(c, n.inputs[1])
        return n.outputs[0]

    def span(v, lo, hi, to0, to1):
        n = node('MapRange')
        for k, x in zip(('From Min', 'From Max', 'To Min', 'To Max'), (lo, hi, to0, to1)):
            n.inputs[k].default_value = x
        L.new(v, n.inputs['Value'])
        return n.outputs[0]
    ao = node('AmbientOcclusion', samples=8)
    ao.inputs['Distance'].default_value = 5.0
    lw = node('LayerWeight')
    lw.inputs[0].default_value = 0.5
    tc = node('TexCoord')
    big, fine = node('TexNoise'), node('TexNoise')
    big.inputs['Scale'].default_value, fine.inputs['Scale'].default_value = 0.22, 1.6
    big.inputs['Detail'].default_value = 5
    for n in (big, fine):
        L.new(tc.outputs['Object'], n.inputs['Vector'])
    k = times(span(ao.outputs['AO'], 0.25, 1.0, 0.10, 1.0), span(lw.outputs['Facing'], 0.05, 0.85, 1.12, 0.30))
    k = times(k, times(span(big.outputs[0], 0.3, 0.7, 0.66, 1.16), span(fine.outputs[0], 0.35, 0.65, 0.86, 1.10)))
    mul = node('VectorMath', operation='SCALE')
    mul.inputs[0].default_value = col
    L.new(k, mul.inputs['Scale'])
    L.new(mul.outputs[0], b.inputs['Base Color'])
    return name


def sacks():
    cloth('BURLAP', (0.40, 0.29, 0.155))
    cloth('BURLAP2', (0.29, 0.225, 0.125))
    cloth('SAND', (0.50, 0.385, 0.225))


def around(n, f, start=0.0):
    """Builds `f` n times, turned around the middle."""
    for i in range(n):
        put(f, rot=(0, 0, start + 360 / n * i))


def rbox(x, y, w, h, r, z0, z1, m, b=0.3):
    """A box with round corners, its middle at x, y."""
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(7):
            a = math.radians(a0 + k * 15)
            pts.append((x + cx + math.cos(a) * r, y + cy + math.sin(a) * r))
    return F(pts, z0, z1, m, b)


def arc(r0, r1, a0, a1, z0, z1, m, b=0.15):
    """A piece of a flat ring, angles in degrees."""
    n = 14
    a = [math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)]
    return F([(math.cos(t) * r1, math.sin(t) * r1) for t in a] + [(math.cos(t) * r0, math.sin(t) * r0) for t in reversed(a)], z0, z1, m, b)


# ------------------------------------------------------------------ things you put down

def turret_base():
    def leg():
        P([(6, 6.2), (9, 7.0), (18.6, 3.0), (20.4, 1.2), (16.5, 0.8), (6, 2.5)], 4.2, 'GREY', 0.5)
        CZ(19.4, 0, 1.6, 4.0, 'BLACK')
        CZ(19.4, 1.5, 3.4, 2.3, 'STEEL')
        T([(8, 0, 7.9), (12.5, 0, 6.3)], 1.25, 'GUN')
        T([(11, 0, 6.8), (17, 0, 4.4)], 0.75, 'CHROME')
    around(4, leg, 45)
    CZ(0, 1, 7.0, 11.6, 'GUN', seg=8)
    CZ(0, 6.8, 8.2, 9.8, 'GREY')
    ring(0, 8.2, 9.6, 0.45, 'STEEL', axis='z')
    around(8, lambda: CZ(10.4, 6.8, 7.7, 0.55, 'STEEL', seg=12), 22.5)
    # Battery at the back, with a cable to the middle.
    rbox(-16.6, 0, 7.4, 13, 1.4, 0.4, 7.4, 'BLACK', 0.6)
    rbox(-16.6, 0, 3.2, 9, 0.8, 7.2, 8.0, 'ORANGE', 0.3)
    T([(-13.5, 4, 7), (-11, 5.6, 8.2), (-7.5, 4, 8.4)], 0.65, 'RUBBER')


def turret_gun():
    CZ(0, 8.2, 10.4, 8.4, 'GUN')
    for s in (1, -1):
        C(4, 25, 13, 1.5, 'GUN', y=s * 3.2)
        C(5, 14.5, 13, 2.35, 'STEEL', y=s * 3.2)
        for k in range(4):
            ring(7.2 + k * 2.2, 13, 2.35, 0.3, 'GUN', y=s * 3.2)
        C(22, 28.5, 13, 2.2, 'BLACK', y=s * 3.2)
        for k in range(3):
            B(23.4 + k * 1.7, 24.2 + k * 1.7, 14.6, 15.4, 3.0, 'DARK', 0.02, y=s * 3.2)
        # Armored cheeks.
        F([(-9, s * 6.0), (4.5, s * 6.0), (8.0, s * 7.4), (5.0, s * 9.6), (-7, s * 9.6), (-10, s * 8)], 10.5, 16.0, 'GREY', 0.9)
    loft([(-13, 0, 13.4, 3.6, 2.6), (-10.5, 0, 13.6, 6.4, 4.4), (0, 0, 13.8, 6.8, 4.9), (6.5, 0, 13.4, 5.8, 4.2), (8.6, 0, 13.2, 4.4, 3.0)], 'GREY', 3.4)
    F([(-8.5, -3.7), (1.5, -3.7), (4.2, 0), (1.5, 3.7), (-8.5, 3.7)], 17.6, 19.3, 'ORANGE', 0.45)
    for i in range(3):
        F([(-7 + i * 2.2, -2.3), (-6 + i * 2.2, -2.3), (-6 + i * 2.2, 2.3), (-7 + i * 2.2, 2.3)], 19.2, 19.4, 'DARK', 0)
    # Ammo drum on one side, its belt running in; the eye on the other.
    CZ(-3.5, 9.6, 17.6, 6.0, 'OLIVE', y=14.2)
    CZ(-3.5, 17.4, 18.4, 3.7, 'GUN', y=14.2)
    CZ(-3.5, 18.2, 19.0, 1.3, 'STEEL', y=14.2)
    for i in range(4):
        C(-5.8, -1.2, 16.6, 0.72, 'BRASS', y=7.0 + i * 1.5)
        C(-1.3, 0.8, 16.6, 0.5, 'COPPER', y=7.0 + i * 1.5, r2=0.2)
    rbox(0.5, -11.8, 8.4, 5.4, 1.6, 11, 16.8, 'BLACK', 0.7)
    CZ(1.6, 16.6, 17.8, 1.75, 'G_CYAN', y=-11.8)
    ring(1.6, 17.0, 2.1, 0.4, 'STEEL', axis='z', y=-11.8)
    T([(-10, -6, 15), (-14.5, -10, 20)], 0.35, 'BLACK')
    S(-14.5, 20, 0.7, 'ORANGE', y=-10)


def mine():
    CZ(0, 0, 3.4, 9.4, 'OLIVE', seg=56)
    around(12, lambda: B(8.6, 10.2, 0.2, 3.0, 2.6, 'GUN', 0.4))
    for i in range(3):
        arc(6.6, 8.9, i * 120 + 14, i * 120 + 74, 3.3, 3.75, 'ORANGE')
    CZ(0, 3.2, 4.6, 5.8, 'GREY')
    ring(0, 4.5, 5.7, 0.4, 'BLACK', axis='z')
    around(3, lambda: T([(1.6, 0, 4.5), (4.6, 0, 7.0)], 0.42, 'CHROME'), 105)
    CZ(0, 4.4, 5.8, 2.5, 'BLACK')
    S(0, 5.8, 1.5, 'RED', sz=0.7)


def bag(m, seed, L=13.6, W=10.6, H=6.4):
    """A sandbag lying along y, sagging a little, tied at one end."""
    r = random.Random(seed)
    j = [r.uniform(0.94, 1.06) for _ in range(5)]

    def body():
        loft([(-L * 0.52, 0, 0.42 * H, W * 0.22, H * 0.12), (-L * 0.42, 0, 0.44 * H, W * 0.45 * j[0], H * 0.37), (-L * 0.14, 0, 0.48 * H, W * 0.51 * j[1], H * 0.50 * j[2]),
              (L * 0.16, 0, 0.48 * H, W * 0.50 * j[3], H * 0.49 * j[4]), (L * 0.42, 0, 0.44 * H, W * 0.44, H * 0.36), (L * 0.52, 0, 0.42 * H, W * 0.24, H * 0.12)], m, 2.6)
        # The stitched seam and the tied ear.
        T([(-L * 0.45, W * 0.22, H * 0.74), (-L * 0.1, W * 0.26, H * 0.95), (L * 0.2, W * 0.25, H * 0.95), (L * 0.45, W * 0.21, H * 0.74)], 0.22, 'DARK')
        loft([(L * 0.47, 0, 0.42 * H, W * 0.20, H * 0.16), (L * 0.55, 0, 0.42 * H, W * 0.09, H * 0.12), (L * 0.66, 0, 0.42 * H, W * 0.26, H * 0.10)], m, 2.2)
        T([(L * 0.55, -W * 0.13, 0.42 * H), (L * 0.55, 0, 0.60 * H), (L * 0.55, W * 0.13, 0.42 * H)], 0.42, 'PAPER')
    put(body, rot=(r.uniform(-3, 3), r.uniform(-3, 3), 90 + r.uniform(-4, 4)))


def spill(x, y, R, seed):
    """Sand that ran out of a torn bag."""
    r = random.Random(seed)
    a = [r.uniform(0, tau) for _ in range(4)]
    bm = bmesh.new()
    rings = []
    for j in range(13):
        u = j / 12
        ring_ = []
        for k in range(40):
            t = k / 40 * tau
            w = R * (0.80 + 0.13 * math.sin(2 * t + a[0]) + 0.09 * math.sin(3 * t + a[1]) + 0.05 * math.sin(7 * t + a[2]))
            h = R * 0.34 * (1 - u ** 1.5) * (1 + 0.10 * math.sin(5 * t + a[3]) * u)
            ring_.append(bm.verts.new((x + math.cos(t) * w * max(u, 0.001), y + math.sin(t) * w * max(u, 0.001), h)))
        rings.append(ring_)
    for p, q in zip(rings, rings[1:]):
        for k in range(40):
            bm.faces.new((p[k], q[k], q[(k + 1) % 40], p[(k + 1) % 40]))
    kit._mesh(bm, 'SAND', 0)
    for _ in range(9):
        t, d = r.uniform(0, tau), R * r.uniform(0.9, 1.35)
        S(x + math.cos(t) * d, 0.2, r.uniform(0.4, 0.9), 'SAND', y=y + math.sin(t) * d)


def _wall(gone=()):
    """A low curved wall of bags, its outside toward +x. `gone` = the ones shot to pieces."""
    sacks()
    k = 0
    r = random.Random(5)
    R, mid = 52.0, -45.0  # the bend of the wall
    for z, d, spots in ((0, 6.0, (-2, -1, 0, 1, 2)), (0, -5.0, (-1.5, -0.5, 0.5, 1.5)), (5.4, 0.8, (-1.5, -0.5, 0.5, 1.5))):
        for i in spots:
            a = i * 13.4 / (R + d)
            x, y = mid + math.cos(a) * (R + d), math.sin(a) * (R + d)
            m = 'BURLAP' if (k * 7) % 3 else 'BURLAP2'
            if k in gone:
                if z == 0:
                    spill(x + r.uniform(-1, 3), y, r.uniform(7.0, 8.5), k)
                # The empty sack, flat on top of it.
                put(lambda: bag(m, k, H=2.2), (x + r.uniform(0, 4), y + r.uniform(-3, 3), 1.9), (r.uniform(-6, 6), r.uniform(-6, 6), r.uniform(-60, 60)))
            else:
                put(lambda: bag(m, k), (x, y, z), (0, 0, math.degrees(a)))
            k += 1


def sandbags():
    _wall()


def sandbags_torn():
    _wall((1, 4, 6, 9, 10, 12))


def medstation():
    for x in (-11, 11):
        for y in (-8.5, 8.5):
            CZ(x, 0, 10.6, 3.5, 'GREY', y=y)
            CZ(x, 10.5, 11.2, 1.5, 'BLACK', y=y)
    rbox(0, 0, 27, 21.5, 3.4, 1, 10, 'WHITE', 1.0)
    rbox(0, 0, 22, 17, 2.4, 9.8, 11.0, 'WHITE', 0.5)
    F([(-2.3, -6.6), (2.3, -6.6), (2.3, 6.6), (-2.3, 6.6)], 10.8, 12.0, 'RED', 0.35)
    F([(-6.6, -2.3), (6.6, -2.3), (6.6, 2.3), (-6.6, 2.3)], 10.8, 12.02, 'RED', 0.35)
    for s in (1, -1):
        rbox(s * 9.0, 0, 1.5, 10.5, 0.7, 10.9, 11.6, 'G_GREEN', 0.1)
        T([(s * 13.2, -4.5, 7), (s * 16.2, -4.0, 8), (s * 16.2, 4.0, 8), (s * 13.2, 4.5, 7)], 0.9, 'BLACK')


# ------------------------------------------------------------------ things that fly around you

def saw():
    put(lambda: sawblade(13.2, 14, 1.4, 'PLATE'), rot=(-90, 0, 0))


def saw_ice():
    put(lambda: sawblade(11.6, 14, 1.4, 'STEELBLUE'), rot=(-90, 0, 0))
    around(14, lambda: put(lambda: crystal(5.6, 1.5), (9.6, 0, 0.2), (0, 84, 0)))
    ring(0, 0.9, 8.6, 0.55, 'G_ICE', axis='z')


def _blur(name, alpha):
    """Something too fast to see."""
    if name not in kit._mats:
        m = kit._mats[name] = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (0.62, 0.68, 0.76, 1)
        b.inputs['Roughness'].default_value = 0.5
        b.inputs['Alpha'].default_value = alpha
    return name


def _drone(phase):
    """Two pictures that differ only in where the blades are: switching between them makes them whirr."""
    def one():
        parts.drone('G_CYAN', blades=False)
        for x in (-15.5, 15.5):
            for y in (-11.5, 11.5):
                CZ(x, 5.0, 5.05, 6.9, _blur('SPIN', 0.20), y=y, b=0)
                for k in range(2):
                    a = phase + k * math.pi + x * y
                    F([(x, y)] + [(x + math.cos(a + i * 0.11) * 6.7, y + math.sin(a + i * 0.11) * 6.7) for i in range(7)], 5.1, 5.15, _blur('BLADE', 0.42), 0)
    put(one, rot=(0, 0, 90), s=0.70)


def drone_a():
    _drone(0.3)


def drone_b():
    _drone(1.9)


# ------------------------------------------------------------------ things you throw and fire

def nade():
    loft([(-6.0, 0, 0, 1.6, 1.6), (-4.6, 0, 0, 3.8, 3.8), (-0.8, 0, 0, 4.9, 4.9), (2.8, 0, 0, 3.9, 3.9), (4.4, 0, 0, 2.3, 2.3)], 'ARMY', 2.1)
    for x, r in ((-3.3, 4.55), (-0.6, 5.0), (2.0, 4.45)):
        ring(x, 0, r, 0.26, 'DARK')
    for y in (-2.6, 0.2, 3.0):
        T([(-5.2, y * 0.6, 3.0), (-2.8, y, 4.6 - abs(y) * 0.35), (0, y * 1.05, 5.0 - abs(y) * 0.4), (3.4, y * 0.7, 3.4)], 0.24, 'DARK')
    C(4.0, 7.2, 0, 2.0, 'STEEL')
    T([(6.6, 1.2, 1.6), (4.5, 3.6, 3.2), (0.5, 5.4, 2.4), (-3.2, 5.2, 1.0)], 0.75, 'CHROME')
    ring(3.3, 0, 3.75, 0.5, 'YELLOW')


def shell():
    """The round of the grenade launcher."""
    lathe([(-6.6, 2.9), (-6.2, 3.5), (-5.2, 3.5), (-4.9, 3.1), (1.0, 3.1), (1.2, 3.3)], 'ARMY')
    lathe([(1.0, 3.3), (2.4, 3.3), (4.4, 2.9), (6.0, 1.9), (6.8, 0.2)], 'GOLD')
    C(-3.6, -2.0, 0, 3.2, 'YELLOW')


def nade_vortex():
    S(0, 0, 5.4, 'BLACK')
    ring(0, 0, 5.5, 0.85, 'G_VIOLET')
    around(2, lambda: C(4.4, 6.6, 0, 2.6, 'STEEL', r2=1.8))
    CZ(0, 4.6, 5.9, 2.0, 'T_VIOLET')
    ring(0, 5.4, 2.2, 0.4, 'STEEL', axis='z')


def nade_cluster():
    C(-6, 6, 0, 4.6, 'YELLOW')
    for x in (-6.4, 5.2):
        C(x, x + 1.4, 0, 4.9, 'BLACK')
    for x in (-3, 0.2, 3.4):
        for a in (-0.9, 0, 0.9):
            S(x, math.cos(a) * 4.3, 1.05, 'DARK', y=math.sin(a) * 4.3)
    C(6.4, 8.4, 0, 1.6, 'STEEL')


def bomblet():
    S(0, 0, 3.4, 'STEEL')
    ring(0, 0, 3.4, 0.7, 'ORANGE', axis='y')


def rocket():
    lathe([(-12, 1.6), (-11.5, 2.7), (-10, 2.9), (5.5, 2.9), (6, 2.7)], 'WHITE')
    lathe([(5.6, 2.9), (8.6, 2.6), (11.5, 1.6), (13.6, 0.2)], 'RED')
    for x in (-8.6, 3.6):
        C(x, x + 1.3, 0, 3.0, 'BLACK')
    for a in (0, 90, 180, 270):
        put(lambda: P([(-12.5, 2.2), (-6.5, 2.4), (-10.5, 6.6), (-13.5, 6.6)], 0.8, 'ORANGE', 0.2), rot=(a + 90, 0, 0))
    C(-13.2, -12, 0, 2.0, 'GUN', r2=1.5)


def missile():
    lathe([(-7.6, 1.1), (-7.2, 1.8), (2.6, 1.8), (2.8, 1.7)], 'GREY')
    lathe([(2.6, 1.8), (5.0, 1.5), (7.2, 0.1)], 'ORANGE')
    for a in (0, 90, 180, 270):
        put(lambda: P([(-7.8, 1.4), (-4.4, 1.5), (-7.0, 4.0), (-8.6, 4.0)], 0.6, 'BLACK', 0.15), rot=(a + 90, 0, 0))


def forged(rows, m, h):
    """A blade with a ridge: `rows` = (edge point, ridge point, back point) from one end to the other."""
    bm = bmesh.new()
    v = [[bm.verts.new((*e, 0)), bm.verts.new((*r, h)), bm.verts.new((*b, 0))] for e, r, b in rows]
    for p, q in zip(v, v[1:]):
        for k in (0, 1):
            f = [p[k], q[k], q[k + 1], p[k + 1]]
            bm.faces.new(f)
    return kit._mesh(bm, m, 0)


def glaive():
    def blade():
        rows = []
        for i in range(19):
            u = i / 18
            t = u * 1.72
            ro, rb = 4.4 + 12.6 * u ** 0.8, 3.0 + 13.8 * u ** 1.7
            at = [(math.cos(t) * q, math.sin(t) * q) for q in (ro, ro * 0.62 + rb * 0.38, rb)]
            rows.append(at)
        forged(rows, 'BRUSHED', 1.7)
        T([(e[0], e[1], 0.1) for e, _, _ in rows[3:]], 0.42, 'G_ICE')
    around(3, blade)
    CZ(0, -1.5, 2.2, 4.4, 'GUN')
    ring(0, 2.2, 3.6, 0.35, 'STEEL', axis='z')
    CZ(0, 2.0, 2.7, 1.8, 'G_CYAN')


def harpoon():
    C(-25, 3, 0, 1.15, 'BRUSHED')
    for s in (1, -1):
        forged([((12.5, 0), (12.4, 0), (12.3, 0)), ((4.0, s * 2.7), (3.4, s * 0.02), (3.0, 0)), ((-3.0, s * 5.6), (0.6, s * 1.6), (0.4, 0))], 'BRUSHED', 1.9)
    C(-1.8, 1.4, 0, 2.0, 'ORANGE')
    for x in (-24, -16, -8):
        C(x, x + 1.4, 0, 1.6, 'GUN')
    ring(-26.4, 0, 1.7, 0.45, 'BRASS', axis='z')


# name: (how to build it, does it turn in the game?). What turns has no side its shadow falls to.
THINGS = {
    'turret_base': (turret_base, False), 'turret_gun': (turret_gun, True), 'mine': (mine, False), 'sandbags': (sandbags, True), 'sandbags_torn': (sandbags_torn, True),
    'medstation': (medstation, False), 'saw': (saw, True), 'saw_ice': (saw_ice, True), 'drone_a': (drone_a, True), 'drone_b': (drone_b, True),
    'nade': (nade, True), 'shell': (shell, True), 'nade_vortex': (nade_vortex, True), 'nade_cluster': (nade_cluster, True), 'bomblet': (bomblet, True),
    'rocket': (rocket, True), 'missile': (missile, True), 'glaive': (glaive, True), 'harpoon': (harpoon, True),
}
