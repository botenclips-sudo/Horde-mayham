"""The seven bosses, sculpted part by part with chitin.py.

build_rig.py renders the parts, the game (src/bossRig.ts) puts them back together and moves them.
So part names, pivots, parents and joints are a contract: change how a part looks as much as you
like, but keep where it hangs. Only the right-hand (Blender -Y) copy of a mirrored limb is built.
"""
import math
import random

import bpy  # noqa: F401  (first: it brings bmesh along)
import numpy as np
from mathutils import Vector

import chitin as C
from chitin import bell, blend, bumps, cells, fbm, scatter, smooth

R_SIDE = -1
TAU = math.pi * 2


def v(*a):
    return Vector(a)


def lerp(a, b, t):
    return a + (b - a) * t


class Coat:
    """The paints of one boss."""

    def __init__(self, base, deep, light, second=None, lit=None, flesh=None, flesh_deep=None, horn=None, eye='#ffb02e', lit_str=1.0,
                 frost=0.0, wet=0.55, tone_up=None, rough=0.36, settle=('#9cc6e2', '#f6fcff', 0.75), cling=0.45):
        self.c = dict(base=base, deep=deep, light=light, lit=lit)
        self.shell = C.chitin('shell', base, deep, light, second=second, lit=lit, lit_str=lit_str, frost=frost, settle=settle, cling=cling, wet=wet, tone_up=tone_up, rough=rough)
        self.limb = C.chitin('limb', blend(base, deep, 0.28), deep, light, second=second, frost=frost * 0.6, settle=settle, wet=wet, tone_up=tone_up, rough=rough, scale=1.5)
        fl = flesh or blend(base, '#a0605a', 0.5)
        fd = flesh_deep or blend(fl, deep, 0.7)
        self.flesh = C.flesh('flesh', fl, fd, blend(fl, '#ffffff', 0.3), veins=blend(fd, '#5a1030', 0.4))
        self.horn = C.horn('horn', *(horn or ('#5a4030', '#c6aa82', '#f4e9d2')))
        self.eye = C.eyeball('eyeball', eye)
        self.look = eye
        self.dark = C.flesh('pit', '#1c1016', '#060306', '#3a2028', rough=0.3, sss=0.0)


# ------------------------------------------------------------------ shared limbs
def leg_parts(rig, m, i, hip, foot, thick=0.09, knee_up=0.45, out=0.25, nubs=3, claw=None):
    """One leg as femur (hip to knee) and tibia (knee to foot)."""
    hip, foot = Vector(hip), Vector(foot)
    side = 1 if foot.y > hip.y else -1
    knee = lerp(hip, foot, 0.42) + v(0, side * out * 0.3, knee_up)
    ankle = lerp(knee, foot, 0.75) + v(0, 0, 0.05)
    d1 = (knee - hip).normalized()
    with rig.part(f'femur{i}', hip, parent='body', layer=0):
        C.joint('hipj', hip + d1 * thick * 0.2, thick * 1.0, m.flesh)
        C.limb('fem', [hip, lerp(hip, knee, 0.5) + v(0, 0, thick * 0.35), knee], [thick * 1.15, thick * 1.62, thick * 1.30, thick * 0.95], m.limb, nubs=nubs, seed=i * 7 + 1)
        n = Vector((-d1.y, d1.x, 0)).normalized()
        for s in (-1, 1):
            b = lerp(hip, knee, 0.88) + n * s * thick * 0.62 + v(0, 0, thick * 0.35)
            C.spike(f'kn{s}', b, b + n * s * thick * 0.95 + d1 * thick * 0.75 + v(0, 0, thick * 0.35), thick * 0.34, m.horn)
    with rig.part(f'tibia{i}', knee, parent=f'femur{i}', layer=0):
        d2 = (ankle - knee).normalized()
        n = Vector((-d2.y, d2.x, 0)).normalized()
        C.joint('kneej', knee, thick * 0.74, m.flesh)
        C.ball('cap', knee + v(0, 0, thick * 0.26), (thick * 0.92, thick * 0.92, thick * 0.66), m.limb, lambda p: thick * (0.16 * bell(np.abs(p[..., 1]) / thick, 0.22) + 0.22 * fbm(p, 1.6 / thick, 3)),
               rot=(0, 0, math.atan2(d2.y, d2.x)), nu=60, nv=40, depth=thick * 0.10)
        C.limb('tib', [knee + d2 * thick * 0.25, lerp(knee, ankle, 0.5), ankle], [thick * 0.86, thick * 0.98, thick * 0.66, thick * 0.50], m.limb, seed=i * 7 + 2, crest=0.45)
        for j, u in enumerate((0.30, 0.52, 0.74)):
            for s in (-1, 1):
                b = lerp(knee, ankle, u) + n * s * thick * (0.72 - u * 0.3)
                C.spike(f'sp{j}{s}', b, b + n * s * thick * (0.85 - u * 0.35) + d2 * thick * 0.85, thick * 0.19, m.horn, rings=0)
        toe = (foot - ankle).normalized()
        C.joint('anj', ankle, thick * 0.44, m.flesh)
        C.spike('toe', ankle, foot + toe * thick * 1.7 + v(0, 0, -0.02), thick * (claw or 0.46), m.horn, bend=(0, 0, thick * 0.5), rings=4)
        for s in (-1, 1):
            C.spike(f'dew{s}', ankle + toe * thick * 0.5, ankle + toe * thick * 1.9 + n * s * thick * 0.95, thick * 0.2, m.horn, rings=0)
    rig.joint(f'leg{i}', hip, knee, foot)


def leg_set(rig, m, pairs=3, xs=None, reach=1.25, hip_y=0.38, hip_z=0.42, thick=0.09, fan=0.55, knee_up=0.45, **kw):
    xs = xs or [0.35 - i * (0.7 / max(1, pairs - 1)) for i in range(pairs)]
    mx = max(abs(x) for x in xs) or 1
    for i, hx in enumerate(xs):
        f = (hx / mx) if len(xs) > 1 else 0
        leg_parts(rig, m, i, (hx, R_SIDE * hip_y, hip_z), (hx + f * fan * 0.6, R_SIDE * reach, 0.05), thick=thick, knee_up=knee_up, **kw)


def claw_parts(rig, m, sh, el, wr, size, open_=0.3, tooth=None):
    """Crab arm: upper arm, forearm with the palm, and two fingers with crushing teeth."""
    sh, el, wr = Vector(sh), Vector(el), Vector(wr)
    d0 = (el - sh).normalized()
    d = (wr - el).normalized()
    side = v(-d.y, d.x, 0)
    with rig.part('upper', sh, parent='body', layer=2):
        C.joint('shj', sh, size * 0.24, m.flesh)
        C.limb('cl', [sh, lerp(sh, el, 0.5) + v(0, 0, 0.04), el], [size * 0.24, size * 0.33, size * 0.31, size * 0.22], m.limb, nubs=3, seed=31, crest=0.3)
        n0 = v(-d0.y, d0.x, 0)
        for j, u in enumerate((0.35, 0.62)):
            for s in (-1, 1):
                b = lerp(sh, el, u) + n0 * s * size * 0.25 + v(0, 0, size * 0.08)
                C.spike(f'us{j}{s}', b, b + n0 * s * size * 0.2 + d0 * size * 0.1 + v(0, 0, size * 0.06), size * 0.06, m.horn, rings=3)
    palm = wr + d * size * 0.3
    with rig.part('fore', el, parent='upper', layer=2):
        C.joint('elj', el, size * 0.2, m.flesh)
        C.limb('cf', [el, lerp(el, wr, 0.5) + v(0, 0, 0.03), wr], [size * 0.18, size * 0.27, size * 0.27, size * 0.2], m.limb, seed=32, crest=0.25)
        # The palm: a swollen hand of plates with knuckles.
        seeds = np.array([(0.55, 0.0), (0.12, 0.42), (0.12, -0.42), (-0.35, 0.0), (-0.75, 0.42), (-0.75, -0.42), (0.9, 0.55), (0.9, -0.55)])
        nub = scatter(26, (-0.8, -0.9, 0.85, 0.9), 0.2, seed=5, mirror=False)

        def rel(p, rho, ang):
            q = np.stack([p[..., 0] / (size * 0.50), p[..., 1] / (size * 0.40)], -1)
            q = q + 0.10 * np.stack([fbm(p, 5 / size, 2, seed=3), fbm(p, 5 / size, 2, seed=4)], -1) * 4
            e, dd, _ = cells(q, seeds)
            h = size * 0.045 * smooth(e, 0.0, 0.10) - size * 0.05 * bell(e, 0.03)
            h = h + size * 0.02 * np.maximum(0, 1 - dd * 1.4)
            at = np.concatenate([nub * np.array([size * 0.50, size * 0.40]), np.zeros((len(nub), 1))], 1)
            pp = p.copy()
            pp[..., 2] = 0
            h = h + bumps(pp, at, size * 0.045, size * 0.035)
            return h + fbm(p, 9 / size, 4) * size * 0.03, {'tone': 0.35 * bell(rho, 0.45) - 0.5 * smooth(rho, 0.65, 1.0)}
        C.shell('palm', palm + v(0, 0, -size * 0.02), (size * 0.50, size * 0.40, size * 0.30), m.shell, rel,
                outline=lambda a: 1 + 0.05 * np.cos(a * 2) - 0.10 * bell(np.angle(np.exp(1j * a)), 0.35), rot=(0, 0, math.atan2(d.y, d.x)), nu=180, nv=90, depth=size * 0.02)
        C.ball('palmu', palm - v(0, 0, size * 0.05), (size * 0.44, size * 0.34, size * 0.22), m.flesh, rot=(0, 0, math.atan2(d.y, d.x)))
        for j in range(4):
            q = palm + d * size * (0.24 - j * 0.17) + side * size * (0.02 * (j % 2)) + v(0, 0, size * (0.24 + 0.02 * (j in (1, 2))))
            C.spike(f'knob{j}', q, q + v(0, 0, size * 0.10) - d * size * 0.16, size * 0.065, m.horn, rings=3)
    for j, s in enumerate((-1, 1)):
        a = s * open_
        dd = Vector((d.x * math.cos(a) - d.y * math.sin(a), d.x * math.sin(a) + d.y * math.cos(a), 0))
        base = palm + d * size * 0.3 + side * s * size * 0.1
        tip = base + dd * size * 0.62 - side * s * size * 0.12
        with rig.part(f'finger{j}', base, parent='fore', layer=2):
            big = 1.18 if j == 0 else 0.92
            mid = lerp(base, tip, 0.45) + side * s * size * 0.13
            C.joint('fj', base, size * 0.12, m.flesh)

            def rad(u, big=big):
                return size * big * (0.155 * (1 - u) ** 0.62 + 0.012) * (1 + 0.25 * np.exp(-u * 12))

            def rel(p, u, aa, big=big):
                r = rad(u)
                h = r * 0.24 * bell(aa, 0.4) * smooth(u, 0.0, 0.15) * smooth(u, 1.0, 0.7)
                h = h - r * 0.12 * smooth((u * 9 + 0.1 * np.sin(aa * 2)) % 1.0, 0.75, 1.0) * smooth(u, 0.7, 0.3)
                return h + fbm(p, 14 / size, 4) * r * 0.25, {'tone': smooth(u, 0.12, 0.8)}
            C.tube('fing', [base, mid, tip], rad, tooth or m.horn, rel, nu=72, nv=120, depth=size * 0.014)
            for t_ in range(4):
                u = 0.26 + t_ * 0.16
                b = lerp(lerp(base, mid, u), lerp(mid, tip, u), u) - side * s * size * big * 0.09 * (1 - u) ** 0.5
                C.spike(f'ft{t_}', b, b - side * s * size * 0.10 * (1.1 - u * 0.5) + dd * size * 0.02, size * 0.05 * (1.15 - u * 0.5), tooth or m.horn, rings=0)
        rig.joint(f'finger{j}', base, tip)
    rig.joint('arm', sh, el, wr)


def heads():
    """heads.py needs drones.py, and that needs this file: so it comes in late."""
    import heads as H
    return H


def skull(m, x, z, r, eyes=2, eye_size=None, horns=2, crest=1.0, brow=1.0, mat=None, long=1.0):
    """A sculpted head: jaw, cheeks and a ridged helmet with horns, eyes set deep under the brow."""
    mat = mat or m.shell

    def jaw(p):
        q = p / r
        h = 0.05 * np.sin(q[..., 0] * 9 + 2 * np.abs(q[..., 1])) * smooth(np.abs(q[..., 1]), 0.1, 0.5)
        return (h + fbm(q, 4, 4) * 0.10) * r, {'tone': -0.35}
    C.ball('jaw', (x, 0, z - r * 0.10), (r * 1.04 * long, r * 0.92, r * 0.70), m.limb, jaw, nu=110, nv=70, depth=r * 0.05)

    def helm(p, rho, ang):
        q = p / r
        ay = np.abs(q[..., 1])
        h = 0.13 * crest * bell(ay, 0.13) * smooth(q[..., 0], -1.0, -0.4)
        # Two brow ridges sweep back from the nose over the eyes.
        line = ay - (0.28 + 0.30 * smooth(q[..., 0], 0.9, -0.6))
        h = h + 0.14 * brow * bell(line, 0.10) * smooth(q[..., 0], 1.0, 0.5)
        h = h - 0.10 * bell(line - 0.20, 0.07) - 0.07 * bell(line + 0.17, 0.05)
        saw = (np.hypot(q[..., 0] - 0.7, q[..., 1]) * 4.6 + 0.5 * fbm(q, 2.2, 2)) % 1.0
        h = h + 0.05 * saw * smooth(q[..., 0], 0.5, 0.0) - 0.05 * smooth(saw, 0.88, 1.0) * smooth(q[..., 0], 0.4, 0.0)
        at = scatter(22, (-0.8, -0.8, 0.5, 0.8), 0.17, seed=int(r * 100))
        flat = q.copy()
        flat[..., 2] = 0
        h = h + bumps(flat, np.c_[at, np.zeros(len(at))], 0.045, 0.04)
        tone = 0.45 * bell(ay, 0.16) + 0.5 * bell(line, 0.12) - 0.6 * smooth(rho, 0.7, 1.0)
        return (h + fbm(q, 5, 4) * 0.07) * r, {'tone': tone}
    C.shell('helm', (x - r * 0.10, 0, z + r * 0.08), (r * 1.05 * long, r * 0.94, r * 0.66), mat, helm,
            outline=lambda a: 1 + 0.10 * np.cos(a) - 0.07 * np.cos(a * 4) - 0.05 * bell(np.angle(np.exp(1j * (a - math.pi))), 0.3), steep=80, lip=r * 0.10,
            nu=220, nv=100, depth=r * 0.045)
    sz = eye_size or r * 0.30
    for i in range(eyes // 2):
        for s in (-1, 1):
            a = s * 0.62 * (1 - i * 0.30)
            e = sz * (1 - i * 0.34)
            at = v(x + math.cos(a) * r * (0.72 - i * 0.24), math.sin(a) * r * (0.92 + i * 0.05), z + r * (0.30 + i * 0.26))
            C.eye(f'eye{i}{s}', at, e, (0.62, s * 0.42, 0.75), m.eye, m.dark)
    if eyes % 2:
        C.eye('eyeC', v(x + r * 0.42, 0, z + r * 0.62), sz * 1.05, (0.45, 0, 0.9), m.eye, m.dark)
    for i in range(horns):
        for s in (-1, 1):
            b = v(x - r * (0.30 + i * 0.30), s * r * (0.62 - i * 0.18), z + r * (0.42 + i * 0.05))
            t = b + v(-r * (0.72 + i * 0.10), s * r * (0.52 - i * 0.22), r * (0.34 - i * 0.05))
            C.spike(f'hn{i}{s}', b, t, r * (0.17 - i * 0.03), m.horn, bend=(r * 0.05, s * r * 0.10, r * 0.05), rings=6)


def mandible(rig, m, x, z, r, size, parent='head', teeth=2):
    s = R_SIDE
    a = s * 0.45
    base = v(x + r * 0.75, s * r * 0.35, z - r * 0.3)
    mid = base + v(math.cos(a) * size * 0.55, math.sin(a) * size * 0.55, -0.02)
    tip = mid + v(math.cos(a - s * 1.1) * size * 0.4, math.sin(a - s * 1.1) * size * 0.4, -0.01)
    with rig.part('mand', base, parent=parent, layer=3):
        def rad(u):
            return size * (0.18 * (1 - u) ** 0.6 + 0.012) * (1 + 0.2 * np.exp(-u * 10))

        def rel(p, u, aa):
            rr = rad(u)
            return rr * 0.25 * bell(aa, 0.45) + fbm(p, 9 / size, 4) * rr * 0.25 - rr * 0.12 * smooth((u * 8) % 1.0, 0.75, 1) * smooth(u, 0.6, 0.2), {'tone': smooth(u, 0.10, 0.75)}
        C.tube('mand', [base, lerp(base, mid, 0.55) + v(0, s * size * 0.05, 0), mid, tip], rad, m.horn, rel, nu=60, nv=110, depth=size * 0.02)
        for j in range(teeth):
            u = 0.45 + j * 0.3
            b = lerp(base, mid, u) - v(0, s * size * 0.10, 0)
            C.spike(f'mt{j}', b, b + v(size * 0.05, -s * size * 0.17, 0), size * 0.06, m.horn, rings=0)
    rig.joint('mand', base, tip)


# ------------------------------------------------------------------ the bosses
def r_titan(rig):
    # THE FROST TITAN: a colossal crab that carries a glacier on its back.
    m = Coat('#2f5d85', '#071524', '#b4dcf2', second='#23406a', lit='#38c8ff', flesh='#54708c', flesh_deep='#1c2c44', frost=1.0,
             horn=('#28425e', '#86b4d2', '#f4fbff'), eye='#4fd8ff', lit_str=1.5, tone_up='#7fb0d0')
    leg_set(rig, m, pairs=3, xs=[0.0, -0.35, -0.7], reach=1.2, hip_y=0.6, thick=0.12, knee_up=0.4)
    ice = C.ice('ice')
    rad = (0.88, 0.98, 0.46)
    seeds = [(0.52, 0.0), (0.14, 0.0), (-0.24, 0.0), (-0.62, 0.0), (0.40, 0.42), (0.06, 0.38), (-0.32, 0.36), (-0.66, 0.38), (0.22, 0.76), (-0.16, 0.74), (-0.48, 0.68)]
    seeds = np.array(seeds + [(x, -y) for x, y in seeds if y])
    nubs = scatter(130, (-0.86, -0.95, 0.8, 0.95), 0.075, seed=3)
    size = np.random.default_rng(4).uniform(0.012, 0.034, len(nubs))

    def rel(p, rho, ang):
        warp = np.stack([fbm(p, 3.0, 3, seed=1), fbm(p, 3.0, 3, seed=2)], -1) * 0.12
        q = p[..., :2] + warp
        e, d, i = cells(q, seeds)
        h = 0.052 * smooth(e, 0.0, 0.07) - 0.040 * bell(e, 0.016)
        # Every plate has grown in rings.
        saw = (d * 15 + 1.6 * fbm(p, 6, 2, seed=5)) % 1.0
        h = h + 0.013 * saw - 0.010 * smooth(saw, 0.86, 1.0)
        flat = p.copy()
        flat[..., 2] = 0
        h = h + bumps(flat, np.c_[nubs, np.zeros(len(nubs))], size, size * 0.8)
        # Ribs that run out to the thorns on the edge.
        h = h + 0.020 * np.maximum(0, np.cos(ang * 18)) * smooth(rho, 0.72, 0.95)
        h = h + 0.030 * bell(rho - 0.965, 0.03)
        h = h + fbm(p, 9, 4) * 0.022
        gap = bell(e, 0.013) * smooth(fbm(p, 2.4, 2, seed=9), -0.12, 0.20) * smooth(rho, 0.98, 0.85)
        return h, {'tone': 0.30 * smooth(d, 0.22, 0.02) - 0.55 * smooth(rho, 0.62, 1.0), 'lit': gap, 'frost': 0.20 * smooth(rho, 0.8, 0.1)}
    with rig.part('body', (0, 0, 0), layer=1):
        C.ball('belly', (-0.22, 0, 0.42), (0.80, 0.86, 0.32), m.flesh)
        C.shell('carapace', (-0.25, 0, 0.60), rad, m.shell, rel,
                outline=lambda a: 1 + 0.035 * np.cos(a * 18) * smooth(np.abs(np.angle(np.exp(1j * a))), 0.7, 1.0) - 0.06 * bell(np.angle(np.exp(1j * a)), 0.28) - 0.03 * np.cos(a * 4)
                - 0.13 * smooth(np.abs(np.angle(np.exp(1j * a))), 1.55, 2.5),
                nu=420, nv=210, flat=1.15, lip=0.09)
        # Thorns on the edge, longest at the shoulders.
        for j in range(9):
            a = math.radians(38 + j * 17.2)
            ln = 0.13 + 0.11 * math.exp(-((j - 3.5) / 2.6) ** 2) + 0.02 * (j % 2)
            for s in (-1, 1):
                b = v(-0.25 + math.cos(a) * rad[0] * 0.95, s * math.sin(a) * rad[1] * 0.95, 0.63)
                o = v(math.cos(a) * 0.9 - 0.35, s * math.sin(a), 0.12).normalized()
                C.spike(f'rim{j}{s}', b, b + o * ln, 0.052, m.horn, bend=(0.02, 0, 0.02), rings=4)
        for j, (x, y, sz, lx, ly, n) in enumerate([(-0.42, 0.0, 0.62, -0.95, 0.0, 8), (-0.06, 0.36, 0.40, -0.55, 0.75, 6), (-0.06, -0.36, 0.40, -0.55, -0.75, 6),
                                                   (-0.62, 0.42, 0.50, -0.95, 0.70, 7), (-0.62, -0.42, 0.50, -0.95, -0.70, 7)]):
            zz = 0.60 + 0.46 * math.sqrt(max(0.0, 1 - ((x + 0.25) / 0.88) ** 2 - (y / 0.98) ** 2))
            C.shards(f'ice{j}', (x, y, zz), sz, ice, n=n, lean=(lx, ly), seed=j + 3)
    with rig.part('head', (0.4, 0, 0.55), parent='body', hard=False, layer=3):
        heads().yeti(m, 0.60, 0.55, 0.36)
        C.shards('hice', (0.36, 0, 0.82), 0.20, ice, n=5, lean=(-1.0, 0), seed=21)
    rig.joint('head', (0.4, 0, 0.55), (0.55, 0, 0.55))
    s = R_SIDE
    claw_parts(rig, m, (0.3, s * 0.65, 0.6), (0.75, s * 1.0, 0.5), (1.1, s * 0.75, 0.4), 0.7, open_=0.3)


def tergite(name, m, loc, rad, seed=0, tilt=0.0, ribs=7, rings=5.0, nubs=26, lit=0.6, teeth=0.05, keel=0.05, mat=None, narrow=0.0, steep=84, lip=0.07, scars=(), over=None):
    """One plate of a back: a keel down the middle, ribs that fan out from the front edge, growth rings
    and a toothed back edge that overlaps the next plate."""
    rx, ry, rz = rad
    nub = scatter(nubs, (-rx * 0.85, -ry * 0.9, rx * 0.8, ry * 0.9), min(rx, ry) * 0.16, seed=seed + 40)
    size = np.random.default_rng(seed).uniform(0.012, 0.030, max(1, len(nub)))

    def rel(p, rho, ang):
        x, y = p[..., 0], p[..., 1]
        ay = np.abs(y)
        fan = np.arctan2(ay, x + rx * 1.35)
        w = 0.12 * fbm(p, 3.5, 3, seed=seed)
        lines = np.cos((fan + w * 0.5) * ribs * 4.2)
        h = 0.020 * lines * smooth(ay, 0.02, 0.12) * smooth(rho, 0.10, 0.4)
        r = np.hypot(x + rx * 1.35, y * 0.9)
        saw = (r * rings / rx * 0.62 + w * 2.2) % 1.0
        h = h + 0.020 * saw - 0.020 * smooth(saw, 0.84, 1.0)
        h = h + keel * bell(y + w * 0.10, 0.045) * smooth(x, rx * 0.95, rx * 0.4)
        furrow = ay - ry * (0.44 + 0.14 * smooth(x, rx, -rx))
        h = h - 0.032 * bell(furrow + w * 0.14, 0.022) + 0.020 * bell(furrow + w * 0.14 - 0.055, 0.03)
        flat = p.copy()
        flat[..., 2] = 0
        if len(nub):
            h = h + bumps(flat, np.c_[nub, np.zeros(len(nub))], size, size * 0.8)
        h = h + 0.026 * bell(rho - 0.955, 0.035) + fbm(p, 9, 4, seed=seed) * 0.020
        for x0, y0, x1, y1 in scars:
            t = np.clip(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1)
            d = np.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0)) + 0.01 * fbm(p, 14, 2)
            h = h - 0.030 * bell(d, 0.013) * smooth(np.abs(t - 0.5), 0.5, 0.3) + 0.012 * bell(d - 0.03, 0.012)
        gap = lit * bell(furrow + w * 0.14, 0.011) * smooth(fbm(p, 2.6, 2, seed=seed + 5), -0.16, 0.16) * smooth(rho, 0.97, 0.8)
        tone = 0.35 * bell(y, 0.09) - 0.65 * smooth(rho, 0.55, 1.0) + 0.25 * bell(furrow - 0.06, 0.05)
        if over:  # (x, half length, half width) of the plate in front: this one lies in its shadow
            d = np.hypot((x + loc[0] - over[0]) / over[1], y / over[2])
            tone = tone - 2.2 * smooth(d, 1.22, 1.08)
            h = h - 0.05 * smooth(d, 1.14, 1.03)
            gap = gap * smooth(d, 1.08, 1.16)
        return h, {'tone': tone, 'lit': gap}

    def edge(a):
        aa = np.abs(np.angle(np.exp(1j * a)))
        back = smooth(aa, 1.2, 1.9)
        return 1 + teeth * back * (np.abs(np.cos(a * 6.5)) - 0.5) - narrow * smooth(aa, 1.2, math.pi)
    ob = C.shell(name, loc, rad, mat or m.shell, rel, outline=edge, steep=steep, lip=lip, rot=(0, tilt, 0), nu=int(200 + 240 * max(rx, ry)), nv=int(90 + 110 * max(rx, ry)), flat=1.1)
    return ob


def rim_thorns(name, m, at, rad, z, spans, ln=0.12, r=0.045, back=0.35, up=0.10, mat=None, seed=0):
    """Thorns around the edge of a plate. spans = (from, to, count) in degrees from straight ahead, both sides."""
    rnd = random.Random(seed)
    for j in range(spans[2]):
        a = math.radians(spans[0] + (spans[1] - spans[0]) * j / max(1, spans[2] - 1))
        k = ln * (1.0 + 0.35 * math.sin(math.pi * (j + 0.5) / spans[2])) * rnd.uniform(0.85, 1.15)
        for s in (-1, 1):
            b = v(at[0] + math.cos(a) * rad[0] * 0.94, s * (at[1] + math.sin(a) * rad[1] * 0.94), z)
            o = v(math.cos(a) * 0.9 - back, s * math.sin(a), up).normalized()
            C.spike(f'{name}{j}{s}', b, b + o * k, r, mat or m.horn, bend=(0.01, 0, 0.015), rings=4)


def scythe_parts(rig, m, shoulder, length=1.0, thick=0.08, curl=1.0, blade=None, teeth=7, wide=1.0, out=1.0):
    """Mantis arm: upper arm (shoulder to elbow), then the forearm with its long hooked blade."""
    s = R_SIDE
    sh = v(shoulder[0], s * shoulder[1], shoulder[2])
    el = sh + v(length * 0.15, s * length * 0.42, 0.22)
    wr = el + v(length * 0.42, -s * length * 0.18, -0.08)
    with rig.part('upper', sh, parent='body', layer=2):
        C.joint('shj', sh, thick * 1.35, m.flesh)
        C.limb('arm', [sh, lerp(sh, el, 0.5) + v(-0.02, 0, 0.03), el], [thick * 1.35, thick * 1.95, thick * 1.65, thick * 1.05], m.limb, nubs=3, seed=11, crest=0.35)
        d = (el - sh).normalized()
        n = v(-d.y, d.x, 0)
        for j, u in enumerate((0.42, 0.62, 0.82)):
            b = lerp(sh, el, u) + n * thick * (1.35 - u * 0.4) + v(0, 0, thick * 0.3)
            C.spike(f'us{j}', b, b + n * thick * 1.2 + d * thick * 0.5 + v(0, 0, thick * 0.3), thick * 0.36, m.horn, rings=3)
    d = (wr - el).normalized()
    side = v(-d.y, d.x, 0) * (-s)
    b1 = wr + d * length * 0.18 * out + side * length * 0.12 * curl
    b2 = b1 + d * length * 0.14 * out + side * length * 0.22 * curl
    with rig.part('fore', el, parent='upper', layer=2):
        C.joint('elj', el, thick * 1.05, m.flesh)
        C.limb('farm', [el, lerp(el, wr, 0.5) + v(0, 0, 0.02), wr], [thick * 1.0, thick * 1.6, thick * 1.4, thick * 1.15], m.limb, seed=12, crest=0.4)
        # The blade: thick spine on the outside, thin cutting edge inside.
        w = thick * 1.75 * wide

        def rad(u):
            return w * ((1 - u) ** 0.80 * (0.74 + 0.30 * np.sin(np.clip(u * 1.7, 0, 1) * math.pi)) + 0.008)

        def rel(p, u, a):
            r = rad(u)
            h = r * 0.16 * bell(a, 0.35) - r * 0.10 * bell(np.abs(a) - 0.75, 0.16)
            h = h - r * 0.10 * smooth((u * 10 + 0.15 * np.sin(a * 2)) % 1.0, 0.78, 1.0) * smooth(u, 0.55, 0.1)
            return h + fbm(p, 12, 4) * r * 0.14, {'tone': smooth(u, 0.04, 0.55) + 0.25 * smooth(np.abs(a), 1.1, 1.6)}
        C.tube('blade', [wr - d * length * 0.05, wr + d * length * 0.07 + side * length * 0.03 * curl, b1, b2], rad, blade or m.horn, rel, nu=84, nv=190, squash=0.42, depth=w * 0.08)
        for j in range(teeth):
            u = 0.14 + j * 0.80 / teeth
            q = lerp(el, wr, u) + side * thick * 1.15 + v(0, 0, 0.02)
            C.spike(f'tooth{j}', q, q + side * thick * (1.5 - 0.4 * (j % 2)) + d * thick * 0.5, thick * 0.30, m.horn, rings=0)
        for j in range(3):
            q = lerp(el, wr, 0.25 + j * 0.27) - side * thick * 1.0 + v(0, 0, 0.03)
            C.spike(f'outer{j}', q, q - side * thick * 0.9 + d * thick * 1.2, thick * 0.34, m.horn, rings=3)
    rig.joint('arm', sh, el, wr)


def r_boss(rig):
    # THE BROOD QUEEN: crowned, armored, with two great scythes and eggs glowing in her back.
    m = Coat('#6b2f92', '#15061f', '#e2b2ff', second='#8c2a63', lit='#ff7a14', lit_str=1.3, flesh='#b4567a', flesh_deep='#4a1230', horn=('#3a1a34', '#c79aa8', '#fff1df'), eye='#ff3d78',
             tone_up='#a864cf')
    egg = C.egg('glow', '#ff8a12', '#b5560f', '#3a0d08', power=1.0)
    leg_set(rig, m, pairs=3, xs=[0.15, -0.25, -0.65], reach=1.25, hip_y=0.5, thick=0.1)
    with rig.part('body', (0, 0, 0), hard=True, layer=1):
        C.ball('under', (0.0, 0, 0.52), (0.56, 0.58, 0.36), m.flesh)
        tergite('thorax', m, (0.0, 0, 0.62), (0.60, 0.64, 0.42), seed=2, ribs=6, rings=5, nubs=30, lit=0.9, keel=0.07, narrow=0.08, scars=((0.28, 0.42, -0.02, 0.18), (0.20, 0.47, -0.08, 0.25)))
        rim_thorns('tt', m, (0.0, 0), (0.60, 0.64), 0.66, (50, 118, 4), ln=0.16, r=0.05)
        # Her mantle: two long carapace blades that sweep back over the brood.
        for s in (-1, 1):
            a = v(0.10, s * 0.26, 0.94)
            pts = [a, a + v(-0.36, s * 0.34, 0.30), a + v(-0.82, s * 0.62, 0.34), a + v(-1.26, s * 0.66, 0.20)]

            def rad(u):
                return 0.165 * (np.sin(np.clip(u * 0.86 + 0.16, 0, 1) * math.pi) ** 0.7 * 0.95 + 0.03)

            def rel(p, u, aa):
                r = rad(u)
                h = r * 0.24 * bell(aa, 0.26) + r * 0.09 * np.cos(aa * 7) * smooth(np.abs(aa), 0.3, 0.6)
                h = h - r * 0.14 * smooth((u * 11 + 0.5 * np.abs(aa)) % 1.0, 0.80, 1.0)
                return h + fbm(p, 9, 4) * r * 0.25, {'tone': -0.7 * smooth(np.abs(aa), 0.8, 1.6) + 0.5 * bell(aa, 0.4) + 0.5 * smooth(u, 0.7, 1.0), 'edge': bell(np.abs(aa) - 1.55, 0.18),
                                                       'lit': 0.75 * bell(np.abs(aa) - 0.62, 0.07) * smooth(u, 0.1, 0.25) * smooth(u, 0.85, 0.6)}
            C.tube(f'mantle{s}', pts, rad, m.shell, rel, nu=110, nv=220, squash=0.34, depth=0.012)
            for j in range(4):
                u = 0.34 + j * 0.17
                c, _ = C.spline(pts, 101)
                q = Vector(c[int(u * 100)]) + v(0, s * 0.11, 0)
                C.spike(f'mt{s}{j}', q, q + v(-0.13, s * 0.10, 0.02), 0.035, m.horn, rings=3)
    with rig.part('abdomen', (-0.35, 0, 0.6), parent='body', hard=False, layer=1):
        C.ball('gut', (-0.72, 0, 0.44), (0.72, 0.62, 0.34), m.flesh)
        tergite('t3', m, (-1.28, 0, 0.46), (0.30, 0.33, 0.24), seed=7, tilt=-0.10, ribs=4, rings=3, nubs=8, lit=0.5, teeth=0.10)
        tergite('t2', m, (-0.98, 0, 0.52), (0.42, 0.52, 0.36), seed=6, tilt=-0.08, ribs=5, rings=3.6, nubs=14, lit=0.8, teeth=0.08)
        tergite('t1', m, (-0.55, 0, 0.58), (0.54, 0.66, 0.45), seed=5, tilt=-0.05, ribs=6, rings=4.4, nubs=22, lit=0.9, teeth=0.06)
        rim_thorns('ta', m, (-0.55, 0), (0.54, 0.66), 0.60, (72, 140, 4), ln=0.13, r=0.042)
        rim_thorns('tb', m, (-0.98, 0), (0.42, 0.52), 0.53, (88, 150, 3), ln=0.12, r=0.036)
        C.spike('sting', (-1.50, 0, 0.50), (-1.80, 0, 0.60), 0.07, m.horn, bend=(0, 0, 0.05))
        for i, (x, y, z, r) in enumerate([(-0.50, 0.29, 0.94, 0.155), (-0.50, -0.29, 0.94, 0.155), (-0.98, 0.0, 0.84, 0.165), (-0.76, 0.20, 0.90, 0.085), (-0.76, -0.20, 0.90, 0.085),
                                          (-0.30, 0.50, 0.80, 0.075), (-0.30, -0.50, 0.80, 0.075), (-1.12, 0.20, 0.72, 0.07), (-1.12, -0.20, 0.72, 0.07)]):
            C.sac(f'egg{i}', (x, y, z), r, egg, collar=m.flesh, seed=i)
    with rig.part('head', (0.38, 0, 0.66), parent='body', hard=False, layer=3):
        skull(m, 0.55, 0.66, 0.37, eyes=2, horns=1, crest=1.2)
        # The crown: a frill of fused spines with a burning gem in each.
        for i in range(5):
            ang = -0.92 + i * 0.46
            b = v(0.36, math.sin(ang) * 0.27, 0.88)
            t = v(0.02 - 0.10 * math.cos(ang), math.sin(ang) * 0.62, 1.30)
            ln = lerp(b, t, 1.0 + 0.12 * (i % 2 == 0))
            C.spike(f'crown{i}', b, ln, 0.095, m.horn, bend=(0.05, math.sin(ang) * 0.05, 0.03), rings=6)
            C.ball(f'gem{i}', lerp(b, ln, 0.36) + v(0.045, 0, 0.055), (0.045, 0.036, 0.036), egg)
        for i in range(4):
            a0, a1 = -0.92 + i * 0.46, -0.92 + (i + 1) * 0.46
            u = np.linspace(0, 1, 26)[:, None]
            k = np.linspace(0, 1, 18)[None, :]
            ang = a0 + (a1 - a0) * u
            reach = 0.60 - 0.22 * np.sin(u * math.pi)
            P = np.stack([0.36 - (0.34 + 0.10 * np.cos(ang)) * k * reach / 0.60 * 0.75, np.sin(ang) * (0.27 + 0.35 * k * reach / 0.60 * 0.75) * np.ones_like(k),
                          0.88 + 0.40 * k * reach / 0.60 * 0.75 - 0.02 * np.sin(u * math.pi)], -1)
            C.sheet(f'web{i}', P, m.flesh, thick=0.012, cav=0.5 * bell(u - 0.5, 0.3) * np.ones_like(k), wear=smooth(k, 0.8, 1.0) * np.ones_like(u))
    mandible(rig, m, 0.55, 0.66, 0.38, 0.45)
    rig.joint('head', (0.38, 0, 0.66), (0.55, 0, 0.66))
    scythe_parts(rig, m, (0.35, 0.5, 0.75), length=1.15, thick=0.09)


def r_juggernaut(rig):
    # THE GOLIATH: a rhino beetle in gunmetal and bronze. Its wing cases spring open before it charges
    # and show the furnace underneath.
    m = Coat('#465364', '#0a0d13', '#d8b684', second='#554349', lit='#ff4a06', lit_str=1.5, flesh='#8a4a34', flesh_deep='#2a0f0a', horn=('#1d1a1c', '#8f7a62', '#f0dfc0'), eye='#ffb02e',
             tone_up='#7f8fa4', rough=0.30, wet=0.6)
    leg_set(rig, m, pairs=3, reach=1.20, hip_y=0.55, thick=0.14, knee_up=0.35)
    with rig.part('body', (0, 0, 0), hard=False, layer=1):
        def guts(p):
            x = p[..., 0]
            saw = (x * 5.2 + 0.35 * fbm(p, 3, 2)) % 1.0
            return 0.045 * np.sin(saw * math.pi) - 0.03 * smooth(np.abs(saw - 0.5), 0.40, 0.5) + 0.03 * fbm(p, 7, 4)
        C.ball('abd', (-0.30, 0, 0.50), (0.86, 0.60, 0.38), m.flesh, guts, nu=200, nv=130, depth=0.02)
        for i in range(4):
            for s in (-1, 1):
                C.ball(f'pl{i}{s}', (-0.02 - i * 0.24, s * (0.37 - i * 0.03), 0.70 - i * 0.02), (0.105, 0.15, 0.10), m.limb, lambda p: fbm(p, 9, 4) * 0.04, rot=(s * -0.5, 0, 0))
        weak = C.egg('weak', '#ff5a08', '#b03808', '#2c0602', power=1.5)
        C.sac('weak', (-0.60, 0, 0.82), 0.20, weak, collar=m.flesh, seed=3)
        for i, (x, y) in enumerate([(-0.28, 0.0), (-0.02, 0.0), (-0.90, 0.0)]):
            C.sac(f'weakb{i}', (x, y, 0.84 - abs(x + 0.3) * 0.16), 0.085, weak, collar=m.flesh, seed=6 + i)
    for j, s in enumerate((1, -1)):
        nm = 'elytraL' if s > 0 else 'elytraR'
        with rig.part(nm, (0.35, s * 0.08, 0.7), parent='body', layer=1):
            rx, ry, rz = 0.90, 0.49, 0.47
            scars = [((-0.10, -0.24), (0.34, 0.05)), ((-0.18, -0.20), (0.24, 0.12)), ((-0.62, 0.05), (-0.30, 0.22))] if s > 0 else [((-0.45, -0.18), (-0.16, 0.16)), ((0.28, 0.20), (0.46, -0.02))]

            def rel(p, rho, ang, s=s, scars=scars):
                x, y = p[..., 0], p[..., 1] * s
                # Lengthwise ribs that meet at the tail, with rows of pits between them.
                lat = (y + 0.10) / (ry * np.sqrt(np.clip(1.06 - (x / rx) ** 2, 0.12, 1)))
                k = lat * 4.2 + 0.25 * fbm(p, 2.2, 2, seed=3)
                f = np.abs((k % 1.0) - 0.5) * 2
                h = 0.030 * smooth(f, 0.35, 0.8) - 0.018 * smooth(f, 0.25, 0.0)
                pit = np.cos(x * 46 + np.floor(k) * 2.1)
                h = h - 0.016 * smooth(pit, 0.2, 0.9) * smooth(f, 0.30, 0.05)
                h = h + fbm(p, 8, 5, seed=4) * 0.022 + 0.034 * bell(rho - 0.95, 0.04)
                burn = np.zeros_like(h)
                for (x0, y0), (x1, y1) in scars:
                    t = np.clip(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1)
                    zig = 0.16 * fbm(np.stack([t * 2.6 + x0 * 9, 0 * t + y0 * 5, 0 * t], -1), 1.0, 5, gain=0.62)
                    d = np.abs((x - x0) * (y1 - y0) - (y - y0) * (x1 - x0)) / math.hypot(x1 - x0, y1 - y0)
                    side_ = np.sign((x - x0) * (y1 - y0) - (y - y0) * (x1 - x0))
                    off = np.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0)) - d
                    d = np.abs(side_ * d - zig) + off + 0.014 * fbm(p, 12, 3, seed=8)
                    cut = bell(d, 0.004 + 0.018 * smooth(np.abs(t - 0.5), 0.5, 0.0)) * smooth(np.abs(t - 0.5), 0.5, 0.42)
                    h = h - 0.060 * cut + 0.018 * bell(d - 0.045, 0.016) * smooth(np.abs(t - 0.5), 0.5, 0.3)
                    burn = np.maximum(burn, cut * 0.95)
                seam = bell(y + 0.235, 0.05)
                return h + 0.03 * seam, {'tone': -0.6 * smooth(rho, 0.6, 1.0) + 0.35 * smooth(f, 0.6, 1.0) + 0.3 * seam, 'lit': burn}
            C.shell('case', (-0.27, s * 0.245, 0.60), (rx, ry, rz), m.shell, rel, rot=(s * 0.10, 0, 0),
                    outline=lambda a, s=s: bitten(a, 1 - 0.40 * smooth(np.sin(a) * -s, 0.25, 1.0) + 0.02 * np.cos(a * 3), (rx, ry), (-0.33, -0.245 * s), 0.20), nu=420, nv=180, flat=1.12, lip=0.08)
            rim_thorns_one('je', m, (-0.27, 0.245), (rx, ry), 0.66, s, (52, 150, 6), ln=0.17, r=0.062)
    with rig.part('head', (0.2, 0, 0.6), parent='body', hard=False, layer=3):
        def shield(p, rho, ang):
            x, y = p[..., 0], p[..., 1]
            ay = np.abs(y)
            h = 0.075 * bell(y, 0.10) * smooth(x, -0.42, 0.05) + 0.05 * bell(np.hypot(x + 0.16, ay - 0.27), 0.12)
            groove = np.hypot(x + 0.62, y * 0.75) - 0.52 + 0.05 * fbm(p, 4, 3)
            h = h - 0.045 * bell(groove, 0.022) + 0.022 * bell(groove - 0.05, 0.03)
            g2 = ay - 0.34 + 0.22 * x + 0.04 * fbm(p, 4, 3, seed=2)
            h = h - 0.040 * bell(g2, 0.018)
            saw = (np.hypot(x + 0.62, y * 0.75) * 11 + fbm(p, 4, 2)) % 1.0
            h = h + 0.012 * saw - 0.012 * smooth(saw, 0.86, 1.0) + 0.040 * bell(rho - 0.94, 0.045) + fbm(p, 8, 5, seed=6) * 0.024
            at = scatter(60, (-0.4, -0.6, 0.4, 0.6), 0.085, seed=12)
            f = p.copy()
            f[..., 2] = 0
            h = h + bumps(f, np.c_[at, np.zeros(len(at))], 0.022, 0.016)
            lit = 0.95 * bell(groove, 0.012) * smooth(fbm(p, 3, 2, seed=9), -0.1, 0.2) + 0.8 * bell(g2, 0.010) * smooth(fbm(p, 3, 2, seed=11), -0.05, 0.2)
            return h, {'tone': 0.4 * bell(y, 0.12) - 0.6 * smooth(rho, 0.6, 1.0), 'lit': lit}
        C.ball('neck', (0.42, 0, 0.50), (0.42, 0.56, 0.32), m.flesh)
        C.shell('shield', (0.42, 0, 0.62), (0.47, 0.68, 0.42), m.shell, shield, outline=lambda a: 1 + 0.045 * np.cos(a * 2) * -1 + 0.03 * np.cos(a * 14) * smooth(np.abs(np.sin(a)), 0.5, 0.9),
                nu=360, nv=160, flat=1.1, lip=0.09)
        rim_thorns('js', m, (0.42, 0), (0.47, 0.68), 0.66, (62, 112, 3), ln=0.17, r=0.06, back=0.1)
        heads().furnace(m, 0.92, 0.46, 0.32)

        def hr(u):
            return 0.150 * ((1 - u) ** 0.55 * 0.92 + 0.08) * (1 + 0.35 * np.exp(-u * 9))

        def hrel(p, u, a):
            r = hr(u)
            saw = (u * 11 + 0.18 * np.sin(a * 2)) % 1.0
            h = -r * 0.20 * smooth(saw, 0.70, 1.0) * smooth(u, 0.85, 0.35) + r * 0.22 * bell(a, 0.4)
            return h + fbm(p, 10, 4) * r * 0.22, {'tone': smooth(u, 0.02, 0.62)}
        root = v(0.52, 0, 0.95)
        C.tube('horn', [root, (0.86, 0, 1.12), (1.16, 0, 1.30), (1.34, 0, 1.52)], hr, m.horn, hrel, nu=96, nv=230, depth=0.02)
        for s in (-1, 1):
            C.spike(f'fork{s}', (1.18, s * 0.02, 1.32), (1.46, s * 0.20, 1.50), 0.072, m.horn, bend=(0, s * 0.03, 0.03), rings=3)
            C.spike(f'side{s}', (0.58, s * 0.36, 0.92), (0.96, s * 0.50, 1.10), 0.085, m.horn, bend=(0.02, s * 0.05, 0.03), rings=6)
            C.spike(f'nub{s}', (0.72, s * 0.15, 1.02), (0.90, s * 0.24, 1.16), 0.045, m.horn, rings=3)
    rig.joint('head', (0.2, 0, 0.6), (0.85, 0, 0.45))


def _box(name, loc, size, m, rot=(0, 0, 0), edge=0.12):
    """A block of metal with worn edges."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = ob.modifiers.new('b', 'BEVEL')
    b.width = min(size) * edge * 1.6
    b.segments = 2
    ob.data.shade_smooth()
    ob.data.materials.append(m)
    return ob


def bitten(a, edge, rad, at, r):
    """The outline `edge` of a plate with a round bite out of it: at = the middle of the bite (x, y), r = its size."""
    ux, uy = np.cos(a) * rad[0], np.sin(a) * rad[1]
    uu, uc = ux * ux + uy * uy, ux * at[0] + uy * at[1]
    r = r * (1 + 0.10 * np.sin(a * 23) + 0.07 * np.sin(a * 41 + 1))
    d = uc * uc - uu * (at[0] ** 2 + at[1] ** 2 - r * r)
    hit = np.where((d > 0) & (uc > 0), (uc - np.sqrt(np.maximum(d, 0))) / uu, 9.0)
    return np.minimum(edge, hit)


def rim_thorns_one(name, m, at, rad, z, s, spans, ln=0.12, r=0.045, back=0.35, up=0.10):
    """Thorns along the outer edge of a half shell on side s."""
    for j in range(spans[2]):
        a = math.radians(spans[0] + (spans[1] - spans[0]) * j / max(1, spans[2] - 1))
        k = ln * (1.0 + 0.35 * math.sin(math.pi * (j + 0.5) / spans[2]))
        b = v(at[0] + math.cos(a) * rad[0] * 0.94, s * (at[1] + math.sin(a) * rad[1] * 0.94), z)
        o = v(math.cos(a) * 0.9 - back, s * math.sin(a), up).normalized()
        C.spike(f'{name}{j}', b, b + o * k, r, m.horn, bend=(0.01, 0, 0.015), rings=4)


def r_brood(rig):
    # THE NEST MOTHER: a hairy hunter with a nest of living eggs sunk into her back.
    m = Coat('#8d4a17', '#1a0a04', '#ffcf8c', second='#54270f', lit='#ff8a0c', lit_str=1.2, flesh='#a85a34', flesh_deep='#3d1408', horn=('#24110a', '#8a5a34', '#f2d4a0'), eye='#58f0ff',
             tone_up='#c9822f')
    hair = C.horn('hair', '#1e0d06', '#6a3a18', '#e0a050', rough=0.5, wet=0.1)
    egg = C.egg('glow', '#ff9410', '#c06a10', '#3a1004', power=1.0)
    rnd = np.random.default_rng(5)
    leg_set(rig, m, pairs=4, xs=[0.4, 0.15, -0.1, -0.35], reach=1.4, hip_y=0.35, thick=0.08, fan=0.9, knee_up=0.6, nubs=0)
    for i in range(4):
        hip, knee, foot = [Vector((p[0], -p[1], z)) for p, z in zip(rig.joints[f'leg{i}'], (0.42, 0.835, 0.05))]
        with rig.more(f'femur{i}'):
            _leg_hair('fh', hip, knee, 0.105, 46, hair, rnd)
        with rig.more(f'tibia{i}'):
            _leg_hair('th', knee, lerp(knee, foot, 0.8), 0.065, 46, hair, rnd)
    with rig.part('body', (0, 0, 0), layer=1):
        C.ball('under', (0.14, 0, 0.46), (0.44, 0.40, 0.28), m.flesh)

        def carapace(p, rho, ang):
            r = np.hypot(p[..., 0] + 0.06, p[..., 1])
            spokes = np.cos((ang + 0.10 * fbm(p, 4, 2)) * 9)
            h = 0.026 * spokes * smooth(rho, 0.15, 0.5) - 0.05 * bell(r, 0.05) + 0.035 * bell(rho - 0.94, 0.05)
            line = np.abs(p[..., 1]) - 0.17 - 0.10 * p[..., 0]
            h = h - 0.024 * bell(line, 0.02) + fbm(p, 9, 4) * 0.026
            return h, {'tone': 0.55 * smooth(spokes, 0.3, 1.0) * smooth(rho, 0.95, 0.5) - 0.5 * smooth(rho, 0.7, 1.0), 'lit': 0.9 * bell(line, 0.012) * smooth(rho, 0.9, 0.7)}
        C.shell('thorax', (0.15, 0, 0.56), (0.47, 0.44, 0.33), m.shell, carapace, nu=300, nv=140, lip=0.06, outline=lambda a: 1 + 0.03 * np.cos(a * 9))
        a = rnd.uniform(0, TAU, 150)
        b = np.stack([0.15 + np.cos(a) * 0.45, np.sin(a) * 0.42, np.full(150, 0.60)], 1)
        C.bristles('ch', b, b + np.stack([np.cos(a) * 0.10 - 0.05, np.sin(a) * 0.12, rnd.uniform(0.0, 0.08, 150)], 1) * rnd.uniform(0.6, 1.2, (150, 1)), 0.008, hair)
    with rig.part('abdomen', (-0.15, 0, 0.6), parent='body', hard=False, layer=1):
        eggs = [(-0.40, 0.25, 0.150), (-0.40, -0.25, 0.150), (-0.76, 0.31, 0.150), (-0.76, -0.31, 0.150), (-0.60, 0.0, 0.165), (-0.99, 0.0, 0.130),
                (-0.22, 0.0, 0.085), (-0.58, 0.46, 0.075), (-0.58, -0.46, 0.075), (-1.00, 0.24, 0.078), (-1.00, -0.24, 0.078), (-0.24, 0.42, 0.06), (-0.24, -0.42, 0.06), (-0.80, 0.10, 0.05), (-0.80, -0.10, 0.05)]
        top = lambda x, y: 0.62 + 0.50 * math.sqrt(max(0.02, 1 - ((x + 0.62) / 0.70) ** 2 - (y / 0.66) ** 2))

        def nest(p, rho, ang):
            h = np.zeros(p.shape[:-1])
            near = np.full(p.shape[:-1], 9.0)
            for x, y, r in eggs:
                d = np.hypot(p[..., 0] + 0.62 - x, p[..., 1] - y) / r
                h = h + 0.030 * bell(d - 1.55, 0.35) - 0.035 * bell(d, 0.9)
                near = np.minimum(near, d)
            fold = np.sin(p[..., 0] * 21 + 5 * fbm(p, 2.2, 3) + np.abs(p[..., 1]) * 6)
            h = h + 0.020 * fold * smooth(near, 1.5, 2.6)
            stripe = np.cos(p[..., 0] * 13 + np.abs(p[..., 1]) * 9 + 1.5 * fbm(p, 3, 2, seed=4))
            return h + fbm(p, 8, 5) * 0.030, {'tone': (0.55 * smooth(stripe, 0.2, 0.7) - 0.45 * smooth(stripe, -0.2, -0.8)) * smooth(near, 1.4, 2.2) - 0.7 * smooth(rho, 0.7, 1.0) - 0.4 * smooth(near, 1.9, 1.2),
                                              'lit': 0.55 * bell(near - 1.32, 0.10)}
        C.shell('abdomen', (-0.62, 0, 0.62), (0.70, 0.66, 0.50), m.shell, nest, nu=420, nv=200, steep=100, lip=0.05, under=0.6, outline=lambda a: 1 - 0.05 * np.cos(a) + 0.012 * np.cos(a * 11))
        for i, (x, y, r) in enumerate(eggs):
            C.sac(f'egg{i}', (x, y, top(x, y) + r * 0.10), r, egg, collar=m.flesh, seed=i, squash=0.9)
        n = 520
        a = rnd.uniform(0, TAU, n)
        rr = np.sqrt(rnd.uniform(0.55, 1.0, n))
        b = np.stack([-0.62 + np.cos(a) * rr * 0.69, np.sin(a) * rr * 0.65, 0.62 + 0.49 * np.sqrt(np.clip(1 - rr ** 2, 0.0, 1))], 1)
        ok = np.min([np.hypot(b[:, 0] - x, b[:, 1] - y) / r for x, y, r in eggs], 0) > 1.35
        o = np.stack([np.cos(a) * rr - 0.35, np.sin(a) * rr, 0.35 + 0 * a], 1)
        C.bristles('ah', b[ok], (b + o * rnd.uniform(0.07, 0.17, (n, 1)))[ok], 0.0085, hair)
        for i in range(8):
            ang = (i + 0.5) / 8 * TAU
            q = v(-0.62 + math.cos(ang) * 0.62, math.sin(ang) * 0.58, 0.74)
            C.spike(f'bs{i}', q, q + v(math.cos(ang) * 0.22 - 0.05, math.sin(ang) * 0.22, 0.16), 0.055, m.horn, rings=4)
        for s in (-1, 1):
            C.spike(f'spin{s}', (-1.26, s * 0.07, 0.56), (-1.46, s * 0.11, 0.54), 0.05, m.horn, rings=5)
    with rig.part('head', (0.45, 0, 0.55), parent='body', hard=False, layer=3):
        heads().widow(m, 0.62, 0.52, 0.32, eyes=((0.72, 0.24, 0.20, 0.22), (0.56, 0.62, 0.24, 0.20), (0.40, 0.26, 0.58, 0.20), (0.10, 0.62, 0.62, 0.17)), hair=hair, big=1.35)
        a = rnd.uniform(-1.9, 1.9, 60)
        b = np.stack([0.54 + np.cos(a) * 0.24, np.sin(a) * 0.24, np.full(60, 0.62)], 1)
        C.bristles('hh', b, b + np.stack([np.cos(a) * 0.09, np.sin(a) * 0.09, np.full(60, 0.04)], 1) * rnd.uniform(0.5, 1.2, (60, 1)), 0.007, hair)
    rig.joint('head', (0.45, 0, 0.55), (0.58, 0, 0.52))


def _leg_hair(name, a, b, r, n, m, rnd):
    u = rnd.uniform(0.06, 0.95, n)[:, None]
    A, B = np.array(tuple(a)), np.array(tuple(b))
    d = (B - A) / np.linalg.norm(B - A)
    s = np.array([-d[1], d[0], 0.0])
    s /= np.linalg.norm(s)
    side = rnd.choice([-1.0, 1.0], n)[:, None]
    p = A + (B - A) * u + s * side * r * 0.8 + np.array([0, 0, 1.0]) * rnd.uniform(-0.2, 0.7, (n, 1)) * r
    C.bristles(name, p, p + (s * side * rnd.uniform(0.6, 1.1, (n, 1)) + d * rnd.uniform(0.3, 0.9, (n, 1))) * r * 1.0, 0.0075, m)


def wing(name, m, root, th, length, width, seed=0, dip=0.0, torn=0.5):
    """A stiff insect wing from `root` towards the angle th: strong veins fan out, a net of small ones between them."""
    nu, nv = 260, 120
    u = np.linspace(0, 1, nu)[:, None]
    w = np.linspace(-1, 1, nv)[None, :]
    half = width * np.sin(np.clip(u, 0, 1) ** 0.62 * math.pi * 0.93 + 0.05) ** 0.8
    # The back edge is chewed: notches of uneven depth.
    r = random.Random(seed)
    cut = np.zeros_like(u)
    for _ in range(7):
        cut = np.maximum(cut, r.uniform(0.25, 1.0) * bell(u - r.uniform(0.35, 0.98), r.uniform(0.012, 0.03)))
    ww = np.where(w > 0, w * (1 - torn * 0.55 * cut), w)
    x = u * length
    y = ww * half + 0.10 * width * np.sin(u * 2.4)
    p2 = np.stack([x * np.ones_like(w), y, np.zeros_like(y)], -1)
    fan = np.arctan2(y, x + length * 0.10)
    veins = np.zeros_like(y)
    for k, a in enumerate(np.linspace(-0.40, 0.42, 7)):
        veins = np.maximum(veins, bell(fan - a - 0.10 * np.sin(u * 3 + k), 0.012 + 0.012 * (1 - u)))
    pts = np.random.default_rng(seed).uniform((0, -abs(width) * 1.3), (length, abs(width) * 1.3), (95, 2))
    e, _, _ = cells(p2[..., :2], pts)
    veins = np.maximum(veins, 0.62 * bell(e, 0.0045 * length))
    rim = np.maximum(bell(w + 1, 0.10), 0.6 * bell(w - 1, 0.05))
    veins = np.maximum(veins, rim * (w < 0))
    z = 0.030 * veins * length + 0.05 * length * np.sin(u * math.pi) - dip * u ** 2 + 0.02 * length * np.cos(fan * 22)
    c, s = math.cos(th), math.sin(th)
    P = np.stack([root[0] + x * c - y * s, root[1] + x * s + y * c, root[2] + z], -1)
    return C.sheet(name, P, m, tone=veins, edge=rim, cav=0.0, wear=0.0)


def r_reaper(rig):
    # THE HARVESTER: a lean mantis with torn wings and two scythes as long as its body.
    m = Coat('#5a2850', '#120614', '#f3b9df', second='#33214f', lit='#ff2f9a', lit_str=1.4, flesh='#a04a62', flesh_deep='#3a0d22', horn=('#33101f', '#b5746c', '#fff0e2'), eye='#7dffb0',
             tone_up='#93487f', rough=0.32)
    leg_set(rig, m, pairs=2, xs=[-0.2, -0.6], reach=1.0, thick=0.07, knee_up=0.6)
    skin = C.membrane('wingm', '#7a2f66', '#2a0f30', '#b8649c', lit='#ff2f9a', power=0.14, alpha=0.86)
    for s in (1, -1):
        nm = 'wingL' if s > 0 else 'wingR'
        with rig.part(nm, (-0.3, s * 0.12, 0.98), parent='body', hard=False, layer=1):
            wing('hind', skin, (-0.30, s * 0.13, 0.95), math.pi - s * 0.62, 0.92, 0.24 * s, seed=4, dip=0.10)
            wing('wing', skin, (-0.26, s * 0.12, 0.99), math.pi - s * 0.33, 1.16, 0.27 * s, seed=2, dip=0.08)
            C.ball('root', (-0.27, s * 0.12, 0.97), (0.10, 0.06, 0.05), m.limb, rot=(0, 0, math.pi - s * 0.4), nu=40, nv=26)
    with rig.part('body', (0, 0, 0), layer=1):
        C.ball('gut', (-0.55, 0, 0.48), (0.66, 0.36, 0.24), m.flesh)
        tergite('t3', m, (-1.12, 0, 0.50), (0.28, 0.24, 0.18), seed=9, ribs=4, rings=3, nubs=6, lit=0.6, teeth=0.12, narrow=0.2)
        tergite('t2', m, (-0.82, 0, 0.54), (0.36, 0.36, 0.25), seed=8, ribs=5, rings=3.4, nubs=10, lit=0.9, teeth=0.10)
        tergite('t1', m, (-0.42, 0, 0.58), (0.44, 0.42, 0.31), seed=4, ribs=5, rings=4, nubs=14, lit=1.0, teeth=0.08)
        rim_thorns('ra', m, (-0.42, 0), (0.44, 0.42), 0.60, (80, 145, 3), ln=0.13, r=0.034)
        rim_thorns('rb', m, (-0.82, 0), (0.36, 0.36), 0.55, (90, 150, 3), ln=0.12, r=0.030)
        for s in (-1, 1):
            C.spike(f'tail{s}', (-1.32, s * 0.08, 0.50), (-1.68, s * 0.24, 0.52), 0.045, m.horn, bend=(0, s * 0.04, 0.05), rings=7)
        C.limb('neck', [(0.02, 0, 0.74), (0.28, 0, 0.84), (0.56, 0, 0.93)], [0.17, 0.15, 0.13, 0.13], m.flesh, bands=6, crest=0.1, seed=5)
        tergite('thorax', m, (0.10, 0, 0.72), (0.42, 0.31, 0.28), seed=3, ribs=5, rings=4, nubs=12, lit=1.0, keel=0.09, narrow=0.05)
        rim_thorns('rc', m, (0.10, 0), (0.42, 0.31), 0.74, (55, 125, 3), ln=0.12, r=0.034)
    with rig.part('head', (0.5, 0, 0.95), parent='body', hard=False, layer=3):
        heads().mantis(m, 0.72, 1.0, 0.34)
        for s in (-1, 1):
            C.tube(f'ant{s}', [(0.82, s * 0.10, 1.14), (1.02, s * 0.26, 1.24), (1.08, s * 0.50, 1.18), (0.96, s * 0.68, 1.10)], [0.020, 0.016, 0.011, 0.005], m.limb,
                   lambda p, t, a: 0.003 * np.sin(t * 90), nu=20, nv=160, tone=-0.3)
    rig.joint('head', (0.5, 0, 0.95), (0.7, 0, 1.0))
    scythe_parts(rig, m, (0.35, 0.3, 0.85), length=1.45, thick=0.09, curl=0.82, teeth=9, wide=1.12, out=1.5)


def r_sludge(rig):
    # THE GOO KING: a slug the size of a car under a mossy spiral shell, with a crown on top.
    m = Coat('#8f7434', '#1c1304', '#fff0b8', second='#5f6f22', lit='#a8ff1e', lit_str=1.0, flesh='#7c9a2c', flesh_deep='#26350a', horn=('#3a3010', '#b7a86a', '#fbf6d0'), eye='#ff8a1e',
             tone_up='#d0b65a', frost=0.8, settle=('#5f9c14', '#c4f23c', 0.12), cling=0.1)
    goo = C.slime('slime', '#79b81f', '#27430a', '#e2ff7a', power=0.10)
    bub = C.egg('glow', '#a4ff1a', '#5f9a10', '#15300a', power=0.8)
    gold = C.metal('gold', '#d99a24', '#3a1c04', '#fff0a8')
    with rig.part('body', (0, 0, 0), hard=False, layer=1):
        def skirt(a):
            aa = np.angle(np.exp(1j * a))
            tail = smooth(np.abs(aa), 1.7, math.pi)
            return 1 - 0.30 * tail * smooth(np.abs(np.sin(a)), 0.02, 0.6) + 0.10 * tail + 0.035 * np.sin(a * 13 + 1) + 0.022 * np.sin(a * 23)

        def back(p, rho, ang):
            x, y = p[..., 0], p[..., 1]
            h = 0.050 * np.sin(np.abs(y) * 26 + 3 * fbm(p, 2.6, 3)) * smooth(rho, 0.98, 0.6) * smooth(rho, 0.15, 0.4)
            h = h + 0.10 * bell(rho - 0.95, 0.09) - 0.06 * bell(rho - 0.78, 0.07)
            at = scatter(90, (-0.95, -0.5, 0.95, 0.5), 0.075, seed=8, mirror=False)
            f = p.copy()
            f[..., 2] = 0
            r = np.random.default_rng(3).uniform(0.014, 0.042, len(at))
            return h + bumps(f, np.c_[at, np.zeros(len(at))], r, r * 0.8) + fbm(p, 6, 4) * 0.03
        C.shell('foot', (-0.08, 0, 0.06), (1.08, 0.63, 0.40), goo, back, outline=skirt, nu=460, nv=170, flat=1.2, lip=0.10, depth=0.03, soft=(3.0, 9.0))
        for i, (x, y, z, r) in enumerate([(-0.76, -0.36, 0.26, 0.10), (-0.44, 0.0, 0.40, 0.09), (-0.90, 0.22, 0.24, 0.075), (0.30, 0.44, 0.24, 0.07), (0.42, -0.42, 0.22, 0.085), (-0.62, 0.47, 0.18, 0.055), (0.12, -0.52, 0.18, 0.05)]):
            C.ball(f'bub{i}', (x, y, z), r, bub, lambda p, r=r: fbm(p, 2 / r, 3) * r * 0.12, nu=60, nv=40)
    with rig.part('shell', (-0.2, 0, 0.5), parent='body', layer=1):
        turns, g_ = 4.6, math.log(1.62) / TAU
        nv, nu = 900, 110
        th = np.linspace(0, turns * TAU, nv)
        g = np.exp(g_ * (th - th[-1]))
        # The mouth of the shell opens towards the head, on the right.
        ph = th - th[-1] - 0.55
        cx, cy = -0.30, 0.03
        c = np.stack([cx + np.cos(ph) * 0.47 * g, cy + np.sin(ph) * 0.47 * g, 0.48 + 0.72 * (1 - g) ** 1.1], 1)
        rad = np.stack([np.cos(ph), np.sin(ph), np.zeros_like(ph)], 1)
        a = np.arange(nu) / nu * TAU
        tr = 0.300 * g * (1 + 0.20 * np.exp(-(th[-1] - th) * 5))
        P = c[None] + tr[None, :, None] * (np.cos(a)[:, None, None] * rad[None] + np.sin(a)[:, None, None] * np.array([0, 0, 1.0]) * 0.86)
        A, TH = np.broadcast_to(a[:, None], P.shape[:2]), np.broadcast_to(th[None], P.shape[:2])
        G = np.broadcast_to(g[None], P.shape[:2])

        def whorl(p):
            k = TH * 14 + 1.1 * np.cos(A - 0.6) + 2.2 * fbm(p, 3, 3)
            rib = np.sin(k)
            h = G * (0.016 * rib + 0.008 * np.sin(TH * 52 + 5 * fbm(p, 5, 2)))
            cord = np.cos(A * 7 + 0.3)
            h = h + G * 0.020 * smooth(cord, 0.2, 0.9)
            knob = smooth(np.cos(TH * 4.0), 0.55, 1.0) * bell(np.angle(np.exp(1j * (A - 0.62))), 0.30)
            h = h + G * 0.10 * knob + fbm(p, 9, 4) * 0.026 * np.sqrt(G)
            # Where one turn meets the next: dark, with light seeping out.
            seam = np.angle(np.exp(1j * (A - 2.35)))
            out = np.angle(np.exp(1j * (A - 0.75)))
            return h, {'tone': 0.55 * bell(out, 0.55) - 0.95 * smooth(seam, -0.75, -0.05) * smooth(seam, 1.2, 0.6) - 0.6 * smooth(out, -0.6, -1.0) * smooth(A, -0.9, -0.4) + 0.18 * rib,
                       'lit': 0.8 * bell(seam + 0.05, 0.10) * smooth(fbm(p, 3, 2, seed=2), -0.2, 0.1), 'frost': 0.10 * smooth(-rib, 0.0, 1.0)}
        C._tube('whorl', P, c, m.shell, whorl, 0.016, (2.0, 7.0), {})
        for i in range(9):
            t_ = th[-1] - 0.5 - i * TAU / 6.2
            k = math.exp(g_ * (t_ - th[-1]))
            q = t_ - th[-1] - 0.55
            z = 0.48 + 0.72 * (1 - k) ** 1.1
            b = v(cx + math.cos(q) * (0.47 + 0.22) * k, cy + math.sin(q) * (0.47 + 0.22) * k, z + 0.18 * k)
            C.spike(f'ws{i}', b, b + v(math.cos(q), math.sin(q), 0.55) * 0.20 * k ** 0.8, 0.060 * k ** 0.8, m.horn, rings=4)
        ax, ay, az = cx, cy, 1.16
        ring = np.arange(160) / 160 * TAU

        def band(r0, z0, w, tall):
            q = np.arange(28) / 28 * TAU
            prof = np.stack([r0 + np.cos(q) * w, z0 + np.sin(q) * tall], 1)
            Q = np.stack([ax + prof[None, :, 0] * np.cos(ring)[:, None], ay + prof[None, :, 0] * np.sin(ring)[:, None], az + np.broadcast_to(prof[None, :, 1], (160, 28))], -1)
            Q = np.concatenate([Q, Q[:, :1]], 1)
            cc = np.stack([ax + r0 * np.cos(ring), ay + r0 * np.sin(ring), np.full(160, az + z0)], 1)[:, None]
            C._ring('band', Q, cc, gold, lambda p: 0.006 * np.cos(np.arctan2(p[..., 1] - ay, p[..., 0] - ax) * 30) + fbm(p, 16, 3) * 0.006, 0.006)
        band(0.135, 0.0, 0.022, 0.050)
        band(0.139, 0.06, 0.013, 0.016)
        for i in range(7):
            q = i / 7 * TAU + 0.2
            o = v(math.cos(q), math.sin(q), 0)
            b = v(ax, ay, az + 0.045) + o * 0.135
            C.spike(f'crown{i}', b, b + o * 0.115 + v(0, 0, 0.17), 0.040, gold, bend=o * -0.01, rings=0, sharp=0.007)
            C.ball(f'pearl{i}', b + o * 0.12 + v(0, 0, 0.175), 0.021, gold, nu=24, nv=16)
            C.ball(f'jewel{i}', b + o * 0.024, (0.024, 0.024, 0.028), bub, nu=30, nv=20)
        C.ball('dome', (ax, ay, az - 0.03), (0.125, 0.125, 0.10), goo, lambda p: fbm(p, 8, 3) * 0.03)
    with rig.part('head', (0.45, 0, 0.3), parent='body', hard=False, layer=3):
        def face(p):
            y = p[..., 1]
            h = 0.028 * np.sin(p[..., 0] * 30 + 6 * np.abs(y)) * smooth(p[..., 2], -0.1, 0.05)
            at = np.array([(0.10, 0.13, 0.14), (0.10, -0.13, 0.14), (-0.05, 0.18, 0.13), (-0.05, -0.18, 0.13), (0.0, 0.0, 0.22), (-0.14, 0.08, 0.18), (-0.14, -0.08, 0.18), (0.18, 0.0, 0.15)])
            return h + bumps(p, at, 0.045, 0.030) + fbm(p, 6, 4) * 0.045 - 0.05 * bell(p[..., 2] + 0.02, 0.02) * smooth(p[..., 0], 0.1, 0.2)
        C.ball('blob', (0.66, 0, 0.34), (0.34, 0.31, 0.25), goo, face, nu=150, nv=100, depth=0.03)
        for s in (-1, 1):
            C.eye(f'eye{s}', (0.87, s * 0.15, 0.42), 0.066, (0.75, s * 0.4, 0.55), m.eye, m.dark)
        # Lips like a cushion, teeth like piano keys, one of them gold.
        H = heads()
        H.gulp((1.02, 0, 0.25), 0.27, 0.10, ('#8ab02a', '#26380a', '#eaffa0'), '#16240a', strings=3)
        ivory, gold = H.tooth(('#5a5020', '#d8d0a0', '#fffbe0')), C.metal('goldtooth', '#ffb81e', '#6a3a04', '#fff0b0')
        for i in range(6):
            y = lerp(-0.17, 0.17, i / 5)
            C.ball(f'key{i}', (1.03 - 1.4 * y * y, y, 0.315 - 1.1 * y * y), (0.030, 0.030, 0.050), gold if i == 1 else ivory, nu=24, nv=18)
    s = R_SIDE
    with rig.part('stalk', (0.72, s * 0.1, 0.45), parent='head', hard=False, layer=3):
        C.tube('stalk', [(0.72, s * 0.1, 0.45), (0.80, s * 0.16, 0.62), (0.92, s * 0.23, 0.78)], [0.062, 0.046, 0.040, 0.052], goo, lambda p, t, a: 0.006 * np.sin(t * 40) + fbm(p, 12, 3) * 0.02, nu=44, nv=90)
        C.eye('stalkeye', (0.95, s * 0.245, 0.83), 0.092, (0.55, s * 0.25, 0.8), m.eye, goo)
    rig.joint('stalk', (0.72, s * 0.1, 0.45), (0.9, s * 0.2, 0.75))
    rig.joint('head', (0.45, 0, 0.3), (0.65, 0, 0.35))


def r_zero(rig):
    # THE HIVE HEART: the first of them. A burning brain held in a cage of bone, on whipping tentacles.
    m = Coat('#4a2a6a', '#0e0518', '#e0b8ff', second='#6a2458', lit='#ff2fd0', lit_str=1.4, flesh='#b8486e', flesh_deep='#3f0c2c', horn=('#2c1030', '#b98a9c', '#fff2ea'), eye='#ff3d5e',
             tone_up='#8450a8')
    egg = C.egg('glow', '#ff3ac8', '#a01c78', '#2c0424', power=1.1)
    N = 4
    L = 0.85 / N
    for j in range(N):
        r0 = 0.145 * (1 - (j / N) * 0.72)
        r1 = 0.145 * (1 - ((j + 1) / N) * 0.72)
        x0 = 0.5 + j * L
        with rig.part(f'tend{j}', (x0, 0, 0.3), parent='body' if j == 0 else f'tend{j - 1}', hard=False, layer=0):
            def rel(p, t, a, r0=r0, j=j):
                saw = (t * 3.0 + 0.10 * np.cos(a * 2)) % 1.0
                h = r0 * (0.20 * np.sin(saw * math.pi) ** 0.7 - 0.10)
                dots = smooth(np.cos((t * 3.0 - 0.5) * TAU), 0.55, 0.95) * bell(np.abs(a) - 1.15, 0.22)
                h = h + r0 * 0.24 * dots + r0 * 0.10 * bell(a, 0.3) + fbm(p, 9, 4, seed=j) * r0 * 0.25
                return h, {'tone': 0.0, 'lit': 0.8 * dots}
            C.tube('t', [(x0 - L * 0.06, 0, 0.3), (x0 + L * 0.5, 0, 0.3), (x0 + L * 1.10, 0, 0.3)], [r0, (r0 + r1) / 2, r1], C.flesh('arm', '#9c3f74', '#2c0a2a', '#f2a8d0', veins='#4a1040', lit='#ff4ad2', lit_str=1.1), rel, nu=72, nv=84, depth=r0 * 0.12)
            if j == N - 1:
                C.ball('tip', (x0 + L * 1.10, 0, 0.3), 0.058, egg, nu=40, nv=26)
                for s in (-1, 0, 1):
                    C.spike(f'hook{s}', (x0 + L * 1.10, s * 0.03, 0.31), (x0 + L * (1.42 - 0.08 * abs(s)), s * 0.12, 0.33), 0.028, m.horn, bend=(0, s * 0.02, 0), rings=2)
            else:
                for s in (-1, 1):
                    C.spike(f'sp{s}', (x0 + L * 0.95, s * r1 * 0.9, 0.32), (x0 + L * 0.95 + 0.05, s * (r1 + 0.085), 0.34), 0.026, m.horn, rings=2)
    rig.joint('tend', (0.5, 0, 0.3), (0.5 + L, 0, 0.3))
    leg_set(rig, m, pairs=2, xs=[0.2, -0.2], reach=1.05, hip_y=0.45, thick=0.09)
    with rig.part('body', (0, 0, 0), layer=1):
        def cup(p, rho, ang):
            rib = np.cos(ang * 11)
            h = 0.040 * smooth(rib, 0.0, 0.9) * smooth(rho, 0.3, 0.7) - 0.030 * smooth(-rib, 0.75, 1.0)
            saw = (rho * 6 + 0.5 * fbm(p, 4, 2)) % 1.0
            h = h + 0.018 * saw - 0.018 * smooth(saw, 0.85, 1.0) + fbm(p, 9, 4) * 0.024 + 0.03 * bell(rho - 0.95, 0.04)
            return h, {'tone': 0.4 * smooth(rib, 0.5, 1.0) - 0.4 * smooth(rho, 0.75, 1.0), 'lit': 1.0 * smooth(-rib, 0.90, 1.0) * smooth(rho, 0.98, 0.85) * smooth(rho, 0.6, 0.75)}
        C.shell('cup', (-0.10, 0, 0.50), (0.76, 0.76, 0.42), m.shell, cup, nu=420, nv=150, flat=1.5, lip=0.09, outline=lambda a: 1 + 0.05 * np.cos(a * 11))
    with rig.part('brain', (-0.05, 0, 0.9), parent='body', hard=False, layer=1):
        fold = C.maze(0.115, 1.6, seed=3)
        grey = C.flesh('brain', '#d2607e', '#4a0c2e', '#ffc2cc', veins='#8a1840', rough=0.34, wet=0.9, sss=0.2, lit='#ff20b4', lit_str=1.5)
        for s in (-1, 1):
            def rel(p, s=s):
                x, y = p[..., 0] + 0.10 * fbm(p, 2.4, 2, seed=1), p[..., 1] + 0.10 * fbm(p, 2.4, 2, seed=2)
                f = fold(x, y + s * 0.4)
                up = smooth(p[..., 2], -0.12, 0.06)
                h = 0.040 * np.sign(f) * np.abs(f) ** 0.6 * up
                return h + fbm(p, 9, 3) * 0.018, {'lit': 0.85 * smooth(f, -0.35, -0.95) * up * smooth(fbm(p, 2.0, 2, seed=6), -0.22, 0.12)}
            C.ball(f'lobe{s}', (-0.08, s * 0.235, 0.80), (0.56, 0.275, 0.36), grey, rel, nu=300, nv=200, depth=0.03, soft=(2.0, 7.0))
        C.sac('heart', (-0.06, 0, 1.03), 0.155, egg, collar=grey, seed=3)
        # Arteries feed the heart, a cage of ribs closes over the lobes.
        rnd = random.Random(4)
        for i in range(7):
            a = i / 7 * TAU + 0.25
            p0 = v(-0.06 + math.cos(a) * 0.15, math.sin(a) * 0.15, 1.04)
            p1 = v(-0.08 + math.cos(a + 0.25) * 0.34, math.sin(a + 0.25) * 0.32, 1.02 - 0.10 * abs(math.cos(a)))
            p2 = v(-0.08 + math.cos(a + rnd.uniform(-0.1, 0.3)) * 0.54, math.sin(a + 0.1) * 0.47, 0.84)
            C.tube(f'art{i}', [p0, p1, p2], [0.034, 0.028, 0.012], C.flesh('artery', '#8a1238', '#2a0412', '#ff8aa0', wet=1.0), lambda p, t, a: fbm(p, 12, 3) * 0.014, nu=24, nv=80)
    with rig.more('body'):
        for i in range(9):
            a = math.pi * (0.24 + 1.52 * i / 8)
            o = v(math.cos(a), math.sin(a), 0)
            b = v(-0.10, 0, 0.60) + o * 0.70
            C.spike(f'rib{i}', b, b + o * 0.20 + v(0, 0, 0.42), 0.085, m.horn, bend=o * 0.12, rings=7)
    # What the lab bolted onto it: two steel bands with a lock. It bursts them when it changes.
    steel = C.metal('steel', '#5f6871', '#0d1114', '#dde7ee')
    paint = C.metal('paint', '#d99a0c', '#2a1802', '#ffe29a', rough=0.4)
    s = R_SIDE
    with rig.part('strap', (-0.08, s * 0.62, 0.8), parent='body', layer=2):
        for j, x in enumerate((-0.36, 0.17)):
            path = [(x, 0, 1.235), (x, s * 0.26, 1.225), (x - 0.01, s * 0.50, 1.07), (x - 0.02, s * 0.70, 0.80), (x - 0.03, s * 0.80, 0.52)]
            c, _ = C.spline(path, 70)
            w = np.linspace(-1, 1, 12)[None, :]
            P = c[:, None] + np.stack([w * 0.062, np.zeros_like(w), -0.012 * w ** 4], -1)
            dent = fbm(P, 6, 3) * 0.02
            P[..., 2] += dent
            C.sheet(f'band{j}', P, steel, thick=0.034, cav=0.8 * bell(np.abs(w) - 0.72, 0.10) * np.ones((70, 1)) + smooth(-dent, 0.002, 0.012), wear=smooth(np.abs(w), 0.82, 1.0) * np.ones((70, 1)))
            for i in range(4, 68, 9):
                for e in (-1, 1):
                    C.ball(f'rv{j}{i}{e}', Vector(c[i]) + v(e * 0.040, 0, 0.022), (0.014, 0.014, 0.012), steel, nu=14, nv=10, wear=0.6)
            _box(f'foot{j}', (x - 0.03, s * 0.80, 0.53), (0.20, 0.09, 0.07), steel, rot=(s * -0.9, 0, 0))
        _box('lock', (0.17, s * 0.055, 1.275), (0.21, 0.11, 0.10), paint)
        for i in range(3):
            _box(f'bar{i}', (0.105 + i * 0.065, s * 0.055, 1.33), (0.026, 0.11, 0.008), C.metal('tar', '#15161a', '#050506', '#3a3d44', rough=0.6), rot=(0, 0, s * -0.35))
        _box('plate', (-0.10, s * 0.33, 1.20), (0.46, 0.075, 0.026), steel, rot=(s * -0.25, 0, 0))
        C.ball('lamp', (0.255, s * 0.02, 1.335), (0.022, 0.022, 0.016), C.egg('lamp', '#ff2a1a', '#a01008', '#300402', power=2.0), nu=20, nv=14)
        path = [(-0.39, s * 0.82, 0.50), (-0.50, s * 0.98, 0.36), (-0.66, s * 1.08, 0.22), (-0.80, s * 1.06, 0.12), (-0.93, s * 1.12, 0.08)]
        c, _ = C.spline(path, 8)
        for i in range(8):
            d = Vector(c[min(i + 1, 7)]) - Vector(c[max(i - 1, 0)])
            bpy.ops.mesh.primitive_torus_add(major_radius=0.050, minor_radius=0.0155, major_segments=22, minor_segments=10, location=tuple(c[i]))
            ob = bpy.context.active_object
            ob.data.shade_smooth()
            ob.data.materials.append(steel)
            ob.rotation_euler = (0.25 if i % 2 else 1.35, 0, math.atan2(d.y, d.x))
            ob.scale = (1.35, 0.85, 1)
    with rig.part('bigeye', (0.0, 0, 1.02), parent='brain', hard=False, layer=1):
        # Its last form: the brain tears open around one huge eye.
        C.sac('socket', (0.02, 0, 1.00), 0.245, m.dark, collar=C.flesh('lids', '#c2506e', '#3a0620', '#ffc2cc', wet=1.0), squash=0.5, seed=8)
        C.eye('bigeye', (0.02, 0, 1.03), 0.235, (0.42, 0, 1.0), C.eyeball('bigeye', '#ffb21e', deep='#4a0509', power=0.4), None)
        for i in range(11):
            a = i / 11 * TAU + 0.2
            o = v(math.cos(a), math.sin(a), 0)
            b = v(0.02, 0, 1.04) + o * 0.285
            C.spike(f'lash{i}', b, b + o * (0.13 + 0.03 * (i % 2)) + v(0, 0, 0.05), 0.030, m.horn, bend=o * -0.01 + v(0, 0, 0.03), rings=3)
    with rig.part('head', (0.4, 0, 0.58), parent='body', hard=False, layer=3):
        heads().petals(m, 0.60, 0.58, 0.33)
    rig.joint('head', (0.4, 0, 0.58), (0.58, 0, 0.58))


RIGS = {'boss': r_boss, 'juggernaut': r_juggernaut, 'brood': r_brood, 'reaper': r_reaper, 'sludge': r_sludge, 'titan': r_titan, 'zero': r_zero}
