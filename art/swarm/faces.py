"""The heads of the swarm, for pictures that look them in the face (portraits.py, ../keyart/scene.py).

The game only ever sees these creatures from above, so drones.py and bosses.py stop at a helmet with eyes
on top. From the front they need more: a mouth full of teeth, brows, lids. wear() swaps the heads; after
that the builders of drones.py and bosses.py make creatures with faces.

    faces.wear()
    faces.SET.update(turn=-0.2)            # before building: how the next one looks
    m = drones.BUGS['tank'][0](0, False, True)
    faces.finish('tank', m)                # mouths for the soft ones
    faces.aim(camera)                      # the eyes find you
"""
import math
import random
import re

import bpy  # first: it brings bmesh along
import numpy as np
from mathutils import Matrix, Vector

import bosses as B
import chitin as C
import drones as D
import stage as S
from chitin import bell, fbm, smooth
from drones import lerp, v

# turn = how far the head turns (radians), lid = how far the eyes are open, slant = which way the lids lean
# (minus = down to the nose: angry), brow = how thick the brows are,
# eyes = None, 'none' or their place (x, y, z, radius).
PLAIN = dict(turn=0.0, lid=0.12, slant=-0.5, brow=1.0, eyes=None)
SET = dict(PLAIN)
# Shapes that are flat because the game only sees them from above.
ROUND = {'jelly': dict(rad=(0.94, 0.90, 0.80), flat=0.95, steep=84), 'collar': dict(rad=(0.72, 0.66, 0.34), flat=1.0, steep=78)}
SOFT = ('blob', 'psyker', 'sludger', 'sludge', 'mimic')  # no skull: their mouths come from finish()


EYES = []


def stare(name, at, r, look, m, lid=None, side=None):
    """Takes the place of chitin.eye: the same eye in the same place, but with a heavy lid, and it will look into
    the camera (aim)."""
    if SET['eyes'] == 'none':
        return
    if SET['eyes']:
        x, y, z, r = SET['eyes']
        at = (x, math.copysign(y, at[1]), z)
    c = Vector(at)
    side = side if side is not None else 0 if abs(c.y) < 0.03 else math.copysign(1, c.y)
    ball = C.ball(name, c, 1.0, m, nu=64, nv=48)
    # The lid: the upper part of a slightly bigger ball, tipped over the eye and down toward the nose.
    skin = next(C.MATS[k] for k in ('jelly', 'slime', 'crate', 'limb') if k in C.MATS)
    cap = C.shell(name + 'lid', c, (1.14, 1.14, 1.14), skin, steep=90, lip=0.16, nu=60, nv=26,
                  relief=lambda p, rho, ang: (fbm(p, 2.4, 3) * 0.10, {'tone': 0.5 * smooth(rho, 0.8, 1.0)}))
    ball.scale = cap.scale = (r, r, r)
    EYES.append((name, r, side))
    return ball


def aim(cam):
    """Every eye looks at this place."""
    bpy.context.view_layer.update()
    for name, r, side in EYES:
        for o in bpy.data.objects:
            if o.name.split('.')[0] not in (name, name + 'lid'):
                continue
            c = o.matrix_world.translation.copy()
            d = (cam - c).normalized()
            if o.name.startswith(name + 'lid'):
                high = (Vector((0, 0, 1)) - d * d.z).normalized()
                s = side if '.' not in o.name else -side
                turn = (high - d * SET['lid'] + Vector((0, s * SET['slant'], 0))).normalized().to_track_quat('Z', 'X')
            else:
                turn = d.to_track_quat('X', 'Z')
            o.matrix_world = Matrix.LocRotScale(c, turn, (r, r, r))


def swing(objs, at, yaw=0.0, pitch=0.0, roll=0.0, size=1.0):
    """Turns some pieces around a joint, in degrees. Minus pitch = up, minus yaw = to its right."""
    bpy.context.view_layer.update()
    joint = S.link(bpy.data.objects.new('joint', None))
    joint.location = at
    bpy.context.view_layer.update()
    for o in objs:
        w = o.matrix_world.copy()
        o.parent = joint
        o.matrix_parent_inverse = Matrix.Identity(4)
        o.matrix_basis = joint.matrix_world.inverted() @ w
    joint.rotation_euler = [math.radians(q) for q in (roll, pitch, yaw)]
    joint.scale = (size,) * 3


def grin(c, w, h, m, pitch=0.0, teeth=9, gum=('#7c2a2c', '#2a0a0e', '#c56a60'), n2=8, seed=1):
    """A mouth in a body that has no skull: a dark gash at c, w and h are half its width and height."""
    rnd = random.Random(seed)
    g = C.flesh('gum', *gum, rough=0.22, wet=1.0, scale=0.5)
    maw = C.flesh('maw', '#3a0a0e', '#0a0203', '#6e1c1e', rough=0.25, wet=1.0, sss=0.0)
    tooth = C.horn('tooth', '#6a4a30', '#e2cfa6', '#fffaf0', scale=0.35, wet=0.9, rough=0.2)
    bow = 0.55  # how far the corners of the mouth go back

    def lip(a, k=1.0):
        y = math.sin(a) * w * k
        return v(-bow * w * (y / w) ** 2, y, math.cos(a) * h * k + 0.22 * h * (abs(y) / w) ** 2)
    with D.hang((0, 0, 0), move=c, pitch=pitch):
        C.ball('gash', (-0.30 * w, 0, 0.10 * h), (0.34 * w, w * 0.94, h * 1.02), maw, lambda p: fbm(p / w, 5, 3) * 0.05 * w, nu=60, nv=40)
        ring = [lip(a) + v(0.10 * w, 0, 0) for a in np.linspace(0, math.tau, 33)]
        C.tube('lips', ring, [h * 0.24] * 33, g, lambda p, u, a: fbm(p / w, 7, 3) * 0.04 * w, nu=20, nv=150, depth=0.01)
        for up in (1, -1):
            k = teeth if up > 0 else n2
            for i in range(k):
                y = lerp(-0.86, 0.86, i / (k - 1)) + rnd.uniform(-0.02, 0.02)
                b = lip(math.asin(y) if up > 0 else math.pi - math.asin(y), 0.98) + v(0.16 * w, 0, 0)
                fang = i in ((2, k - 3) if up > 0 else (1, k - 2))
                ln = h * (1.25 if fang else rnd.uniform(0.62, 0.95)) * (1 - 0.45 * y * y)
                D.thorn(f'gt{up}{i}', b, b + v(0.05 * w, 0, -up * ln), h * (0.26 if fang else 0.19), tooth, bend=(0.03 * w, 0, 0))


def face(m, x, z, r, **kw):
    """The head turns to you."""
    with D.hang((x - r, 0, z), turn=SET['turn']):
        skull(m, x, z, r, **kw)


def fangs(m, x, z, r, **kw):
    """The pincers turn with it. The soft ones have a mouth instead (MORE)."""
    if SET['soft']:
        return
    with D.hang((x - r, 0, z), turn=SET['turn']):
        JAWS(m, x, z - r * 0.12, r, **kw)


def skull(m, x, z, r, eyes=2, eye=0.33, horns=1, hornlen=1.0, crest=1.0, long=1.0, mat=None, wide=1.0, out=0.62, up=0.32):
    """The head for a close look: the helmet of the game, under it an open mouth full of teeth."""
    rnd = random.Random(int(x * 1000) + int(r * 5000))
    shell = mat or m.shell
    gum = C.flesh('gum', '#7c2a2c', '#2a0a0e', '#c56a60', rough=0.22, wet=1.0, scale=0.5)
    maw = C.flesh('maw', '#3a0a0e', '#0a0203', '#6e1c1e', rough=0.25, wet=1.0, sss=0.0)
    tooth = C.horn('tooth', '#6a4a30', '#e2cfa6', '#fffaf0', scale=0.35, wet=0.9, rough=0.2)
    drool = C.slime('drool', '#cfe0d8', '#8fa8a0', '#ffffff', power=0.05, clear=0.8)

    def rim(a, k=1.0, dz=0.0):
        """A point on the lip, a = angle off the nose."""
        return v(x + math.cos(a) * r * 1.02 * long * k, math.sin(a) * r * 0.88 * wide * k, z + dz * r)

    # Upper half: the helmet, tipped back a little.
    with D.hang((x - r * 0.7, 0, z), pitch=-0.16):
        def helm(p, rho, ang):
            q = p / r
            ay = np.abs(q[..., 1])
            line = ay - (0.30 + 0.32 * smooth(q[..., 0], 0.9, -0.6))
            h = 0.20 * crest * bell(ay, 0.17) * smooth(q[..., 0], -1.0, -0.4) - 0.12 * bell(line - 0.27, 0.10) - 0.08 * bell(line + 0.2, 0.07)
            saw = (np.hypot(q[..., 0] - 0.8, q[..., 1]) * 4.2 + 0.5 * fbm(q, 2.2, 2)) % 1.0
            h = h + 0.05 * saw * smooth(q[..., 0], 0.6, 0.1)
            # Wrinkles over the snout: it snarls.
            h = h + 0.05 * np.sin(q[..., 0] * 26 + ay * 7) * smooth(q[..., 0], 0.45, 0.75) * smooth(rho, 1.0, 0.8)
            return (h + fbm(q, 4, 4) * 0.09) * r, {'tone': 0.5 * bell(ay, 0.2) - 0.6 * smooth(rho, 0.72, 1.0)}
        C.shell('helm', (x - r * 0.10, 0, z + r * 0.06), (r * 1.08 * long, r * 0.94 * wide, r * 0.66), shell, helm,
                outline=lambda a: 1 + 0.10 * np.cos(a) - 0.08 * np.cos(a * 4), steep=80, lip=r * 0.12, nu=200, nv=90, depth=r * 0.05, soft=(1.0, 3.5))
        arc = [rim(a, 0.97, -0.04) for a in np.linspace(-1.75, 1.75, 11)]
        C.tube('gumup', arc, [r * 0.13] * 11, gum, lambda p, u, a: fbm(p / r, 5, 3) * 0.05 * r, nu=20, nv=80, depth=r * 0.03)
        n = 13
        for i in range(n):
            a = lerp(-1.35, 1.35, i / (n - 1)) + rnd.uniform(-0.03, 0.03)
            fang = i in (4, 8)
            ln = r * ((0.62 if fang else rnd.uniform(0.24, 0.40)) * (1 - 0.35 * (abs(a) / 1.35) ** 2))
            b = rim(a, 0.98, -0.08)
            D.thorn(f'topt{i}', b, b + v(math.cos(a) * r * 0.10, math.sin(a) * r * 0.05, -ln), r * (0.115 if fang else 0.075), tooth, bend=(math.cos(a) * r * 0.05, math.sin(a) * r * 0.05, 0))
        for i in range(eyes // 2):
            for s in (-1, 1):
                a = s * out * (1 - i * 0.30)
                e = r * eye * (1.24 if eyes == 2 else 0.95) * (1 - i * 0.30)
                at = v(x + math.cos(a) * r * (0.80 * long - i * 0.34), math.sin(a) * r * (0.92 + i * 0.05) * wide, z + r * (up + 0.05 + i * 0.30))
                C.eye(f'eye{i}{s}', at, e, (1, 0, 0), m.eye, m.dark, s)
                # The brow: a ridge that comes down to the nose.
                p0 = v(x + r * 1.02 * long, s * r * 0.13, z + r * 0.34)
                p1 = at + v(e * 0.45, -s * e * 0.10, e * 1.05)
                p2 = at + v(-e * 0.65, s * e * 1.05, e * 1.25)
                p3 = at + v(-e * 2.1, s * e * 1.25, e * 1.0)
                if i == 0:
                    C.limb(f'brow{s}', [p0, p1, p2, p3], [r * q * SET['brow'] for q in (0.07, 0.15, 0.15, 0.05)], shell, crest=0.6, nubs=5, seed=3 + s, nu=36, nv=70)
        if eyes % 2:
            C.eye('eyeC', v(x + r * 0.62 * long, 0, z + r * 0.66), r * eye * 1.0, (1, 0, 0), m.eye, m.dark, 0)
        for i in range(horns):
            for s in (-1, 1):
                b = v(x - r * (0.28 + i * 0.30), s * r * (0.62 - i * 0.2) * wide, z + r * 0.42)
                C.spike(f'hn{i}{s}', b, b + v(-r * (0.85 + i * 0.1), s * r * (0.52 - i * 0.25), r * 0.42) * hornlen, r * (0.20 - i * 0.03), m.horn, bend=(r * 0.05, s * r * 0.12, r * 0.10), rings=6)
    C.ball('maw', (x + r * 0.05, 0, z - r * 0.22), (r * 0.86 * long, r * 0.76 * wide, r * 0.42), maw, lambda p: fbm(p / r, 4, 3) * 0.10 * r, nu=48, nv=32, depth=r * 0.05)
    C.tube('tongue', [(x + r * 0.1, 0, z - r * 0.36), (x + r * 0.6 * long, 0, z - r * 0.38), (x + r * 1.02 * long, r * 0.05, z - r * 0.30), (x + r * 1.20 * long, r * 0.10, z - r * 0.44)], [r * 0.24, r * 0.21, r * 0.13, r * 0.03], gum, None, nu=24, nv=60, squash=0.5)
    # Lower half: a jaw that hangs open.
    with D.hang((x - r * 0.6, 0, z - r * 0.35), pitch=0.30):
        C.ball('jaw', (x + r * 0.02, 0, z - r * 0.44), (r * 1.02 * long, r * 0.84 * wide, r * 0.30), m.limb,
               lambda p: (fbm(p / r, 3, 4) * 0.14 * r + 0.05 * r * np.sin(p[..., 0] / r * 9), {'tone': -0.2}), nu=90, nv=60, depth=r * 0.05)
        arc = [rim(a, 0.90, -0.36) for a in np.linspace(-1.6, 1.6, 11)]
        C.tube('gumlow', arc, [r * 0.11] * 11, gum, lambda p, u, a: fbm(p / r, 5, 3) * 0.05 * r, nu=20, nv=80, depth=r * 0.03)
        n = 11
        for i in range(n):
            a = lerp(-1.2, 1.2, i / (n - 1)) + rnd.uniform(-0.04, 0.04)
            fang = i in (2, 8)
            ln = r * (0.50 if fang else rnd.uniform(0.20, 0.34)) * (1 - 0.3 * (abs(a) / 1.2) ** 2)
            b = rim(a, 0.90, -0.34)
            D.thorn(f'lowt{i}', b, b + v(math.cos(a) * r * 0.10, math.sin(a) * r * 0.06, ln), r * (0.10 if fang else 0.07), tooth, bend=(math.cos(a) * r * 0.04, math.sin(a) * r * 0.04, 0))
    # Threads of spit between the teeth.
    for i, a in enumerate((-0.52, -0.12, 0.40)):
        p, q = rim(a, 1.02, -0.18 - 0.10 * i), rim(a + 0.05, 0.98, -0.80)
        C.tube(f'spit{i}', [p, lerp(p, q, 0.5) + v(0, 0, 0), q], [r * 0.034, r * 0.012, r * 0.030], drool, None, nu=10, nv=30)


# What some of them need on top: a mouth where the game shows none, eyes in another place.
def _blob(m):
    grin((0.96, 0, 0.30), 0.50, 0.19, m, pitch=-0.10, teeth=11, n2=9, gum=('#0f5a4c', '#022019', '#7ae0c0'))


def _psyker(m):
    grin((0.76, 0, 0.42), 0.40, 0.13, m, teeth=10, gum=('#7a2a8a', '#1c0426', '#e08aff'))


def _slug(m):
    grin((1.14, 0, 0.27), 0.25, 0.105, m, teeth=8, n2=7, gum=('#4a6a14', '#18240a', '#c8e86a'))


def _king(m):
    grin((1.0, 0, 0.26), 0.24, 0.105, m, teeth=9, n2=8, gum=('#4a6a14', '#18240a', '#c8e86a'))


def _crate(m):
    SET['eyes'] = None
    for s in (-1, 1):
        stare(f'peek{s}', (0.02, s * 0.27, 0.86), 0.17, None, m.eye)


def _moth(m):
    # Wings up: you see the owl on them.
    for s in (-1, 1):
        swing([o for o in bpy.data.objects if o.name in (f'hw{s}', f'fw{s}')], (0.0, s * 0.10, 0.78), 0, -64, s * 38, 0.80)


MORE = {'wraith': _moth, 'blob': _blob, 'psyker': _psyker, 'sludger': _slug, 'sludge': _king, 'mimic': _crate}


def wear():
    """From now on drones.py and bosses.py build creatures with faces."""
    global JAWS, SHELL
    if C.eye is stare:
        return
    JAWS, SHELL = D.jaws, C.shell
    C.eye = stare
    D.head, D.jaws = face, fangs
    B.skull = lambda m, x, z, r, eyes=2, eye_size=None, horns=2, crest=1.0, brow=1.0, mat=None, long=1.0: \
        face(m, x, z, r, eyes=eyes, eye=(eye_size or r * 0.30) / r, horns=horns, crest=crest, long=long, mat=mat)

    def shell(name, loc, rad, m, *more, **kw):
        own = dict(ROUND.get(name, {}))
        return SHELL(name, loc, own.pop('rad', rad), m, *more, **{**kw, **own})
    C.shell = shell


def ready(kind, **own):
    """Before a creature is built."""
    EYES.clear()
    SET.clear()
    SET.update({**PLAIN, 'soft': kind in SOFT, **own})


def finish(kind, m=None):
    """After a creature is built: what the soft ones need on top."""
    if kind in MORE:
        MORE[kind](m)
