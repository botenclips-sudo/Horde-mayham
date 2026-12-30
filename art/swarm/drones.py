"""The normal enemies, sculpted with chitin.py.

One R of these is only 40 to 80 pixels on a phone, so they get few and big shapes: plates with a
dark gap between them, one bright edge, one light that burns. What a bug does to you has to show in
its outline: scythes, a horn, a sac that glows, wings.

Every builder takes (t, walking, attack) and builds one pose: t runs from 0 to a full turn over one
stride. render_drones.py renders the poses. Units as everywhere: 1 = the collision radius, +X is
forward, Z is up.
"""
import math
import random

import bpy  # first: it brings bmesh along
import numpy as np
from mathutils import Matrix, Vector

import chitin as C
from bosses import _box, tergite, wing
from chitin import bell, blend, bumps, fbm, scatter, smooth

TAU = math.pi * 2


def v(*a):
    return Vector(a)


def lerp(a, b, t):
    return a + (b - a) * t


class Bug:
    """The paints of one kind."""

    def __init__(self, base, deep, light, second=None, lit='#ff8a14', lit_str=1.1, flesh=None, flesh_deep=None, horn=None, eye='#ffb02e', wet=0.7,
                 rough=0.30, tone_up=None, frost=0.0, settle=('#9cc6e2', '#f6fcff', 0.75), cling=0.3, sac=None):
        look = dict(second=second, wet=wet, rough=rough, tone_up=tone_up, grain=0.3, scale=0.62, settle=settle, cling=cling, worn=1.0)
        self.shell = C.chitin('shell', base, deep, light, lit=lit, lit_str=lit_str, frost=frost, **look)
        self.limb = C.chitin('limb', blend(base, deep, 0.35), deep, light, frost=frost * 0.6, **look)
        fl = flesh or blend(base, '#a0605a', 0.5)
        fd = flesh_deep or blend(fl, deep, 0.75)
        self.flesh = C.flesh('flesh', fl, fd, blend(fl, '#ffffff', 0.3), scale=0.7)
        root, mid, tip = horn or ('#4a342a', '#cdb189', '#fff4de')
        self.horn = C.horn('horn', root, mid, tip, scale=0.6)
        # Thorns and claws on the legs stay in the color of the shell: pale bone marks the end that bites.
        self.spur = C.horn('spur', blend(deep, root, 0.4), blend(base, mid, 0.35), blend(tone_up or light, tip, 0.35), scale=0.6)
        self.eye = C.eyeball('eyeball', eye, power=0.7)
        self.look = eye
        self.dark = C.flesh('pit', '#1c1016', '#060306', '#3a2028', rough=0.3, sss=0.0)
        self.glow = C.brew('glow', *(sac or (blend(lit, '#ffe88a', 0.5), lit, blend(lit, deep, 0.92))))


class hang:
    """Everything built inside hangs on one pivot, so it can lean, sway and lunge as one piece."""

    def __init__(self, pivot=(0, 0, 0), move=(0, 0, 0), turn=0.0, pitch=0.0, roll=0.0):
        self.pivot, self.move, self.rot = Vector(pivot), Vector(move), (roll, pitch, turn)

    def __enter__(self):
        self.before = set(bpy.data.objects)

    def __exit__(self, *a):
        new = [o for o in bpy.data.objects if o not in self.before and o.parent is None]
        e = bpy.data.objects.new('hang', None)
        bpy.context.scene.collection.objects.link(e)
        e.location = self.pivot + self.move
        e.rotation_euler = self.rot
        for o in new:
            o.parent = e
            o.matrix_parent_inverse = Matrix.Translation(-self.pivot)


# ------------------------------------------------------------------ shared pieces
def armor(m, plates, ribs=6, **kw):
    """Like back(), for the big ones: plates with growth rings, pits and glowing cracks."""
    front = None
    for i, (x, z, rx, ry, rz, *more) in enumerate(plates):
        tergite(f'plate{i}', m, (x, 0, z), (rx, ry, rz), over=front, seed=i + 2, **{**dict(ribs=ribs, rings=3.0, nubs=20, lit=1.0, teeth=0.10, keel=0.08, lip=0.10), **kw, **(more[0] if more else {})})
        front = (x, rx, ry)


def ang_(a):
    return (a + math.pi) % TAU - math.pi


def back(m, plates, **kw):
    """Overlapping plates, given from the head to the tail as (x, z, half length, half width, height, more). Each
    one lies in the shadow of the one in front of it."""
    front = None
    for i, (x, z, rx, ry, rz, *more) in enumerate(plates):
        plate(m, f'plate{i}', (x, 0, z), (rx, ry, rz), over=front, seed=i + 1, **{**kw, **(more[0] if more else {})})
        front = (x, rx, ry)


def thorn(name, base, tip, r, m, bend=(0, 0, 0), rings=0):
    return C.spike(name, base, tip, r, m, bend=bend, rings=rings, sharp=0.016, nu=16, nv=26)


def bone(name, pts, radii, m, **kw):
    """A leg or arm segment."""
    return C.limb(name, pts, radii, m, nu=30, nv=kw.pop('nv', 42), **{'crest': 0.42, 'ridges': 2, **kw})


def leg(m, name, hip, foot, thick=0.09, knee_up=0.45, out=0.25, spurs=1, mat=None):
    """Hip to a raised knee, a slim shin down, a claw. Spurs make it read as a bug from above."""
    hip, foot = Vector(hip), Vector(foot)
    side = 1 if foot.y > hip.y else -1
    knee = lerp(hip, foot, 0.42) + v(0, side * out * 0.3, knee_up)
    ankle = lerp(knee, foot, 0.76) + v(0, 0, 0.05)
    bone(name + 'f', [hip, lerp(hip, knee, 0.5) + v(0, 0, thick * 0.35), knee], [thick * 1.1, thick * 1.7, thick * 1.35, thick * 0.9], mat or m.limb, seed=len(name))
    C.ball(name + 'k', knee + v(0, 0, thick * 0.15), (thick * 1.0, thick * 1.0, thick * 0.8), m.shell, nu=26, nv=18, tone=0.5)
    bone(name + 't', [knee, lerp(knee, ankle, 0.5), ankle], [thick * 0.86, thick * 1.0, thick * 0.62, thick * 0.46], mat or m.limb, seed=len(name) + 3)
    d = (ankle - knee).normalized()
    n = Vector((-d.y, d.x, 0)).normalized()
    d1 = (knee - hip).normalized()
    if spurs:
        thorn(name + 'sp', knee, knee + d1 * thick * 2.0 + v(0, 0, thick * 0.6), thick * 0.46, m.spur)
        for j, u in enumerate((0.35, 0.65)[:spurs + 1]):
            for s in (-1, 1):
                b = lerp(knee, ankle, u) + n * s * thick * 0.5
                thorn(f'{name}s{j}{s}', b, b + n * s * thick * 1.05 + d * thick * 1.0, thick * 0.26, m.spur)
    toe = (foot - ankle).normalized()
    thorn(name + 'c', ankle, foot + toe * thick * 1.6 - v(0, 0, 0.02), thick * 0.48, m.spur, bend=(0, 0, thick * 0.4))


def gait(t, i, side, stride, lift):
    """Neighbouring legs and opposite sides alternate. Returns how far the foot is forward, and up."""
    u = ((t + (i % 2) * math.pi + (0 if side < 0 else math.pi)) / TAU) % 1.0
    if u < 0.62:  # on the ground: pushes back
        return stride * (0.5 - u / 0.62), 0.0
    s = (u - 0.62) / 0.38  # in the air: comes forward
    return stride * (-0.5 + s), lift * math.sin(s * math.pi)


def legs(m, t, walking, pairs=3, xs=None, reach=1.2, hip_y=0.36, hip_z=0.42, thick=0.09, stride=0.45, lift=0.16, fan=0.55, knee_up=0.45, brace=0.0, spurs=1, mat=None):
    xs = xs or [0.35 - i * (0.7 / max(1, pairs - 1)) for i in range(pairs)]
    far = max(abs(x) for x in xs) or 1
    for i, hx in enumerate(xs):
        for s in (-1, 1):
            dx, dz = gait(t, i, s, stride, lift) if walking else (brace * (1 if i == 0 else -0.6), 0.0)
            f = hx / far if len(xs) > 1 else 0
            leg(m, f'leg{i}{s}', (hx, s * hip_y, hip_z), (hx + f * fan * 0.6 + dx, s * reach, 0.05 + dz), thick=thick, knee_up=knee_up, spurs=spurs, mat=mat)


def plate(m, name, loc, rad, tilt=0.0, over=None, ribs=3, keel=0.05, teeth=0.07, narrow=0.0, marks=0.0, seed=0, lip=0.09, steep=82, mat=None, bands=0.0, wave=0.0, flat=1.1, at=(-0.02, 0.56), size=(0.34, 0.075), gills=2):
    """One plate of the back: a spine down the middle, a few ribs that fan out, a rolled edge with teeth
    at the back that hangs over the next plate. marks = how bright the gills on both sides burn, bands = dark
    stripes across it, over = (x, half length, half width) of the plate that covers its front: it lies in shadow there."""
    rx, ry, rz = rad

    def rel(p, rho, ang):
        x, y = p[..., 0], p[..., 1]
        ay = np.abs(y)
        w = 0.10 * fbm(p, 2.2, 2, seed=seed)
        lines = np.cos((np.arctan2(ay, x + rx * 1.5) + w * 0.4) * ribs * 5)
        h = keel * bell(y + w * 0.3, 0.075) * smooth(x, rx, rx * 0.3)
        h = h + 0.030 * lines * smooth(ay, 0.06, 0.2) * smooth(rho, 0.15, 0.45) + 0.040 * bell(rho - 0.92, 0.07) + fbm(p, 4, 3, seed=seed) * 0.035
        spot = np.full_like(x, 9.0)
        for g in range(gills):
            off = (g - (gills - 1) / 2) * 0.30
            u = (x - rx * (at[0] + off) + w * 0.2) / (rx * size[1] * 1.5)
            spot = np.minimum(spot, np.hypot(u + (ay - ry * at[1]) / (rx * 0.30), (ay - ry * at[1]) / (ry * size[0] * 0.55)))
        lit = marks * smooth(spot, 1.05, 0.35)
        h = h - 0.035 * smooth(spot, 1.0, 0.6) * (marks > 0) + 0.025 * bell(spot - 1.25, 0.22) * (marks > 0)
        tone = 0.55 * bell(y, 0.11) - 0.8 * smooth(rho, 0.55, 1.0) + 0.22 * lines * smooth(ay, 0.06, 0.2)
        if over:
            d = np.hypot((x + loc[0] - over[0]) / over[1], y / over[2])
            tone = tone - 2.2 * smooth(d, 1.26, 1.10)
            h = h - 0.05 * smooth(d, 1.16, 1.04)
        # A worn, pale rim just before the edge turns down.
        tone = tone + 0.9 * bell(rho - 0.90, 0.055) * smooth(np.abs(ang_(ang)), 1.0, 1.9)
        if bands:
            tone = tone - 1.3 * smooth(np.cos(x / bands * TAU + wave), 0.05, 0.5)
        return h, {'tone': tone, 'lit': lit}

    def edge(a):
        aa = np.abs(np.angle(np.exp(1j * a)))
        return 1 + teeth * smooth(aa, 1.2, 1.9) * (np.abs(np.cos(a * 4.5)) - 0.5) - narrow * smooth(aa, 1.2, math.pi)
    return C.shell(name, loc, rad, mat or m.shell, rel, outline=edge, steep=steep, lip=lip, rot=(0, tilt, 0), nu=128, nv=58, flat=flat, depth=0.03, soft=(1.0, 3.5))


def blade(name, pts, r, m, squash=0.42, up=(0, 0, 1), lit=0.0, tip=0.012, full=0.72, streak=True, tone=(0.04, 0.6)):
    """A curved blade: thick spine, thin edge, pale towards the point."""
    def rad(u):
        return r * ((1 - u) ** full * (0.78 + 0.26 * np.sin(np.clip(u * 1.7, 0, 1) * math.pi)) + tip / r * u)

    def rel(p, u, a):
        rr = rad(u)
        h = rr * 0.26 * bell(a, 0.35) - rr * 0.14 * bell(np.abs(a) - 0.8, 0.2)
        return h + fbm(p, 6, 3) * rr * 0.15, {'tone': smooth(u, *tone) + 0.3 * smooth(np.abs(a), 1.1, 1.6), 'edge': bell(np.abs(a) - 1.57, 0.3) * streak, 'lit': lit * bell(np.abs(a) - 0.8, 0.22) * smooth(u, 0.05, 0.2) * smooth(u, 0.9, 0.6)}
    return C.tube(name, pts, rad, m, rel, up=up, nu=40, nv=60, squash=squash, depth=r * 0.12)


def mantle(m, x=0.0, z=0.8, length=0.95, spread=0.45, width=0.13, lift=0.3, lit=0.7, mat=None):
    """The mark of the swarm: two long blades of shell that sweep back from the shoulders."""
    for s in (-1, 1):
        a = v(x, s * 0.24, z)
        pts = [a, a + v(-length * 0.34, s * spread * 0.62, lift * 0.8), a + v(-length * 0.76, s * spread * 1.02, lift * 0.75), a + v(-length * 1.02, s * spread * 1.0, lift * 0.35)]
        blade(f'mantle{s}', pts, width, mat or m.shell, squash=0.40, lit=lit, full=0.55, tone=(0.45, 1.2))


def jaws(m, x, z, r, size=0.45, open_=0.0, teeth=1, y=0.0):
    """Two hooked pincers."""
    for s in (-1, 1):
        a = s * (0.42 + open_ * 0.55)
        base = v(x + r * 0.72, y + s * r * 0.42, z - r * 0.25)
        mid = base + v(math.cos(a) * size * 0.62, math.sin(a) * size * 0.62, 0)
        tip = mid + v(math.cos(a - s * 1.15) * size * 0.52, math.sin(a - s * 1.15) * size * 0.52, 0)
        blade(f'jaw{s}', [base, lerp(base, mid, 0.55) + v(0, s * size * 0.08, 0), mid, tip], size * 0.20, m.horn, squash=0.8, tone=(0.0, 0.5))
        for j in range(teeth):
            b = lerp(base, mid, 0.62 + j * 0.3)
            thorn(f'jt{s}{j}', b, b + v(size * 0.10, -s * size * 0.26, 0), size * 0.09, m.horn)


def head(m, x, z, r, eyes=2, eye=0.33, horns=1, hornlen=1.0, crest=1.0, long=1.0, mat=None, wide=1.0, out=0.62, up=0.32):
    """A ridged helmet over a dark jaw, eyes set under the brow, horns that sweep back."""
    C.ball('jaw', (x + r * 0.06, 0, z - r * 0.12), (r * 1.02 * long, r * 0.90 * wide, r * 0.66), m.limb, lambda p: (fbm(p / r, 3, 3) * 0.12 * r, {'tone': -0.4}), nu=48, nv=32, depth=r * 0.06)

    def helm(p, rho, ang):
        q = p / r
        ay = np.abs(q[..., 1])
        line = ay - (0.30 + 0.32 * smooth(q[..., 0], 0.9, -0.6))
        h = 0.20 * crest * bell(ay, 0.17) * smooth(q[..., 0], -1.0, -0.4) + 0.17 * bell(line, 0.13) * smooth(q[..., 0], 1.0, 0.5) - 0.12 * bell(line - 0.27, 0.10) - 0.08 * bell(line + 0.2, 0.07)
        return (h + fbm(q, 3, 3) * 0.08) * r, {'tone': 0.5 * bell(ay, 0.2) + 0.55 * bell(line, 0.15) - 0.7 * smooth(rho, 0.68, 1.0)}
    C.shell('helm', (x - r * 0.10, 0, z + r * 0.06), (r * 1.05 * long, r * 0.94 * wide, r * 0.66), mat or m.shell, helm,
            outline=lambda a: 1 + 0.10 * np.cos(a) - 0.08 * np.cos(a * 4), steep=80, lip=r * 0.12, nu=96, nv=46, depth=r * 0.06, soft=(1.0, 3.5))
    for i in range(eyes // 2):
        for s in (-1, 1):
            a = s * out * (1 - i * 0.34)
            e = r * eye * (1 - i * 0.30)
            at = v(x + math.cos(a) * r * (0.72 * long - i * 0.30), math.sin(a) * r * (0.96 + i * 0.05) * wide, z + r * (up + i * 0.28))
            C.eye(f'eye{i}{s}', at, e, (0.55, s * 0.42, 0.8), m.eye, m.dark)
    for i in range(horns):
        for s in (-1, 1):
            b = v(x - r * (0.28 + i * 0.30), s * r * (0.62 - i * 0.2) * wide, z + r * 0.42)
            thorn(f'hn{i}{s}', b, b + v(-r * (0.85 + i * 0.1), s * r * (0.52 - i * 0.25), r * 0.34) * hornlen, r * (0.20 - i * 0.03), m.horn, bend=(r * 0.05, s * r * 0.12, r * 0.05), rings=3)


def scythes(m, t, attack, at=(0.45, 0.42, 0.62), length=1.0, thick=0.08, curl=1.0, wide=1.0, teeth=2, sway=0.08):
    """Mantis arms: folded while it walks, thrown forward when it strikes."""
    for s in (-1, 1):
        sh = v(at[0], s * at[1], at[2])
        if attack:
            el = sh + v(length * 0.40, s * length * 0.36, length * 0.30)
            wr = el + v(length * 0.58, -s * length * 0.10, 0.02)
        else:
            sw = math.sin(t + (0 if s < 0 else math.pi)) * sway
            el = sh + v(length * 0.16 + sw, s * length * 0.42, 0.22)
            wr = el + v(length * 0.42, -s * length * 0.16, -0.08)
        bone(f'arm{s}', [sh, lerp(sh, el, 0.5) + v(0, 0, 0.02), el], [thick * 1.3, thick * 1.95, thick * 1.6, thick * 1.0], m.limb, seed=5)
        bone(f'fore{s}', [el, lerp(el, wr, 0.5) + v(0, 0, 0.02), wr], [thick * 1.0, thick * 1.6, thick * 1.35, thick * 1.1], m.shell, seed=6)
        d = (wr - el).normalized()
        side = v(-d.y, d.x, 0) * (-s)
        b1 = wr + d * length * 0.22 + side * length * 0.11 * curl
        b2 = b1 + d * length * 0.16 + side * length * 0.25 * curl
        blade(f'blade{s}', [wr - d * length * 0.05, wr + d * length * 0.08 + side * length * 0.03, b1, b2], thick * 1.75 * wide, m.horn, squash=0.5, tone=(0.0, 0.4))
        thorn(f'el{s}', el, el + (el - sh).normalized() * thick * 2.0 + v(0, 0, thick * 0.5), thick * 0.5, m.horn)
        for j in range(teeth):
            q = lerp(el, wr, 0.35 + j * 0.42) + side * thick * 1.0
            thorn(f'st{s}{j}', q, q + side * thick * 1.5 + d * thick * 0.6, thick * 0.36, m.horn)


def feelers(m, x, z, r, length=0.7, bulb=0.0, thick=0.03, wave=0.0, droop=0.15, mat=None):
    for s in (-1, 1):
        a = v(x + r * 0.35, s * r * 0.35, z + r * 0.55)
        b = a + v(length * 0.45, s * length * (0.34 + wave * s), length * 0.25)
        c = b + v(length * 0.40, s * length * (0.26 + wave * s * 1.8), -droop)
        C.tube(f'feel{s}', [a, b, c], [thick, thick * 0.8, thick * 0.55], mat or m.limb, lambda p, u, a_: thick * 0.25 * np.sin(u * 50), nu=14, nv=70, depth=thick * 0.3)
        if bulb:
            C.ball(f'bulb{s}', c, bulb, m.glow, nu=26, nv=18)


def sac(m, name, loc, r, squash=0.85, seed=0, collar=True, mat=None):
    C.sac(name, loc, r, mat or m.glow, collar=m.flesh if collar else None, squash=squash, seed=seed)


def fuzz(name, at, n, ln, r, m, rnd, back=0.4):
    """Stiff hairs over an ellipsoid: at = (centre, radii)."""
    c, rad = np.array(at[0], float), np.array(at[1], float)
    a, f = rnd.uniform(0, TAU, n), np.arccos(rnd.uniform(0.05, 1.0, n))
    d = np.stack([np.sin(f) * np.cos(a), np.sin(f) * np.sin(a), np.cos(f)], 1)
    p = c + d * rad * 0.96
    C.bristles(name, p, p + (d + np.array([-back, 0, 0])) * ln * rnd.uniform(0.6, 1.2, (n, 1)), r, m, sides=4)


# ------------------------------------------------------------------ more shared pieces
def tube(name, pts, radii, m, rel=None, **kw):
    return C.tube(name, pts, radii, m, rel, **{'nu': 26, 'nv': 60, 'depth': 0.012, 'soft': (1.0, 3.5), **kw})


def claw(m, name, sh, el, wr, size, open_=0.35, thick=0.1, teeth=3, mat=None):
    """A crab claw: upper arm, forearm, a swollen palm, two hooked fingers with teeth between them."""
    sh, el, wr = Vector(sh), Vector(el), Vector(wr)
    bone(f'{name}u', [sh, lerp(sh, el, 0.5) + v(0, 0, 0.03), el], [thick * 1.1, thick * 1.7, thick * 1.5, thick * 1.0], m.limb, seed=3)
    bone(f'{name}f', [el, lerp(el, wr, 0.5) + v(0, 0, 0.03), wr], [thick * 1.0, thick * 1.7, thick * 1.7, thick * 1.2], mat or m.shell, seed=4)
    d = (wr - el).normalized()
    n = v(-d.y, d.x, 0).normalized()
    c = wr + d * size * 0.30
    yaw = math.atan2(d.y, d.x)

    def rel(p):
        q = p / size
        return (0.05 * bell(q[..., 1], 0.10) + 0.05 * fbm(q, 5, 3) + 0.03 * np.cos(q[..., 1] * 26) * smooth(q[..., 2], 0.0, 0.1)) * size, {'tone': 0.5 * bell(q[..., 1], 0.12) - 0.4 * smooth(q[..., 0], 0.0, -0.3)}
    C.ball(f'{name}p', c, (size * 0.44, size * 0.33, size * 0.27), mat or m.shell, rel, rot=(0, 0, yaw), nu=64, nv=42, depth=0.03 * size + 0.01)
    for s in (-1, 1):
        a = v(*(c + d * size * 0.22 + n * s * size * 0.17))
        o = d * math.cos(s * open_) + n * math.sin(s * open_)
        k = -s
        b = a + o * size * 0.42 + n * s * size * 0.10
        t = a + o * size * 0.86 + n * k * size * 0.10
        fat = 0.155 if s > 0 else 0.125
        blade(f'{name}g{s}', [a - o * size * 0.05, a + o * size * 0.16 + n * s * size * 0.06, b, t], size * fat, m.horn, squash=0.85, tone=(0.0, 0.5), full=0.6)
        for j in range(teeth):
            q = lerp(a, b, 0.55 + j * 0.42) if j < 2 else lerp(b, t, 0.35)
            thorn(f'{name}t{s}{j}', q + n * k * size * 0.06, q + n * k * size * 0.17 + d * size * 0.03, size * 0.045, m.horn)


def crown(m, name, at, rad, z, spans, ln=0.14, r=0.05, up=0.15, lean=0.35, mat=None):
    """Thorns around the edge of a plate: spans = (from, to, count) in degrees from straight ahead, on both sides."""
    for j in range(spans[2]):
        a = math.radians(spans[0] + (spans[1] - spans[0]) * j / max(1, spans[2] - 1))
        k = ln * (1.0 + 0.3 * math.sin(math.pi * (j + 0.5) / spans[2]))
        for s in (-1, 1):
            b = v(at[0] + math.cos(a) * rad[0] * 0.92, s * math.sin(a) * rad[1] * 0.92, z)
            o = v(math.cos(a) * 0.9 - lean, s * math.sin(a), up).normalized()
            thorn(f'{name}{j}{s}', b, b + o * k, r, mat or m.horn)


def ridge(m, pts, ln=0.2, r=0.05, mat=None):
    """Spines down the middle of the back, leaning towards the tail: [(x, z, how long)]."""
    for i, (x, z, k) in enumerate(pts):
        thorn(f'ridge{i}', (x, 0, z), (x - ln * k, 0, z + ln * 0.55 * k), r * (0.7 + 0.3 * k), mat or m.horn)


def boils(m, spots, mat=None, collar=None, squash=0.85):
    for i, (x, y, z, r) in enumerate(spots):
        C.sac(f'boil{i}', (x, y, z), r, mat or m.glow, collar=collar or m.flesh, squash=squash, seed=i)


def tail_sway(t, w, k=0.13):
    return -k * math.sin(t) if w else 0.0


def paw(name, hip, knee, foot, r, mat, toes=3, web=None, claw=None):
    """A soft leg: a fat thigh, a knee, a foot with toes. For those that are no bugs."""
    hip, knee, foot = Vector(hip), Vector(knee), Vector(foot)
    tube(name + 'a', [hip, lerp(hip, knee, 0.5) + v(0, 0, r * 0.3), knee], [r * 1.15, r * 1.35, r * 0.95], mat, lambda p, u, q: fbm(p / r, 1.2, 3) * r * 0.12)
    tube(name + 'b', [knee, lerp(knee, foot, 0.5), foot], [r * 0.95, r * 0.80, r * 0.62], mat, lambda p, u, q: fbm(p / r, 1.2, 3) * r * 0.12)
    d = foot - knee
    a0 = math.atan2(d.y, d.x) * 0.6
    tips = []
    for j in range(toes):
        a = a0 + (j - (toes - 1) / 2) * 0.62
        o = v(math.cos(a), math.sin(a), 0)
        tip = foot + o * r * 2.3 - v(0, 0, foot.z * 0.6)
        tips.append(tip)
        tube(f'{name}t{j}', [foot, foot + o * r * 1.2 + v(0, 0, r * 0.2), tip], [r * 0.55, r * 0.40, r * 0.36], mat, nu=14, nv=26)
        if claw:
            thorn(f'{name}c{j}', tip - o * r * 0.2, tip + o * r * 0.9, r * 0.24, claw)
    if web:
        for j in range(toes - 1):
            U, K = np.meshgrid(np.linspace(0, 1, 10), np.linspace(0, 1, 10), indexing='ij')
            a, b = np.array(tuple(tips[j])), np.array(tuple(tips[j + 1]))
            edge = a + (b - a) * U[..., None] + (np.array(tuple(foot)) - (a + b) / 2) * (0.35 * np.sin(U * math.pi))[..., None]
            C.sheet(f'{name}w{j}', np.array(tuple(foot)) * (1 - K[..., None]) + edge * K[..., None], web, thick=0.012)


def paws(m, t, w, spots, r, mat, stride=0.36, lift=0.12, brace=0.0, **kw):
    """spots = (hip x, hip y, foot x, foot y, thickness) for the right ones: mirrored, and they walk crosswise."""
    for i, (hx, hy, fx, fy, k) in enumerate(spots):
        for s in (-1, 1):
            dx, dz = gait(t, i, s, stride, lift) if w else (brace * (1 if i == 0 else -0.5), 0.0)
            hip, foot = v(hx, s * hy, 0.42), v(fx + dx, s * fy, 0.07 + dz)
            paw(f'paw{i}{s}', hip, lerp(hip, foot, 0.5) + v(-0.10 * (1 if i else -1), s * 0.14, 0.18), foot, r * k, mat, **kw)


def normal_rot(n, spin=0.0):
    """Turns a plate so that it lies on a ball at the side n looks to."""
    return (Vector(n).to_track_quat('Z', 'X') @ Matrix.Rotation(spin, 3, 'Z').to_quaternion()).to_euler()


import heads as H  # noqa: E402  down here because heads.py uses the pieces above


# ------------------------------------------------------------------ the swarm
def b_walker(t, w, a):
    # The Drone, what the horde is made of: a hunched violet beetle with two blades on its back.
    m = Bug('#5c32a4', '#0e0519', '#e2c8ff', second='#7c2f86', lit='#ff8a14', flesh='#a8506a', eye='#ffb02e', tone_up='#a478ea')
    sw = math.sin(t) if w else 0
    legs(m, t, w, reach=1.08, thick=0.088, stride=0.44, brace=0.12)
    with hang(move=(0.10 if a else 0, 0, 0), turn=0.05 * sw):
        C.ball('gut', (-0.32, 0, 0.40), (0.72, 0.40, 0.24), m.flesh, nu=48, nv=32)
        with hang((-0.25, 0, 0.45), turn=tail_sway(t, w)):
            back(m, [(-0.02, 0.56, 0.46, 0.55, 0.36, dict(marks=1.0, teeth=0.10)),
                     (-0.44, 0.44, 0.46, 0.50, 0.32, dict(marks=0.8, teeth=0.12)),
                     (-0.86, 0.33, 0.38, 0.37, 0.24, dict(ribs=2, teeth=0.16))], tilt=-0.10)
        mantle(m, x=0.02, z=0.86, length=0.92, spread=0.52, width=0.135, lift=0.32 + (0.12 if a else 0), lit=0.0)
        scythes(m, t, a, at=(0.24, 0.36, 0.55), length=0.76, thick=0.062)
        with hang((0.25, 0, 0.5), move=(0.08 if a else 0, 0, 0), turn=-0.12 * sw):
            head(m, 0.46, 0.54, 0.34, horns=1)
            jaws(m, 0.46, 0.52, 0.34, size=0.40, open_=0.9 if a else 0.15)
    return m


def b_runner(t, w, a):
    # The Darter: a hornet. Waist like a thread, wings folded back, always in a hurry.
    m = Bug('#e08a14', '#1a0802', '#fff0c0', second='#c2600c', lit='#ffb01e', flesh='#a84a1c', eye='#38e0d8', tone_up='#ffc04a')
    dark = C.chitin('waspdark', '#2a140a', '#070302', '#c08040', rough=0.28, wet=0.9, grain=0.3)
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=3, xs=[0.28, 0.06, -0.16], reach=1.08, hip_y=0.20, hip_z=0.46, thick=0.056, stride=0.62, lift=0.2, knee_up=0.55, fan=1.0, brace=0.2, spurs=0, mat=dark)
    glass = C.membrane('glass', '#ffd890', '#a8641c', '#4a1c06', alpha=0.62)
    with hang(move=(0.14 if a else 0, 0, 0), turn=0.07 * sw):
        with hang((-0.24, 0, 0.55), turn=tail_sway(t, w, 0.24), pitch=0.10 if a else 0):
            tube('waist', [(-0.18, 0, 0.60), (-0.34, 0, 0.62), (-0.48, 0, 0.58)], [0.11, 0.055, 0.12], dark)

            def bands(p, rho, ang):
                x = p[..., 0]
                saw = np.cos((x + 0.05 * np.abs(p[..., 1])) * 21)
                return 0.030 * smooth(saw, -0.4, 0.4) + 0.02 * fbm(p, 4, 3), {'tone': 0.7 * smooth(saw, 0.1, 0.4) - 2.0 * smooth(saw, 0.05, -0.25) - 0.4 * smooth(rho, 0.7, 1.0)}
            C.shell('drop', (-0.92, 0, 0.50), (0.56, 0.39, 0.36), m.shell, bands, outline=lambda q: 1 - 0.30 * smooth(np.abs(ang_(q)), 1.7, 2.6) + 0.16 * smooth(np.abs(ang_(q)), 2.7, 3.1), steep=88, lip=0.06, nu=120, nv=60, depth=0.03, soft=(1.0, 3.5))
            thorn('sting', (-1.36, 0, 0.46), (-1.70, 0, 0.50), 0.055, m.horn, bend=(0, 0, 0.05), rings=2)
        C.ball('chest', (0.06, 0, 0.58), (0.40, 0.31, 0.29), dark, lambda p: (0.03 * fbm(p, 4, 3), {'tone': 0.0}), nu=60, nv=40)
        plate(m, 'saddle', (0.10, 0, 0.66), (0.26, 0.24, 0.24), ribs=2, teeth=0.0, keel=0.05)
        f = 0.13 * math.sin(3 * t) if w else -0.10
        for s in (-1, 1):
            wing(f'hw{s}', glass, (-0.04, s * 0.13, 0.80), math.pi - s * (0.62 + f), 0.92, 0.19 * s, seed=4, dip=0.05, torn=0.1)
            wing(f'fw{s}', glass, (0.06, s * 0.14, 0.85), math.pi - s * (0.36 + f), 1.36, 0.23 * s, seed=2, dip=0.02, torn=0.1)
        with hang((0.28, 0, 0.6), move=(0.08 if a else 0, 0, 0), turn=-0.14 * sw):
            H.wasp(m, 0.54, 0.58, 0.31, open_=1.0 if a else 0.1, sway=0.10 * sw)
    return m


def b_tank(t, w, a):
    # The Bulwark: a walking bunker. Three slabs of blue steel and a ram for a nose.
    m = Bug('#3c5678', '#060a13', '#e4eefa', second='#2a3350', lit='#ff7a14', flesh='#5e4650', eye='#ffb02e', tone_up='#7898c4', rough=0.33, wet=0.55)
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=3, xs=[0.34, -0.10, -0.54], reach=1.16, hip_y=0.60, thick=0.135, stride=0.26, lift=0.09, knee_up=0.35, brace=0.08)
    with hang(move=(0.08 if a else 0, 0, 0), turn=0.035 * sw):
        C.ball('gut', (-0.30, 0, 0.42), (0.85, 0.70, 0.30), m.flesh, nu=48, nv=32)
        with hang((-0.3, 0, 0.45), turn=tail_sway(t, w, 0.05)):
            armor(m, [(0.10, 0.62, 0.54, 0.82, 0.50, {}), (-0.36, 0.50, 0.54, 0.82, 0.46, {}), (-0.80, 0.36, 0.42, 0.61, 0.36, dict(ribs=3, nubs=5))], ribs=5, nubs=9, lip=0.13, tilt=-0.08)
            crown(m, 'ta', (-0.36, 0), (0.54, 0.82), 0.60, (62, 128, 3), ln=0.20, r=0.075)
            crown(m, 'tb', (-0.80, 0), (0.42, 0.61), 0.46, (80, 150, 3), ln=0.18, r=0.065)
        crown(m, 'tc', (0.10, 0), (0.54, 0.82), 0.70, (44, 108, 3), ln=0.24, r=0.085)
        with hang((0.35, 0, 0.45), move=(0.10 if a else 0, 0, 0), turn=-0.06 * sw):
            H.rhino(m, 0.74, 0.46, 0.38, open_=1.0 if a else 0.0)
            for s in (-1, 1):
                thorn(f'side{s}', (0.62, s * 0.26, 0.64), (0.92, s * 0.46, 0.84), 0.080, m.horn, bend=(0, s * 0.03, 0), rings=3)
    return m


def b_bloater(t, w, a):
    # The Puffer: a toad full of gas, stretched so thin that you see it boil. Four little legs carry it to you.
    m = Bug('#5f7a16', '#0f1803', '#efffb0', second='#4d7a22', lit='#a8ff1e', flesh='#93a83a', flesh_deep='#2a360a', eye='#ff9a2e', sac=('#e8ff20', '#34c000', '#0a1c00'))
    sw = math.sin(t) if w else 0
    puff = 1 + (0.030 * math.sin(2 * t) if w else 0.05 if a else 0)
    hide = C.flesh('puff', '#7a9a18', '#182404', '#cbe85a', veins='#2a3c08', rough=0.20, wet=1.0, sss=0.15, scale=0.8)
    web = C.flesh('toeweb', '#b8a030', '#3a2c08', '#ffe890', rough=0.25, wet=1.0)
    paws(m, t, w, [(0.36, 0.52, 0.62, 0.90, 0.85), (-0.52, 0.56, -0.80, 0.94, 1.15)], 0.125, hide, stride=0.30, web=web, brace=0.1)
    spots = [(-0.14, 0.0, 0.21)] + [(-0.14 + math.cos(q) * 0.42, math.sin(q) * 0.42, 0.105 + 0.045 * (i % 2)) for i, q in enumerate(np.arange(7) / 7 * TAU + 0.35)]
    spots += [(-0.14 + math.cos(q) * 0.66, math.sin(q) * 0.64, 0.055 + 0.03 * ((i * 2) % 3) / 2) for i, q in enumerate(np.arange(10) / 10 * TAU + 0.1)]
    with hang(move=(0.05 if a else 0, 0, 0), turn=0.05 * sw):
        def rel(p):
            h = 0.02 * fbm(p, 3, 4)
            for x, y, r in spots:
                d = np.hypot(p[..., 0] - 0.14 - x, p[..., 1] - y) / r
                h = h + 0.045 * bell(d - 1.45, 0.4) - 0.03 * bell(d, 0.8)
            q = np.arctan2(p[..., 1], p[..., 0])
            rr = np.hypot(p[..., 0], p[..., 1])
            return h - 0.035 * smooth(np.cos(q * 14 + 2 * fbm(p, 2, 2)), 0.5, 1.0) * smooth(rr, 0.55, 0.75)
        C.ball('balloon', (-0.14, 0, 0.56), (0.80 * puff, 0.78 * puff, 0.60 * puff), hide, rel, nu=150, nv=100, depth=0.03)
        top = lambda x, y: 0.56 + 0.60 * puff * math.sqrt(max(0.03, 1 - ((x + 0.14) / (0.80 * puff)) ** 2 - (y / (0.78 * puff)) ** 2))
        boils(m, [(x, y, top(x, y) - r * 0.15, r * puff) for x, y, r in spots if x < 0.40], collar=hide)
        with hang((0.4, 0, 0.4), turn=-0.08 * sw):
            H.toad(m, 0.76, 0.50, 0.36, open_=1.0 if a else 0.0)
    return m


def b_spitter(t, w, a):
    # The Spitter: a glass belly full of acid, a hose in front. You see it pump before it lets go.
    m = Bug('#8a2a74', '#14040f', '#ffc4ec', second='#4c2070', lit='#a8ff2a', flesh='#a83c74', eye='#ffd23f', tone_up='#c85aaa', sac=('#e8ff20', '#34c000', '#0a1c00'))
    acid = C.slime('tank', '#8ae01e', '#1e5a06', '#f4ffb0', power=0.42, clear=0.5)
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=3, xs=[0.34, 0.12, -0.10], reach=1.10, hip_y=0.22, thick=0.062, stride=0.42, knee_up=0.6, fan=0.9, brace=0.1, spurs=0)
    pump = 1.06 if a else 1 + (0.025 * math.sin(2 * t) if w else 0)
    with hang(move=(0.02 if a else 0, 0, 0), turn=0.05 * sw):
        with hang((-0.05, 0, 0.45), turn=tail_sway(t, w, 0.10)):
            c, rad = v(-0.66, 0, 0.60), v(0.68 * pump, 0.64 * pump, 0.54 * pump)
            C.ball('tank', c, tuple(rad), acid, lambda p: 0.03 * fbm(p, 2.2, 3), nu=110, nv=74, depth=0.03)
            # What is left of its armor: plates that float on the stretched skin.
            for i, q in enumerate((0.98, 0.36, -0.30, -0.95)):
                n = v(math.sin(q), 0, math.cos(q))
                at = c + v(n.x * rad.x, 0, n.z * rad.z) * 0.985
                C.shell(f'strap{i}', at, (0.115, 0.42 - 0.07 * abs(i - 1.4), 0.075), m.shell, lambda p, rho, ang: (0.02 * fbm(p, 5, 3), {'tone': 0.7 * bell(rho - 0.86, 0.10)}), rot=(0, q, 0), steep=70, lip=0.05, nu=70, nv=30, depth=0.02, soft=(1.0, 3.5))
            thorn('tip', (-1.32, 0, 0.56), (-1.52, 0, 0.60), 0.07, m.shell)
        plate(m, 'thorax', (0.10, 0, 0.54), (0.34, 0.33, 0.32), ribs=3, keel=0.08, teeth=0.10)
        for s in (-1, 1):
            tube(f'pipe{s}', [(-0.30, s * 0.24, 0.96), (-0.04, s * 0.32, 0.98), (0.20, s * 0.24, 0.88), (0.34, s * 0.12, 0.78)], [0.060, 0.070, 0.060, 0.050], m.flesh, lambda p, u, q: 0.012 * np.sin(u * 40), depth=0.01)
        with hang((0.15, 0, 0.6), turn=-0.12 * sw, move=(0.08 if a else 0, 0, 0)):
            H.weevil(m, 0.54, 0.66, 0.33, open_=1.0 if a else (0.12 * math.sin(2 * t) if w else 0), sway=0.10 * sw)
    return m


def b_screamer(t, w, a):
    # The Howler: a worm behind a mouth, with a frill like a satellite dish. It snaps wide open when it screams.
    m = Bug('#b8324c', '#1c0308', '#ffd4cc', second='#7c1c50', lit='#ff3a7a', flesh='#d2606c', eye='#ffe06a', tone_up='#f06a70')
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=2, xs=[0.26, -0.06], reach=0.86, hip_y=0.24, thick=0.066, stride=0.40, fan=0.7)
    way = lambda u: v(0.20 - 1.62 * u, 0.20 * math.sin((t if w else 0.6) + u * 5.0) * u ** 0.8, 0.50 - 0.28 * u)
    pts = [way(u) for u in np.linspace(0, 1, 8)]
    rad = [0.30, 0.34, 0.33, 0.30, 0.26, 0.20, 0.13, 0.05]

    def hoops(p, u, q):
        saw = (u * 11) % 1.0
        return 0.040 * np.sin(saw * math.pi) ** 0.7 * smooth(u, 1.0, 0.8), {}
    tube('worm', pts, rad, m.flesh, hoops, nu=50, nv=150, depth=0.03)
    for i in range(7):  # a row of saddles down its back
        u = 0.13 + i * 0.115
        p = way(u)
        k = float(np.interp(u, np.linspace(0, 1, 8), rad))
        plate(m, f'saddle{i}', (p.x, p.y, p.z + k * 0.45), (0.135, k * 0.92, k * 0.68), ribs=2, teeth=0.10, keel=0.10, seed=i, marks=0.0)
        thorn(f'sp{i}', p + v(0, 0, k * 1.02), p + v(-0.17, 0, k * 1.02 + 0.10), 0.040, m.horn)
    with hang(turn=0.05 * sw):
        fl = 1.20 if a else 0.94 + (0.03 * math.sin(2 * t) if w else 0)
        web = C.membrane('frill', '#c42a4c', '#3c0514', '#ffb0a8', lit='#ff3a7a', power=0.18, alpha=0.98)
        n = 11
        a0, a1 = math.radians(38), math.radians(322)
        U, K = np.meshgrid(np.linspace(0, 1, 230), np.linspace(0, 1, 40), indexing='ij')
        ang = a0 + (a1 - a0) * U
        cell = np.abs(np.sin(U * (n - 1) * math.pi))
        long = 0.80 + 0.20 * np.sin(U * math.pi)
        reach = 0.22 + (fl * long - 0.22) * K * (1 - 0.20 * cell * K)
        rib = 1 - cell
        P = np.stack([0.26 + np.cos(ang) * reach * 0.80, np.sin(ang) * reach, 0.66 + 0.50 * K ** 0.8 * (0.8 if a else 1.0) + 0.05 * smooth(rib, 0.7, 1.0) - 0.04 * cell], -1)
        C.sheet('frill', P, web, thick=0.02, tone=np.maximum(smooth(rib, 0.80, 0.97), 0.8 * bell(np.sin(K * 26 + 2 * cell), 0.35) * smooth(K, 0.2, 0.5)), edge=smooth(K, 0.90, 1.0), cav=0.9 * smooth(K, 0.35, 0.0), wear=0.0)
        for i in range(n):
            q = a0 + (a1 - a0) * i / (n - 1)
            r1 = fl * (0.80 + 0.20 * math.sin(i / (n - 1) * math.pi))
            o = v(math.cos(q) * 0.80, math.sin(q), 0)
            thorn(f'rib{i}', v(0.26, 0, 0.70) + o * 0.24, v(0.26, 0, 0.66 + 0.56 * (0.8 if a else 1.0)) + o * (r1 + 0.12), 0.036, m.horn)
            C.ball(f'tip{i}', v(0.26, 0, 0.68 + 0.52 * (0.8 if a else 1.0)) + o * r1 * 0.96, 0.050, m.glow, nu=20, nv=14)
        with hang((0.25, 0, 0.55), turn=-0.10 * sw, move=(0.05 if a else 0, 0, 0)):
            H.lamprey(m, 0.50, 0.66, 0.36, open_=1.0 if a else 0.0)
    return m


def b_shield(t, w, a):
    # The Bastion: a crab as wide as a door, with two arms like a wrestler's. The game puts its bone shield in front.
    m = Bug('#a86a2c', '#1a0d04', '#ffeec8', second='#7a3c1c', lit='#ffa01e', flesh='#8a4a3a', eye='#ff8a2e', tone_up='#e8b468', rough=0.32)
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=4, xs=[0.14, -0.10, -0.34, -0.56], reach=1.38, hip_y=0.62, hip_z=0.40, thick=0.090, stride=0.26, lift=0.1, fan=0.75, knee_up=0.42, brace=0.08, spurs=0)
    with hang(move=(0.08 if a else 0, 0, 0), turn=0.04 * sw):
        C.ball('gut', (-0.16, 0, 0.38), (0.66, 0.84, 0.26), m.flesh, nu=60, nv=40)
        warts = scatter(34, (-0.55, -0.8, 0.5, 0.8), 0.17, seed=5)

        def rel(p, rho, ang):
            x, ay = p[..., 0], np.abs(p[..., 1])
            groove = np.minimum(np.abs(ay - 0.24 - 0.16 * bell(x + 0.10, 0.22)), np.abs(np.hypot(x - 0.62, ay * 0.8) - 0.52))
            f = p.copy()
            f[..., 2] = 0
            h = -0.055 * bell(groove, 0.035) + 0.05 * bell(rho - 0.92, 0.06) + bumps(f, np.c_[warts, np.zeros(len(warts))], 0.050, 0.045) + 0.03 * fbm(p, 4, 3)
            return h, {'tone': 0.7 * bell(rho - 0.90, 0.07) - 0.9 * bell(groove, 0.05) + 0.35 * smooth(ay, 0.3, 0.0)}
        C.shell('shell', (-0.16, 0, 0.50), (0.66, 0.98, 0.46), m.shell, rel,
                outline=lambda q: 1 - 0.16 * smooth(np.abs(ang_(q)), 1.75, 2.6) + 0.05 * np.abs(np.sin(q * 7)) * smooth(np.abs(ang_(q)), 1.7, 1.3) + 0.06 * bell(np.abs(ang_(q)) - 1.5, 0.16), steep=80, lip=0.12, nu=170, nv=70, flat=1.2, depth=0.03, soft=(1.0, 3.5))
        for s in (-1, 1):
            thorn(f'ps{s}', (-0.08, s * 0.92, 0.56), (-0.02, s * 1.26, 0.66), 0.105, m.horn, bend=(-0.05, 0, 0.02), rings=3)
            thorn(f'pt{s}', (0.20, s * 0.80, 0.58), (0.34, s * 1.02, 0.66), 0.070, m.horn, rings=2)
            push = 0.14 if a else 0.03 * math.sin(t + (0 if s < 0 else math.pi)) if w else 0
            bone(f'up{s}', [(0.24, s * 0.60, 0.52), (0.48 + push * 0.5, s * 0.80, 0.58), (0.70 + push, s * 0.76, 0.54)], [0.13, 0.19, 0.17, 0.11], m.limb, seed=2)
            bone(f'lo{s}', [(0.70 + push, s * 0.76, 0.54), (0.92 + push, s * 0.64, 0.54), (1.06 + push, s * 0.46, 0.50)], [0.12, 0.20, 0.20, 0.15], m.shell, seed=3)
            for j in (-1, 1):
                b = v(1.00 + push, s * 0.46 + j * 0.08, 0.50)
                thorn(f'fg{s}{j}', b, b + v(0.26, -s * 0.05 - j * 0.02, 0.02), 0.080, m.horn)
        with hang((0.25, 0, 0.5), turn=-0.08 * sw):
            H.crab(m, 0.46, 0.52, 0.32, open_=1.0 if a else 0.0, sway=0.1 * sw)
    return m


def b_leaper(t, w, a):
    # The Hopper: two huge hind legs with a grasshopper bolted to them.
    m = Bug('#c84a2a', '#220702', '#ffe4c4', second='#8c2c1c', lit='#ffb01e', flesh='#b0583a', eye='#3affc8', tone_up='#ff8a54')
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=2, xs=[0.44, 0.10], reach=0.84, hip_y=0.22, thick=0.062, stride=0.36, fan=0.5)
    kick = 0.30 if a else 0.06 * sw
    for s in (-1, 1):
        k = kick if a else kick * s
        hip, knee, foot = v(-0.26, s * 0.28, 0.55), v(-0.34 + k * 0.8, s * 0.98, 1.0), v(-1.38 - k * 0.7, s * (0.90 - 0.1 * (a > 0)), 0.06)
        bone(f'thigh{s}', [hip, lerp(hip, knee, 0.45) + v(0.05, 0, 0.05), knee], [0.15, 0.225, 0.17, 0.085], m.shell, seed=2, nv=60)
        C.ball(f'hk{s}', knee, (0.105, 0.105, 0.09), m.shell, nu=28, nv=20, tone=0.6)
        shin = (foot - knee).normalized()
        bone(f'shin{s}', [knee, lerp(knee, foot, 0.5), foot], [0.078, 0.082, 0.056, 0.044], m.limb, seed=5, nv=60)
        n = v(-shin.y, shin.x, 0).normalized()
        for j in range(4):
            b = lerp(knee, foot, 0.28 + j * 0.17)
            for e in (-1, 1):
                thorn(f'hs{s}{j}{e}', b, b + n * e * 0.13 + shin * 0.10, 0.026, m.horn)
        for e in (-1, 0, 1):
            thorn(f'ht{s}{e}', foot, foot + v(-0.20 + 0.06 * abs(e), e * 0.12, 0), 0.040, m.horn)
        thorn(f'kn{s}', knee, knee + v(0.17, s * 0.14, 0.06), 0.052, m.horn)
    with hang(move=(0.14 if a else 0, 0, 0), turn=0.05 * sw):
        C.ball('gut', (-0.35, 0, 0.44), (0.72, 0.28, 0.22), m.flesh, nu=44, nv=30)
        with hang((-0.2, 0, 0.5), turn=tail_sway(t, w, 0.10)):
            back(m, [(-0.46, 0.50, 0.40, 0.32, 0.26, dict(bands=0.36)), (-0.82, 0.42, 0.36, 0.26, 0.21, dict(bands=0.32)), (-1.10, 0.34, 0.22, 0.17, 0.14, dict(ribs=2))], keel=0.03)
        for s in (-1, 1):  # folded wing cases
            p = v(0.02, s * 0.10, 0.82)
            blade(f'case{s}', [p, p + v(-0.30, s * 0.10, 0.07), p + v(-0.66, s * 0.15, 0.03), p + v(-1.02, s * 0.12, -0.08)], 0.115, m.shell, squash=0.45, full=0.5, tone=(0.5, 1.3), lit=0.7)
        back(m, [(0.08, 0.60, 0.36, 0.37, 0.31, dict(marks=0.9, teeth=0.10))], keel=0.10)
        with hang((0.30, 0, 0.55), move=(0.06 if a else 0, 0, 0), turn=-0.10 * sw):
            H.hopper(m, 0.52, 0.62, 0.32, open_=1.0 if a else 0.0, sway=0.10 * sw)
    return m


def b_necro(t, w, a):
    # The Caller: antlers, a skull, and a shroud with the ribs of what it raised sewn onto it.
    m = Bug('#24285e', '#04040d', '#b4c4ff', second='#1a3c50', lit='#1effa8', lit_str=1.3, flesh='#34345e', eye='#3affb8', tone_up='#4450a0', horn=('#4a4634', '#cfc8a4', '#fffdf0'), sac=('#90ffe0', '#00c88a', '#002018'))
    cloth = C.membrane('shroud', '#343a86', '#0c0e2c', '#8a98f0', alpha=0.99)
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=2, xs=[0.30, 0.04], reach=0.92, hip_y=0.26, thick=0.056, stride=0.4, knee_up=0.5, spurs=0)
    with hang(turn=0.05 * sw):
        C.ball('gut', (-0.25, 0, 0.46), (0.52, 0.34, 0.26), m.flesh, nu=48, nv=32)
        # The shroud: narrow at the neck, torn into strips at the hem, and it trails.
        U, K = np.meshgrid(np.linspace(-1, 1, 200), np.linspace(0, 1, 90), indexing='ij')
        strip = 0.5 + 0.5 * np.cos(U * 5.5 * math.pi)
        cut = smooth(fbm(np.stack([U * 4, 0 * U, 0 * U], -1), 1.0, 2, seed=3), -0.3, 0.3)
        ln = 1.42 - 0.34 * strip * (0.5 + cut) - 0.34 * np.abs(U) ** 3
        fold = np.cos(U * 11 + 1.2 * np.sin(K * 3))
        drift = (0.16 * np.sin((t if w else 0.8) - K * 3.0)) * K ** 1.4
        x = 0.26 - K * ln
        half = 0.30 + 0.50 * smooth(K, 0.0, 0.75)
        P = np.stack([x, U * half + drift, 0.92 - 0.16 * K - 0.46 * np.abs(U) ** 2.4 * (0.5 + 0.5 * K) - 0.24 * K ** 2 + 0.035 * fold * smooth(K, 0.05, 0.5)], -1)
        C.sheet('shroud', P, cloth, thick=0.02, tone=0.62 * smooth(fold, 0.4, 1.0), cav=0.0, wear=0.0, edge=np.maximum(smooth(K, 0.95, 1.0), smooth(np.abs(U), 0.95, 1.0)))
        with hang((-0.2, 0, 0.5), turn=tail_sway(t, w, 0.05)):
            boils(m, [(0.02, 0, 0.98, 0.095), (-0.24, 0, 0.98, 0.105), (-0.50, 0, 0.90, 0.085)], collar=m.dark)
            for i, (x0, wd, z) in enumerate([(0.14, 0.40, 1.02), (-0.12, 0.47, 1.03), (-0.38, 0.45, 0.98), (-0.62, 0.36, 0.88)]):
                for s in (-1, 1):
                    tube(f'rib{i}{s}', [(x0, s * 0.015, z), (x0 - 0.03, s * wd * 0.55, z - 0.02), (x0 + 0.06, s * wd * 0.98, z - 0.20), (x0 + 0.17, s * wd * 1.02, z - 0.38)], [0.046, 0.048, 0.040, 0.028, 0.012], m.horn, lambda p, u, q: fbm(p, 9, 3) * 0.02, tone=0.75)
                C.ball(f'vert{i}', (x0, 0, z + 0.02), (0.075, 0.058, 0.046), m.horn, nu=26, nv=18, tone=0.9)
        with hang((0.25, 0, 0.6), turn=-0.10 * sw, move=(0, 0, 0.06 if a else 0)):
            H.stag(m, 0.50, 0.76, 0.34, open_=1.0 if a else 0.1)
    return m


def b_crawler(t, w, a):
    # The Skitter: a centipede that hugs the floor. There is always more of it.
    m = Bug('#b23c16', '#1c0501', '#ffd6a4', second='#701f0c', lit='#ffa01e', flesh='#8a3018', eye='#ffe04a', tone_up='#f47a34')
    n = 10
    xs = [0.42 - i * 0.195 for i in range(n)]
    wave = lambda x: 0.17 * math.sin((t if w else 0.5) - x * 3.9) * min(1.0, 0.25 + abs(x - 0.4) * 0.9)
    for i, x in enumerate(xs):
        k = 1 - 0.035 * abs(i - 3) - (0.14 if i == n - 1 else 0)
        y, th = wave(x), math.atan2(wave(x + 0.08) - wave(x - 0.08), 0.16)
        with hang((x, 0, 0.2), move=(0, y, 0), turn=th):
            plate(m, f'seg{i}', (x, 0, 0.23), (0.155, 0.265 * k, 0.165), over=(xs[i - 1], 0.155, 0.265) if i else None, ribs=2, keel=0.05, teeth=0.14, seed=i, lip=0.06, marks=0.95 if i % 3 == 1 else 0, size=(0.42, 0.17), at=(-0.05, 0.62))
            for s in (-1, 1):
                dx, dz = gait(t * 1.0 + i * 1.1, 0, s, 0.22, 0.07) if w else ((0.08 if a else 0), 0)
                leg(m, f'l{i}{s}', (x, s * 0.18 * k, 0.20), (x - 0.12 + dx, s * 0.66 * (1 - 0.02 * i), 0.04 + dz), thick=0.040, knee_up=0.16, spurs=0)
    y = wave(xs[-1] - 0.15)
    for s in (-1, 1):
        thorn(f'tail{s}', (xs[-1] - 0.08, y + s * 0.07, 0.22), (xs[-1] - 0.46, y + s * 0.26, 0.24), 0.042, m.horn, bend=(0, s * 0.05, 0), rings=2)
    with hang((0.45, 0, 0.25), move=(0.08 if a else 0, wave(0.6), 0), turn=0.10 * math.sin(t + 1) if w else 0):
        H.centipede(m, 0.68, 0.26, 0.29, open_=1.0 if a else 0.1, sway=0.10 * math.sin(t) if w else 0)
    return m


def b_dog(t, w, a):
    # The Hound: ribs, a black mane and a mouth. Runs flat out.
    m = Bug('#6e4022', '#110703', '#f2d8ae', second='#3a2014', lit='#ff6a14', flesh='#8a3a2c', eye='#ffb81e', tone_up='#b27a42')
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=2, xs=[0.46, -0.74], reach=0.92, hip_y=0.30, thick=0.112, stride=0.8, lift=0.24, fan=0.25, knee_up=0.5, brace=0.35)
    hair = C.horn('mane', '#050304', '#1c1214', '#6a4a3a', rough=0.5, wet=0.2)
    rnd = np.random.default_rng(4)
    with hang(move=(0.16 if a else 0, 0, 0), turn=0.06 * sw):
        C.ball('gut', (-0.2, 0, 0.54), (0.92, 0.32, 0.26), m.flesh, nu=48, nv=32)
        with hang((-0.1, 0, 0.6), turn=tail_sway(t, w, 0.12)):
            back(m, [(-0.26, 0.62, 0.44, 0.38, 0.32, dict(marks=0.7)), (-0.70, 0.56, 0.42, 0.36, 0.29, dict(marks=0.6))], keel=0.02, ribs=4)
            tube('tail', [(-1.02, 0, 0.60), (-1.28, 0.03 * sw, 0.70), (-1.52, -0.10 * sw, 0.66), (-1.72, -0.22 * sw, 0.58)], [0.115, 0.085, 0.060, 0.035], m.limb, lambda p, u, q: 0.018 * np.sin(u * 46), depth=0.014)
            thorn('ts', (-1.68, -0.20 * sw, 0.58), (-1.86, -0.30 * sw, 0.60), 0.040, m.horn)
        back(m, [(0.28, 0.68, 0.46, 0.44, 0.35, dict(marks=0.0, teeth=0.10))], keel=0.02, ribs=4)
        x = rnd.uniform(-0.95, 0.55, 240)
        y = rnd.normal(0, 0.075, 240)
        z = 0.92 - 0.16 * (x - 0.2) ** 2 - y ** 2 * 1.5
        p = np.stack([x, y, z], 1)
        C.bristles('mane', p, p + np.stack([rnd.uniform(-0.30, -0.14, 240), y * 1.6 + rnd.normal(0, 0.03, 240), rnd.uniform(0.05, 0.16, 240)], 1), 0.014, hair, sides=4)
        ridge(m, [(0.34, 0.98, 1.1), (0.06, 0.99, 1.2), (-0.24, 0.95, 1.1), (-0.54, 0.88, 1.0), (-0.82, 0.76, 0.8)], ln=0.21, r=0.055)
        with hang((0.6, 0, 0.7), move=(0.08 if a else 0, 0, 0), turn=-0.12 * sw):
            H.hound(m, 0.86, 0.70, 0.31, open_=1.0 if a else 0.15)
    return m


def b_soldier(t, w, a):
    # The Guard: a soldier ant. Soft in the back, so it wears plates there (the game puts them on, and you shoot them off).
    m = Bug('#4e7226', '#0a1103', '#eaf6b4', second='#2e4a1c', lit='#ffb01e', flesh='#7a5a3a', flesh_deep='#26180c', eye='#ff8a1e', tone_up='#98bc4c')
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=3, xs=[0.26, 0.10, -0.06], reach=1.20, hip_y=0.20, thick=0.082, stride=0.40, fan=1.55, knee_up=0.55, brace=0.12)
    with hang(move=(0.10 if a else 0, 0, 0), turn=0.05 * sw):
        def meat(p):
            saw = (p[..., 0] * 5.0 + 0.3 * fbm(p, 3, 2)) % 1.0
            return 0.045 * np.sin(saw * math.pi) + 0.02 * fbm(p, 7, 3) - 0.03 * bell(p[..., 1], 0.05)
        with hang((-0.1, 0, 0.45), turn=tail_sway(t, w, 0.08)):
            C.ball('meat', (-0.62, 0, 0.48), (0.62, 0.54, 0.38), m.flesh, meat, nu=100, nv=66, depth=0.03)
            plate(m, 'rump', (-1.02, 0, 0.44), (0.36, 0.42, 0.32), ribs=2, teeth=0.16)
            thorn('sting', (-1.34, 0, 0.42), (-1.56, 0, 0.46), 0.055, m.horn)
            C.shell('node', (-0.10, 0, 0.46), (0.11, 0.20, 0.30), m.shell, None, steep=84, lip=0.05, nu=50, nv=30)
        plate(m, 'chest0', (0.12, 0, 0.52), (0.26, 0.26, 0.28), ribs=2, keel=0.08, teeth=0.0)
        plate(m, 'chest1', (0.36, 0, 0.55), (0.22, 0.24, 0.26), ribs=2, keel=0.08, teeth=0.0)
        for s in (-1, 1):
            thorn(f'epa{s}', (0.10, s * 0.20, 0.68), (-0.06, s * 0.42, 0.84), 0.055, m.horn)
        with hang((0.35, 0, 0.55), turn=-0.10 * sw):
            H.visor(m, 0.74, 0.56, 0.42, open_=1.0 if a else 0.0, sway=0.1 * sw)
    return m


def b_electric(t, w, a):
    # The Sparker: a coil on legs. The current jumps between its two poles.
    m = Bug('#1c58a8', '#030819', '#d4eeff', second='#1c3488', lit='#ffe03a', lit_str=1.5, flesh='#34548a', eye='#fff06a', tone_up='#4e9ef0')
    volt = C.ice('volt', deep='#8a5a00', mid='#ffcc00', tip='#fff48a', lit='#ffc400', power=0.7, clear=0.45)
    copper = C.metal('copper', '#d8702a', '#3a1204', '#ffd0a0')
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=3, xs=[0.34, 0.0, -0.40], reach=0.98, thick=0.084, stride=0.42, knee_up=0.3)
    with hang(turn=0.05 * sw):
        with hang((-0.05, 0, 0.45), turn=tail_sway(t, w, 0.09)):
            X, RX, RY, RZ = -0.55, 0.80, 0.50, 0.44
            half = lambda x: math.sqrt(max(0.02, 1 - ((x - X) / RX) ** 2))
            C.ball('core', (X, 0, 0.50), (RX, RY * 0.94, RZ * 0.94), m.shell, lambda p: (0.0, {'lit': 0.95 * smooth(np.cos(p[..., 0] * 34 + 0.5), 0.2, 0.8) * smooth(np.abs(p[..., 0]), 0.72, 0.62)}), nu=110, nv=80)
            turns = 7
            q = np.linspace(0, turns * TAU, turns * 22)
            x = 0.10 - q / (turns * TAU) * 1.24
            c = [v(xx, math.sin(qq) * RY * half(xx) * 1.04, 0.50 + math.cos(qq) * RZ * half(xx) * 1.04) for xx, qq in zip(x, q)]
            C.tube('winding', c, [0.052] * 6, copper, None, nu=14, nv=620, depth=0.01)
            for i, x0 in enumerate((0.14, -1.20)):
                C.shell(f'cap{i}', (x0, 0, 0.50), (0.13, 0.36 - 0.10 * i, 0.44 - 0.10 * i), m.shell, None, steep=88, lip=0.06, nu=60, nv=30)
            k = 1.25 if a else 1.0
            for i, (x0, s) in enumerate(((-0.20, 1), (-0.52, -1), (-0.84, 1))):  # and what has leaked out of it
                for y in (-1, 1):
                    b = v(x0, y * 0.30 * half(x0), 0.50 + RZ * 0.80 * half(x0))
                    C.crystal(f'cr{i}{y}', b, b + v(-0.16, y * 0.30, 0.24) * 1.25 * k, 0.085, volt, seed=i)
        plate(m, 'chest', (0.30, 0, 0.52), (0.30, 0.38, 0.32), ribs=4, keel=0.06, teeth=0.0)
        with hang((0.28, 0, 0.5), turn=-0.10 * sw):
            H.dynamo(m, 0.58, 0.54, 0.34, open_=1.0 if a else 0.0)
    return m


def b_bomber(t, w, a):
    # The Popper: a bomb that grew legs, one eye and a fuse. It has one idea.
    m = Bug('#7a2812', '#140301', '#ffcaa0', second='#4c140c', lit='#ff7a14', flesh='#a04424', eye='#ffe04a', tone_up='#c85a2a', sac=('#ffd000', '#ff3a00', '#2a0400'))
    hot = C.brew('bomb', '#ffd400', '#ff3a00', '#2a0400', power=0.95)
    iron = C.chitin('ironshell', '#3a2a2a', '#080404', '#d8a888', tone_up='#6a4a44', rough=0.34, wet=0.6, grain=0.5)
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=3, reach=0.98, thick=0.062, stride=0.5, lift=0.18, knee_up=0.35, spurs=0)
    with hang(move=(0.05 if a else 0, 0, 0), turn=0.08 * sw):
        r = 0.60 * (1.08 if a else 1 + (0.03 * math.sin(2 * t) if w else 0))
        c = v(-0.28, 0, 0.66)
        C.sac('bomb', c, r, hot, collar=m.flesh, squash=0.92, seed=2)
        gap = 1.10 if a else 1.0
        # The casing has burst into pieces and the pieces ride on the fire.
        for i, (el, az, k) in enumerate([(0.0, 0.3, 0.27)] + [(0.86, q * TAU / 5 + 0.3, 0.24) for q in range(5)] + [(1.42, q * TAU / 8 + 0.1, 0.20) for q in range(8)]):
            n = v(math.sin(el) * math.cos(az), math.sin(el) * math.sin(az), math.cos(el))
            C.shell(f'case{i}', c + v(n.x * r, n.y * r, n.z * r * 0.92) * 0.97 * gap, (k, k * 0.92, 0.09), iron, lambda p, rho, ang: (0.02 * fbm(p, 6, 3), {'tone': 0.8 * bell(rho - 0.86, 0.10)}),
                    outline=lambda q, i=i: 1 + 0.10 * np.cos(q * 5 + i) + 0.06 * np.cos(q * 3 + i * 2), rot=normal_rot(n, i * 0.9), steep=66, lip=0.05, nu=50, nv=26, depth=0.02, soft=(1.0, 3.5))
        f = [c + v(-r * 0.62, 0, r * 0.62), c + v(-r * 1.05, 0.10 * sw, r * 0.95), c + v(-r * 1.42, -0.12 * sw - 0.06, r * 0.90), c + v(-r * 1.62, -0.22 * sw - 0.02, r * 0.60)]
        tube('fuse', f, [0.075, 0.060, 0.050, 0.045], C.horn('cord', '#4a3420', '#b89a68', '#f0dcb0', rough=0.6, wet=0.0), lambda p, u, q: 0.012 * np.sin(u * 60 + q * 2), nu=18, nv=90, depth=0.01, tone=0.5)
        C.ball('spark', f[-1], 0.105 * (1.4 if a else 1.0), m.glow, nu=24, nv=16)
        for i in range(6):
            o = v(math.cos(i / 6 * TAU + t), math.sin(i / 6 * TAU + t), 0.3)
            thorn(f'sk{i}', f[-1] + o * 0.08, f[-1] + o * (0.24 if i % 2 else 0.17), 0.028, m.glow)
        with hang((0.25, 0, 0.5), turn=-0.12 * sw):
            H.cyclops(m, 0.56, 0.50, 0.37, open_=1.0 if a else 0.0, sway=0.12 * sw)
    return m


def b_burrower(t, w, a):
    # The Digger: a mole the size of a cow. Velvet, two shovels, and a nose you will not forget.
    m = Bug('#6a4628', '#140a04', '#fbe6ba', second='#4a2e18', lit='#ffb02e', flesh='#e08078', flesh_deep='#5a1c1e', eye='#ffd23f', tone_up='#a87848', horn=('#8a5a48', '#f0d8b8', '#fffaf0'))
    skin = C.flesh('moleskin', '#4a2f1e', '#140a05', '#8a6040', rough=0.6, wet=0.1)
    fur = C.horn('molefur', '#1c100a', '#5a3a24', '#b08458', rough=0.65, wet=0.05)
    soil = C.chitin('soil', '#5a3c22', '#1a0e06', '#a87c50', rough=0.9, wet=0.0)
    pink = C.flesh('shovel', '#e88a84', '#6a2024', '#ffd8cc', rough=0.35, wet=0.7, sss=0.3)
    sw = math.sin(t) if w else 0
    paws(m, t, w, [(-0.72, 0.40, -0.98, 0.72, 1.0)], 0.10, pink, stride=0.26, toes=4)
    rnd = np.random.default_rng(2)
    with hang(turn=0.05 * sw):
        with hang((-0.2, 0, 0.45), turn=tail_sway(t, w, 0.06)):
            C.ball('velvet', (-0.34, 0, 0.42), (0.88, 0.60, 0.46), skin, lambda p: 0.04 * fbm(p, 2.5, 3), nu=90, nv=60, depth=0.03)
            fuzz('coat', ((-0.34, 0, 0.42), (0.88, 0.60, 0.46)), 1500, 0.13, 0.016, fur, rnd, back=1.5)
            tube('tail', [(-1.16, 0, 0.34), (-1.36, 0.06 * sw, 0.32), (-1.56, -0.08 * sw, 0.26)], [0.085, 0.060, 0.025], pink, lambda p, u, q: 0.010 * np.sin(u * 40))
            for i in range(11):  # soil it brought up
                x, y = rnd.uniform(-0.95, 0.15), rnd.uniform(-0.36, 0.36)
                z = 0.42 + 0.46 * math.sqrt(max(0.05, 1 - ((x + 0.34) / 0.88) ** 2 - (y / 0.60) ** 2))
                k = rnd.uniform(0.045, 0.105)
                C.ball(f'clod{i}', (x, y, z + k * 0.3), (k, k * 0.9, k * 0.7), soil, lambda p, k=k: fbm(p / k, 1.4, 3) * k * 0.35, nu=24, nv=16)
        for s in (-1, 1):  # shovels
            o = 0.24 if a else 0.13 * math.sin(t + (math.pi if s > 0 else 0)) if w else 0
            sh, el, wr = v(0.22, s * 0.40, 0.46), v(0.40 + o * 0.6, s * 0.78, 0.44), v(0.72 + o, s * 0.86, 0.28)
            tube(f'da{s}', [sh, lerp(sh, el, 0.5) + v(0, 0, 0.03), el], [0.19, 0.20, 0.15], skin)
            fuzz(f'sleeve{s}', (tuple(lerp(sh, el, 0.55)), (0.25, 0.27, 0.22)), 260, 0.11, 0.015, fur, rnd, back=0.8)
            yaw = math.atan2(wr.y - el.y, wr.x - el.x) - s * 0.10
            C.ball(f'palm{s}', lerp(el, wr, 0.70) + v(0, 0, 0.02), (0.32, 0.27, 0.12), pink, lambda p: 0.03 * fbm(p, 4, 3) + 0.02 * np.cos(p[..., 1] * 30) * smooth(p[..., 0], 0.0, 0.2), rot=(0, 0.12, yaw), nu=60, nv=40, depth=0.02)
            for j in range(5):
                q = (j - 2) * 0.27 + yaw * 0.6
                b = wr + v(0.05 - 0.035 * abs(j - 2), (j - 2) * 0.105, 0)
                blade(f'dc{s}{j}', [b, b + v(math.cos(q), math.sin(q), 0.05) * 0.18, b + v(math.cos(q), math.sin(q), -0.22) * (0.40 - 0.035 * abs(j - 2))], 0.070, m.horn, squash=0.7, tone=(0.0, 0.5))
        with hang((0.3, 0, 0.5), turn=-0.10 * sw):
            H.starnose(m, 0.58, 0.46, 0.34, open_=1.0 if a else (0.5 + 0.5 * math.sin(2 * t) if w else 0.3))
    return m


def moth_wing(name, m, s, root, th, length, width, eye=True, lift=0.0):
    """A broad soft wing with a glowing eye on it, frayed along the back edge."""
    nu, nv = 120, 70
    U, K = np.meshgrid(np.linspace(0, 1, nu), np.linspace(-1, 1, nv), indexing='ij')
    half = width * (0.16 + 0.84 * np.sin(np.clip(U ** 0.85, 0, 1) * math.pi * 0.72)) * np.sqrt(np.clip(1.02 - U ** 7, 0, 1))
    fray = 1 - 0.20 * smooth(K, 0.4, 1.0) * np.abs(np.sin(U * 13)) - 0.10 * smooth(K, 0.4, 1.0) * (np.sin(U * 41) > 0.2)
    x = U * length
    y = K * half * np.where(K > 0, fray, 0.62) + width * 0.10
    fan = np.arctan2(y, x + 0.12)
    vein = np.zeros_like(U)
    for q in np.linspace(-0.55, 0.85, 8):
        vein = np.maximum(vein, bell(fan - q, 0.030))
    if eye:
        d = np.hypot((x - length * 0.62) / (length * 0.17), (y - width * 0.12) / (length * 0.15))
        slit = np.hypot((x - length * 0.62) / (length * 0.045), (y - width * 0.12) / (length * 0.12))
        spot = np.maximum(smooth(d, 0.70, 0.55) * smooth(slit, 0.8, 1.2), bell(d - 1.06, 0.10))
        ink = np.maximum(smooth(d, 1.0, 0.9) * smooth(d, 0.62, 0.74), smooth(slit, 1.15, 0.9))
    else:
        d = np.full_like(U, 9.0)
        spot, ink = np.zeros_like(U), np.zeros_like(U)
    z = root[2] + lift * U + 0.05 * np.sin(U * math.pi) + 0.02 * vein
    c, q = math.cos(th), math.sin(th)
    P = np.stack([root[0] + x * c - y * q * 1, root[1] + s * (x * q + y * c), z], -1)
    if s < 0:
        P = P[:, ::-1]
        flip = lambda f: f[:, ::-1]
    else:
        flip = lambda f: f
    tone = np.maximum(vein * smooth(d, 0.9, 1.25), spot)
    return C.sheet(name, P, m, tone=flip(tone), edge=flip(np.maximum(bell(np.abs(K) - 1, 0.10), bell(U - 1, 0.05))), cav=flip(np.maximum(ink, 0.55 * smooth(U, 0.30, 0.05))), wear=0.0)


def b_wraith(t, w, a):
    # The Moth: pale wings with two eyes that stare back. Half of it is somewhere else.
    m = Bug('#8a8cd0', '#17163a', '#ffffff', second='#5aa0b8', lit='#4affe0', flesh='#8a86b8', eye='#7affea', tone_up='#d0d4ff', horn=('#34345a', '#a8b0d8', '#ffffff'), sac=('#a8fff4', '#10b8b0', '#002020'))
    dust = C.membrane('dust', '#8088d8', '#2c3680', '#d8f4ff', lit='#1ad8e0', power=0.55, alpha=0.80, ink='#0c0e30')
    sw = math.sin(2 * t) if w else 0
    f = 0.16 * sw + (0.24 if a else 0)
    for s in (-1, 1):
        moth_wing(f'hw{s}', dust, s, (-0.20, 0.10, 0.70), 2.22 - f * 0.6, 1.10, 0.48, eye=False, lift=-0.05 + 0.12 * sw)
        moth_wing(f'fw{s}', dust, s, (0.10, 0.12, 0.80), 1.55 + 0.16 - f, 1.46, 0.64, lift=0.10 + 0.22 * sw)
    legs(m, t, False, pairs=3, xs=[0.30, 0.05, -0.2], reach=0.62, hip_y=0.16, thick=0.040, hip_z=0.45, knee_up=0.2, spurs=0)
    fur = C.horn('fur', '#5a5c96', '#c4c8f4', '#ffffff', rough=0.7, wet=0.0)
    rnd = np.random.default_rng(3)
    back(m, [(0.02, 0.62, 0.36, 0.30, 0.28, {}), (-0.36, 0.56, 0.32, 0.25, 0.23, dict(bands=0.24)), (-0.68, 0.48, 0.30, 0.20, 0.19, dict(bands=0.22)), (-0.96, 0.40, 0.22, 0.13, 0.13, dict(ribs=2))], keel=0.02, teeth=0.05)
    fuzz('ruff', ((0.10, 0, 0.62), (0.30, 0.32, 0.28)), 260, 0.17, 0.011, fur, rnd)
    H.moth(m, 0.42, 0.66, 0.29)
    for s in (-1, 1):  # feathered feelers
        b = v(0.50, s * 0.10, 0.84)
        pts = [b, b + v(0.24, s * 0.16, 0.10), b + v(0.42, s * 0.40, 0.04)]
        tube(f'fe{s}', pts, [0.022, 0.018, 0.010], m.horn, nu=12, nv=40)
        c, _ = C.spline(pts, 22)
        for i in range(3, 22, 2):
            d = (Vector(c[min(i + 1, 21)]) - Vector(c[i - 1])).normalized()
            n = v(-d.y, d.x, 0)
            for e in (-1, 1):
                thorn(f'fb{s}{i}{e}', Vector(c[i]), Vector(c[i]) + n * e * 0.10 + d * 0.06, 0.012, m.horn)
    return m


def b_webber(t, w, a):
    # The Weaver: a widow. Long legs, a black glass belly and a mark that glows.
    m = Bug('#20263f', '#030409', '#a4bcff', second='#30204a', lit='#24d8ff', lit_str=1.2, flesh='#34344e', eye='#3ae0ff', tone_up='#4a5a94', wet=1.0, rough=0.22, sac=('#90f4ff', '#0aa4e0', '#001a28'))
    hair = C.horn('hair', '#06070e', '#2a3150', '#8a9ad8', rough=0.5, wet=0.2)
    rnd = np.random.default_rng(6)
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=4, xs=[0.34, 0.14, -0.06, -0.26], reach=1.36, hip_y=0.26, thick=0.070, stride=0.4, fan=0.95, knee_up=0.62, spurs=1)
    with hang(turn=0.04 * sw):
        with hang((-0.1, 0, 0.5), turn=tail_sway(t, w, 0.10), pitch=0.12 if a else 0):
            def belly(p, rho, ang):
                x, y = p[..., 0], np.abs(p[..., 1])
                # A long hourglass down the back and three pairs of chevrons beside it.
                glass = y - (0.045 + 0.13 * np.abs(x + 0.06) ** 0.9)
                g = smooth(glass, 0.012, -0.02) * smooth(np.abs(x + 0.06), 0.42, 0.34)
                chev = 0
                for x0 in (0.18, -0.08, -0.32):
                    chev = np.maximum(chev, bell(x - x0 + 0.55 * (y - 0.26), 0.028) * smooth(y, 0.20, 0.26) * smooth(y, 0.46, 0.38))
                h = 0.03 * fbm(p, 4, 3) - 0.03 * g - 0.02 * chev + 0.015 * np.cos(x * 30) * smooth(rho, 0.5, 0.8)
                return h, {'lit': np.maximum(g, 0.8 * chev), 'tone': 0.30 * smooth(rho, 0.5, 0.0) - 0.4 * smooth(rho, 0.8, 1.0)}
            C.shell('belly', (-0.66, 0, 0.56), (0.62, 0.55, 0.50), m.shell, belly, outline=lambda q: 1 - 0.14 * smooth(np.abs(ang_(q)), 2.0, 3.1), steep=88, lip=0.05, nu=150, nv=70, depth=0.03, soft=(1.0, 3.5))
            q = rnd.uniform(0, TAU, 190)
            b = np.stack([-0.66 + np.cos(q) * 0.58, np.sin(q) * 0.52, rnd.uniform(0.55, 0.75, 190)], 1)
            C.bristles('bh', b, b + np.stack([np.cos(q) * 0.12 - 0.04, np.sin(q) * 0.13, rnd.uniform(0, 0.06, 190)], 1), 0.010, hair, sides=4)
            C.sac('silk', (-1.26, 0, 0.52), 0.12, m.glow, collar=m.flesh, seed=2)
            for s in (-1, 1):
                thorn(f'sp{s}', (-1.24, s * 0.10, 0.48), (-1.44, s * 0.15, 0.50), 0.035, m.horn)
        plate(m, 'thorax', (0.12, 0, 0.52), (0.40, 0.38, 0.30), ribs=5, keel=0.0, teeth=0.0, marks=0.0)
        with hang((0.3, 0, 0.5), move=(0.08 if a else 0, 0, 0), turn=-0.10 * sw):
            H.widow(m, 0.50, 0.50, 0.32, open_=1.0 if a else 0.0, sway=0.15 * sw, hair=hair)
    return m


def b_medic(t, w, a):
    # The Mender: an axolotl in mother-of-pearl, with its heart worn on the outside.
    m = Bug('#cfc6bc', '#3a2a30', '#ffffff', second='#b497a4', lit='#ff3a6a', flesh='#d2707e', flesh_deep='#5a1a2a', eye='#3ae8a0', tone_up='#fffaf0', horn=('#8a6a5a', '#e4cfa8', '#fffdf4'), sac=('#ff7a80', '#ff0a36', '#2a0008'), wet=1.0, rough=0.24)
    pearl = C.flesh('pearl', '#eebfc0', '#7a3448', '#fff0ee', rough=0.24, wet=1.0, sss=0.2, scale=0.7)
    fin = C.membrane('fin', '#ffb8c4', '#c0607c', '#ff4a78', alpha=0.95)
    sw = math.sin(t) if w else 0
    beat = 1.18 if a else 1 + (0.06 * max(0, math.sin(2 * t)) if w else 0)
    paws(m, t, w, [(0.26, 0.30, 0.42, 0.80, 1.0), (-0.52, 0.28, -0.62, 0.78, 1.0)], 0.092, pearl, stride=0.42, toes=4)
    way = lambda u: v(0.40 - 1.72 * u, 0.26 * math.sin((t if w else 0.6) + u * 4.4) * max(0.0, u - 0.25) ** 1.1 * 1.3, 0.46 - 0.16 * u)
    pts = [way(u) for u in np.linspace(0, 1, 9)]
    rad = [0.26, 0.34, 0.38, 0.36, 0.28, 0.20, 0.13, 0.08, 0.03]
    tube('trunk', pts, rad, pearl, lambda p, u, q: 0.018 * np.sin(u * 60) * smooth(np.abs(q), 0.6, 1.4), nu=60, nv=130, depth=0.025)
    # The paddle: a soft fin on both sides of the tail.
    c, _ = C.spline(pts, 80)
    U, K = np.meshgrid(np.arange(38, 80), np.linspace(-1, 1, 40), indexing='ij')
    mid = np.array(c)[U]
    u = (U - 38) / 41
    wide = 0.34 * np.sin(np.clip(u * 0.86 + 0.10, 0, 1) * math.pi) ** 0.8 * (1 + 0.04 * np.sin(u * 40))
    P = mid + np.stack([-0.10 * np.abs(K) * wide, K * wide, 0.05 - 0.05 * np.abs(K)], -1)
    P[..., 0] -= 0.16 * u ** 3
    C.sheet('paddle', P, fin, thick=0.015, tone=np.maximum(0.7 * smooth(np.cos(np.abs(K) * 3 + u * 60), 0.6, 1.0) * smooth(np.abs(K), 0.3, 0.6), 0), edge=smooth(np.abs(K), 0.88, 1.0), cav=0.0, wear=0.0)
    with hang(turn=0.05 * sw):
        U, V = np.meshgrid(np.linspace(0, TAU, 90, endpoint=False), np.linspace(0.02, 1, 40), indexing='ij')
        hx = (13 * np.cos(U) - 5 * np.cos(2 * U) - 2 * np.cos(3 * U) - np.cos(4 * U)) / 16
        hy = np.sin(U) ** 3
        k = 0.36 * beat
        z = 0.72 + 0.28 * beat * np.sqrt(np.clip(1 - V ** 2.4, 0, 1))
        C.surface('heart', np.stack([-0.10 + (hx * V + 0.10) * k, hy * V * k, z], -1), m.glow, lambda p: 0.02 * fbm(p, 5, 3), depth=0.02)
        U2 = np.linspace(0, TAU, 60)
        ring = np.stack([-0.10 + ((13 * np.cos(U2) - 5 * np.cos(2 * U2) - 2 * np.cos(3 * U2) - np.cos(4 * U2)) / 16 * 1.05 + 0.10) * k, np.sin(U2) ** 3 * 1.05 * k, np.full(60, 0.74)], 1)
        tube('lip', [tuple(p) for p in ring], [0.045] * 4, m.flesh, lambda p, u, q: fbm(p, 6, 3) * 0.02, nu=16, nv=150)
        with hang((0.35, 0, 0.5), turn=-0.12 * sw):
            H.axolotl(m, 0.68, 0.48, 0.36, open_=1.0 if a else 0.0, sway=0.10 * sw + (0.25 if a else 0))
    return m


def b_sludger(t, w, a):
    # The Slurper: a slug under a mossy shell. Everything it touches stays wet.
    m = Bug('#7a6a34', '#170f03', '#fff0b8', second='#4f641e', lit='#a8ff1e', flesh='#7c9a2c', flesh_deep='#26350a', eye='#ff8a1e', tone_up='#c8ae56', horn=('#3a3010', '#b7a86a', '#fbf6d0'), frost=0.7, settle=('#4c7a14', '#a4d83a', 0.2), cling=0.2, sac=('#e8ff20', '#34c000', '#0a1c00'))
    goo = C.slime('slime', '#6fae1c', '#22400a', '#e2ff7a', power=0.10)
    sq = 1 + (0.06 * math.sin(t) if w else 0.05 if a else 0)
    sw = math.sin(t) if w else 0

    def skirt(q):
        aa = np.abs(ang_(q))
        tail = smooth(aa, 1.7, math.pi)
        return 1 - 0.30 * tail * smooth(np.abs(np.sin(q)), 0.02, 0.6) + 0.10 * tail + 0.035 * np.sin(q * 11 + 1 + t)

    def hide(p, rho, ang):
        return 0.05 * np.sin(np.abs(p[..., 1]) * 22 + 3 * fbm(p, 2.6, 2)) * smooth(rho, 0.98, 0.6) + 0.08 * bell(rho - 0.94, 0.09) + fbm(p, 5, 3) * 0.04
    C.shell('foot', (-0.10, 0, 0.05), (1.10 * sq, 0.66 / sq, 0.36), goo, hide, outline=skirt, nu=170, nv=64, flat=1.2, lip=0.10, depth=0.03, soft=(1.2, 4.0))
    with hang((-0.25, 0, 0.4), turn=0.08 * sw, roll=0.05 * sw):
        turns, g_ = 3.6, math.log(1.75) / TAU
        nv, nu = 260, 44
        th = np.linspace(0, turns * TAU, nv)
        g = np.exp(g_ * (th - th[-1]))
        ph = th - th[-1] - 0.55
        cx, cy = -0.30, 0.02
        c = np.stack([cx + np.cos(ph) * 0.40 * g, cy + np.sin(ph) * 0.40 * g, 0.42 + 0.55 * (1 - g) ** 1.1], 1)
        rad = np.stack([np.cos(ph), np.sin(ph), np.zeros_like(ph)], 1)
        q = np.arange(nu) / nu * TAU
        tr = 0.285 * g * (1 + 0.18 * np.exp(-(th[-1] - th) * 5))
        P = c[None] + tr[None, :, None] * (np.cos(q)[:, None, None] * rad[None] + np.sin(q)[:, None, None] * np.array([0, 0, 1.0]) * 0.86)
        A, TH, G = np.broadcast_to(q[:, None], P.shape[:2]), np.broadcast_to(th[None], P.shape[:2]), np.broadcast_to(g[None], P.shape[:2])

        def whorl(p):
            rib = np.sin(TH * 7 + 1.1 * np.cos(A - 0.6) + 1.5 * fbm(p, 2, 2))
            knob = smooth(np.cos(TH * 3.5), 0.4, 1.0) * bell(ang_(A - 0.62), 0.35)
            seam, out = ang_(A - 2.35), ang_(A - 0.75)
            return G * (0.030 * rib + 0.12 * knob) + fbm(p, 5, 3) * 0.03 * np.sqrt(G), {
                'tone': 0.7 * bell(out, 0.55) - 1.2 * smooth(seam, -0.75, -0.05) * smooth(seam, 1.2, 0.6) - 0.6 * smooth(out, -0.6, -1.0) * smooth(A, -0.9, -0.4) + 0.25 * rib,
                'lit': 0.8 * bell(seam + 0.05, 0.12) * smooth(fbm(p, 3, 2, seed=2), -0.2, 0.1)}
        C._tube('whorl', P, c, m.shell, whorl, 0.03, (1.0, 3.5), {})
        for i in range(6):
            t_ = th[-1] - 0.5 - i * TAU / 5.2
            k = math.exp(g_ * (t_ - th[-1]))
            z = t_ - th[-1] - 0.55
            b = v(cx + math.cos(z) * 0.60 * k, cy + math.sin(z) * 0.60 * k, 0.42 + 0.55 * (1 - k) ** 1.1 + 0.16 * k)
            thorn(f'ws{i}', b, b + v(math.cos(z), math.sin(z), 0.55) * 0.20 * k ** 0.8, 0.062 * k ** 0.8, m.horn)
    boils(m, [(-0.92, 0.18, 0.20, 0.10), (-0.80, -0.30, 0.22, 0.075), (0.34, 0.42, 0.22, 0.07), (0.30, -0.44, 0.22, 0.085)], collar=goo)
    with hang((0.45, 0, 0.3), move=(0.10 if a else 0.03 * sw, 0, 0), turn=-0.12 * sw):
        C.ball('blob', (0.70, 0, 0.33), (0.35, 0.32, 0.25), goo, lambda p: 0.03 * np.sin(p[..., 0] * 26) + fbm(p, 5, 3) * 0.04, nu=70, nv=46, depth=0.03)
        for s in (-1, 1):
            e = v(1.02, s * 0.26, 0.78)
            tube(f'stalk{s}', [(0.78, s * 0.11, 0.48), (0.88, s * 0.18, 0.66), e], [0.070, 0.052, 0.044], goo, nu=20, nv=36)
            C.eye(f'eye{s}', e + v(0.02, s * 0.01, 0.04), 0.105, (0.55, s * 0.25, 0.8), m.eye, goo)
        H.slug(m, 0.70, 0.33, 0.32, open_=1.0 if a else 0.0)
    return m


def b_icer(t, w, a):
    # The Frostling: a hedgehog of ice with tusks. Every spike points at you sooner or later.
    m = Bug('#6a9cc8', '#12284a', '#ffffff', second='#4f7eb4', lit='#5ad8ff', flesh='#8aa4c0', eye='#ffb84a', tone_up='#d0ecff', horn=('#6a8cb0', '#d0ebfa', '#ffffff'), frost=1.0, settle=('#bfe0f2', '#ffffff', 0.7), cling=0.9)
    ice = C.ice('ice', deep='#0b4f98', mid='#5cc4f6', tip='#f4fcff', lit='#2fbcff', power=0.7, clear=0.72)
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=2, xs=[0.34, -0.48], reach=0.92, hip_y=0.42, thick=0.115, stride=0.34, knee_up=0.16, fan=0.3, spurs=0)
    k = 1.22 if a else 1 + (0.03 * math.sin(2 * t) if w else 0)
    rnd = random.Random(6)
    with hang(turn=0.06 * sw):
        with hang((-0.1, 0, 0.45), turn=tail_sway(t, w, 0.06)):
            c, rad = v(-0.28, 0, 0.40), v(0.74, 0.62, 0.42)
            C.ball('hump', c, tuple(rad), m.shell, lambda p: 0.05 * fbm(p, 3, 3), nu=90, nv=60, depth=0.03)
            # Rings of spikes, from the rim to the top: the lower ones lie flat, the upper ones stand.
            for j, (el, n, ln, r) in enumerate(((1.46, 13, 0.62, 0.105), (1.02, 10, 0.54, 0.115), (0.58, 7, 0.46, 0.115), (0.12, 3, 0.42, 0.105))):
                for i in range(n):
                    az = (i + 0.5 * (j % 2)) / n * TAU
                    if j < 2 and abs(ang_(az)) < 0.62:
                        continue  # room for the head
                    o = v(math.sin(el) * math.cos(az), math.sin(el) * math.sin(az), math.cos(el))
                    b = c + v(o.x * rad.x, o.y * rad.y, o.z * rad.z) * 0.88
                    d = (o + v(-0.42, 0, 0.12)).normalized()
                    C.crystal(f'sp{j}{i}', b, b + d * ln * k * rnd.uniform(0.82, 1.15), r, ice, sides=5, seed=j * 20 + i, cut=0.55)
        with hang((0.35, 0, 0.45), turn=-0.10 * sw, move=(0.06 if a else 0, 0, 0)):
            H.walrus(m, 0.62, 0.48, 0.37, open_=1.0 if a else 0.0)
    return m


def roll_bands(m, n=8):
    """The Pillbug's hoops, front to back: x, half length, half width, height."""
    return [(0.50 - i * 0.195, 0.175, 0.66 - 0.018 * (i - 2.8) ** 2, 0.46 - 0.012 * (i - 2.8) ** 2) for i in range(n)]


def b_roller(t, w, a):
    # The Pillbug: hoops of frosted steel. When it curls up it is a wrecking ball.
    m = Bug('#456a92', '#07101f', '#f0f8ff', second='#2e4a74', lit='#5ad8ff', flesh='#5a6a80', eye='#8af0ff', tone_up='#8cb8e0', horn=('#3a5270', '#a4c4dc', '#ffffff'), frost=0.55, settle=('#a8cfe8', '#ffffff', 0.7), cling=0.2, rough=0.26, wet=0.9)
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=4, xs=[0.36, 0.08, -0.22, -0.52], reach=0.94, hip_y=0.50, hip_z=0.25, thick=0.066, stride=0.3, knee_up=0.18, spurs=0)
    with hang(turn=0.05 * sw):
        bands = roll_bands(m)
        front = None
        for i, (x, rx, ry, rz) in enumerate(bands):
            y = 0.03 * math.sin(t - i * 0.7) if w else 0
            plate(m, f'band{i}', (x, y, 0.30), (rx * 1.25, ry, rz), over=front, ribs=2, keel=0.06, teeth=0.0, seed=i, lip=0.10, marks=0.9 if i in (1, 3, 5) else 0.0, size=(0.40, 0.10), at=(-0.1, 0.55), steep=86, flat=1.35)
            front = (x, rx * 1.25, ry)
            for s in (-1, 1):
                b = v(x - 0.05, y + s * ry * 0.93, 0.30)
                thorn(f'bs{i}{s}', b, b + v(-0.12, s * 0.12, 0.03), 0.050, m.horn)
        with hang((0.6, 0, 0.3), move=(0.05 if a else 0, 0, 0), turn=-0.10 * sw):
            H.pangolin(m, 0.74, 0.32, 0.30, open_=1.0 if a else 0.0)
    return m


def b_mimic(t, w, a):
    # The Gobbler: the supply crate you were running to. The latches were its eyes.
    m = Bug('#4a5a34', '#0c1006', '#c4cf9c', second='#39452a', lit='#ffb01e', flesh='#a83a4a', flesh_deep='#3a0814', eye='#ffb01e', tone_up='#6a7c48')
    steel = C.metal('steel', '#7c8078', '#141612', '#e4e8dc')
    paint = C.chitin('crate', '#4c5c36', '#10140a', '#aab488', second='#3c482c', rough=0.42, wet=0.2, grain=0.4, scale=1.1)
    yellow = C.chitin('hazard', '#d9a01a', '#3a2604', '#ffe49a', rough=0.42, wet=0.2, grain=0.3)
    black = C.chitin('stripe', '#1a1a14', '#050504', '#5a5a4a', rough=0.5, wet=0.2, grain=0.3)
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=3, xs=[0.34, -0.10, -0.52], reach=1.10, hip_y=0.50, hip_z=0.34, thick=0.088, stride=0.5, lift=0.18, knee_up=0.42)
    gape = 1.05 if a else 0.58 + (0.07 * math.sin(2 * t) if w else 0)
    with hang(turn=0.06 * sw):
        _box('hull', (-0.10, 0, 0.36), (1.50, 1.14, 0.42), paint)
        for s in (-1, 1):
            for x in (-0.62, 0.42):
                _box(f'rib{s}{x}', (x, s * 0.58, 0.36), (0.13, 0.05, 0.44), steel)
        C.ball('throat', (-0.02, 0, 0.56), (0.66, 0.50, 0.12), m.flesh, lambda p: 0.03 * np.sin(p[..., 0] * 22), nu=60, nv=40, depth=0.02)
        tube('tongue', [(-0.30, 0, 0.64), (0.20, 0.03, 0.74), (0.66, 0.05 + 0.08 * sw, 0.72), (0.98 + (0.2 if a else 0), -0.04 - 0.12 * sw, 0.50)], [0.17, 0.17, 0.14, 0.07], m.flesh, lambda p, u, q: 0.025 * np.sin(u * 40) - 0.035 * bell(q, 0.25), squash=0.55, nu=36, nv=80, depth=0.02)
        for i in range(6):  # lower teeth along the front, and down the sides
            y = -0.45 + i * 0.18
            thorn(f'tl{i}', (0.58, y, 0.55), (0.72 + 0.03 * (i % 2), y * 1.06, 0.76), 0.060, m.horn)
        for s in (-1, 1):
            for i in range(4):
                thorn(f'ts{s}{i}', (0.42 - i * 0.20, s * 0.50, 0.55), (0.44 - i * 0.20, s * 0.62, 0.74), 0.050, m.horn)
        # The lid is hinged at the back and gapes to the front.
        with hang((-0.82, 0, 0.60), pitch=-gape):
            _box('lid', (-0.14, 0, 0.72), (1.42, 1.14, 0.17), paint)
            for x in (-0.62, 0.36):
                _box(f'lr{x}', (x, 0, 0.82), (0.13, 1.16, 0.06), paint)
            for i in range(5):
                _box(f'hz{i}', (-0.13, -0.40 + i * 0.20, 0.82), (0.60, 0.20, 0.05), yellow if i % 2 == 0 else black, edge=0.04)
            for sx in (-0.78, 0.50):
                for s in (-1, 1):
                    _box(f'cn{sx}{s}', (sx, s * 0.50, 0.79), (0.16, 0.16, 0.09), steel)
            for i in range(6):
                y = -0.45 + i * 0.18
                thorn(f'tu{i}', (0.54, y, 0.64), (0.70, y, 0.52), 0.058, m.horn)
            for s in (-1, 1):
                C.eye(f'eye{s}', (0.40, s * 0.28, 0.88), 0.135, (0.5, s * 0.1, 0.85), m.eye, m.flesh)
    return m


def b_parasite(t, w, a):
    # The Tick: drinks until it shines.
    m = Bug('#6a1a16', '#120101', '#ffc4a8', second='#3a0c10', lit='#ff3a1e', flesh='#c02a26', flesh_deep='#3a0204', eye='#6affd0', tone_up='#b03a2a')
    blood = C.flesh('blood', '#c8201c', '#4a0406', '#ff9a80', veins='#5a0408', rough=0.16, wet=1.0, sss=0.3, lit='#ff2a12', lit_str=0.8)
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=4, xs=[0.26, 0.08, -0.10, -0.28], reach=1.20, hip_y=0.28, hip_z=0.3, thick=0.085, stride=0.42, fan=0.95, knee_up=0.38, spurs=0)
    with hang(turn=0.08 * sw):
        k = 1.06 if a else 1 + 0.03 * sw
        C.ball('belly', (-0.26, 0, 0.44), (0.66 * k, 0.60 * k, 0.46), blood, lambda p: (0.03 * np.cos(np.arctan2(p[..., 1], p[..., 0]) * 9) * smooth(np.hypot(p[..., 0], p[..., 1]), 0.1, 0.4) + 0.03 * fbm(p, 3, 3), {'lit': 0.4 * smooth(np.hypot(p[..., 0], p[..., 1]), 0.45, 0.0)}), nu=100, nv=66, depth=0.03)
        plate(m, 'scute', (0.16, 0, 0.62), (0.34, 0.40, 0.24), ribs=3, teeth=0.18, keel=0.05)
        H.tick(m, 0.50, 0.42, 0.36, open_=1.0 if a else 0.0)
    return m


def b_mutant(t, w, a):
    # The Crusher: skin turned inside out, shell in the wrong places, and one claw that never stopped growing.
    m = Bug('#a8342c', '#180303', '#ffdcc4', second='#701a38', lit='#ffa01e', flesh='#c05a4a', eye='#8aff5a', tone_up='#ea7a5a', horn=('#4a2018', '#d8a884', '#fff2dc'))
    raw = C.flesh('raw', '#c85a4c', '#4a0c10', '#ffc8a8', veins='#6a1024', rough=0.26, wet=1.0, sss=0.25, scale=0.8)
    sw = math.sin(t) if w else 0
    paws(m, t, w, [(0.30, 0.46, 0.56, 0.90, 0.85), (-0.62, 0.42, -0.86, 0.92, 1.1)], 0.135, raw, stride=0.32, brace=0.12, claw=m.horn)
    knots = np.array([(0.30, 0.42, 0.25), (-0.10, -0.34, 0.36), (-0.45, 0.22, 0.32), (0.16, -0.10, 0.44), (-0.55, -0.30, 0.22), (0.02, 0.30, 0.42)])
    with hang(move=(0.08 if a else 0, 0, 0), turn=0.05 * sw):
        with hang((-0.2, 0, 0.45), turn=tail_sway(t, w, 0.06)):
            C.ball('torso', (-0.30, 0.02, 0.50), (0.84, 0.62, 0.46), raw, lambda p: bumps(p, knots, 0.24, 0.13) + 0.05 * fbm(p, 3, 4), nu=130, nv=88, depth=0.04)
            C.ball('shoulder', (0.10, 0.46, 0.62), (0.44, 0.40, 0.38), raw, lambda p: 0.10 * fbm(p, 3.4, 4), nu=80, nv=54, depth=0.04)
            # Bits of the shell it once had, grown in crooked.
            for i, (x, y, z, rx, ry, yaw, roll) in enumerate(((-0.20, -0.26, 0.86, 0.34, 0.24, 0.5, 0.45), (-0.62, 0.16, 0.80, 0.30, 0.26, -0.5, -0.25), (-0.94, -0.12, 0.62, 0.26, 0.24, 0.2, 0.2), (0.18, 0.56, 0.90, 0.28, 0.22, 0.9, -0.4))):
                C.shell(f'scab{i}', (x, y, z), (rx, ry, 0.16), m.shell, lambda p, rho, ang: (0.04 * fbm(p, 5, 3) + 0.03 * bell(rho - 0.88, 0.08), {'tone': 0.7 * bell(rho - 0.88, 0.09)}), outline=lambda q, i=i: 1 + 0.12 * np.cos(q * 4 + i * 2), rot=(roll, 0, yaw), steep=74, lip=0.07, nu=70, nv=34, depth=0.03, soft=(1.0, 3.5))
            for i, (x, y, z, dx, dy, ln) in enumerate(((-0.30, 0.10, 0.98, -0.5, 0.3, 0.42), (-0.64, -0.16, 0.86, -0.6, -0.5, 0.36), (-0.02, -0.46, 0.80, -0.2, -0.9, 0.34), (-0.90, 0.20, 0.66, -0.8, 0.5, 0.30))):
                b = v(x, y, z - 0.06)
                thorn(f'bone{i}', b, b + v(dx, dy, 0.55).normalized() * ln, 0.085, m.horn, rings=3)
            boils(m, [(-0.44, -0.40, 0.74, 0.095), (-0.78, 0.36, 0.66, 0.075), (-0.10, 0.06, 0.97, 0.070)], collar=raw)
        o = 0.10 if a else 0.04 * sw
        claw(m, 'big', (0.22, 0.52, 0.62), (0.52 + o * 0.6, 1.02, 0.64), (0.95 + o, 0.94, 0.54), 0.98, open_=0.55 if a else 0.24, thick=0.150, teeth=3, mat=raw)
        claw(m, 'small', (0.30, -0.42, 0.52), (0.52, -0.66, 0.48), (0.74 - o * 0.4, -0.60, 0.40), 0.28, open_=0.35, thick=0.060, teeth=1, mat=raw)
        with hang((0.3, 0, 0.55), turn=-0.08 * sw):
            H.crooked(m, 0.58, 0.54, 0.38, open_=1.0 if a else 0.0)
    return m


def b_blob(t, w, a):
    # The Jelly: it kept what it could not digest.
    m = Bug('#1f8a78', '#032420', '#c8ffe8', lit='#6affc0', flesh='#2a9a86', eye='#ffe06a', sac=('#f4ffa0', '#5ac83a', '#02281c'))
    jelly = C.slime('jelly', '#1c9a82', '#05382f', '#c4ffe4', power=0.14, clear=0.5)
    s1 = 1 + (0.07 * math.sin(t) if w else 0.08 if a else 0)

    def rim(q):
        return 1 + 0.05 * np.sin(q * 3 + t) + 0.03 * np.sin(q * 7 - t * 2) + 0.015 * np.sin(q * 13)

    def skin(p, rho, ang):
        h = 0.10 * bell(rho - 0.88, 0.10) - 0.05 * bell(rho - 0.66, 0.10) + 0.03 * fbm(p, 2.4, 3, seed=2)
        h = h + bumps(p, np.array([(0.42, 0.40, 0.3), (-0.46, 0.38, 0.3), (-0.55, -0.22, 0.32), (0.10, -0.60, 0.25), (0.02, 0.62, 0.25), (0.48, -0.36, 0.3)]), 0.12, 0.07)
        return h, {'tone': 0.0}
    C.shell('jelly', (0, 0, 0.10), (0.94 * s1, 0.90 / s1, 0.58), jelly, skin, outline=rim, steep=88, nu=170, nv=70, lip=0.12, flat=1.3, depth=0.05, soft=(1.6, 5.0))
    C.sac('core', (-0.16, 0.02, 0.66), 0.27, m.glow, collar=jelly, squash=0.6, seed=1)
    boils(m, [(-0.52, 0.34, 0.50, 0.085), (-0.62, -0.24, 0.46, 0.10), (0.02, -0.58, 0.46, 0.075), (0.06, 0.58, 0.45, 0.085), (0.36, 0.44, 0.45, 0.06)], collar=jelly)
    bone_ = m.horn
    tube('b1', [(-0.40, -0.36, 0.60), (-0.18, -0.42, 0.66), (0.06, -0.34, 0.64)], [0.045, 0.032, 0.045], bone_, nu=14, nv=30)
    for e in ((-0.42, -0.33), (-0.41, -0.40), (0.07, -0.31), (0.08, -0.38)):
        C.ball(f'bk{e}', (e[0], e[1], 0.63), 0.045, bone_, nu=14, nv=10)
    tube('b2', [(-0.38, 0.22, 0.60), (-0.30, 0.42, 0.62), (-0.12, 0.50, 0.60)], [0.035, 0.026, 0.03], bone_, nu=14, nv=30)
    for s in (-1, 1):
        C.eye(f'eye{s}', (0.48, s * 0.30, 0.58), 0.165 - 0.030 * s, (0.6, s * 0.2, 0.75), m.eye, jelly)
    # Eyes of others, wherever they ended up.
    for i, (x, y, r) in enumerate(((0.62, 0.04, 0.085), (0.20, -0.10, 0.100), (0.24, 0.62, 0.075), (-0.20, -0.66, 0.090), (-0.66, 0.06, 0.070))):
        C.eye(f'eyo{i}', (x, y, 0.60 - 0.16 * (x * x + y * y)), r, (0.4 * x + 0.3, 0.6 * y, 0.85), m.eye, jelly)
    return m


def b_psyker(t, w, a):
    # The Thinker: a brain that left its body behind. The jar is only there to keep the rest of us out.
    m = Bug('#6a3aa4', '#0e041c', '#ecd0ff', second='#4a2484', lit='#e05aff', lit_str=1.2, flesh='#a86ac0', eye='#ffe06a', tone_up='#a878e8', sac=('#ff9aff', '#c010ff', '#16002a'))
    bob = 0.05 * math.sin(t) if w else 0
    z0 = 0.62 + bob
    fold = C.maze(0.115, 1.6, seed=8, n=400)
    grey = C.flesh('brain', '#e0709a', '#54103c', '#ffd0dc', veins='#8a1850', rough=0.24, wet=1.0, sss=0.1, lit='#d020ff', lit_str=0.8)
    for i in range(7):  # nerves trail under it
        base = math.pi * 0.52 + i / 6 * math.pi * 0.96
        pts, rad = [], []
        for j in range(5):
            u = j / 4
            q = base + math.sin(t + i * 1.9 + u * 3) * 0.28 * u
            d = 0.42 + u * (0.66 + (0.12 if a else 0))
            pts.append((math.cos(q) * d, math.sin(q) * d, z0 - 0.16 - u * 0.34))
            rad.append(0.075 * (1 - u * 0.72))
        tube(f'nerve{i}', pts, rad, m.flesh, lambda p, u, q_: 0.012 * np.sin(u * 60), nu=18, nv=70, depth=0.01)
        C.ball(f'nt{i}', pts[-1], 0.052, m.glow, nu=18, nv=12)

    def ring(p, rho, ang):
        rib = np.cos(ang * 10)
        return 0.04 * smooth(rib, 0.2, 1.0) * smooth(rho, 0.6, 0.8) + 0.03 * fbm(p, 4, 3) + 0.05 * bell(rho - 0.92, 0.06), {'tone': 0.8 * smooth(rib, 0.4, 1.0) * smooth(rho, 0.6, 0.8) - 0.7 * smooth(rho, 0.74, 0.60), 'lit': 0.9 * smooth(-rib, 0.80, 1.0) * smooth(rho, 0.72, 0.80) * smooth(rho, 0.96, 0.88)}
    C.shell('collar', (0, 0, z0 - 0.16), (0.72, 0.66, 0.40), m.shell, ring, outline=lambda q: 1 + 0.05 * np.cos(q * 10), nu=150, nv=60, flat=1.8, lip=0.10, depth=0.03, soft=(1.0, 3.5))
    for i in range(5):
        q = math.pi * (0.45 + 1.10 * i / 4)
        b = v(math.cos(q) * 0.66, math.sin(q) * 0.60, z0 + 0.02)
        thorn(f'cs{i}', b, b + v(math.cos(q), math.sin(q), 0.35) * 0.22, 0.060, m.horn, rings=2)
    for s in (-1, 1):
        def rel(p, s=s):
            x, y = p[..., 0] + 0.08 * fbm(p, 2.4, 2, seed=1), p[..., 1] + 0.08 * fbm(p, 2.4, 2, seed=2)
            f = fold(x, y + s * 0.4)
            up = smooth(p[..., 2], -0.12, 0.06)
            return 0.030 * np.sign(f) * np.abs(f) ** 0.6 * up, {'lit': 0.55 * smooth(f, -0.55, -1.0) * up, 'tone': 0.5 * smooth(f, 0.2, 0.9) - 1.4 * smooth(f, 0.0, -0.6) * up}
        C.ball(f'lobe{s}', (-0.02, s * 0.185, z0 + 0.22), (0.44, 0.215, 0.30), grey, rel, nu=130, nv=86, depth=0.03, soft=(1.2, 4.0))
    with hang((0.4, 0, z0), turn=0):
        for s in (-1, 1):
            C.eye(f'eye{s}', (0.54, s * 0.23, z0 + 0.10), 0.115, (0.7, s * 0.3, 0.65), m.eye, m.flesh)
        H.beard(m, 0.44, z0 - 0.02, 0.36, open_=1.0 if a else 0.0, sway=0.25 * math.sin(t) if w else 0.1)
    return m


def gilt(m, own):
    """Gold as you imagine it (art/loot): some of its color comes from itself, or it turns brown at night."""
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    b.inputs['Metallic'].default_value = 0.45
    src = b.inputs['Base Color'].links[0].from_socket
    add = t.nodes.new('ShaderNodeEmission')
    add.inputs['Strength'].default_value = own
    t.links.new(src, add.inputs['Color'])
    mix, out = t.nodes.new('ShaderNodeAddShader'), next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL')
    t.links.new(b.outputs[0], mix.inputs[0])
    t.links.new(add.outputs[0], mix.inputs[1])
    t.links.new(mix.outputs[0], out.inputs['Surface'])


def b_goldback(t, w, a):
    # The Goldback: a scarab that has eaten coins all its life. The gold shows through the crack in its shell, and it runs.
    m = Bug('#c46e00', '#351000', '#ffd460', second='#a85400', lit='#ffc020', lit_str=2.6, flesh='#6a3410', eye='#5af0ff', tone_up='#f59e00', rough=0.20, wet=0.8,
            horn=('#6a3a08', '#e89a18', '#ffe07a'), sac=('#fff0a0', '#ffa200', '#4a1c00'))
    gold = C.chitin('coin', '#ffc400', '#6a2c00', '#fff6b8', tone_up='#ffe04a', second='#ffb000', rough=0.2, wet=0.6, grain=0.1, worn=0.4)
    low = C.chitin('coinlow', '#9a5200', '#2a1000', '#d89a20', rough=0.4, wet=0.2, grain=0.1)
    for part, own in ((m.shell, 0.08), (m.limb, 0.05), (gold, 0.34)):
        gilt(part, own)
    gem = C.ice('gem', deep='#0628a0', mid='#1a86ff', tip='#8ad8ff', lit='#1a86ff', power=0.9)
    sw = math.sin(t) if w else 0
    legs(m, t, w, pairs=3, xs=[0.40, -0.02, -0.46], reach=1.20, hip_y=0.52, hip_z=0.32, thick=0.085, stride=0.66, lift=0.20, knee_up=0.34, spurs=0)
    puff = 1 + (0.025 * math.sin(2 * t) if w else 0)
    X, Z, RX, RY, RZ = -0.24, 0.42, 0.86 * puff, 0.80 * puff, 0.66 * puff
    with hang(move=(0.05 if a else 0, 0, 0), turn=0.08 * sw):
        with hang((0.1, 0, 0.45), turn=tail_sway(t, w, 0.07)):
            def rel(p, rho, ang):
                x, y = p[..., 0], p[..., 1]
                ay = np.abs(y)
                gap = 0.022 + 0.085 * smooth(x, 0.30, -0.85)  # the wing cases stand open towards the tail
                line = np.cos((ay - gap) / RY * 5.2 * math.pi)
                h = 0.030 * line * smooth(ay, gap + 0.02, gap + 0.10) * smooth(rho, 0.98, 0.8) - 0.13 * smooth(ay, gap + 0.035, gap - 0.03) + 0.06 * bell(ay - gap - 0.055, 0.045) + 0.045 * bell(rho - 0.92, 0.06) + fbm(p, 5, 3) * 0.018
                tone = 0.55 * line * smooth(ay, gap + 0.05, gap + 0.12) + 0.9 * bell(ay - gap - 0.06, 0.05) - 0.9 * smooth(rho, 0.72, 1.02) + 0.5 * bell(rho - 0.90, 0.05)
                return h, {'tone': tone, 'lit': 1.4 * smooth(ay, gap + 0.01, gap - 0.03) * smooth(rho, 0.97, 0.8)}
            C.shell('case', (X, 0, Z), (RX, RY, RZ), m.shell, rel, outline=lambda q: 1 + 0.03 * np.cos(2 * q), steep=84, lip=0.10, nu=190, nv=90, flat=1.25, depth=0.03, soft=(1.0, 3.5))

            def top(x, y):
                q = min(0.97, ((x - X) / RX) ** 2 + (y / RY) ** 2)
                z = Z + RZ * (1 - q) ** 0.62
                return z, (0.42 * y / RY, -0.42 * (x - X) / RX)
            # Coins it has not swallowed yet.
            for i, (x, y, r, tip) in enumerate([(0.12, 0.36, 0.20, 0.5), (-0.30, -0.46, 0.225, -0.4), (-0.64, 0.40, 0.20, 0.6), (0.16, -0.34, 0.165, -0.6), (-0.24, 0.64, 0.13, 0.9), (-0.76, -0.34, 0.15, -0.8)]):
                z, (rx, ry) = top(x, y)
                with hang((x, y, z), roll=-rx * 1.2 + 0.15 * tip, pitch=ry * -1.2 + 0.12 * tip):
                    C.ball(f'coin{i}', (x, y, z + 0.085), (r, r, 0.058), gold, lambda p, r=r: 0.018 * bell(np.hypot(p[..., 0], p[..., 1]) / r - 0.84, 0.10) - 0.012 * smooth(np.hypot(p[..., 0], p[..., 1]) / r, 0.74, 0.62), nu=44, nv=30, depth=0.012)
                    C.ball(f'mark{i}', (x, y, z + 0.125), (r * 0.40, r * 0.34, 0.032), low, nu=20, nv=14)
            for i, (x, y, r) in enumerate([(-0.02, 0.11, 0.0), (-0.28, 0.32, 0.125), (-0.02, -0.62, 0.105), (0.34, 0.14, 0.085)]):
                if r:
                    z, (rx, ry) = top(x, y)
                    C.crystal(f'gem{i}', (x, y, z), (x + rx * 0.05, y + 0.05 * (1 if y > 0 else -1), z + r * 2.3), r, gem, sides=6, seed=i)
        plate(m, 'neck', (0.46, 0, 0.50), (0.30, 0.52, 0.32), ribs=4, keel=0.08, teeth=0.05, seed=4, lip=0.10)
        with hang((0.5, 0, 0.45), move=(0.05 if a else 0, 0, 0), turn=-0.14 * sw):
            head(m, 0.80, 0.44, 0.27, horns=0, wide=1.1, eye=0.42, out=0.80)
            jaws(m, 0.80, 0.40, 0.27, size=0.30, open_=0.8 if a else 0.15)
            feelers(m, 0.80, 0.46, 0.27, length=0.52, bulb=0.055, thick=0.028, wave=0.10 * sw)
    return m


BUGS = {
    # kind: (builder, span in R units, cell in pixels)
    'walker': (b_walker, 3.0, 128),
    'runner': (b_runner, 3.5, 122),
    'tank': (b_tank, 3.4, 268),
    'bloater': (b_bloater, 2.7, 160),
    'spitter': (b_spitter, 3.1, 132),
    'screamer': (b_screamer, 3.0, 128),
    'shield': (b_shield, 3.6, 208),
    'leaper': (b_leaper, 4.0, 156),
    'necro': (b_necro, 3.0, 144),
    'crawler': (b_crawler, 3.7, 120),
    'dog': (b_dog, 3.8, 136),
    'soldier': (b_soldier, 3.7, 192),
    'electric': (b_electric, 3.0, 136),
    'bomber': (b_bomber, 3.2, 132),
    'burrower': (b_burrower, 3.4, 160),
    'wraith': (b_wraith, 3.8, 160),
    'webber': (b_webber, 3.4, 144),
    'medic': (b_medic, 3.1, 148),
    'sludger': (b_sludger, 3.0, 165),
    'icer': (b_icer, 3.2, 152),
    'roller': (b_roller, 3.0, 154),
    'mimic': (b_mimic, 2.9, 128),
    'parasite': (b_parasite, 3.0, 80),
    'mutant': (b_mutant, 4.7, 236),
    'blob': (b_blob, 2.6, 160),
    'psyker': (b_psyker, 3.0, 144),
    'goldback': (b_goldback, 3.2, 168),
}

# The film look the others are rendered with turns bright gold into cream.
VIEW = {'goldback': 'Khronos PBR Neutral'}
