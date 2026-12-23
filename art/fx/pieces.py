"""What bosses throw at you and what you pick up in a story mission, seen from straight above: ice that
breaks out of the ground, bone spikes, boulders, slime, the plate under a power-up, a data drive, the
generator. x is the way a thing points, one unit is one unit in the game.
Rendered by ../tools/render.py, shapes and paints come from ../tools/things.py.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tools'))
from things import B, C, CZ, F, P, S, T, around, crystal, kit, loft, parts, put, rbox, ring  # noqa: E402,F401
import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

tau = math.tau
kit.PAINT.update({
    'RUBBLE': ((0.120, 0.122, 0.130), 0.0, 0.78, 0.5, (0.30, 0.30, 0.31)),
    'SNOW': ((0.74, 0.84, 0.94), 0.0, 0.60, 0.0, (0, 0, 0)),
    'FLESH': ((0.36, 0.020, 0.030), 0.0, 0.20, 0.0, (0, 0, 0)),
})


def tinted(name, low, mid, tip, h, glow, rough=0.12, axis=2):
    """Something grown out of the ground: `low` at its foot, `tip` at its end, `h` long, with light inside."""
    if name in kit._mats:
        return name
    m = kit._mats[name] = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = 0.7
    b.inputs['Coat Roughness'].default_value = 0.05
    tc, sp, r = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeValToRGB')
    mr, no, add = N.new('ShaderNodeMapRange'), N.new('ShaderNodeTexNoise'), N.new('ShaderNodeMath')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = 0, h
    no.inputs['Scale'].default_value, no.inputs['Detail'].default_value = 0.35, 4
    add.operation = 'MULTIPLY_ADD'
    add.inputs[1].default_value = 0.5
    L.new(tc.outputs['Object'], sp.inputs[0])
    L.new(tc.outputs['Object'], no.inputs['Vector'])
    L.new(sp.outputs[axis], mr.inputs['Value'])
    L.new(no.outputs[0], add.inputs[0])
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = -0.25, 0.75
    L.new(mr.outputs[0], add.inputs[2])
    L.new(add.outputs[0], r.inputs['Fac'])
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0.05, (*low, 1)
    e[1].position, e[1].color = 0.95, (*tip, 1)
    e.new(0.48).color = (*mid, 1)
    L.new(r.outputs['Color'], b.inputs['Base Color'])
    L.new(r.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = glow
    return name


def paints():
    tinted('ICE', (0.010, 0.085, 0.26), (0.10, 0.44, 0.80), (0.80, 0.95, 1.0), 20, 0.34)
    tinted('ICE_SHORT', (0.02, 0.16, 0.42), (0.20, 0.58, 0.90), (0.86, 0.97, 1.0), 10, 0.30)
    tinted('ICEROCK', (0.012, 0.075, 0.20), (0.055, 0.25, 0.50), (0.50, 0.76, 0.95), 26, 0.10, 0.16)
    tinted('CLAW', (0.13, 0.012, 0.014), (0.50, 0.33, 0.18), (0.98, 0.90, 0.72), 34, 0.05, 0.28, 0)


def rock(x, y, z, r, m, seed, detail=1, rough=0.32, flat=1.0):
    """A broken lump with flat sides."""
    q = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=r)
    turn = [q.uniform(0, tau) for _ in range(2)]
    for v in bm.verts:
        v.co *= 1 + q.uniform(-rough, rough)
        c, s = math.cos(turn[0]), math.sin(turn[0])
        v.co = Vector((x + v.co.x * c - v.co.y * s, y + v.co.x * s + v.co.y * c, z + v.co.z * flat))
    o = kit._mesh(bm, m, r * 0.05, 1)
    for p in o.data.polygons:
        p.use_smooth = False
    return o


def crater(R, seed, stretch=1.0, m='RUBBLE', n=16):
    """The hole something burst through, with what it threw up around it."""
    q = random.Random(seed)
    a = [q.uniform(0, tau) for _ in range(3)]
    pts = []
    for k in range(28):
        t = k / 28 * tau
        d = R * (0.82 + 0.10 * math.sin(3 * t + a[0]) + 0.08 * math.sin(5 * t + a[1]) + 0.05 * math.sin(9 * t + a[2]))
        pts.append((math.cos(t) * d * stretch, math.sin(t) * d))
    F(pts, -0.4, 0.05, 'DARK', 0)
    for i in range(n):
        t = i / n * tau + q.uniform(-0.2, 0.2)
        d = R * q.uniform(0.82, 1.22)
        s = R * q.uniform(0.10, 0.27)
        rock(math.cos(t) * d * stretch, math.sin(t) * d, s * 0.35, s, m, seed * 100 + i, flat=0.75)


def ice(seed):
    """A stretch of the frost wave: crystals driven out of the ground, leaning the way it rolls."""
    def one():
        paints()
        q = random.Random(seed)
        for i in range(15):
            y = q.uniform(-21, 21)
            rock(q.uniform(-13, 4), y, 0.3, q.uniform(1.2, 3.2), 'SNOW', seed * 50 + i, 2, 0.16, 0.5)
        n = 7
        for i in range(n):
            u = (i - (n - 1) / 2) / (n / 2)
            h = q.uniform(17, 25) * (1.08 - 0.32 * u * u) * (1.18 if i % 3 == seed % 3 else 0.9)
            put(lambda: crystal(h, h * q.uniform(0.15, 0.20), 'ICE'), (q.uniform(-6, 0), u * 19 + q.uniform(-1, 1), -1.5), (0, q.uniform(46, 66), u * 20 + q.uniform(-8, 8)))
        for i in range(9):
            h = q.uniform(6, 12)
            put(lambda: crystal(h, h * q.uniform(0.17, 0.24), 'ICE'), (q.uniform(-11, 5), q.uniform(-20, 20), -0.8), (0, q.uniform(15, 62), q.uniform(-50, 50)))
    return one


def bone(seed):
    """One of Patient Zero's spikes: hooked bones that broke through the floor."""
    def claw(L, R, bend):
        def go():
            k = [(0, 1.0), (0.18, 0.98), (0.40, 0.82), (0.62, 0.58), (0.82, 0.31), (1.0, 0.02)]
            loft([(L * u, bend * L * u * u, L * 0.10 * u * u, R * w, R * w * 0.92) for u, w in k], 'CLAW', 2.0)
            for i in range(4):  # growth rings near its foot
                u = 0.16 + i * 0.10
                ring(L * u, L * 0.10 * u * u, R * (1.02 - u * 0.52), R * 0.09, 'CLAW', y=bend * L * u * u)
        return go

    def one():
        paints()
        q = random.Random(seed)
        crater(9.4, seed, 1.15)
        for i in range(9):  # torn meat it came through
            t = i / 9 * tau + q.uniform(-0.2, 0.2)
            S(math.cos(t) * 6.4, 0.6, q.uniform(1.7, 2.9), 'FLESH', y=math.sin(t) * 5.6, sz=0.6)
        s = 1 if seed % 2 else -1
        put(claw(42 + q.uniform(-3, 4), 4.3, s * 0.10), (-4, 0, 0), (0, -q.uniform(22, 27), q.uniform(-7, 7)))
        put(claw(27, 3.0, s * 0.16), (-2, s * 4.6, 0), (0, -28, s * q.uniform(26, 38)))
        put(claw(19, 2.4, -s * 0.18), (-4, -s * 4.4, 0), (0, -30, -s * q.uniform(38, 60)))
        put(claw(13, 1.9, s * 0.1), (-6, s * 5.6, 0), (0, -34, s * q.uniform(80, 110)))
    return one


def boulder():
    """What the Frost Titan throws."""
    paints()
    rock(0, 0, 0, 18.2, 'ICEROCK', 11, 2, 0.17)
    q = random.Random(8)
    for i in range(20):
        a, b = q.uniform(0, tau), q.uniform(0.25, 1.45)
        h = q.uniform(6, 12)
        put(lambda: crystal(h, h * 0.26, 'ICE_SHORT'), (math.cos(a) * math.sin(b) * 15, math.sin(a) * math.sin(b) * 15, math.cos(b) * 15), (0, math.degrees(b), math.degrees(a)))
    for i in range(5):
        a, b = q.uniform(0, tau), q.uniform(0.2, 1.0)
        rock(math.cos(a) * math.sin(b) * 17, math.sin(a) * math.sin(b) * 17, math.cos(b) * 17, q.uniform(2.2, 4.0), 'SNOW', 70 + i, 2, 0.14, 0.6)


def glob():
    """Slime in flight, the Sludge King's shot."""
    m = parts.glass('SLIME', (0.40, 0.92, 0.03), 0.62, 0.24)
    loft([(-20, 0, 0, 0.3, 0.3), (-15, 0.8, 0, 2.2, 2.2), (-9, 0, 0, 5.0, 5.0), (-2, 0, 0, 9.4, 9.4), (5, 0, 0, 10.6, 10.6), (10.5, 0, 0, 6.6, 6.6), (12.4, 0, 0, 0.6, 0.6)], m, 2.0)
    q = random.Random(3)
    for i in range(7):
        a = q.uniform(0, tau)
        S(q.uniform(-4, 7), 7.4, q.uniform(1.0, 2.4), m, y=math.cos(a) * 5.5)
    for x, y, r in ((-21, -4.4, 2.0), (-24.5, 3.2, 1.5), (-16, 6.8, 1.7), (-28.5, -0.8, 1.1)):
        S(x, 0, r, m, y=y)


def pod():
    """The plate a power-up hovers over. The game lights its groove in the color of what is in it."""
    def hexagon(r, a0=0.0):
        return [(math.cos(a0 + i / 6 * tau) * r, math.sin(a0 + i / 6 * tau) * r) for i in range(6)]
    F(hexagon(24), 0, 3.2, 'GREY', 1.1)
    F(hexagon(20.2), 3.0, 3.5, 'DARK', 0)
    F(hexagon(17.4), 3.0, 4.6, 'GUN', 0.8)
    F(hexagon(14.6), 4.4, 4.9, 'BLACK', 0.4)

    def corner():
        F([(19.6, -4.6), (24.4, -3.0), (26.6, 0), (24.4, 3.0), (19.6, 4.6), (18.2, 0)], 2.6, 5.4, 'GUN', 0.7)
        CZ(22.4, 5.2, 6.2, 1.5, 'STEEL', seg=6)
    around(6, corner)

    def side():
        rbox(19.4, 0, 2.4, 8.4, 0.6, 3.0, 4.0, 'YELLOW', 0.3)
        for i in range(3):
            rbox(19.4, (i - 1) * 3.0, 2.5, 1.2, 0.2, 3.8, 4.12, 'DARK', 0)
    around(6, side, 30)


def drive():
    """A data drive in its rubber case."""
    rbox(0, 0, 29, 19, 2.6, 0, 5.4, 'GUN', 1.0)
    for x in (-1, 1):
        for y in (-1, 1):
            rbox(x * 11.6, y * 6.8, 7.4, 6.4, 2.2, -0.2, 6.6, 'ORANGE', 0.9)
    rbox(-1.4, 0, 15, 9.6, 0.8, 5.2, 6.0, 'STEEL', 0.3)
    rbox(-3.0, 1.2, 9.4, 5.2, 0.4, 5.9, 6.2, 'PAPER', 0.05)
    for i in range(3):
        B(-6.6, 0.4 - i * 1.6, 6.15, 6.3, 0.55, 'DARK', 0, y=2.8 - i * 1.5)
    CZ(9.2, 5.2, 6.4, 2.1, 'BLACK')
    ring(9.2, 6.3, 2.1, 0.35, 'STEEL', axis='z')
    F([(13.6, -4.2), (17.4, -4.2), (17.4, 4.2), (13.6, 4.2)], 1.4, 3.8, 'STEEL', 0.2)
    for i in range(6):
        B(14.2, 17.0, 3.7, 4.0, 0.7, 'GOLD', 0.05, y=(i - 2.5) * 1.3)


def generator():
    """The generator you defend. Its fan is a picture of its own."""
    # Skid and roll cage.
    for y in (-27, 27):
        T([(-45, y, 3), (-45, y, 20), (-41, y, 24), (41, y, 24), (45, y, 20), (45, y, 3)], 2.1, 'YELLOW')
        T([(-46, y, 3), (46, y, 3)], 2.3, 'BLACK')
    for x in (-36, 0, 37):
        T([(x, -27, 24), (x, 27, 24)], 1.8, 'YELLOW')
    # Fuel tank with its cap and gauge.
    rbox(-23, 0, 36, 42, 5, 6, 21, 'RED', 2.6)
    for y in (-13, 0, 13):
        rbox(-23, y, 33, 1.5, 0.6, 20.4, 21.8, 'RED', 0.5)
    CZ(-31, 20.5, 25, 5.0, 'BLACK', y=11)
    around(1, lambda: ring(-31, 25, 4.2, 0.6, 'STEEL', axis='z', y=11))
    CZ(-16, 20.5, 23.2, 4.0, 'WHITE', y=-12)
    ring(-16, 23, 4.1, 0.7, 'STEEL', axis='z', y=-12)
    B(-16.3, -13.2, 23.1, 23.5, 0.7, 'RED', 0.05, y=-12)
    # The engine block and the round housing of the fan.
    rbox(20, 0, 42, 44, 3, 3, 16, 'GREY', 1.2)
    for i in range(6):
        for s in (1, -1):
            rbox(4 + i * 6.2, s * 20.6, 3.4, 4.6, 0.6, 15.4, 18.0, 'GUN', 0.5)
    CZ(22, 15.5, 17, 19, 'GUN')
    ring(22, 18.5, 17.6, 1.7, 'STEEL', axis='z')
    CZ(22, 16.8, 17.3, 16.6, 'DARK')
    # Exhaust, cables, plug sockets.
    T([(2, 24, 12), (-4, 31, 14), (-22, 32, 14), (-30, 32, 14)], 2.6, 'STEEL')
    C(-38, -28, 14, 3.6, 'GUN', y=32)
    T([(40, -16, 12), (49, -20, 7), (50, -8, 3), (56, -2, 1.5)], 1.3, 'RUBBER')
    T([(40, -10, 12), (47, -12, 7), (48, 2, 3), (56, 8, 1.5)], 1.3, 'RUBBER')
    rbox(1.5, -3, 8, 15, 1, 12, 20, 'BLACK', 0.6)
    CZ(1.5, 19.6, 21.0, 2.2, 'DARK', y=0.5)


def generator_fan():
    def blade():
        F([(2.0, -1.4), (5.4, -3.2), (11.6, -4.0), (12.7, 0.4), (11.3, 2.2), (5.4, 1.1)], 0, 1.4, 'STEEL', 0.4)
    around(6, blade)
    CZ(0, -0.4, 3.2, 3.8, 'GUN')
    CZ(0, 3.0, 4.0, 1.7, 'ORANGE', seg=6)


THINGS = {
    'ice_a': (ice(1), True), 'ice_b': (ice(2), True), 'ice_c': (ice(3), True),
    'bone_a': (bone(1), True), 'bone_b': (bone(2), True), 'bone_c': (bone(3), True),
    'boulder': (boulder, True), 'glob': (glob, True), 'pod': (pod, False), 'drive': (drive, False),
    'gen': (generator, False), 'gen_fan': (generator_fan, True),
}
