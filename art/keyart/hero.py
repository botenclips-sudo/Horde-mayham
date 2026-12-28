"""The soldier of art/operator, posed for the title picture.

Same person, same clothes: puffer jacket, chest rig, ripped black jeans, white high-tops, silver bob,
tan headset, orange glasses. Only the body is built again, because the game's own model stands still
and is made to be seen from above. Metres, facing +X, feet on z = 0.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'operator'))
sys.path.insert(0, os.path.join(HERE, '..', 'guns'))
import build_operator as op  # noqa: E402

RNG = np.random.default_rng(4)


# ------------------------------------------------------------------ cloth

def _wave_noise(u, a, seed, fu, fa, octaves=3):
    """Cheap smooth noise that closes around the body: a few sines with random phases."""
    r = np.random.default_rng(seed)
    out = np.zeros(np.broadcast_shapes(np.shape(u), np.shape(a)))
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        for _ in range(3):
            k = r.integers(1, max(2, int(fa * 2 ** o)) + 1)
            out += amp * np.sin(u * fu * 2 ** o * r.uniform(0.6, 1.4) * math.tau + k * a + r.uniform(0, math.tau))
        tot += amp * 1.7
        amp *= 0.55
    return out / tot


def spline(pts, n):
    """Even samples on a Catmull-Rom curve through the points."""
    P = np.array([np.array(p, float) for p in pts])
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    m = len(P) - 3
    for t in np.linspace(0, m, n * 6):
        i = min(int(t), m - 1)
        f = t - i
        a, b, c, d = P[i], P[i + 1], P[i + 2], P[i + 3]
        out.append(0.5 * ((2 * b) + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    out = np.array(out)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))]
    want = np.linspace(0, s[-1], n)
    return np.array([np.interp(want, s, out[:, k]) for k in range(out.shape[1])]).T, s[-1]


class Sleeve:
    """A tube of cloth along a path. `path` rows: x, y, z, half width, half depth. `front` says which way depth points."""

    def __init__(self, path, front=(1, 0, 0), nu=300, na=180, puff=None, folds=0.0, seed=1, square=2.0):
        S, self.L = spline(path, nu)
        C, W = S[:, :3], np.maximum(S[:, 3:5], 0.001)
        T = np.gradient(C, axis=0)
        T /= np.linalg.norm(T, axis=1)[:, None]
        f = np.array(front, float)
        F = f - (T @ f)[:, None] * T
        F /= np.linalg.norm(F, axis=1)[:, None]
        R = np.cross(T, F)
        u = np.linspace(0, 1, nu)[:, None]
        a = np.linspace(0, math.tau, na, endpoint=False)[None, :]
        ca, sa = np.cos(a), np.sin(a)
        k = (np.abs(ca) ** square + np.abs(sa) ** square) ** (-1 / square)
        rx, ry = W[:, 1:2] * k, W[:, 0:1] * k
        d = np.zeros((nu, na))
        self.seam = np.zeros((nu, na))
        if puff:
            period, amp = puff[:2]
            n = max(2, round(self.L / period))
            wob = 0.05 * _wave_noise(u, a, seed + 9, 0.6, 2)
            b = np.abs(np.sin((u * n + wob) * math.pi))
            near = (1 - b) ** 3
            pucker = _wave_noise(u, a, seed + 3, n * 0.35, 26, 2)
            d += amp * (b ** 0.42 - 0.62) + near * pucker * amp * 0.42
            d += amp * 0.55 * _wave_noise(u, a, seed + 5, 2.2, 3) * b
            self.seam = np.clip(1.25 - b * 7, 0, 1)
        if folds:
            # Soft creases where trousers bunch up: behind the knee and over the shoe.
            g = _wave_noise(u + 0.02 * np.sin(a + seed), a, seed + 1, 5.0 * self.L / 0.5, 1, 2)
            h = 0.22 + 0.9 * np.exp(-(((u - 0.52) / 0.10) ** 2)) + 1.3 * np.exp(-(((u - 1.0) / 0.13) ** 2)) + 0.4 * np.exp(-((u / 0.12) ** 2))
            d += folds * g * h + folds * 0.5 * _wave_noise(u, a, seed + 2, 1.5, 3)
        P = C[:, None, :] + F[:, None, :] * ((rx + d) * ca)[..., None] + R[:, None, :] * ((ry + d) * sa)[..., None]
        self.C, self.F, self.R, self.rx, self.ry, self.P, self.nu, self.na = C, F, R, rx, ry, P, nu, na
        self.d = d

    def at(self, u, a, off=0.0):
        """A point on the surface: u 0..1 along the tube, a = angle from the front, off = height above the cloth."""
        i = min(self.nu - 1, max(0, u * (self.nu - 1)))
        j = (a % math.tau) / math.tau * self.na
        i0, j0 = int(i), int(j) % self.na
        p = self.P[i0, j0]
        n = p - self.C[i0]
        n /= np.linalg.norm(n) + 1e-9
        return Vector(p + n * off)

    def mesh(self, name, m, cap=True):
        nu, na = self.nu, self.na
        V = self.P.reshape(-1, 3)
        i = np.arange(nu - 1)[:, None] * na
        j = np.arange(na)[None, :]
        j2 = (j + 1) % na
        Q = np.stack([i + j, i + j2, i + na + j2, i + na + j], -1).reshape(-1, 4)
        me = bpy.data.meshes.new(name)
        faces = Q.tolist()
        if cap:
            faces.append(list(range(na))[::-1])
            faces.append([(nu - 1) * na + k for k in range(na)])
        me.from_pydata(V.tolist(), [], faces)
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        at = me.attributes.new('seam', 'FLOAT', 'POINT')
        at.data.foreach_set('value', self.seam.reshape(-1).astype(np.float32))
        me.update()
        o = op.link(bpy.data.objects.new(name, me))
        return op.assign(o, m)


def cloth_mats():
    """Nicer cloth than the sprite needs: stitched seams on the jacket, twill on the jeans."""
    m = op.mat('puffer', (0.42, 0.42, 0.435), rough=0.36, sheen=0.15, bump=0.14, bump_scale=240)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Coat Weight'].default_value = 0.22
    b.inputs['Coat Roughness'].default_value = 0.22
    a = nt.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'seam'
    x = nt.nodes.new('ShaderNodeMix')
    x.data_type = 'RGBA'
    nt.links.new(a.outputs['Fac'], x.inputs['Factor'])
    x.inputs['A'].default_value = (0.42, 0.42, 0.435, 1)
    x.inputs['B'].default_value = (0.13, 0.13, 0.14, 1)
    nt.links.new(x.outputs['Result'], b.inputs['Base Color'])
    op.mat('denim', (0.022, 0.023, 0.028), rough=0.8, bump=0.35, wave={'dir': 'DIAGONAL', 'scale': 420, 'distort': 1})


def tape(name, pts, w, t, m, up):
    """Flat webbing through the points, lying on whatever `up` points away from (one normal per point)."""
    P, _ = spline([(*p, *n) for p, n in zip(pts, up)], 40)
    C, N = P[:, :3], P[:, 3:6]
    N /= np.linalg.norm(N, axis=1)[:, None]
    T = np.gradient(C, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    B = np.cross(T, N)
    rows = [C + B * sx * w / 2 + N * sz * t for sx, sz in ((-1, 0), (1, 0), (1, 1), (-1, 1))]
    V = np.stack(rows, 1).reshape(-1, 3)
    n = len(C)
    F = [[i * 4 + k, i * 4 + (k + 1) % 4, (i + 1) * 4 + (k + 1) % 4, (i + 1) * 4 + k] for i in range(n - 1) for k in range(4)]
    F += [[3, 2, 1, 0], [(n - 1) * 4 + k for k in range(4)]]
    me = bpy.data.meshes.new(name)
    me.from_pydata(V.tolist(), [], F)
    o = op.link(bpy.data.objects.new(name, me))
    b = o.modifiers.new('b', 'BEVEL')
    b.width = t * 0.35
    b.segments = 2
    return op.assign(o, m)


# ------------------------------------------------------------------ the pose

HEAD = ('neck', 'head', 'nose', 'nostril', 'lip', 'eye', 'iris', 'lid', 'brow', 'ear', 'hair', 'strands', 'lock', 'cup', 'knob', 'band',
        'mic', 'lens', 'glass', 'bridge', 'nosepad')


def hair(hz):
    """A silver bob: thousands of strands in pointed locks, tips blown back a little by the gun."""
    rng = np.random.default_rng(11)
    tones = [((0.30, 0.31, 0.335), 0.36), ((0.44, 0.455, 0.485), 0.30), ((0.60, 0.615, 0.65), 0.27)]
    curves = []
    for i, (c, r) in enumerate(tones):
        cu = bpy.data.curves.new(f'strands{i}', 'CURVE')
        cu.dimensions = '3D'
        cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = 0.0019, 1, 5
        m = op.mat(f'silver{i}', c, rough=r, sheen=0.1, coat=0.25)
        m.node_tree.nodes['Principled BSDF'].inputs['Anisotropic'].default_value = 0.6
        cu.materials.append(m)
        curves.append(cu)
    c = np.array([-0.008, 0.0, hz + 0.012])
    R = np.array([0.136, 0.128, 0.142])
    locks = 74
    for k in range(locks):
        a0 = k / locks * math.tau + rng.uniform(-0.03, 0.03)
        tip_len = rng.uniform(-0.012, 0.016)
        flick = rng.uniform(-0.004, 0.012)
        blow = rng.uniform(0.4, 1.0)
        for _ in range(38):
            a = a0 + rng.normal(0, 0.045)
            lift = rng.uniform(0.0, 0.006)
            front = math.cos(a) > 0 and abs(math.sin(a) * R[1]) < 0.078
            e0 = math.radians(84) - abs(rng.normal(0, 0.06))
            end = (0.034 if front else -0.128) + tip_len * (0.5 if front else 1) + rng.normal(0, 0.003)
            pts = []
            n = 7
            for j in range(n):
                t = j / (n - 1)
                z = math.sin(e0) * R[2] * (1 - t) + end * t
                q = max(-0.12, z / R[2])
                rad = math.sqrt(max(0.0, 1 - q * q))
                # Strands of a lock close in on its middle towards the tip.
                b = a0 + (a - a0) * (1 - 0.72 * t ** 2)
                out = 1 + (lift + 0.012 * math.sin(math.pi * t)) / 0.13 - (0.10 * max(0, t - 0.75) / 0.25 if not front else 0)
                p = c + np.array([math.cos(b) * R[0] * rad * out, math.sin(b) * R[1] * rad * out, z])
                w = max(0.0, t - 0.55) / 0.45
                p += np.array([-0.030 * blow, 0.010 * blow, 0.006 + flick]) * w * w * (0.35 if front else 1)
                pts.append(p)
            cu = curves[int(rng.choice(3, p=[0.36, 0.42, 0.22]))]
            sp = cu.splines.new('BEZIER')
            sp.bezier_points.add(n - 1)
            for j, bp in enumerate(sp.bezier_points):
                bp.co = pts[j]
                bp.handle_left_type = bp.handle_right_type = 'AUTO'
                bp.radius = 1.0 if j < n - 3 else 1.0 - 0.30 * (j - (n - 4))
    return [op.link(bpy.data.objects.new(cu.name, cu)) for cu in curves]


def _under(objs, matrix, name):
    e = op.link(bpy.data.objects.new(name, None))
    for o in objs:
        if o.parent is None:
            o.parent = e
    e.matrix_world = matrix
    return e


# Metres, the soldier looks along +x and their left is +y. An arm is shoulder, elbow, hand and what the fist is closed
# round; without the last two it holds the gun.
POSES = {
    # Wide stance, left foot forward, weight pushed into the gun: the title.
    'fight': dict(
        pel=(-0.02, 0.0, 0.93), chest=(0.03, 0.01, 1.30), neck=(0.085, 0.012, 1.555), front=(1, -0.12, 0),
        legs={1: ((0.0, 0.10, 0.93), (0.245, 0.17, 0.545), (0.20, 0.215, 0.115)),
              -1: ((-0.03, -0.10, 0.93), (-0.02, -0.205, 0.51), (-0.30, -0.265, 0.125))},
        gun=((0.33, -0.235, 1.125), 2, -7),
        arms={-1: ((0.015, -0.205, 1.425), (-0.215, -0.37, 1.175)), 1: ((0.09, 0.205, 1.425), (0.36, 0.13, 1.25))},
        look=(3, 6, -14)),
    # It is over: upright, the gun hanging, a fist up for the helicopter. The end of the story.
    'won': dict(
        pel=(0.0, 0.0, 0.945), chest=(-0.005, 0.01, 1.325), neck=(0.02, 0.012, 1.585), front=(1, -0.05, 0),
        legs={1: ((0.0, 0.10, 0.945), (0.055, 0.135, 0.535), (0.03, 0.165, 0.115)),
              -1: ((0.0, -0.10, 0.945), (0.025, -0.165, 0.53), (-0.09, -0.215, 0.118))},
        gun=((0.235, -0.30, 0.80), 4, 44),
        arms={-1: ((-0.005, -0.205, 1.44), (-0.17, -0.355, 1.17)),
              1: ((0.02, 0.205, 1.47), (0.085, 0.445, 1.725), (0.10, 0.425, 2.09), (0, -1, 0))},
        look=(-3, -9, -12)),
}


def build(gun='minigun', pose='fight'):
    """Builds the soldier and returns {group: [objects]}; the jacket is a group of its own so it can be recoloured."""
    pose = POSES[pose]
    op.make_mats(sprite=False)
    cloth_mats()
    M = op.MATS
    # Nose to the grindstone: the head comes from the game's model, the rest of that body is thrown away.
    before = set(bpy.data.objects)
    parts, pz = op.build_character(phase=0.0, walking=False, rifle=False)
    hz = pz + 0.72
    head = []
    for o in [o for o in bpy.data.objects if o not in before]:
        if o.name.startswith(HEAD) and not o.name.startswith(('strands', 'lock')):
            head.append(o)
        else:
            bpy.data.objects.remove(o, do_unlink=True)
    # The shell under the strands only has to be dark.
    bpy.data.objects['hair'].data.materials[0] = op.mat('roots', (0.10, 0.105, 0.115), rough=0.7)
    head += hair(hz)
    out = {'jacket': [], 'body': [], 'gun': []}

    pel, chest, neck = (Vector(pose[k]) for k in ('pel', 'chest', 'neck'))
    fw = Vector(pose['front']).normalized()
    side = Vector((0.12, 1, 0)).normalized()

    for s, (h, k, a) in pose['legs'].items():
        h, k, a = Vector(h), Vector(k), Vector(a)
        rows = [(*(h + Vector((0, -s * 0.02, 0.10))), 0.115, 0.125), (*h.lerp(k, 0.25), 0.106, 0.112), (*h.lerp(k, 0.65), 0.088, 0.092),
                (*k, 0.074, 0.08), (*k.lerp(a, 0.35), 0.071, 0.078), (*k.lerp(a, 0.75), 0.06, 0.064), (*(a + Vector((0, 0, 0.0))), 0.062, 0.066)]
        t = Sleeve(rows, front=(1, 0.1 * s, 0.25), folds=0.0062, seed=20 + s, nu=260, na=120)
        out['body'].append(t.mesh(f'leg{s}', M['denim']))
        R = Matrix.Rotation(0.12 * s, 3, 'Z') @ Matrix.Rotation(0.0 if s > 0 else 0.22, 3, 'Y')
        out['body'] += op.build_sneaker(s, a + R @ Vector((0, 0, -0.112)), R)

    # Jacket: pulled in at the hem, full over the chest, a tall collar.
    rows = [(*(pel + Vector((0, 0, -0.055))), 0.178, 0.15), (*(pel + Vector((0, 0, 0.0))), 0.196, 0.168), (*(pel + Vector((0.0, 0, 0.09))), 0.203, 0.175),
            (*pel.lerp(chest, 0.55), 0.205, 0.172), (*chest, 0.222, 0.178), (*(chest + Vector((0.02, 0, 0.09))), 0.225, 0.172),
            (*(chest + Vector((0.035, 0, 0.16))), 0.19, 0.145), (*(neck + Vector((-0.01, 0, -0.03))), 0.115, 0.11),
            (*(neck + Vector((0.004, 0, 0.02))), 0.092, 0.096), (*(neck + Vector((0.014, 0, 0.065))), 0.094, 0.1)]
    body = Sleeve(rows, front=fw, nu=520, na=300, puff=(0.074, 0.021), seed=2, square=2.35)
    out['jacket'].append(body.mesh('torso', M['puffer']))
    # Ribbed hem under the padding.
    hem = Sleeve([(*(pel + Vector((0, 0, -0.105))), 0.166, 0.138), (*(pel + Vector((0, 0, -0.075))), 0.17, 0.142), (*(pel + Vector((0, 0, -0.04))), 0.172, 0.145)],
                 front=fw, nu=40, na=160, seed=3)
    out['body'].append(hem.mesh('hem', M['elastic']))

    # The gun first: the hands go where its grips are.
    where, turn, tip = pose['gun']
    at = Matrix.Translation(where) @ Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Rotation(math.radians(tip), 4, 'Y')
    import kit
    import models
    kit._mats.clear()
    before = set(bpy.data.objects)
    models.GUNS[gun]()
    new = [o for o in bpy.data.objects if o not in before]
    for m in kit._mats.values():
        for n in m.node_tree.nodes:  # sizes in the gun kit are centimetres
            if n.type == 'BEVEL':
                n.inputs['Radius'].default_value *= 0.01
            if n.type == 'AMBIENT_OCCLUSION':
                n.inputs['Distance'].default_value *= 0.01
    _under(new, at @ Matrix.Scale(0.0125, 4), 'gun')
    out['gun'] = new
    pt = lambda x, y, z: at @ Vector((x * 0.0125, y * 0.0125, z * 0.0125))
    grips = {-1: (pt(-18.6, 0, -4.6), at.to_3x3() @ Vector((0.18, 0, 1))), 1: (pt(4.2, 0, 10.6), at.to_3x3() @ Vector((1, 0, 0)))}

    for s, (sh, el, *fist) in pose['arms'].items():
        sh, el = Vector(sh), Vector(el)
        hand, up = (Vector(v) for v in (fist or grips[s]))
        up.normalize()
        wrist = hand + (el - hand).normalized() * 0.085
        rows = [(*(sh + Vector((0.01, -s * 0.085, 0.015))), 0.098, 0.098), (*sh, 0.102, 0.102), (*sh.lerp(el, 0.45), 0.094, 0.094), (*el, 0.082, 0.082),
                (*el.lerp(wrist, 0.45), 0.076, 0.076), (*el.lerp(wrist, 0.88), 0.066, 0.066), (*wrist, 0.05, 0.05)]
        t = Sleeve(rows, front=(0.2, 0, 1), nu=420, na=200, puff=(0.064, 0.0185), seed=30 + s)
        out['jacket'].append(t.mesh(f'sleeve{s}', M['puffer']))
        cuff = Sleeve([(*el.lerp(wrist, 0.96), 0.043, 0.043), (*wrist, 0.041, 0.041), (*wrist.lerp(hand, 0.3), 0.038, 0.038)], front=(0.2, 0, 1), nu=30, na=60)
        out['body'].append(cuff.mesh(f'cuff{s}', M['elastic']))
        # The gloves are modelled round an upright grip: tilt them onto these ones.
        before = set(bpy.data.objects)
        w0 = Vector((-0.085, 0, 0))
        glove = op.build_glove(s, Vector((0, 0, 0)), w0)
        back = (wrist - hand).normalized()
        back = (back - up * back.dot(up)).normalized()
        X = -back
        Y = up.cross(X)
        rot = Matrix((X, Y, up)).transposed().to_4x4()
        _under(glove, Matrix.Translation(hand) @ rot @ Matrix.Scale(1.12, 4), f'glove{s}')
        out['body'] += glove
        if s < 0:
            # Unit patch on the sleeve that faces the camera.
            p = t.at(0.30, math.radians(100), 0.001)
            n = (p - Vector(t.C[int(0.30 * 419)])).normalized()
            tang = (el - sh).normalized()
            Yv = n.cross(tang).normalized()
            box = op.prim_box('patch', (0, 0, 0), (0.075, 0.062, 0.012), M['patch'], bevel=0.004, sub=0)
            box.matrix_world = Matrix.Translation(p) @ Matrix((tang, Yv, n)).transposed().to_4x4()
            out['body'].append(box)

    # Chest rig straps over both shoulders and across the back, with a drag handle and buckles.
    def on(u, deg, off=0.006):
        p = body.at(u, math.radians(deg), off)
        c = Vector(body.C[min(519, int(u * 519))])
        return p, (p - c).normalized()
    for s in (1, -1):
        path = [on(0.50, 180 - s * 26), on(0.60, 180 - s * 30), on(0.70, 180 - s * 34), on(0.765, 180 - s * 44), on(0.79, 180 - s * 74), on(0.775, 180 - s * 108), on(0.70, 180 - s * 140), on(0.6, 180 - s * 146)]
        out['body'].append(tape(f'strap{s}', [p for p, _ in path], 0.048, 0.009, M['nylon'], [n for _, n in path]))
        p, n = on(0.66, 180 - s * 32, 0.016)
        b = op.prim_box(f'buckle{s}', (0, 0, 0), (0.05, 0.036, 0.014), M['rubber'], bevel=0.004, sub=0)
        b.matrix_world = Matrix.Translation(p) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        out['body'].append(b)
    for u, w in ((0.50, 0.06), (0.60, 0.035)):
        path = [on(u, d) for d in range(60, 301, 20)]
        out['body'].append(tape(f'band{u}', [p for p, _ in path], w, 0.009, M['nylon'], [n for _, n in path]))
    # A flat back plate between the straps with the orange unit panel.
    p, n = on(0.555, 180, 0.012)
    out['body'].append(_plate('backplate', p, n, (0.17, 0.115, 0.022), M['pouch']))
    p, n = on(0.555, 180, 0.026)
    out['body'].append(_plate('backpatch', p, n, (0.10, 0.045, 0.008), M['patch']))
    # Radio on the right shoulder blade, belt and the grey dump pouch on the hip.
    path = [on(0.12, d, 0.004) for d in range(0, 361, 20)]
    out['body'].append(tape('belt', [p for p, _ in path], 0.05, 0.011, M['nylon'], [n for _, n in path]))
    before = set(bpy.data.objects)
    pouch = op.build_pouch(Vector((0, 0, 0)), 0.0)
    for o in [o for o in bpy.data.objects if o not in before]:
        if o.type == 'LIGHT':
            o.data.energy = 0.5
            pouch.append(o)
    p, n = on(0.03, 232, 0.05)
    _under([o for o in bpy.data.objects if o not in before], Matrix.Translation(p + Vector((0, 0, -0.03))) @ Matrix.Rotation(math.radians(-48), 4, 'Z') @ Matrix.Rotation(0.1, 4, 'X'), 'pouch')
    out['body'] += pouch

    # Head: turned a little to the camera so the glasses and the headset show.
    look = Matrix.Translation(neck + Vector((0.022, 0, 0.135))) @ Euler([math.radians(v) for v in pose['look']]).to_matrix().to_4x4() @ Matrix.Scale(1.06, 4) @ Matrix.Translation((0, 0, -hz))
    _under(head, look, 'headroot')
    out['body'] += head
    out['muzzle'] = pt(64, 0, 0)
    out['axis'] = (at.to_3x3() @ Vector((1, 0, 0))).normalized()
    out['eject'] = pt(8, -5, 3)
    return out


def _plate(name, p, n, size, m):
    o = op.prim_box(name, (0, 0, 0), size, m, bevel=min(size) * 0.35, sub=1)
    # Height along the body, width across it, thickness away from it.
    z = Vector((0, 0, 1))
    x = z.cross(n).normalized()
    y = n.cross(x).normalized()
    o.matrix_world = Matrix.Translation(p) @ Matrix((x, y, n)).transposed().to_4x4()
    return o
