"""The soldier as you see them during a run: straight from above, cut into parts that the game moves by itself.

Same person and same clothes as on the title (art/keyart/hero.py), bent into a fighting stance: silver bob,
tan headset, orange glasses, puffer jacket, chest rig, ripped black jeans, white high-tops, grey pouch.

    python soldier.py <outdir> [part ...]        # every part, or only these; 'down' and 'civdown' each in a run of their own
    python soldier.py <outdir> look [phase]      # all parts put together with a rifle, to judge the pose
    python soldier.py <outdir> joints            # no pictures, only where the joints are

The survivor you rescue is made from the same parts, with a torso, a head and forearms of their own (civ...).

Metres, facing +X, left hand +Y, feet on z = 0, the middle of the soldier at x = y = 0. 1 game unit = 1.68 cm.
Every part is rendered where it sits in the pose, with the others in place as shadow casters, on the same
canvas; joints.json says where the joints are. Env: SMP (samples), PX (pixels per game unit), THREADS.
"""
import json
import math
import os
import sys

import bpy  # first: it brings bmesh along
import numpy as np
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT, WANT = sys.argv[1], sys.argv[2:]
sys.argv = sys.argv[:1]
sys.path[:0] = [os.path.join(HERE, '..', d) for d in ('keyart', 'operator', 'guns', 'swarm')]
import hero as H  # noqa: E402
import stage as S  # noqa: E402

op = H.op
U = 0.0168  # metres per game unit: a little under life size, so the whole soldier fits the ring on the floor
SPAN = 72  # game units across the canvas
SITTING, LYING = 96, 118  # ... for somebody down on the floor: legs take more room
PX = float(os.environ.get('PX', 12))
SMP = int(os.environ.get('SMP', 64))
STEPS = 12  # pictures of half a walk: the other half is the same mirrored
V = Vector

# ------------------------------------------------------------------ the stance
# Left shoulder forward, back bent over the gun. The gun lies on the middle line because that is where it fires from.
# sit() swaps all of this for someone who is down.
PELVIS, CHEST, NECK, HEAD = V((-0.125, 0.0, 0.90)), V((-0.065, 0.0, 1.22)), V((-0.018, 0.0, 1.43)), V((-0.006, 0.0, 1.575))
YAW = math.radians(-17)
SHOULDER = {1: V((0.020, 0.178, 1.385)), -1: V((-0.090, -0.176, 1.385))}
ELBOW = {1: V((0.215, 0.212, 1.215)), -1: V((0.055, -0.244, 1.19))}
HAND = {1: V((0.420, 0.034, 1.285)), -1: V((0.185, -0.012, 1.235))}
AXIS = V((math.cos(YAW), math.sin(YAW), 0))  # where the chest points
CHIN = -14  # degrees the head is tipped, minus = up


def sit():
    """Down, not dead: on the floor, leaning back on the right hand, the left one pressed on the wound."""
    global PELVIS, CHEST, NECK, HEAD, AXIS, CHIN, SPAN
    SPAN = SITTING
    PELVIS, CHEST, NECK, HEAD = V((0.10, 0.0, 0.15)), V((-0.165, 0.0, 0.33)), V((-0.315, 0.0, 0.47)), V((-0.405, 0.0, 0.575))
    spine = (CHEST - PELVIS).normalized()
    AXIS, CHIN = V((spine.z, 0, -spine.x)), -36
    SHOULDER.update({1: V((-0.225, 0.176, 0.420)), -1: V((-0.250, -0.176, 0.405))})
    ELBOW.update({1: V((-0.02, 0.262, 0.36)), -1: V((-0.395, -0.295, 0.24))})
    HAND.update({1: V((0.060, 0.070, 0.365)), -1: V((-0.440, -0.415, 0.055))})


def run():
    """Running for their life with empty hands."""
    global PELVIS, CHEST, NECK, HEAD, AXIS, CHIN
    PELVIS, CHEST, NECK, HEAD = V((-0.085, 0.0, 0.92)), V((-0.030, 0.0, 1.22)), V((0.015, 0.0, 1.43)), V((0.040, 0.0, 1.575))
    AXIS, CHIN = V((1, 0, 0)), -6
    SHOULDER.update({k: V((-0.020, k * 0.172, 1.385)) for k in (1, -1)})
    ELBOW.update({k: V((-0.150, k * 0.245, 1.19)) for k in (1, -1)})
    HAND.update({k: V((0.070, k * 0.225, 1.10)) for k in (1, -1)})


def group(fn):
    """Runs `fn` and returns every object it made."""
    before = set(bpy.data.objects)
    fn()
    bpy.context.view_layer.update()
    return [o for o in bpy.data.objects if o not in before]


# ------------------------------------------------------------------ clothes
def materials():
    op.make_mats(sprite=False)
    H.cloth_mats()
    M = op.MATS
    # Dark things need a sheen, or from above they are a hole in the picture.
    for name, color, rough, coat in (('glove', (0.040, 0.041, 0.045), 0.42, 0.35), ('nylon', (0.085, 0.092, 0.082), 0.72, 0.0),
                                     ('pouch', (0.20, 0.225, 0.20), 0.70, 0.0), ('rubber', (0.045, 0.046, 0.05), 0.42, 0.2),
                                     ('elastic', (0.06, 0.062, 0.066), 0.7, 0.0), ('denim', (0.050, 0.053, 0.066), 0.62, 0.0)):
        b = M[name].node_tree.nodes['Principled BSDF']
        if not b.inputs['Base Color'].is_linked:
            b.inputs['Base Color'].default_value = (*color, 1)
        b.inputs['Roughness'].default_value = rough
        b.inputs['Coat Weight'].default_value = coat
    M['roots'] = op.mat('roots', (0.50, 0.51, 0.54), rough=0.7)  # shows between the strands
    M['knuckle'] = op.mat('knuckle', (0.16, 0.165, 0.175), rough=0.35, coat=0.3)
    M['canvas'] = op.mat('canvas', (0.045, 0.115, 0.150), rough=0.75, bump=0.4, bump_scale=420)
    M['canvas2'] = op.mat('canvas2', (0.020, 0.050, 0.070), rough=0.7)
    M['wool'] = op.mat('wool', (0.36, 0.055, 0.040), rough=0.95, bump=0.5, bump_scale=300)
    M['bottle'] = op.mat('bottle', (0.55, 0.60, 0.64), rough=0.22, metal=0.7)
    M['steel'] = op.mat('steel', (0.16, 0.17, 0.185), rough=0.34, metal=0.75)
    M['brass'] = op.mat('brass', (0.80, 0.50, 0.16), rough=0.25, metal=1.0)
    M['tan'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.62, 0.40, 0.19, 1)
    M['visor'] = op.mat('visor', (0.95, 0.20, 0.015), rough=0.10, coat=1.0, emit=(1.0, 0.20, 0.01), emit_str=0.55)
    M['glint'] = op.mat('glint', (1.0, 0.8, 0.6), rough=0.3, emit=(1.0, 0.72, 0.42), emit_str=2.2)
    return M


def along(a, b, t, up=(0, 0, 0)):
    return tuple(V(a).lerp(V(b), t) + V(up))


def jacket(M):
    """The padded body of the jacket: tapes and pieces are laid onto it with on(), tape() and piece()."""
    fw = AXIS
    lean = (CHEST - PELVIS).normalized()
    rows = [(*(PELVIS - lean * 0.075), 0.158, 0.122), (*PELVIS, 0.178, 0.142), (*along(PELVIS, CHEST, 0.35), 0.182, 0.148),
            (*along(PELVIS, CHEST, 0.75), 0.192, 0.148), (*CHEST, 0.200, 0.146), (*along(CHEST, NECK, 0.42), 0.196, 0.134),
            (*along(CHEST, NECK, 0.74), 0.158, 0.122), (*NECK, 0.100, 0.096), (*(NECK + lean * 0.04), 0.086, 0.088), (*(NECK + lean * 0.075), 0.088, 0.09)]
    body = H.Sleeve(rows, front=fw, nu=560, na=320, puff=(0.066, 0.018), seed=2, square=2.3)
    body.mesh('torso', M['puffer'])
    H.Sleeve([(*(PELVIS - lean * 0.13), 0.150, 0.122), (*(PELVIS - lean * 0.09), 0.156, 0.128), (*(PELVIS - lean * 0.05), 0.16, 0.13)],
             front=fw, nu=40, na=160, seed=3).mesh('hem', M['elastic'])

    def on(u, deg, off=0.006):
        """A point on the jacket: u from hem to collar, degrees from the chest to the left."""
        p = body.at(u, math.radians(deg), off)
        return p, (p - V(body.C[min(559, int(u * 559))])).normalized()

    def tape(name, at, w, m='nylon', t=0.009):
        path = [on(*q) for q in at]
        H.tape(name, [p for p, _ in path], w, t, M[m], [n for _, n in path])

    def piece(name, u, deg, off, size, m):
        p, n = on(u, deg, off)
        return H._plate(name, p, n, size, M[m])
    up = (NECK - CHEST).normalized()
    front = (AXIS - up * AXIS.dot(up)).normalized()
    return on, tape, piece, up, Matrix((front, up.cross(front), up)).transposed().to_4x4()


def torso(M):
    on, tape, piece, up, turn = jacket(M)
    # The harness of the chest rig: over both shoulders, crossing between the shoulder blades, a drag handle on top.
    for s in (1, -1):
        tape(f'strap{s}', [(0.40, 180 + s * 34), (0.52, 180 + s * 22), (0.62, 180 - s * 6), (0.70, 180 - s * 30), (0.755, 180 - s * 52), (0.775, 180 - s * 82),
                           (0.755, 180 - s * 112), (0.68, 180 - s * 140), (0.58, 180 - s * 146)], 0.046)
        b = piece(f'buckle{s}', 0.725, 180 - s * 42, 0.017, (0.046, 0.052, 0.013), 'rubber')
        b.rotation_mode = 'QUATERNION'
        piece(f'buckletab{s}', 0.725, 180 - s * 42, 0.026, (0.016, 0.030, 0.006), 'knuckle')
    tape('girdle', [(0.42, d) for d in range(60, 301, 20)], 0.056)
    piece('cross', 0.625, 180, 0.020, (0.085, 0.085, 0.018), 'pouch')
    piece('crosspatch', 0.625, 180, 0.033, (0.040, 0.060, 0.006), 'patch')
    # Radio on the left shoulder blade with its antenna.
    piece('radio', 0.60, 180 - 40, 0.026, (0.105, 0.055, 0.040), 'rubber')
    p, n = on(0.66, 180 - 40, 0.045)
    op.tube('antenna', [p, p + V((-0.05, 0.03, 0.035)), p + V((-0.115, 0.055, 0.03))], 0.0045, M['knuckle'])
    piece('radioled', 0.625, 180 - 34, 0.049, (0.012, 0.012, 0.004), 'glow')
    # Its front: a panel with three magazines, where the left hand gets a new one.
    H._under(group(lambda: op.build_rig(0.42)), Matrix.Translation(CHEST + up * 0.03) @ turn @ Matrix.Translation((-0.020, 0, -0.42)), 'rigfront')
    for i in range(3):
        y = (i - 1) * 0.075
        H._under([op.prim_box(f'magtop{i}', (0, 0, 0), (0.024, 0.046, 0.040), M['rubber'], bevel=0.004, sub=0), op.prim_box(f'round{i}', (0.0, 0, 0.022), (0.010, 0.036, 0.008), M['brass'], bevel=0.003, sub=1)],
                 Matrix.Translation(CHEST + up * 0.03) @ turn @ Matrix.Translation((-0.020 + 0.198 - 1.6 * y * y, y, 0.052)), f'mag{i}')
    # Belt, and the grey pouch on the right hip.
    tape('belt', [(0.10, d, 0.004) for d in range(0, 361, 20)], 0.05, t=0.011)
    new = group(lambda: op.build_pouch(V((0, 0, 0)), 0.0))
    lamps = [o for o in new if o.type == 'LIGHT']
    new = [o for o in new if o.type != 'LIGHT']
    for o in lamps:
        bpy.data.objects.remove(o, do_unlink=True)
    p, _ = on(0.06, 262, 0.055)
    H._under(new, Matrix.Translation(p - up * 0.02) @ turn @ Matrix.Rotation(-0.35, 4, 'X') @ Matrix.Scale(0.92, 4), 'pouch')


class Arm(H.Sleeve):
    """A sleeve whose ends are smooth domes: puffs that run into a point would pucker like a sausage."""

    def __init__(self, *a, both=True, **k):
        super().__init__(*a, **k)
        u = np.linspace(0, 1, self.nu)
        keep = np.clip(u / 0.16, 0, 1) ** 2
        if both:
            keep *= np.clip((1 - u) / 0.12, 0, 1) ** 2
        keep = keep[:, None]
        ang = np.linspace(0, math.tau, self.na, endpoint=False)[None, :]
        rx, ry = self.rx + self.d * keep, self.ry + self.d * keep
        self.P = self.C[:, None, :] + self.F[:, None, :] * (rx * np.cos(ang))[..., None] + self.R[:, None, :] * (ry * np.sin(ang))[..., None]
        self.seam = self.seam * (keep > 0.35)


def taper(p, q, n=4):
    """Rounds off the end of a sleeve: rows from almost nothing at p up to full width at q."""
    a, b = V(p[:3]), V(q[:3])
    return [(*a.lerp(b, i / n), max(0.012, q[3] * math.sin(math.acos(1 - i / n))), max(0.012, q[4] * math.sin(math.acos(1 - i / n)))) for i in range(n)]


def upper(M, s):
    a, b = SHOULDER[s], ELBOW[s]
    d = (b - a).normalized()
    top = (*(a + d * 0.01), 0.088, 0.088)
    rows = taper((*(a - d * 0.075), 0, 0), top) + [top, (*a.lerp(b, 0.45), 0.083, 0.083), (*a.lerp(b, 0.82), 0.074, 0.074)]
    end = (*(b - d * 0.005), 0.068, 0.068)
    rows += [end] + taper((*(b + d * 0.056), 0, 0), end)[::-1]
    t = Arm(rows, front=(0.1, 0, 1), nu=360, na=200, puff=(0.054, 0.0155), seed=30 + s)
    t.mesh(f'upper{s}', M['puffer'])
    if s > 0:
        # Unit patch on the shoulder.
        p = t.at(0.42, math.radians(-38), 0.002)
        n = (p - V(t.C[int(0.42 * 359)])).normalized()
        yv = n.cross(d).normalized()
        box = op.prim_box('patch', (0, 0, 0), (0.070, 0.056, 0.012), M['patch'], bevel=0.004, sub=0)
        box.matrix_world = Matrix.Translation(p) @ Matrix((d, yv, n)).transposed().to_4x4()
        box = op.prim_box('patchmark', (0, 0, 0), (0.040, 0.014, 0.004), M['rubber'], bevel=0.001, sub=0)
        box.matrix_world = Matrix.Translation(p + n * 0.007) @ Matrix((d, yv, n)).transposed().to_4x4()


def wrist_of(s):
    return HAND[s] + (ELBOW[s] - HAND[s]).normalized() * 0.075


def fore(M, s):
    a, b = ELBOW[s], wrist_of(s)
    d = (b - a).normalized()
    top = (*(a + d * 0.005), 0.069, 0.069)
    rows = taper((*(a - d * 0.056), 0, 0), top) + [top, (*a.lerp(b, 0.45), 0.066, 0.066), (*a.lerp(b, 0.86), 0.058, 0.058), (*b, 0.044, 0.044)]
    Arm(rows, front=(0.1, 0, 1), nu=320, na=180, puff=(0.052, 0.0145), seed=40 + s, both=False).mesh(f'fore{s}', M['puffer'])
    H.Sleeve([(*a.lerp(b, 0.95), 0.042, 0.042), (*b, 0.041, 0.041), (*(b + d * 0.026), 0.037, 0.037)], front=(0.1, 0, 1), nu=30, na=60).mesh(f'cuff{s}', M['elastic'])


def hand(M, s, bare=False):
    """Trigger hand round the grip; the other one reaches round the barrel from the left, thumb on top."""
    h, w = HAND[s], wrist_of(s)
    x = (h - w).normalized()
    z = (V((0, 0, 1)) - x * x.z).normalized()
    y = z.cross(x)
    R = Matrix((x, y, z)).transposed()
    P = lambda a, b, c: h + R @ V((a, b, c))
    g, k = M['glove'], M['knuckle']
    op.skin_obj(f'palm{s}', [w - x * 0.012, P(-0.040, 0, 0.004), P(-0.008, 0, 0.004), P(0.014, 0, 0.0)], [(0, 1), (1, 2), (2, 3)],
                [(0.034, 0.028), (0.040, 0.026), (0.043, 0.024), (0.040, 0.020)], g)
    for i in range(4):
        off = (i - 1.5) * 0.0205
        r = 0.0125 - 0.0008 * abs(i - 1)
        # Over the back of the hand, then curling down round the gun.
        pts = [P(0.010, off, 0.004), P(0.040, off * 1.02, 0.004), P(0.056, off, -0.018), P(0.046, off, -0.042)]
        op.skin_obj(f'finger{s}{i}', pts, [(0, 1), (1, 2), (2, 3)], [(r, r), (r * 1.02, r * 1.02), (r * 0.95, r * 0.95), (r * 0.85, r * 0.85)], g, sub=2)
        if bare:
            continue
        o = op.prim_box(f'knuckle{s}{i}', (0, 0, 0), (0.022, 0.0165, 0.012), k, bevel=0.005, sub=1)
        o.matrix_world = Matrix.Translation(P(0.016, off, 0.019)) @ R.to_4x4()
        o = op.prim_box(f'pad{s}{i}', (0, 0, 0), (0.014, 0.0135, 0.008), k, bevel=0.003, sub=1)
        o.matrix_world = Matrix.Translation(P(0.041, off, 0.0145)) @ R.to_4x4()
    # Thumb along the inside.
    op.skin_obj(f'thumb{s}', [P(-0.030, -s * 0.030, 0.0), P(0.002, -s * 0.052, 0.006), P(0.034, -s * 0.052, 0.004)], [(0, 1), (1, 2)],
                [(0.017, 0.016), (0.0135, 0.0135), (0.0105, 0.0105)], g, sub=2)
    if bare:
        return
    o = op.prim_box(f'back{s}', (0, 0, 0), (0.044, 0.050, 0.010), k, bevel=0.005, sub=1)
    o.matrix_world = Matrix.Translation(P(-0.018, 0, 0.027)) @ R.to_4x4()
    o = op.prim_box(f'tab{s}', (0, 0, 0), (0.026, 0.050, 0.010), M['nylon'], bevel=0.004, sub=1)
    o.matrix_world = Matrix.Translation(w + R @ V((0.004, 0, 0.031))) @ R.to_4x4()


# ------------------------------------------------------------------ head
def bob(M, center, tones=None, tail=False, seed=23):
    """The silver bob from above: a crown at the back, a parting, a fringe combed forward, tips that stick out."""
    rng = np.random.default_rng(seed)
    tones = tones or [((0.26, 0.27, 0.30), 0.40), ((0.43, 0.45, 0.485), 0.32), ((0.66, 0.68, 0.72), 0.26)]
    curves = []
    for i, (c, r) in enumerate(tones):
        cu = bpy.data.curves.new(f'strands{i}', 'CURVE')
        cu.dimensions = '3D'
        cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = 0.0021, 1, 5
        m = op.mat(f'silver{i}', c, rough=r, sheen=0.1, coat=0.25)
        m.node_tree.nodes['Principled BSDF'].inputs['Anisotropic'].default_value = 0.6
        cu.materials.append(m)
        curves.append(cu)
    R = np.array([0.128, 0.120, 0.132])
    crown = np.array([-0.40, 0.10])  # on the unit disc: behind the middle, a little to the left
    part_end = np.array([0.52, 0.26])
    locks = 92
    for k in range(locks):
        a0 = (k + rng.uniform(-0.35, 0.35)) / locks * math.tau
        rim = np.array([math.cos(a0), math.sin(a0)])
        front = rim[0] > 0.30 and abs(rim[1]) < 0.80
        length = rng.uniform(-0.012, 0.014)
        flick = rng.uniform(0.0, 1.0) ** 2
        # Where the lock leaves the scalp: at the crown, or along the parting when it falls forward.
        along_part = np.clip(0.5 + 0.62 * rim[0], 0, 1) * rng.uniform(0.55, 1.0) if rim[0] > -0.2 else rng.uniform(0, 0.12)
        root = crown + (part_end - crown) * along_part
        bend = (0.16 if rim[1] > 0 else -0.16) * rng.uniform(0.4, 1.3)
        tone = int(rng.choice(3, p=[0.30, 0.45, 0.25]))
        for _ in range(34):
            j_rim = a0 + rng.normal(0, 0.040)
            q1 = np.array([math.cos(j_rim), math.sin(j_rim)])
            q0 = root + rng.normal(0, 0.030, 2)
            lift = rng.uniform(0.0, 0.006)
            drop = (-0.030 if front else -0.118) + length * (0.5 if front else 1) + rng.normal(0, 0.003)
            pts, n = [], 8
            for j in range(n):
                t = j / (n - 1)
                f = min(1.0, t / 0.68)  # over the top of the head, then straight down
                q = q0 + (q1 - q0) * (f ** 0.92)
                side = np.array([-(q1 - q0)[1], (q1 - q0)[0]])
                q = q + side * bend * math.sin(math.pi * f) * 0.5
                l = np.linalg.norm(q)
                if l > 1:
                    q /= l
                    l = 1.0
                z = math.sqrt(max(0.0, 1 - l * l)) * R[2]
                w = max(0.0, t - 0.68) / 0.32
                z = z * (1 - w) + drop * w
                swell = 1 + (lift + 0.010 * math.sin(math.pi * t)) / 0.13
                # The strands of a lock close in on its middle, and its tip turns out.
                q = q + (rim - q1) * (0.75 * w)
                out = 1 + (0.02 + 0.13 * flick) * w * w
                pts.append(np.array([q[0] * R[0] * swell * out, q[1] * R[1] * swell * out, z]))
            cu = curves[tone if rng.random() < 0.7 else int(rng.choice(3, p=[0.36, 0.42, 0.22]))]
            sp = cu.splines.new('BEZIER')
            sp.bezier_points.add(n - 1)
            for j, bp in enumerate(sp.bezier_points):
                bp.co = pts[j]
                bp.handle_left_type = bp.handle_right_type = 'AUTO'
                bp.radius = 1.0 if j < n - 3 else 1.0 - 0.30 * (j - (n - 4))
    if tail:
        # Tied together at the crown, swinging out behind.
        knot = np.array([-0.118, 0.010, 0.062])
        for _ in range(420):
            q = rng.normal(0, 1, 3)
            q = q / np.linalg.norm(q) * rng.uniform(0, 1) ** 0.4
            wide = 0.030 * (1 + 0.25 * rng.normal())
            end = np.array([-0.285 + rng.normal(0, 0.016), 0.045 + 0.4 * wide * q[1], 0.010 + rng.normal(0, 0.012)])
            pts = [knot + q * 0.013, knot + np.array([-0.052, 0.012, 0.020]) + q * np.array([0.02, 1, 1]) * wide,
                   knot + np.array([-0.110, 0.030, 0.004]) + q * np.array([0.02, 1, 1]) * wide * 0.95, end]
            cu = curves[int(rng.choice(3, p=[0.36, 0.42, 0.22]))]
            sp = cu.splines.new('BEZIER')
            sp.bezier_points.add(3)
            for j, bp in enumerate(sp.bezier_points):
                bp.co = pts[j]
                bp.handle_left_type = bp.handle_right_type = 'AUTO'
                bp.radius = (1.0, 1.0, 0.9, 0.25)[j]
        op.prim_sphere('knot', tuple(knot), 0.020, M['patch'], scale=(0.6, 1.1, 1.1), seg=24)
    objs = [op.link(bpy.data.objects.new(cu.name, cu)) for cu in curves]
    # What shows between the strands is dark.
    cap = op.prim_sphere('scalp', (0, 0, 0), 1.0, op.mat('dark roots', tones[0][0], rough=0.7) if tail else M['roots'], scale=(0.121, 0.114, 0.124), seg=64)
    knots = [o for o in bpy.data.objects if o.name.startswith('knot') and o.parent is None and tail]
    return H._under(objs + [cap] + knots, Matrix.Translation(center), 'hairroot')


def head(M):
    """Chin up, so the glasses look out from under the fringe."""
    c = V((0, 0, 0))
    root = []
    new = group(lambda: bob(M, c))
    root += [o for o in new if o.name.startswith('hairroot')]

    def build():
        # Face and neck: hardly seen from above, but they close the gap under the fringe.
        op.prim_sphere('face', (0.030, 0, -0.045), 0.096, M['skin'], scale=(0.98, 0.84, 1.05), seg=48)
        # Glasses: one wrap-round visor with a dark rim, sticking out in front.
        bpy.ops.mesh.primitive_torus_add(major_radius=0.127, minor_radius=0.021, major_segments=96, minor_segments=20, location=(0.012, 0, -0.012))
        v = bpy.context.active_object
        v.name = 'visor'
        v.scale = (1.0, 0.88, 1.0)
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(v.data)
        bmesh.ops.delete(bm, geom=[q for q in bm.verts if q.co.x < 0.052], context='VERTS')
        bm.to_mesh(v.data)
        bm.free()
        op.smooth(v)
        op.assign(v, M['visor'])
        arc = [(0.012 + math.cos(a) * 0.131, math.sin(a) * 0.131 * 0.88, 0.0095) for a in np.linspace(-1.12, 1.12, 13)]
        op.tube('visorframe', arc, 0.0062, M['frame'])
        # Light sliding over the glass, and the bridge between the lenses.
        op.tube('glint1', [(0.012 + math.cos(a) * 0.144, math.sin(a) * 0.144 * 0.88, 0.0045) for a in np.linspace(0.16, 0.66, 7)], 0.0030, M['glint'])
        op.tube('glint2', [(0.012 + math.cos(a) * 0.144, math.sin(a) * 0.144 * 0.88, 0.0045) for a in np.linspace(0.78, 0.86, 3)], 0.0030, M['glint'])
        op.prim_box('visorbridge', (0.151, 0, -0.004), (0.018, 0.016, 0.022), M['frame'], bevel=0.004, sub=1)
        for s in (1, -1):
            op.tube(f'visorarm{s}', [arc[-1 if s > 0 else 0], (0.02, s * 0.122, 0.004)], 0.006, M['frame'])
            # Headset: tan cups with a dark ring and a light.
            op.prim_cyl(f'cup{s}', (-0.012, s * 0.137, -0.012), 0.050, 0.044, M['tan'], rot=(math.pi / 2, 0, 0), bevel=0.012)
            op.prim_cyl(f'cupring{s}', (-0.012, s * 0.161, -0.012), 0.034, 0.012, M['rubber'], rot=(math.pi / 2, 0, 0), bevel=0.004)
            op.prim_box(f'cupled{s}', (-0.012, s * 0.150, 0.030), (0.030, 0.010, 0.010), M['glow'], bevel=0.002, sub=0)
        band = [(-0.012, math.sin(a) * 0.150, math.cos(a) * 0.151) for a in np.linspace(-1.42, 1.42, 15)]
        H.tape('band', band, 0.030, 0.012, M['tan'], [(0, p[1], p[2]) for p in band])
        pad = band[3:-3]
        H.tape('bandpad', [(p[0], p[1] * 1.075, p[2] * 1.075) for p in pad], 0.021, 0.006, M['tan_dark'], [(0, p[1], p[2]) for p in pad])
        op.tube('mic', [(0.0, 0.158, -0.03), (0.075, 0.142, -0.055), (0.128, 0.062, -0.062)], 0.0055, M['rubber'])
        op.prim_sphere('micball', (0.131, 0.056, -0.062), 0.014, M['rubber'], seg=16)
    root += group(build)
    H._under(root, Matrix.Translation(HEAD) @ Euler((0.0, math.radians(CHIN), 0.0)).to_matrix().to_4x4() @ Matrix.Scale(0.98, 4), 'headroot')


# ------------------------------------------------------------------ legs
# One leg over a whole stride, relative to the hip: ankle x, ankle z, how far the shoe tips (toes down = +), in metres.
# While it stands (first 40%) the foot moves back at a constant speed, so it stays where it is on the floor.
STANCE, REACH = 0.40, 0.235
SWING = [(0.40, -0.235, 0.150, 0.42), (0.50, -0.345, 0.300, 1.05), (0.62, -0.235, 0.375, 1.15), (0.75, 0.035, 0.300, 0.55),
         (0.88, 0.285, 0.185, -0.10), (0.96, 0.290, 0.125, -0.16), (1.0, 0.235, 0.105, -0.05)]


def foot(p):
    p %= 1.0
    if p <= STANCE:
        t = p / STANCE
        roll = max(0.0, t - 0.68) / 0.32
        return REACH * (1 - 2 * t), 0.105 + 0.045 * roll ** 2, 0.42 * roll ** 2
    K = np.array(SWING)
    # Smooth through the keys.
    from numpy import interp
    ts = K[:, 0]
    out = []
    for c in (1, 2, 3):
        y = K[:, c]
        m = np.gradient(y, ts)
        m[0], m[-1] = (-2 * REACH / STANCE if c == 1 else 0.0), (-2 * REACH / STANCE if c == 1 else 0.0)
        i = min(len(ts) - 2, int(np.searchsorted(ts, p, side='right') - 1))
        h = ts[i + 1] - ts[i]
        t = (p - ts[i]) / h
        out.append((2 * t ** 3 - 3 * t ** 2 + 1) * y[i] + (t ** 3 - 2 * t ** 2 + t) * h * m[i] + (-2 * t ** 3 + 3 * t ** 2) * y[i + 1] + (t ** 3 - t ** 2) * h * m[i + 1])
    del interp
    return tuple(out)


THIGH, SHIN = 0.43, 0.42


def leg(M, s, hip, k, a, turn):
    """Jeans from the hip over the knee to the ankle, torn at the knee, and a white high-top turned by `turn`."""
    n = (a - hip).normalized()
    fwd = k - hip.lerp(a, max(0.0, min(1.0, (k - hip).dot(n) / (a - hip).length)))
    fwd = fwd.normalized() if fwd.length > 0.01 else V((1, 0, 0))
    rows = [(*(hip + V((0, -s * 0.012, 0.07))), 0.100, 0.110), (*hip.lerp(k, 0.25), 0.098, 0.104), (*hip.lerp(k, 0.65), 0.083, 0.087),
            (*k, 0.069, 0.074), (*k.lerp(a, 0.35), 0.067, 0.074), (*k.lerp(a, 0.75), 0.057, 0.061), (*a, 0.059, 0.063)]
    t = H.Sleeve(rows, front=(fwd.x + 0.05, 0.1 * s, 0.35), folds=0.0066, seed=20 + s, nu=260, na=140)
    t.mesh(f'leg{s}', M['denim'])
    for u, deg, size in ((0.505, 0, 0.040), (0.33, 14 * s, 0.026)) if s > 0 else ((0.49, 4, 0.034),):
        q = t.at(u, math.radians(deg), -0.004)
        up = (q - V(t.C[int(u * 259)])).normalized()
        down = V(t.C[min(259, int(u * 259) + 4)] - t.C[int(u * 259) - 4]).normalized()
        side = up.cross(down).normalized()
        R = Matrix((side.cross(up), side, up)).transposed()
        e = op.prim_sphere(f'hole{s}{u}', (0, 0, 0), size, M['skin'], scale=(0.70, 1.0, 0.30), seg=24)
        e.matrix_world = Matrix.Translation(q) @ R.to_4x4()
        for j in range(3):
            x = (j - 1) * size * 0.40
            pts = [V((x, -size, size * 0.10)), V((x + size * 0.08, 0, size * 0.36)), V((x, size, size * 0.10))]
            op.tube(f'thread{s}{u}{j}', [q + R @ w for w in pts], 0.0017, M['thread'])
    for o in op.build_sneaker(s, a + turn @ V((0, 0, -0.105)), turn):
        if o.name.startswith('velcro'):  # sticks out like a pair of wings once the shoe tips
            bpy.data.objects.remove(o, do_unlink=True)


def legs(M, p):
    """Both legs at phase p of a stride (0..1), or standing (None). The hips are at x = 0 here: legs turn on their own."""
    for s in (1, -1):
        hip = V((0.0, s * 0.092, 0.86))
        if p is None:
            ax, az, tip = (0.120, 0.105, 0.0) if s > 0 else (-0.135, 0.125, 0.16)
            wide = 0.150
        else:
            ax, az, tip = foot(p + (0 if s > 0 else 0.5))
            wide = 0.105
        a = V((ax, s * wide, az))
        n = (a - hip).normalized()
        l = min((a - hip).length, THIGH + SHIN - 0.002)
        a = hip + n * l
        # The knee bends forward.
        c = (THIGH ** 2 + l ** 2 - SHIN ** 2) / (2 * l)
        fwd = V((1, 0.12 * s, 0))
        fwd = (fwd - n * fwd.dot(n)).normalized()
        k = hip + n * c + fwd * math.sqrt(max(0.0, THIGH ** 2 - c * c))
        leg(M, s, hip, k, a, Matrix.Rotation((0.10 if p is None else 0.04) * s, 3, 'Z') @ Matrix.Rotation(tip, 3, 'Y'))
    # The seat of the jeans, under the jacket.
    op.prim_sphere('seat', (-0.01, 0, 0.90), 0.15, M['denim'], scale=(0.86, 1.12, 0.7), seg=48)


# ------------------------------------------------------------------ the others
def face(M):
    """The head of the title picture: this one has a face, for when it is seen."""
    before = set(bpy.data.objects)
    _, pz = op.build_character(phase=0.0, walking=False, rifle=False)
    keep = []
    for o in [o for o in bpy.data.objects if o not in before]:
        if o.name.startswith(H.HEAD) and not o.name.startswith(('strands', 'lock', 'eyelet')):
            keep.append(o)
        else:
            bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.objects['hair'].data.materials[0] = M['roots']
    hz = pz + 0.72
    keep += H.hair(hz)
    look = Matrix.Translation(HEAD) @ Euler((0, math.radians(CHIN), math.radians(8))).to_matrix().to_4x4() @ Matrix.Scale(1.0, 4) @ Matrix.Translation((0, 0, -hz))
    H._under(keep, look, 'headroot')


def down(M):
    sit()

    def build():
        torso(M)
        for s in (1, -1):
            upper(M, s)
            fore(M, s)
            hand(M, s)
        face(M)
        leg(M, 1, V((0.10, 0.092, 0.14)), V((0.395, 0.185, 0.42)), V((0.445, 0.205, 0.105)), Matrix.Rotation(0.15, 3, 'Z'))
        leg(M, -1, V((0.10, -0.092, 0.14)), V((0.42, -0.215, 0.27)), V((0.665, -0.275, 0.085)), Matrix.Rotation(-0.35, 3, 'Z') @ Matrix.Rotation(-0.85, 3, 'Y'))
        op.prim_sphere('seat', (0.09, 0, 0.13), 0.15, M['denim'], scale=(1.0, 1.12, 0.8), seg=48)
    # The middle of the whole figure on the spot where they went down.
    H._under(group(build), Matrix.Translation((-0.11, 0, 0)), 'sitting')


def civtorso(M):
    """The survivor: the same jacket, but with a school backpack instead of a harness."""
    run()
    on, tape, piece, up, turn = jacket(M)
    for s in (1, -1):
        tape(f'strap{s}', [(0.66, 180 - s * 28), (0.74, 180 - s * 46), (0.775, 180 - s * 82), (0.755, 180 - s * 112), (0.66, 180 - s * 142), (0.5, 180 - s * 146)], 0.044, 'canvas')

    def pack():
        op.prim_box('pack', (0, 0, 0), (0.150, 0.290, 0.400), M['canvas'], bevel=0.055, sub=2)
        op.prim_box('packtop', (0.004, 0, 0.165), (0.140, 0.262, 0.085), M['canvas'], bevel=0.035, sub=2)
        op.prim_box('packpocket', (-0.082, 0, -0.050), (0.070, 0.215, 0.210), M['canvas2'], bevel=0.026, sub=2)
        op.tube('packzip', [(0.052, -0.118, 0.196), (-0.040, -0.112, 0.205), (-0.066, 0, 0.206), (-0.040, 0.112, 0.205), (0.052, 0.118, 0.196)], 0.0048, M['brass'])
        op.tube('packhandle', [(0.055, -0.036, 0.200), (0.062, -0.020, 0.236), (0.062, 0.020, 0.236), (0.055, 0.036, 0.200)], 0.0080, M['canvas2'])
        # A rolled blanket strapped on top, a bottle in the side pocket, a bear hanging from the zip.
        op.prim_cyl('mat', (-0.072, 0, 0.215), 0.052, 0.330, M['wool'], rot=(math.pi / 2, 0, 0), bevel=0.014)
        for y in (-0.095, 0.095):
            op.prim_cyl(f'matstrap{y}', (-0.072, y, 0.215), 0.0555, 0.020, M['canvas2'], rot=(math.pi / 2, 0, 0), bevel=0.004)
        op.prim_cyl('bottle', (0.0, -0.172, 0.02), 0.034, 0.200, M['bottle'], bevel=0.010)
        op.prim_cyl('cap', (0.0, -0.172, 0.135), 0.020, 0.032, M['thread'], bevel=0.004)
    p, n = on(0.52, 180, 0.075)
    H._under(group(pack), Matrix.Translation(p + up * 0.035) @ turn, 'packroot')


def civhead(M):
    run()

    def build():
        bob(M, V((0, 0, 0)), tones=[((0.040, 0.020, 0.010), 0.45), ((0.115, 0.055, 0.024), 0.38), ((0.255, 0.130, 0.052), 0.32)], tail=True, seed=5)
        op.prim_sphere('face', (0.034, 0, -0.045), 0.096, M['skin'], scale=(1.0, 0.86, 1.05), seg=48)
        for s in (1, -1):
            op.prim_sphere(f'ear{s}', (-0.004, s * 0.116, -0.022), 0.024, M['skin'], scale=(0.9, 0.5, 1.2), seg=24)
        nose = [(0.120, 0, -0.030), (0.140, 0, -0.052), (0.128, 0, -0.062)]
        op.skin_obj('nose', nose, [(0, 1), (1, 2)], [(0.009, 0.009), (0.012, 0.012), (0.009, 0.009)], M['skin'])
    H._under(group(build), Matrix.Translation(HEAD) @ Euler((0.0, math.radians(CHIN), 0.0)).to_matrix().to_4x4() @ Matrix.Scale(0.95, 4), 'headroot')


def civfore(M):
    """A forearm with a bare fist, the right one. The left one is the same mirrored."""
    run()
    fore(M, -1)
    glove, knuckle, tab = M['glove'], M['knuckle'], M['nylon']
    M['glove'], M['knuckle'], M['nylon'] = M['skin'], M['skin'], M['elastic']
    hand(M, -1, bare=True)
    M['glove'], M['knuckle'], M['nylon'] = glove, knuckle, tab


def civdown(M):
    """The survivor where they fell: on their front, one knee pulled up, the backpack still on."""
    global SPAN
    SPAN = LYING
    body = group(lambda: (civtorso(M), civhead(M)))
    fall = Matrix.Translation((-0.02, 0, 0.17)) @ Matrix.Rotation(math.radians(83), 4, 'Y') @ Matrix.Translation(-PELVIS)
    H._under(body, fall, 'fallen')
    SHOULDER.update({k: fall @ SHOULDER[k] for k in (1, -1)})
    ELBOW.update({1: V((0.640, 0.350, 0.085)), -1: V((0.520, -0.395, 0.080))})
    HAND.update({1: V((0.835, 0.205, 0.050)), -1: V((0.735, -0.295, 0.050))})
    skin = {'glove': M['skin'], 'knuckle': M['skin'], 'nylon': M['elastic']}
    for s in (1, -1):
        upper(M, s)
        fore(M, s)
        hand({**M, **skin}, s, bare=True)
    leg(M, 1, V((-0.02, 0.092, 0.16)), V((-0.400, 0.190, 0.095)), V((-0.765, 0.165, 0.120)), Matrix.Rotation(math.radians(-8), 3, 'Z') @ Matrix.Rotation(math.radians(128), 3, 'Y'))
    leg(M, -1, V((-0.02, -0.092, 0.16)), V((-0.200, -0.440, 0.090)), V((-0.570, -0.310, 0.115)), Matrix.Rotation(math.radians(-22), 3, 'Z') @ Matrix.Rotation(math.radians(124), 3, 'Y'))
    op.prim_sphere('seat', (-0.02, 0, 0.15), 0.15, M['denim'], scale=(1.0, 1.12, 0.8), seg=48)


def mag(M):
    """A fresh magazine, on its way from the chest to the gun: rounds to the right."""
    def build():
        for i in range(5):
            a = (i - 2) * 0.10
            op.prim_box(f'mag{i}', (0, 0, 0), (0.030, 0.052, 0.030), M['steel'], bevel=0.005, sub=0).matrix_world = \
                Matrix.Translation((i * 0.027 - 0.055, 0.010 * (i - 2) ** 2 * 0.25, 0)) @ Matrix.Rotation(a * 0.5, 4, 'Z')
        op.prim_box('magfoot', (-0.074, 0.010, 0), (0.016, 0.062, 0.036), M['rubber'], bevel=0.004, sub=0)
        op.prim_box('magstripe', (-0.004, 0.0, 0.0165), (0.052, 0.012, 0.003), M['patch'], bevel=0.001, sub=0)
        for k in (-1, 1):
            op.prim_cyl(f'round{k}', (0.066, k * 0.011 + 0.008, 0.004), 0.0095, 0.046, M['brass'], rot=(0, math.pi / 2, 0), bevel=0.002)
    H._under(group(build), Matrix.Translation((0, 0, 1.3)) @ Matrix.Scale(1.25, 4), 'magroot')


# ------------------------------------------------------------------ pictures
PARTS = {'torso': torso, 'upperL': lambda M: upper(M, 1), 'upperR': lambda M: upper(M, -1), 'foreL': lambda M: fore(M, 1), 'foreR': lambda M: fore(M, -1),
         'handL': lambda M: hand(M, 1), 'handR': lambda M: hand(M, -1), 'head': head}


# These need a body in another pose, so each gets a scene of its own.
ALONE = {'down': down, 'civdown': civdown, 'civtorso': civtorso, 'civhead': civhead, 'civfore': civfore, 'mag': mag}


def lights():
    S.world((0.42, 0.47, 0.56), 0.42)
    S.light('SUN', 'sun', (-1.4, 1.9, 6), (0, 0, 0), 3.6, size=math.radians(9), color=(1.0, 0.95, 0.88))
    S.light('AREA', 'side', (-2.4, 2.4, 3.0), (0, 0, 1.2), 62, size=1.2, color=(1.0, 0.90, 0.78))
    S.light('AREA', 'cool', (2.0, -2.2, 3.4), (0, 0, 1.2), 46, size=1.4, color=(0.62, 0.80, 1.0))
    S.light('AREA', 'top', (0.3, 0, 5.2), (0, 0, 1), 62, size=1.8, color=(0.92, 0.96, 1.0))


def shot(path, px=PX, samples=SMP):
    sc = S.cycles(round(SPAN * px), round(SPAN * px), samples)
    if os.environ.get('THREADS'):
        sc.render.threads_mode, sc.render.threads = 'FIXED', int(os.environ['THREADS'])
    sc.view_settings.look = 'AgX - High Contrast'
    if not sc.camera:
        S.camera((0, 0, 8), (0, 0, 0), ortho=SPAN * U)
        sc.camera.rotation_euler = (0, 0, 0)
    S.render(path)


def rifle():
    """The gun the way the game lays it into the hands, for judging the pose."""
    import kit
    import models
    kit._mats.clear()
    new = group(models.GUNS['rifle'])
    for m in kit._mats.values():
        for n in m.node_tree.nodes:  # sizes in the gun kit are centimetres
            if n.type == 'BEVEL':
                n.inputs['Radius'].default_value *= 0.01
            if n.type == 'AMBIENT_OCCLUSION':
                n.inputs['Distance'].default_value *= 0.01
    H._under(new, Matrix.Translation((0.165 + 0.16, 0, 1.30)) @ Matrix.Scale(0.0088, 4), 'gun')


def show(objs):
    """Only these end up in the picture. Everything else still throws its shadow on them."""
    keep = {o.name for o in objs}
    for o in bpy.context.scene.objects:
        o.visible_camera = o.name in keep


def see_through(objs):
    """The other parts of the body let most of the light through while this one is photographed: soft shade under them,
    no black holes where they cut into each other. Returns how to undo it."""
    g = bpy.data.materials.get('ghost')
    if not g:
        g = bpy.data.materials.new('ghost')
        g.use_nodes = True
        t = g.node_tree
        clear, mix, out = t.nodes.new('ShaderNodeBsdfTransparent'), t.nodes.new('ShaderNodeMixShader'), t.nodes['Material Output']
        mix.inputs[0].default_value = 0.72
        t.links.new(t.nodes['Principled BSDF'].outputs[0], mix.inputs[1])
        t.links.new(clear.outputs[0], mix.inputs[2])
        t.links.new(mix.outputs[0], out.inputs[0])
        t.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.05, 0.05, 0.055, 1)
    keep = {o.name for o in objs}
    was = [(o, o.data.materials[0]) for o in bpy.context.scene.objects if o.type in ('MESH', 'CURVE') and o.data.materials and o.name not in keep]
    for o, _ in was:
        o.data.materials[0] = g

    def undo():
        for o, m in was:
            o.data.materials[0] = m
    return undo


def recolor(pick):
    """Paints every object white or black by its first material, and returns how to undo that."""
    on = bpy.data.materials.get('mask on') or op.mat('mask on', (0, 0, 0), emit=(1, 1, 1), emit_str=1)
    off = bpy.data.materials.get('mask off') or op.mat('mask off', (0, 0, 0))
    was = []
    for o in bpy.context.scene.objects:
        if o.type in ('MESH', 'CURVE') and o.data.materials:
            was.append((o, o.data.materials[0]))
            o.data.materials[0] = on if o.data.materials[0].name.startswith(pick) else off

    def undo():
        for o, m in was:
            o.data.materials[0] = m
    return undo


def passes(name, objs):
    """One part: its picture, a mask of what takes a color (jacket or hair), and how a shot at the muzzle lights it."""
    sc = bpy.context.scene
    show(objs)
    solid = see_through(objs)
    shot(os.path.join(OUT, name + '.png'))
    if name.startswith('leg'):
        return
    solid()
    world = sc.world.node_tree.nodes['Background'].inputs['Strength']
    lamps = [o for o in sc.objects if o.type == 'LIGHT']
    sky = world.default_value
    world.default_value = 0
    for o in lamps:
        o.hide_render = True
    # The mask.
    undo = recolor('silver' if 'head' in name else 'puffer')
    look = sc.view_settings.look
    sc.cycles.samples, sc.cycles.use_denoising = 12, False
    sc.view_settings.look, sc.view_settings.view_transform = 'None', 'Standard'
    S.render(os.path.join(OUT, name + '_mask.png'))
    undo()
    # The light of a shot, alone.
    flash = S.light('AREA', 'flash', (46 * U, 0, 1.40), (0, 0, 1.30), 26, size=0.10, color=(1.0, 0.74, 0.42))
    glow = []
    for m in bpy.data.materials:
        if m.name in ('visor', 'glow') or m.name.startswith('teal'):
            e = m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
            glow.append((e, e.default_value))
            e.default_value = 0
    sc.cycles.samples, sc.cycles.use_denoising = SMP // 2, True
    S.render(os.path.join(OUT, name + '_lit.png'))
    for e, v in glow:
        e.default_value = v
    bpy.data.objects.remove(flash, do_unlink=True)
    sc.view_settings.view_transform, sc.view_settings.look = 'AgX', look
    world.default_value = sky
    for o in lamps:
        o.hide_render = False


def flat(v):
    """A place in the pose as the game counts: units, y down."""
    return [round(v.x / U, 2), round(-v.y / U, 2)]


def arm(s):
    """An arm for the game: its joints from above, and how long it really is, so the game can bend it to any place."""
    sh, el, ha = SHOULDER[s], ELBOW[s], HAND[s]
    return {'shoulder': flat(sh), 'elbow': flat(el), 'wrist': flat(wrist_of(s)), 'hand': flat(ha),
            'reach': [round((el - sh).length / U, 2), round((ha - el).length / U, 2), round((sh.z - ha.z) / U, 2)]}


def note(name):
    """Writes down where the joints of the current pose are."""
    with open(os.path.join(OUT, name + '.json'), 'w') as f:
        json.dump({'L': arm(1), 'R': arm(-1), 'hip': flat(PELVIS), 'neck': flat(NECK), 'span': SPAN}, f)


def main():
    global SPAN
    os.makedirs(OUT, exist_ok=True)
    if WANT[:1] == ['look']:
        S.reset()
        M = materials()
        for fn in PARTS.values():
            fn(M)
        ph = float(WANT[1]) if len(WANT) > 1 else None
        new = group(lambda: legs(M, ph))
        H._under(new, Matrix.Translation((PELVIS.x, 0, 0)), 'legs')
        if os.environ.get('GUN', '1') == '1':
            rifle()
        lights()
        shot(os.path.join(OUT, os.environ.get('NAME', 'look') + '.png'))
        return
    if WANT[:1] == ['joints']:
        note('joints')
        run()
        for n in ('civtorso', 'civhead', 'civfore', 'mag'):
            note(n)
        sit()
        note('down')
        SPAN = LYING
        note('civdown')
        return
    # The two on the floor go last, each in a process of its own: they bend the pose and the canvas for good.
    want = WANT or [*PARTS, *(f'leg{i}' for i in range(STEPS)), 'stand', *(n for n in ALONE if 'down' not in n)]
    body = [n for n in want if n in PARTS]
    if body:
        S.reset()
        M = materials()
        made = {n: group(lambda fn=fn: fn(M)) for n, fn in PARTS.items()}
        lights()
        for n in body:
            passes(n, made[n])
            print('rendered', n, flush=True)
        note('joints')
    for n in want:
        if n in PARTS:
            continue
        S.reset()
        M = materials()
        if n in ALONE:
            made = group(lambda: ALONE[n](M))
            lights()
            passes(n, made)
            note(n)
            print('rendered', n, flush=True)
            continue
        p = None if n == 'stand' else int(n[3:]) / (STEPS * 2)
        made = group(lambda: legs(M, p))
        # The body above keeps the light off the hips.
        op.prim_sphere('shade', (0.02, 0, 1.24), 0.2, M['puffer'], scale=(0.85, 1.0, 1.4), seg=32)
        lights()
        passes('leg' + ('stand' if p is None else n[3:]), made)
        print('rendered', n, flush=True)


main()
