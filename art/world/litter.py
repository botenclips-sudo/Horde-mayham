"""What people left behind, lying flat on the floor: luggage, a parachute, stretchers, signs. Modelled as
meshes (paints and shapes from ../tools and ../guns) and saved as floor decals, shadow included.

  python litter.py <out/decals> [name ...]          SMP=48 samples

x is right, y is up in the picture, z is up. One unit is one unit in the game: a car is 130 long.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tools'))
from things import B, C, CZ, F, P, S, T, bmesh, bpy, cloth, kit, loft, put, rbox, ring, tau  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector, noise  # noqa: E402
from PIL import Image, ImageFilter  # noqa: E402

PX = 6      # rendered pixels per unit
DPPU = 1.5  # saved pixels per unit, like every decal

kit.PAINT.update({
    'LEATHER': ((0.17, 0.070, 0.028), 0.0, 0.46, 0.7, (0.36, 0.22, 0.12)),
    'LEATHER2': ((0.075, 0.032, 0.015), 0.0, 0.5, 0.5, (0.25, 0.16, 0.09)),
    'SHELL': ((0.030, 0.155, 0.170), 0.0, 0.34, 0.8, (0.30, 0.38, 0.38)),
    'PLANK': ((0.235, 0.165, 0.100), 0.0, 0.85, 0.0, (0, 0, 0)),
    'PLANK2': ((0.175, 0.125, 0.080), 0.0, 0.85, 0.0, (0, 0, 0)),
    'SIGN': ((0.012, 0.115, 0.045), 0.0, 0.35, 0.5, (0.35, 0.36, 0.34)),
    'SPRAY': ((0.55, 0.012, 0.010), 0.0, 0.5, 0.0, (0, 0, 0)),
    'FUR': ((0.30, 0.150, 0.060), 0.0, 0.95, 0.0, (0, 0, 0)),
})


def flat(s, x, y, size, z, m='STENCIL', turn=0.0):
    """Lettering that lies on something, read from above."""
    o = kit.txt(s, 0, 0, size, 0, m)
    o.rotation_euler = (0, 0, math.radians(turn))
    o.location = (x, y, z)
    o.data.align_x, o.data.align_y = 'CENTER', 'CENTER'
    return o


def sheet(w, h, z, mats, pick, amp=1.6, grain=0.05, seed=0, step=1.5, crease=0.0):
    """A rectangle of cloth on the floor, rumpled. `pick(x, y)` = which of `mats` a spot is made of."""
    bm = bmesh.new()
    nx, ny = int(w / step), int(h / step)
    v = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            x, y = (i / nx - 0.5) * w, (j / ny - 0.5) * h
            q = Vector((x * grain, y * grain, seed * 7.3))
            r = 1 - abs(noise.noise(q * 1.3 + Vector((3, 1, 9)))) * 2.2
            up = (noise.noise(q) * 0.5 + 0.5) * amp + max(0, r) ** 5 * crease
            sag = noise.noise(Vector((x * 0.03, y * 0.03, seed + 40))) * 4
            row.append(bm.verts.new((x + sag, y + noise.noise(Vector((x * 0.03, y * 0.03, seed + 80))) * 4, z + up)))
        v.append(row)
    fs = []
    for a, b in zip(v, v[1:]):
        for i in range(nx):
            fs.append(bm.faces.new((a[i], a[i + 1], b[i + 1], b[i])))
    me = bpy.data.meshes.new('sheet')
    for f in fs:
        c = f.calc_center_median()
        f.material_index = pick(c.x, c.y)
        f.smooth = True
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(kit._mats[m] if m in kit._mats else kit.M(m))
    o = bpy.data.objects.new('sheet', me)
    bpy.context.scene.collection.objects.link(o)
    return o


def crumple(x, y, r, m, seed, z=0.0, h=0.42):
    """A dropped piece of clothing."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=28, radius=1)
    for v in bm.verts:
        p = v.co.copy()
        a = 1 + 0.42 * noise.noise(Vector((p.x * 1.4, p.y * 1.4, seed))) + 0.20 * noise.noise(Vector((p.x * 3.4, p.y * 3.4, seed + 5 + p.z)))
        q = 1 + 0.55 * noise.noise(Vector((p.x * 4.2, p.y * 4.2, seed + 11)))
        v.co = (x + p.x * r * a, y + p.y * r * a * 0.8, z + max(0, p.z * r * h * q))
    return kit._mesh(bm, m, 0)


# ------------------------------------------------------------------ luggage

def suitcase():
    rbox(0, 0, 25, 17, 2.6, 0, 6.5, 'LEATHER', 0.9)
    for x in (-7, 7):
        rbox(x, 0, 2.4, 17.6, 0.5, 0.2, 7.0, 'LEATHER2', 0.3)
        rbox(x, 5.5, 3.0, 2.0, 0.4, 6.8, 7.5, 'BRASS', 0.2)
    for x in (-11, 11):
        for y in (-7, 7):
            CZ(x, 5.6, 6.9, 1.9, 'BRASS', y=y)
    T([(-4, -8.4, 3.5), (-3, -11.6, 3.5), (3, -11.6, 3.5), (4, -8.4, 3.5)], 0.8, 'LEATHER2')


def suitcase_open():
    for y, m in ((9, 'SHELL'), (-9, 'SHELL')):
        rbox(0, y, 26, 17, 3.0, 0, 4.2, m, 0.8)
        rbox(0, y, 23, 14, 2.2, 4.0, 4.5, 'BLACK', 0.1)
    for i, (x, y, r, c) in enumerate(((-6, 9, 6.2, 'CLOTH1'), (5, 10, 6.0, 'CLOTH2'), (3, -7, 5.4, 'CLOTH3'), (-7, -11, 4.6, 'CLOTH2'), (16, -16, 6.4, 'CLOTH1'), (-17, -4, 5.0, 'CLOTH4'))):
        crumple(x, y, r, c, i * 3.1, 3.6 if abs(x) < 12 else 0)
    T([(-4, 17.4, 2), (-3.4, 23, 2), (3.4, 23, 2), (4, 17.4, 2)], 0.7, 'GREY')


def backpack():
    loft([(-9, 0, 3.6, 4.4, 3.0), (-6.5, 0, 4.2, 7.2, 4.2), (2, 0, 4.2, 7.6, 4.4), (8, 0, 3.4, 5.6, 3.2), (9.4, 0, 2.6, 3.2, 2.0)], 'CLOTH4', 3.0)
    loft([(-7.4, 0, 7.0, 3.6, 1.0), (-5.6, 0, 7.6, 5.4, 1.9), (0, 0, 7.6, 5.4, 1.9), (1.6, 0, 7.0, 3.6, 1.0)], 'CLOTH4', 3.4)
    T([(1.8, -5, 8.2), (2.2, 0, 9.0), (1.8, 5, 8.2)], 0.4, 'DARK')
    for s in (1, -1):
        T([(7, s * 4, 5), (10, s * 9, 1.5), (3, s * 13, 0.8), (-6, s * 10, 0.8), (-8, s * 5, 2.5)], 1.0, 'BLACK')
    ring(10.2, 3.2, 1.7, 0.5, 'BLACK', axis='z')


def teddy():
    S(0, 3.4, 4.6, 'FUR', sx=0.95, sz=0.8)
    S(6.6, 3.8, 3.7, 'FUR', sz=0.9)
    S(9.0, 5.0, 1.5, 'BONE', sz=0.7)
    for s in (1, -1):
        S(8.4, 4.4, 1.5, 'FUR', y=s * 3.2)
        S(6.9, 6.7, 0.5, 'DARK', y=s * 1.4)
        loft([(-3, s * 2.2, 2.6, 1.6, 1.6), (-6, s * 4.4, 2.0, 1.9, 1.8), (-8.4, s * 5.6, 1.8, 1.7, 1.6)], 'FUR', 2)
        put(lambda: loft([(0, 0, 0, 1.4, 1.4), (3, 0, 0, 1.7, 1.6), (6.4, 0, 0, 1.4, 1.4)], 'FUR', 2), (2, s * 3.6, 2.6), (0, 0, s * (70 if s > 0 else 100)))
    T([(3.4, -2.8, 5.4), (3.8, 0, 6.6), (3.4, 2.8, 5.4)], 0.7, 'RED')


# ------------------------------------------------------------------ street things

def cart():
    """A shopping cart on its side."""
    r = 0.42
    a, b = 13, 8.5   # half length and half height of the basket, narrower in front
    lo = [(-a, -b), (a, -b + 2.5), (a, b - 1.5), (-a, b)]
    for z in (1, 13):
        T([(x, y, z) for x, y in lo], r * 1.5, 'CHROME', closed=True, sharp=True)
        for i in range(1, 9):
            x = -a + 2 * a * i / 9
            k = i / 9
            T([(x, -b + 2.5 * k, z), (x, b - 1.5 * k, z)], r, 'STEEL', sharp=True)
        for j in range(1, 5):
            y = j / 5
            T([(-a, -b + 2 * b * y, z), (a, (-b + 2.5) + (2 * b - 4) * y, z)], r, 'STEEL', sharp=True)
    for x, y in lo:
        T([(x, y, 1), (x, y, 13)], r * 1.4, 'CHROME', sharp=True)
    T([(-a, b, 2), (-a - 5, b + 5, 2), (-a - 5, b + 5, 12), (-a, b, 12)], 0.8, 'STEEL', sharp=True)
    C(3, 11, 0, 1.2, 'RED')
    put(lambda: C(-5, 5, 0, 1.35, 'RED'), (-a - 5, b + 5, 7), (0, 90, 0))
    # The frame under it, and the wheels in the air.
    T([(-a, -b, 1), (-a - 1, -b - 7, 1), (a - 2, -b - 6, 1)], 0.7, 'STEEL', sharp=True)
    T([(-a, -b, 13), (-a - 1, -b - 7, 13), (a - 2, -b - 6, 13)], 0.7, 'STEEL', sharp=True)
    for x in (-a - 1, a - 2):
        for z in (1.5, 12.5):
            CZ(x, z - 1, z + 1, 2.3, 'BLACK', y=-b - 8.5)
            CZ(x, z - 1.2, z + 1.2, 0.8, 'STEEL', y=-b - 8.5)


def pallet():
    r = random.Random(4)
    for y in (-15, 0, 15):
        F([(-20, y - 1.6), (20, y - 1.6), (20, y + 1.6), (-20, y + 1.6)], 0, 3.4, 'PLANK2', 0.3)
    for i in range(7):
        x = -17.6 + i * 5.87
        w = 2.3
        a, b = (-17, 17) if i != 4 else (-17, 2 + r.uniform(0, 3))
        d = r.uniform(-0.5, 0.5)
        end = [(x + w + d, b), (x + w * 0.2 + d, b + (2.4 if i == 4 else 0)), (x - w + d, b - (1.6 if i == 4 else 0))]
        F([(x - w, a), (x + w, a), *end], 3.4, 4.8, 'PLANK' if i % 3 else 'PLANK2', 0.25)
        for y in (-15, 0, 15):
            if y < b:
                CZ(x + d, 4.7, 4.95, 0.45, 'GUN', y=y)
    put(lambda: F([(-6, -2.2), (5, -2.2), (7.5, 0.4), (4, 2.2), (-6, 2.2)], 0, 1.4, 'PLANK', 0.25), (13, 25, 0), (0, 0, 24))


def sawhorse():
    """A police barrier, knocked over."""
    def board(y):
        n = 9
        for i in range(n):
            x0 = -27 + 54 * i / n
            F([(x0, y - 3.6), (x0 + 6, y - 3.6), (x0 + 6 + (3 if i < n - 1 else 0), y + 3.6), (x0 + (3 if i else 0), y + 3.6)], 2.2, 3.8, 'ORANGE' if i % 2 else 'WHITE', 0.1)
    board(-6)
    board(6)
    for x in (-22, 22):
        T([(x - 5, -19, 1.2), (x, 10, 1.4)], 1.1, 'STEEL', sharp=True)
        T([(x + 5, -19, 1.2), (x, 10, 1.4)], 1.1, 'STEEL', sharp=True)
    CZ(-22, 3.8, 6.2, 3.0, 'YELLOW', y=12.5)
    CZ(-22, 6.1, 6.7, 2.2, 'T_ORANGE', y=12.5)


def sign():
    """The road sign that sent everybody here. Somebody corrected it."""
    for x in (-34, 34):
        T([(x, 26, 0.8), (x, -46, 0.8)], 1.5, 'STEEL', sharp=True)
    rbox(0, 0, 118, 48, 4, 1.8, 3.0, 'WHITE', 0.2)
    rbox(0, 0, 114, 44, 3, 2.9, 3.3, 'SIGN', 0.05)
    flat('SAFE ZONE', -12, 6.5, 15.5, 3.4)
    flat('REFUGIO', -12, -10.5, 9.5, 3.4)
    F([(56 - 12, 0), (45 - 12, 11), (45 - 12, 4), (46 - 24, 4), (46 - 24, -4), (45 - 12, -4), (45 - 12, -11)], 3.3, 3.42, 'STENCIL', 0)
    put(lambda: (T([(-52, -2, 0), (-20, 3, 0), (20, -3, 0), (50, 4, 0)], 1.3, 'SPRAY'), T([(-50, -8, 0), (-10, -3, 0), (24, -9, 0), (52, -1, 0)], 1.1, 'SPRAY')), (0, 3, 3.0))
    for x in (-54, 54):
        for y in (-19, 19):
            CZ(x, 3.0, 3.8, 1.0, 'STEEL', y=y)


def marker(n):
    def f():
        P([(-9.0, 0), (-0.7, 6.6), (0.7, 6.6), (9.0, 0), (7.8, 0), (0, 5.6), (-7.8, 0)], 14, 'YELLOW', 0.15)
        put(lambda: flat(str(n), 0, 0, 16, 0, 'DARK'), (-4.7, 0, 3.75), (0, -38.5, 0))
    return f


def spikes():
    """A spike strip."""
    F([(-62, -4), (62, -4), (62, 4), (-62, 4)], 0, 1.0, 'BLACK', 0.2)
    for i in range(21):
        x = -60 + i * 6
        T([(x - 2.4, -5.5, 0.9), (x + 2.4, 5.5, 0.9)], 0.75, 'STEEL', sharp=True)
        T([(x + 2.4, -5.5, 1.1), (x - 2.4, 5.5, 1.1)], 0.75, 'STEEL', sharp=True)
        CZ(x, 0.6, 5.5, 0.9, 'CHROME', r2=0.05, seg=10)


def flare():
    C(-7, 5, 1.2, 1.15, 'RED')
    C(-7.4, -4.6, 1.2, 1.3, 'BLACK')
    C(5, 6.2, 1.2, 0.95, 'WHITE')
    S(7.2, 1.3, 1.6, 'G_FUSE')


def nozzle():
    """A petrol nozzle somebody dropped. The hose is painted on the floor by the map."""
    T([(6, 0, 2.6), (13, 0.4, 2.6), (19, -2.4, 2.0)], 1.15, 'CHROME', sharp=True)
    C(4.4, 7.4, 2.6, 1.9, 'STEEL')
    loft([(-9, 2.2, 2.4, 1.7, 1.7), (-6, 1.6, 2.6, 2.5, 2.2), (0, 0.4, 2.8, 3.0, 2.5), (5, 0, 2.7, 2.4, 2.2)], 'RED', 2.6)
    T([(-6.5, -1.0, 2.4), (-4, -5.4, 2.4), (1.5, -5.6, 2.4), (3.6, -1.6, 2.4)], 0.62, 'BLACK')
    T([(-4.5, -0.6, 2.4), (-1.2, -3.6, 2.4), (2.6, -1.6, 2.4)], 0.55, 'STEEL')
    C(-12, -8.6, 2.4, 2.0, 'BLACK', y=2.3)


# ------------------------------------------------------------------ help that came too late

def chute():
    """The supply drop's parachute, collapsed: orange and white panels in folds."""
    cloth('CHUTE', (0.33, 0.076, 0.016))
    cloth('CHUTE2', (0.31, 0.30, 0.275))
    R, gores = 112, 20
    bm = bmesh.new()
    rings, cols = [], []
    nr, na = 80, gores * 16
    for j in range(nr + 1):
        u = j / nr
        row = []
        for k in range(na):
            t = k / na * tau
            lobe = 0.80 + 0.13 * math.sin(2 * t + 0.6) + 0.10 * math.sin(3 * t + 2.0) + 0.03 * abs(math.sin(gores / 2 * t))
            r = R * u * lobe
            x, y = math.cos(t) * r, math.sin(t) * r
            g = abs(math.sin(gores / 2 * t))
            q = Vector((x * 0.028, y * 0.028, 4))
            fold = max(0, 1 - abs(noise.noise(q)) * 5) ** 2 * 7 + max(0, 1 - abs(noise.noise(q * 2.1 + Vector((9, 2, 1)))) * 5) ** 2 * 3.5
            z = 1 + g ** 0.7 * 3.2 * min(1, u * 2) + fold + (noise.noise(q * 0.8) + 0.5) * 7 * (1 - u ** 3)
            wob = noise.noise(Vector((x * 0.05, y * 0.05, 11))) * 6 * u
            row.append(bm.verts.new((x + wob, y - wob, max(0.3, z * (1 - u ** 14)))))
        rings.append(row)
    for j, (a, b) in enumerate(zip(rings, rings[1:])):
        for k in range(na):
            f = bm.faces.new((a[k], b[k], b[(k + 1) % na], a[(k + 1) % na]))
            f.material_index = int((k + 0.5) / na * gores) % 2 if j / nr < 0.94 else 0
            f.smooth = True
    me = bpy.data.meshes.new('chute')
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for m in ('CHUTE', 'CHUTE2'):
        me.materials.append(kit._mats[m])
    o = bpy.data.objects.new('chute', me)
    bpy.context.scene.collection.objects.link(o)


def tarp():
    """A triage tarp with a red cross, two stretchers' worth of floor."""
    cloth('TARP', (0.27, 0.285, 0.28))
    cloth('TARPRED', (0.30, 0.022, 0.018))

    def cross(x, y):
        a, b = abs(x + 38), abs(y)
        return 1 if (a < 8 and b < 24) or (b < 8 and a < 24) else 0
    sheet(178, 112, 0.4, ('TARP', 'TARPRED'), cross, amp=3.4, grain=0.045, seed=2, crease=3.0)
    for x in (-86, 0, 86):
        for y in (-53, 53):
            CZ(x, 0.4, 2.6, 1.9, 'BRASS', y=y)
            CZ(x, 2.5, 2.7, 1.0, 'DARK', y=y)


def stretcher():
    cloth('CANVAS', (0.42, 0.155, 0.020))
    cloth('SHEET', (0.50, 0.51, 0.50))
    for y in (-9.4, 9.4):
        T([(-37, y, 4.4), (37, y, 4.4)], 1.1, 'STEEL', sharp=True)
        for x in (-34, 34):
            put(lambda: C(-4.5, 4.5, 0, 1.6, 'BLACK'), (x, y, 4.4))
    for x in (-22, 22):
        T([(x, -9.4, 3.8), (x, 9.4, 3.8)], 0.8, 'STEEL', sharp=True)
    sheet(56, 19, 3.8, ('CANVAS',), lambda x, y: 0, amp=1.4, grain=0.09, seed=5, step=1.0)
    loft([(-26, 0, 6.2, 4.5, 1.0), (-24, 0, 6.8, 7.4, 2.6), (-17, 0, 6.8, 7.4, 2.6), (-15, 0, 6.2, 4.5, 1.0)], 'SHEET', 3)
    put(lambda: sheet(34, 25, 0, ('SHEET',), lambda x, y: 0, amp=3.2, grain=0.10, seed=9, step=0.9, crease=2.2), (9, 3, 5.0), (0, 0, 7))


def bodybag():
    cloth('BAG', (0.030, 0.034, 0.042))
    loft([(-29, 0, 2, 3, 1.2), (-26, 0, 3.4, 6.2, 3.2), (-20, 0.4, 4.2, 6.8, 4.2), (-13, 0, 4.4, 9.4, 4.4), (0, -0.4, 4.2, 9.0, 4.2), (12, 0.4, 3.8, 7.4, 3.6), (22, 0, 3.8, 6.2, 3.8), (28, 0, 3.0, 5.0, 2.6), (30, 0, 2, 2.5, 1)], 'BAG', 2.4)
    T([(-27, 0.6, 6.4), (-20, 0.6, 8.6), (-10, 0.2, 9.0), (4, -0.4, 8.5), (16, 0.3, 7.6), (27, 0.2, 5.6)], 0.34, 'STEEL')
    for x in (-14, 14):
        for s in (1, -1):
            T([(x - 3, s * 8.4, 3.0), (x - 2, s * 11.6, 1.2), (x + 2, s * 11.6, 1.2), (x + 3, s * 8.4, 3.0)], 0.55, 'BLACK')


THINGS = {
    'suitcase': suitcase, 'suitcase_open': suitcase_open, 'backpack': backpack, 'teddy': teddy, 'cart': cart, 'pallet': pallet, 'sawhorse': sawhorse,
    'sign': sign, 'marker_1': marker(1), 'marker_2': marker(2), 'marker_3': marker(3), 'spikes': spikes, 'flare': flare, 'chute': chute, 'tarp': tarp,
    'stretcher': stretcher, 'bodybag': bodybag, 'nozzle': nozzle,
}


def main(out, only):
    os.makedirs(out, exist_ok=True)
    for name, build in THINGS.items():
        if only and name not in only:
            continue
        kit.start()
        s = bpy.context.scene
        for n, col in (('CLOTH1', (0.045, 0.085, 0.20)), ('CLOTH2', (0.40, 0.39, 0.36)), ('CLOTH3', (0.33, 0.035, 0.035)), ('CLOTH4', (0.030, 0.10, 0.115))):
            cloth(n, col)
        build()
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        hw = hh = top = 0.0
        for o in s.objects:
            if o.type in ('MESH', 'CURVE', 'FONT'):
                for c in o.evaluated_get(dg).bound_box:
                    p = o.matrix_world @ Vector(c)
                    hw, hh, top = max(hw, abs(p.x)), max(hh, abs(p.y)), max(top, p.z)
        # Room for the shadow, too.
        hw, hh = hw + 5 + top, hh + 5 + top
        cam = bpy.data.cameras.new('c')
        cam.type, cam.clip_end, cam.ortho_scale = 'ORTHO', 2000, 2 * max(hw, hh)
        o = bpy.data.objects.new('c', cam)
        o.location = (0, 0, 500)
        s.collection.objects.link(o)
        s.camera = o
        k = max(1.0, max(hw, hh) / 40)
        px = PX if k < 1.6 else 4
        kit._area((-60 * k, 66 * k, 74 * k), (0, 0, 0), (34 * k, 34 * k), 88000 * k * k, (0.93, 0.96, 1.0))
        kit._area((70 * k, -50 * k, 90 * k), (0, 0, 0), (60 * k, 60 * k), 14000 * k * k, (0.60, 0.72, 0.95))
        s.view_settings.exposure = 0.0
        s.render.resolution_x, s.render.resolution_y = round(2 * hw * px), round(2 * hh * px)
        s.render.image_settings.file_format, s.render.image_settings.color_mode = 'PNG', 'RGBA'
        raw = f'{out}/_{name}.png'
        s.render.filepath = raw
        bpy.ops.render.render(write_still=True)
        im = Image.open(raw).convert('RGBa')
        os.remove(raw)
        im = im.resize((round(2 * hw * DPPU), round(2 * hh * DPPU)), Image.LANCZOS)
        a = np.asarray(im).astype(np.float32) / 255
        # Its shadow falls to the lower right, soft, and sits under everything.
        d = min(5.0, top * 0.35) * DPPU
        sh = Image.fromarray((a[..., 3] * 255).astype(np.uint8)).transform(im.size, Image.AFFINE, (1, 0, -d, 0, 1, -d * 1.15), Image.BILINEAR)
        sh = np.asarray(sh.filter(ImageFilter.GaussianBlur(1.2 + d * 0.35))).astype(np.float32) / 255 * 0.62
        al = a[..., 3] + sh * (1 - a[..., 3])
        rgb = a[..., :3] / np.maximum(al, 1e-4)[..., None]
        Image.fromarray((np.clip(np.dstack([rgb, al]), 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(f'{out}/{name}.png')
        print('rendered', name, im.size)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2:])
