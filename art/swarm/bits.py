"""The loose parts of the normal enemies: what they carry, curl into, dig up and hatch from.

    python bits.py <outdir> [name ...]      # <outdir>/<name>.png (+ _glow), twice as big as the game stores them
    python pack_bits.py <outdir> <repo root>

One rule for all of them: bone is armor. What is made of pale bone has to be shot off first.
Units: 1 = the radius of the enemy it belongs to, +X is forward, as in drones.py.
"""
import json
import math
import os
import sys

import bpy  # first: it brings bmesh along
import numpy as np
from mathutils import Vector

OUT, WANT = (sys.argv + ['', ''])[1], sys.argv[2:]
sys.argv = [sys.argv[0], OUT]  # build_rig.py reads the folder from here
import build_rig as R  # noqa: E402
import chitin as C  # noqa: E402
import drones as D  # noqa: E402
import stage as S  # noqa: E402
from chitin import bell, fbm, smooth  # noqa: E402
from drones import TAU, lerp, thorn, tube, v  # noqa: E402


def bone():
    return C.horn('bone', '#4a3524', '#b39a70', '#ecdcb8', deep='#1c1009', rough=0.42, scale=0.7, wet=0.35)


def sinew():
    return C.flesh('sinew', '#6a2a22', '#1c0705', '#c87a5a', rough=0.4, wet=0.7)


def cracks(p, lines, w=0.014):
    """How deep into a crack each point is, 0 to 1. Every line is a list of (x, y)."""
    d = np.full(p.shape[:-1], 9.0)
    x, y = p[..., 0] + 0.05 * fbm(p, 6, 2, seed=4), p[..., 1] + 0.05 * fbm(p, 6, 2, seed=7)
    for ln in lines:
        for (ax, ay), (bx, by) in zip(ln, ln[1:]):
            ux, uy = bx - ax, by - ay
            u = np.clip(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy), 0, 1)
            d = np.minimum(d, np.hypot(x - ax - ux * u, y - ay - uy * u) / (1 - 0.6 * u))
    return smooth(d, w * 1.6, w * 0.5)


# ------------------------------------------------------------------ the Bastion's shield
def slab(name, loc, rad, rot, i, hurt=(), chips=0.8):
    """One slab of bone. i makes each one different, hurt = its cracks. It is a few pixels wide in the game: big, calm shapes."""
    def rel(p, rho, ang):
        x, y = p[..., 0] / rad[0], p[..., 1] / rad[1]
        grow = np.cos((x + 0.10 * y * y) * 7.5 + 0.8 * fbm(p, 3, 2, seed=i))
        split = cracks(p, hurt, 0.020) if len(hurt) else 0.0
        h = 0.045 * bell(y, 0.22) + 0.012 * grow + 0.018 * fbm(p, 4, 3, seed=i) + 0.030 * bell(rho - 0.90, 0.08) - 0.075 * split
        return h, {'tone': 0.62 + 0.34 * smooth(x, -0.3, 0.8) + 0.10 * grow + 0.16 * bell(y, 0.22) - 0.85 * smooth(x, -0.50, -1.0) - 1.5 * split}

    def edge(q):
        front = smooth(np.abs(D.ang_(q)), 0.9, 0.0)
        return 1 + 0.26 * front ** 2 + (0.03 * np.sin(q * 5 + i) + 0.02 * np.sin(q * 9 + i * 3)) * chips
    C.shell(name, loc, rad, bone(), rel, outline=edge, steep=72, lip=0.08, rot=rot, nu=110, nv=52, depth=0.02, soft=(1.0, 3.5))


def shard(i):
    """A slab on its own: what flies around when the shield bursts."""
    hurt = [[(-0.16, 0.05), (0.0, 0.0), (0.17, 0.08)]] if i else []
    slab('slab', (0, 0, 0.12), (0.215, 0.205, 0.15), (0, 0.15, 0), 3 + i * 2, hurt, 1.6)


WALL = [(-0.80, 0.215, 0.27, 0.0), (-0.42, 0.245, 0.31, 0.04), (0.0, 0.275, 0.35, 0.10), (0.42, 0.245, 0.31, 0.04), (0.80, 0.215, 0.27, 0.0)]


def shield(broken):
    """A wall of five bone slabs lashed to a rib. broken = 0 whole, 1 cracked, 2 about to go."""
    b, cord = bone(), sinew()
    cx, ring = 0.30, 1.02
    at = lambda a, r, z: (cx + math.cos(a) * r, math.sin(a) * r, z)
    tube('rim', [at(a, ring - 0.09, 0.42) for a in np.linspace(-0.98, 0.98, 9)], [0.05, 0.085, 0.095, 0.095, 0.085, 0.05], b, lambda p, u, q: 0.02 * fbm(p, 4, 3), nu=28, nv=150, tone=0.1)
    gone = {0: (), 1: (4,), 2: (0, 3)}[broken]
    for i in (0, 4, 1, 3, 2):  # the middle one lies on top
        if i in gone:
            continue
        a, rx, ry, up = WALL[i]
        hurt = [[(0.0, -0.02), (0.07, 0.10), (0.22, 0.15)], [(0.02, 0.0), (-0.05, -0.12), (0.03, -0.26)]] if broken and (i + broken) % 2 else []
        if broken == 2:
            hurt = hurt + [[(-0.12, 0.16), (0.04, 0.04), (0.20, -0.08)]]
        slab(f'slab{i}', at(a, ring, 0.46 + up), (rx, ry, 0.17), (0, 0.38, a), i, hurt, 1.6 if broken else 0.8)
        if i in (1, 2, 3):  # a blunt horn on each of the big ones
            thorn(f'horn{i}', at(a, ring + 0.10, 0.62 + up), at(a, ring + 0.36 + (0.04 if i == 2 else 0), 0.76 + up), 0.085, b, rings=2)
    for i in range(4):  # lashings where the slabs overlap
        if i in gone or i + 1 in gone:
            continue
        a = (WALL[i][0] + WALL[i + 1][0]) / 2
        c, o = v(*at(a, ring - 0.14, 0.62)), v(math.cos(a), math.sin(a), 0)
        for k in (-1, 1):
            q = v(-o.y, o.x, 0) * k * 0.055
            tube(f'cord{i}{k}', [c + q - o * 0.09 - v(0, 0, 0.12), c + q + v(0, 0, 0.06), c - q * 0.4 + o * 0.17 - v(0, 0, 0.02)], [0.026, 0.030, 0.022], cord, nu=12, nv=26)
    rnd = np.random.default_rng(broken + 3)
    for i in gone:  # splinters where slabs are missing
        for j in range(5):
            q, r0 = WALL[i][0] + rnd.uniform(-0.20, 0.20), ring - 0.07 + rnd.uniform(0, 0.03)
            thorn(f'spl{i}{j}', at(q, r0, 0.46), at(q + rnd.uniform(-0.05, 0.05), r0 + rnd.uniform(0.12, 0.26), 0.50), 0.045, b)


# ------------------------------------------------------------------ the Guard's armor
def scute(wide):
    """One bone plate of the Guard, strapped over its soft back. Two shapes: the long one for the middle, the short one for the sides."""
    b, cord = bone(), sinew()
    rad = (0.42, 0.26, 0.20) if wide else (0.36, 0.25, 0.18)

    def rel(p, rho, ang):
        x, y = p[..., 0] / rad[0], p[..., 1] / rad[1]
        ring = np.cos(rho * 8.5 + 0.5 * fbm(p, 3, 2))
        h = 0.060 * bell(y + 0.05 * np.sin(x * 4), 0.24) * smooth(np.abs(x), 1.0, 0.6) + 0.012 * ring * smooth(rho, 0.2, 0.4) + 0.016 * fbm(p, 4, 3) + 0.030 * bell(rho - 0.88, 0.09)
        return h, {'tone': 0.62 + 0.12 * ring * smooth(rho, 0.2, 0.4) + 0.24 * bell(y, 0.22) - 0.75 * smooth(rho, 0.90, 1.04)}
    for s in (-1, 1):
        tube(f'strap{s}', [(s * rad[0] * 0.45, -rad[1] * 1.45, 0.10), (s * rad[0] * 0.40, -rad[1] * 0.8, 0.30), (s * rad[0] * 0.42, 0, 0.42), (s * rad[0] * 0.40, rad[1] * 0.8, 0.30), (s * rad[0] * 0.45, rad[1] * 1.45, 0.10)],
             [0.030, 0.036, 0.036, 0.036, 0.030], cord, None, nu=14, nv=70, squash=0.6)
    C.shell('scute', (0, 0, 0.18), rad, b, rel, outline=lambda q: 1 + 0.06 * np.cos(q * 6), steep=76, lip=0.08, nu=120, nv=54, depth=0.02, soft=(1.0, 3.5))


# ------------------------------------------------------------------ the Pillbug, curled up
BANDS = 8


def ball(t):
    """A wrecking ball of shell hoops rolling along +X. t = 0..1 rolls it one hoop further, where it looks the same again."""
    m = D.Bug('#456a92', '#07101f', '#f0f8ff', second='#2e4a74', lit='#5ad8ff', flesh='#5a6a80', eye='#8af0ff', tone_up='#8cb8e0', horn=('#3a5270', '#a4c4dc', '#ffffff'), frost=0.45,
              settle=('#a8cfe8', '#ffffff', 0.7), cling=0.2, rough=0.26, wet=0.9)
    one = TAU / BANDS

    def rel(p):
        th = np.arctan2(p[..., 0], p[..., 2]) - t * one
        lat = p[..., 1]
        u = (th / one) % 1.0  # 0 = tucked under the hoop in front, 1 = its free edge
        side = smooth(np.abs(lat), 1.0, 0.86)
        h = (0.085 * u ** 1.6 * smooth(u, 1.0, 0.95) + 0.03 * bell(u - 0.86, 0.06)) * side + 0.022 * np.cos(lat * 17) * smooth(u, 0.1, 0.4) * smooth(u, 0.95, 0.7) + 0.02 * fbm(p, 4, 3)
        gill = np.hypot((u - 0.52) / 0.20, (np.abs(lat) - 0.42) / 0.13)
        lit = smooth(gill, 1.0, 0.5)
        return h, {'tone': 0.75 * bell(u - 0.88, 0.07) + 0.35 * bell(lat, 0.10) - 1.6 * smooth(u, 0.20, 0.04) - 0.7 * smooth(np.abs(lat), 0.72, 0.98), 'lit': lit}
    C.ball('ball', (0, 0, 1.0), 1.0, m.shell, rel, nu=300, nv=190, depth=0.03, soft=(1.2, 4.0))
    for i in range(BANDS):
        a = (i + 0.72 + t) * one
        for s in (-1, 1):
            for y, r, ln in ((0.66, 0.78, 0.20), (0.90, 0.46, 0.17)):
                o = v(math.sin(a) * r, s * y, math.cos(a) * r)
                if o.z < -0.2:
                    continue
                thorn(f'th{i}{s}{y}', v(0, 0, 1.0) + o * 0.99, v(0, 0, 1.0) + o + o.normalized() * ln, 0.062, m.horn)


# ------------------------------------------------------------------ the Digger under the floor
def mound(t):
    """Broken floor and earth that something pushes up from below. t = 0..1: every lump wanders from the front to the back and loops."""
    earth = C.flesh('earth', '#4c3522', '#150b05', '#8a6844', rough=0.95, wet=0.0, sss=0.0, scale=1.6)
    slab = C.flesh('slab', '#6a655d', '#23201c', '#b4aca0', rough=0.9, wet=0.0, sss=0.0, scale=1.3)

    def rel(p, rho, ang):
        lump = fbm(p, 3.2, 4, seed=2) + 0.5 * fbm(p, 9, 3, seed=t)
        return 0.16 * lump * smooth(rho, 1.0, 0.7) + 0.10 * bell(p[..., 1], 0.20) * smooth(p[..., 0], 0.9, 0.2), {}
    C.shell('heap', (0.0, 0, 0.0), (1.16, 0.84, 0.46), earth, rel, outline=lambda q: 1 + 0.07 * np.sin(q * 5 + 1) + 0.06 * np.sin(q * 9) + 0.03 * np.sin(q * 17 + 2), steep=66, lip=0.02, nu=170, nv=80, depth=0.05, soft=(1.4, 5.0))
    rnd = np.random.default_rng(11)
    n = 15
    for i in range(n):
        u = (i / n + t / n * 5) % 1.0  # five steps in the line per loop: no lump jumps
        y = (rnd.uniform(-1, 1)) * (0.35 + 0.65 * u)
        k = math.sin(math.pi * min(1, u * 1.08)) ** 0.6
        size = rnd.uniform(0.16, 0.30) * k
        if size < 0.03:
            continue
        x = 0.92 - u * 2.0
        up = 0.40 * math.sqrt(max(0.0, 1 - (x / 1.16) ** 2 - (y * 0.72 / 0.84) ** 2)) + 0.05
        kind = slab if i % 3 else earth
        rot = (rnd.uniform(-0.7, 0.7) + u * 2, rnd.uniform(-0.7, 0.7) - u * 2.4, rnd.uniform(0, TAU))
        D._box(f'lump{i}', (x, y * 0.72, up), (size * rnd.uniform(1.0, 1.5), size, size * rnd.uniform(0.35, 0.6)), kind, rot=rot, edge=0.10)
    for i in range(46):  # crumbs thrown to the sides
        q = rnd.uniform(0, TAU)
        r = rnd.uniform(0.85, 1.35)
        C.ball(f'crumb{i}', (math.cos(q) * r * 1.05, math.sin(q) * r * 0.80, 0.03), rnd.uniform(0.018, 0.05), slab if i % 2 else earth, lambda p: 0.012 * fbm(p, 20, 2), nu=9, nv=7)


# ------------------------------------------------------------------ what a Thinker holds up
def debris(i):
    """Things that float around the Thinker: rubble, a rib, a skull, a brick."""
    b = bone()
    slab = C.flesh('slab', '#77716a', '#26221e', '#c4bcb0', rough=0.85, wet=0.1, sss=0.0, scale=1.2)
    brick = C.flesh('brick', '#8a4632', '#2c120b', '#d08a6a', rough=0.85, wet=0.1, sss=0.0, scale=1.2)
    if i == 0:
        C.ball('rock', (0, 0, 0.2), (0.20, 0.15, 0.14), slab, lambda p: 0.05 * fbm(p, 6, 3), nu=30, nv=20, depth=0.02)
    elif i == 1:
        tube('rib', [(-0.20, -0.08, 0.2), (0.0, 0.09, 0.26), (0.20, -0.04, 0.2)], [0.052, 0.036, 0.050], b, lambda p, u, q: 0.015 * fbm(p, 12, 3), nu=20, nv=50, tone=0.7)
    elif i == 2:
        C.ball('skull', (-0.02, 0, 0.2), (0.17, 0.145, 0.14), b, lambda p: 0.01 * fbm(p, 9, 3), nu=44, nv=30, tone=0.75)
        C.ball('jaw', (0.15, 0, 0.17), (0.08, 0.085, 0.09), b, nu=26, nv=18, tone=0.6)
        dark = C.flesh('dark', '#120a0a', '#040202', '#2a1a1a', rough=0.8, wet=0.0, sss=0.0)
        for s in (-1, 1):
            C.ball(f'hole{s}', (0.075, s * 0.062, 0.31), (0.046, 0.042, 0.03), dark, nu=20, nv=14)
    else:
        D._box('brick', (0, 0, 0.2), (0.36, 0.18, 0.16), brick, rot=(0.25, 0.2, 0.3), edge=0.10)


# ------------------------------------------------------------------ the Nest Mother's eggs
def egg(ripe):
    """A leather pod with four lips. ripe = 0 shut, 1 about to hatch: the lips curl back from the light inside."""
    m = D.Bug('#8a5a2c', '#1c0c03', '#ffe2ac', second='#6a3a1c', lit='#ffb01e', flesh='#9a5a3a', eye='#ffd23f', tone_up='#d8a058')
    skin = C.flesh('pod', '#8a5a30', '#251004', '#f0c890', veins='#5a1c0c', rough=0.32, wet=1.0, sss=0.15, scale=0.9, lit='#ff9a14', lit_str=0.9)
    inside = C.brew('yolk', '#ffe25a', '#ff8a00', '#331000', power=0.55 + 0.75 * ripe, crack=0.7)
    C.ball('yolk', (0, 0, 0.62), (0.62, 0.52, 0.52 + 0.06 * ripe), inside, nu=70, nv=46)
    gap = 0.03 + 0.42 * ripe
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        nu, nv = 60, 60
        U, K = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv), indexing='ij')
        # From the ground (K 0) up the side to the tip of the lip (K 1).
        f = lerp(1.95, 0.07 + gap * 0.62, K)
        half = math.pi / 4 * (1.02 - gap * 0.55 * K ** 2) * (1 - 0.10 * smooth(K, 0.85, 1.0))
        q = a + U * half
        out = 1 + 0.10 * ripe * smooth(K, 0.6, 1.0) + 0.05 * bell(np.abs(U) - 0.97, 0.10) * smooth(K, 0.2, 0.6)
        P = np.stack([np.cos(q) * np.sin(f) * 0.90 * out, np.sin(q) * np.sin(f) * 0.72 * out, 0.62 + np.cos(f) * 0.62 * out + 0.10 * ripe * smooth(K, 0.7, 1.0)], -1)

        def rel(p, U=U, K=K):
            vein = np.abs(np.sin(U * 5 + 1.6 * fbm(p, 3, 2, seed=k))) ** 14
            fold = np.cos(U * 9 + 2 * fbm(p, 2.4, 2))
            h = 0.022 * fold * smooth(K, 0.95, 0.4) + 0.035 * fbm(p, 4, 3) + 0.05 * bell(K - 0.95, 0.06) + 0.018 * vein
            return h, {'lit': (0.25 + 0.75 * ripe) * vein * smooth(K, 0.35, 0.8) * smooth(np.abs(U), 0.95, 0.7)}
        ob = C.surface(f'lip{k}', P, skin, rel, closed=False, depth=0.03, soft=(1.0, 3.5), out=np.array([0, 0, 0.4]))
        so = ob.modifiers.new('thick', 'SOLIDIFY')
        so.thickness, so.offset = 0.06, -1
        if ripe > 0.6:
            for j in (-1, 1):
                o = v(math.cos(a + j * 0.25), math.sin(a + j * 0.25), 0)
                thorn(f'tooth{k}{j}', o * 0.50 + v(0, 0, 1.08), o * 0.33 + v(0, 0, 1.14), 0.035, m.horn)
    for i in range(9):  # roots that hold it to the floor
        a = i / 9 * TAU + 0.2
        o, s = v(math.cos(a), math.sin(a) * 0.86, 0), v(-math.sin(a), math.cos(a), 0)
        w = 0.10 * math.sin(i * 2.3)
        tube(f'root{i}', [o * 0.66 + v(0, 0, 0.24), o * 0.92 + s * w + v(0, 0, 0.08), o * (1.12 + 0.10 * math.sin(i * 1.7)) + s * w * 2 + v(0, 0, 0.02)], [0.085, 0.055, 0.018], m.flesh, lambda p, u, q: 0.016 * fbm(p, 9, 3), nu=18, nv=40)


# ------------------------------------------------------------------ frozen solid
def ice():
    """Crystals grown shut around a frozen enemy: tall ones in a ring, clear ice with cracks in the middle so you see who it is."""
    m = C.ice('ice', deep='#1a78c8', mid='#8ad8ff', tip='#f6fdff', lit='#4ac8ff', power=0.25, clear=0.55)
    rnd = np.random.default_rng(5)
    # The clear part: a lens with cracks that run to its rim.
    U, K = np.meshgrid(np.linspace(0, TAU, 220), np.linspace(0.0, 1, 90), indexing='ij')
    x, y = np.cos(U) * K, np.sin(U) * K
    at = np.array([(math.cos(q) * d, math.sin(q) * d) for q, d in zip(rnd.uniform(0, TAU, 17), rnd.uniform(0.1, 1.0, 17))])
    d = np.sort(np.hypot(x[..., None] - at[:, 0], y[..., None] - at[:, 1]), axis=-1)
    split = smooth(d[..., 1] - d[..., 0], 0.035, 0.008) * smooth(K, 0.15, 0.45)
    glaze = C.membrane('glaze', '#bfe8ff', '#5ab4ee', '#ffffff', alpha=0.34)
    C.sheet('lens', np.stack([x * 0.92, y * 0.92, 0.30 * np.sqrt(np.clip(1 - K ** 2, 0, 1)) + 0.02], -1), glaze, tone=np.maximum(0.8 * split, 0.55 * smooth(K, 0.72, 1.0)), edge=smooth(K, 0.8, 1.0), cav=0.0, wear=0.0)
    for ring, n, r0, ln, w, lean in ((0, 19, 0.74, 0.46, 0.135, 0.55), (1, 17, 0.88, 0.36, 0.115, 1.0), (2, 22, 1.0, 0.20, 0.07, 1.6)):
        for i in range(n):
            a = (i + 0.37 * ring) / n * TAU + rnd.uniform(-0.10, 0.10)
            o, side = v(math.cos(a), math.sin(a), 0), v(-math.sin(a), math.cos(a), 0)
            k = rnd.uniform(0.7, 1.3)
            b = o * (r0 + rnd.uniform(-0.03, 0.03)) - v(0, 0, 0.12)
            C.crystal(f'i{ring}{i}', b, b + (o * lean + side * rnd.uniform(-0.35, 0.35) + v(0, 0, 1.0)).normalized() * ln * k * 1.5, w * (0.6 + 0.4 * k), m, seed=ring * 40 + i)


# ------------------------------------------------------------------ what is left when one bursts
def grey():
    """Shell without a color: src/gibs.ts gives it the one of whoever burst."""
    return C.chitin('grey', '#a2a2a2', '#242424', '#f0f0f0', second='#848484', rough=0.34, wet=0.6, sss=0.0)


def raw():
    """Flesh in pure red, which the game swaps for what that one bleeds."""
    return C.flesh('raw', '#c80c0c', '#240000', '#ff5a48', rough=0.30, wet=0.9, sss=0.0, scale=2.2)


def broken(seed, n=8, lo=0.62, hi=1.08):
    """The outline of a splinter: straight edges between corners at random distances."""
    rnd = np.random.default_rng(seed)
    a = (np.arange(n) + rnd.uniform(-0.32, 0.32, n)) / n * TAU
    r = rnd.uniform(lo, hi, n)
    px, py = np.cos(a) * r, np.sin(a) * r

    def edge(q):
        i = np.searchsorted(a, (q - a[0]) % TAU + a[0], side='right') - 1
        j = (i + 1) % n
        i = i % n
        ex, ey = px[j] - px[i], py[j] - py[i]
        return np.abs((px[i] * ey - py[i] * ex) / (np.cos(q) * ey - np.sin(q) * ex + 1e-9))
    return edge


def lumps(at, r, seed, n=9):
    """Torn flesh: small uneven blobs that melt into each other."""
    rnd = np.random.default_rng(seed)
    for i in range(n):
        q = v(*at) + v(rnd.uniform(-1, 1) * r * 1.1, rnd.uniform(-1, 1) * r * 0.9, rnd.uniform(-0.3, 0.3) * r)
        s = r * rnd.uniform(0.35, 0.72)
        C.ball(f'lump{seed}{i}', q, (s * rnd.uniform(1.0, 1.9), s, s * 0.8), raw(), lambda p: s * (0.30 * fbm(p, 2.2 / s, 3, seed=i) + 0.12 * np.sin(p[..., 1] / s * 6 + i)), rot=(0, 0, rnd.uniform(-1, 1)), nu=34, nv=24, depth=s * 0.16)


def strings(at, to, seed, n=4, r=0.02):
    """Sinews that hang out of the broken side."""
    rnd = np.random.default_rng(seed)
    for i in range(n):
        a, b = v(*at) + v(0, rnd.uniform(-0.09, 0.09), 0), v(*to) + v(rnd.uniform(-0.06, 0.09), rnd.uniform(-0.14, 0.14), 0)
        tube(f'cord{seed}{i}', [a, lerp(a, b, 0.5) + v(0, rnd.uniform(-0.05, 0.05), 0.03), b], [r * 1.6, r, r * 0.35], raw(), nu=10, nv=20)


def skin(seed, rad, z, shift):
    """What the shell sat on: a rag of flesh that sticks out where it tore."""
    C.shell(f'skin{seed}', (shift, 0, z), (rad[0] * 1.02, rad[1] * 1.05, 0.07), raw(), lambda p, rho, a: 0.05 * fbm(p, 5, 4, seed=seed) + 0.02 * np.sin(a * 11 + 3 * fbm(p, 4, 2, seed=seed)) * smooth(rho, 0.5, 1.0),
            outline=broken(seed + 30, 13, 0.62, 1.12), steep=50, lip=0.05, nu=130, nv=40, depth=0.02, soft=(1.0, 3.0), under=0.6)


def splinter(seed, rad, ribs, tilt, horn=False):
    """A piece of the shell with flesh still hanging on where it broke off."""
    def rel(p, rho, ang):
        x, y = p[..., 0] / rad[0], p[..., 1] / rad[1]
        saw = ((x + 0.25 * y * y + 0.06 * fbm(p, 4, 2, seed=seed)) * ribs / 2 + 0.3) % 1.0
        h = 0.034 * saw - 0.040 * smooth(saw, 0.86, 1.0) + 0.03 * bell(y + 0.2, 0.3) + 0.012 * fbm(p, 6, 3, seed=seed)
        return h, {'tone': 0.30 * saw - 0.5 * smooth(saw, 0.88, 1.0) - 0.6 * smooth(x, -0.35, -1.0) + 0.3 * bell(y + 0.2, 0.3) + 0.9 * bell(rho - 1.0, 0.06)}
    skin(seed, rad, 0.12, -rad[0] * 0.24)
    strings((-rad[0] * 0.7, 0, 0.12), (-rad[0] * 1.45, 0, 0.05), seed, 3)
    C.shell('splinter', (0, 0, 0.17), rad, grey(), rel, outline=broken(seed), steep=64, lip=0.05, rot=tilt, nu=140, nv=54, depth=0.018, soft=(1.0, 3.5), under=0.5)
    if horn:
        thorn('horn', (0.02, 0, 0.17 + rad[2] * 0.7), (rad[0] * 1.20, 0.12, 0.22 + rad[2]), 0.075, bone(), rings=2)


def chunk(seed):
    """More flesh than shell."""
    lumps((-0.04, 0, 0.12), 0.17, seed, 16)
    strings((-0.1, 0, 0.12), (-0.36, 0.04, 0.05), seed, 4, 0.024)
    rad = (0.17, 0.13, 0.08)
    C.shell('crust', (0.07, 0.03, 0.20), rad, grey(), lambda p, rho, a: (0.014 * fbm(p, 7, 3, seed=seed), {'tone': 0.2 - 0.5 * smooth(rho, 0.7, 1.0)}),
            outline=broken(seed + 9, 6), steep=60, lip=0.05, rot=(0.25, 0.1, seed), nu=80, nv=40, depth=0.014, soft=(1.0, 3.0), under=0.5)


def torn_leg(whole):
    """A leg that came off: thigh and shin, or only the shin. The torn end is wet."""
    m, sp = grey(), bone()
    knee, ankle, tip = (0.08, 0.20, 0.30), (0.40, -0.02, 0.16), (0.60, -0.17, 0.05)
    if whole:
        D.bone('thigh', [(-0.42, -0.06, 0.12), (-0.16, 0.10, 0.24), knee], [0.085, 0.13, 0.10, 0.075], m, seed=1)
        at = (-0.42, -0.07, 0.12)
    else:
        at = (0.04, 0.20, 0.28)
    C.ball('knee', knee, (0.085, 0.085, 0.07), m, nu=26, nv=18, tone=0.5)
    D.bone('shin', [knee, (0.24, 0.12, 0.25), ankle], [0.078, 0.092, 0.06, 0.045], m, seed=4)
    thorn('claw', ankle, tip, 0.05, sp, bend=(0.02, 0.05, 0.02))
    for u, s in ((0.35, 1), (0.6, 1)):
        q = lerp(v(*knee), v(*ankle), u) + v(0.02, 0.05, 0.02)
        thorn(f'spur{u}', q, q + v(0.09, 0.09, 0), 0.026, sp)
    lumps(at, 0.075, 5, 6)
    strings(at, (at[0] - 0.20, at[1] - 0.03, 0.05), 6, 3, 0.02)


def fang():
    """Half of a pair of jaws."""
    sp = bone()

    def rel(p, u, a):
        return 0.012 * fbm(p, 9, 3) + 0.02 * bell(a, 0.4) * smooth(u, 0.9, 0.5), {'tone': 0.15 + 0.75 * u}
    tube('jaw', [(-0.26, -0.16, 0.12), (-0.10, 0.08, 0.17), (0.16, 0.12, 0.15), (0.36, -0.04, 0.10), (0.42, -0.24, 0.07)], [0.085, 0.100, 0.080, 0.052, 0.006], sp, rel, nu=30, nv=90, squash=0.7)
    for i, (x, y) in enumerate(((0.10, 0.07), (0.22, 0.04), (0.32, -0.05))):
        thorn(f't{i}', (x, y, 0.13), (x - 0.05, y - 0.15, 0.11), 0.036, sp)
    lumps((-0.28, -0.18, 0.11), 0.09, 3, 7)
    strings((-0.28, -0.18, 0.12), (-0.44, -0.28, 0.05), 4, 3, 0.02)


def star():
    """What spins around a head that got hit too hard."""
    gold = C.metal('gold', '#e8a81e', '#5a3204', '#fff0a8', rough=0.22)
    pts = [(math.cos(i / 10 * TAU) * (1.0 if i % 2 == 0 else 0.46), math.sin(i / 10 * TAU) * (1.0 if i % 2 == 0 else 0.46)) for i in range(10)]
    me = bpy.data.meshes.new('star')
    top = [(x * 0.62, y * 0.62, 0.42) for x, y in pts]
    low = [(x, y, 0.15) for x, y in pts]
    me.from_pydata(top + low + [(0, 0, 0.62)], [], [(i, (i + 1) % 10, 20) for i in range(10)] + [(10 + i, 10 + (i + 1) % 10, (i + 1) % 10, i) for i in range(10)])
    ob = bpy.data.objects.new('star', me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(gold)
    be = ob.modifiers.new('b', 'BEVEL')
    be.width, be.segments = 0.05, 2


# name: (build, span in R units, pixels per R, has light of its own)
BITS = {
    'shield0': (lambda: shield(0), 2.6, 62, False), 'shield1': (lambda: shield(1), 2.6, 62, False), 'shield2': (lambda: shield(2), 2.6, 62, False),
    'slab0': (lambda: shard(0), 0.8, 58, False), 'slab1': (lambda: shard(1), 0.8, 58, False),
    'scute0': (lambda: scute(True), 1.1, 56, False), 'scute1': (lambda: scute(False), 1.1, 56, False),
    **{f'ball{i}': (lambda i=i: ball(i / 6), 2.8, 54, True) for i in range(6)},
    **{f'mound{i}': (lambda i=i: mound(i / 5), 3.0, 50, False) for i in range(5)},
    **{f'debris{i}': (lambda i=i: debris(i), 0.6, 60, False) for i in range(4)},
    **{f'egg{i}': (lambda i=i: egg(i / 2), 2.8, 44, True) for i in range(3)},
    'ice': (ice, 3.1, 70, False),
    'star': (star, 2.4, 14, False),
    'gib0': (lambda: splinter(2, (0.36, 0.25, 0.15), 5, (0.18, 0.12, 0.0)), 1.3, 56, False),
    'gib1': (lambda: splinter(5, (0.34, 0.18, 0.12), 4, (-0.2, 0.1, 0.0), True), 1.3, 56, False),
    'gib2': (lambda: splinter(8, (0.22, 0.19, 0.10), 3, (0.25, -0.15, 0.0)), 1.0, 56, False),
    'meat0': (lambda: chunk(1), 1.0, 56, False), 'meat1': (lambda: chunk(4), 1.0, 56, False),
    'leg0': (lambda: torn_leg(True), 1.5, 56, False), 'leg1': (lambda: torn_leg(False), 1.4, 56, False),
    'jaw': (fang, 1.3, 56, False),
}

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name in WANT or BITS:
        build, span, ppu, lit = BITS[name]
        S.reset()
        C.MATS.clear()
        build()
        R.SMP = int(os.environ.get('SMP', 28))
        sc, cam = R.setup_scene()
        if name == 'ice':  # look through it at what is frozen inside
            sc.cycles.film_transparent_glass = True
        mid = 1.0 if name.startswith('shield') else 0.0
        cam.location = (cam.location.x + mid, cam.location.y, cam.location.z)
        cam.data.ortho_scale = span
        px = round(span * ppu)
        sc.render.resolution_x = sc.render.resolution_y = px * 2
        S.render(os.path.join(OUT, name + '.png'))
        if lit:
            for o in sc.objects:
                if o.type == 'LIGHT':
                    o.hide_render = True
            bpy.data.objects['floor'].hide_render = True
            sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0
            sc.cycles.samples = 12
            sc.render.resolution_x = sc.render.resolution_y = px
            S.render(os.path.join(OUT, name + '_glow.png'))
        with open(os.path.join(OUT, name + '.json'), 'w') as f:
            json.dump(dict(span=span, ppu=ppu, mid=mid), f)
        print(name, px, flush=True)
