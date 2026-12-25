"""The supply drop, seen from straight above: the pod, shut and open, and its parachute. One unit is one unit in
the game. Rendered by ../tools/render.py, shapes and paints come from ../tools/things.py.
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tools'))
from things import B, CZ, F, T, cloth, kit, put, rbox, ring  # noqa: E402,F401
import bmesh  # noqa: E402

tau = math.tau
kit.PAINT.update({'FOAM': ((0.012, 0.013, 0.015), 0.0, 0.85, 0.0, (0, 0, 0))})
kit.GLOWS.update({'G_POD': ((0.10, 1.0, 0.22), 1.6), 'G_IN': ((1.0, 0.55, 0.08), 2.6)})
W, H = 60.0, 45.0


def hull():
    rbox(0, 0, W, H, 7, 0, 12, 'ARMY', 1.2)
    for sx in (1, -1):
        for sy in (1, -1):
            rbox(sx * (W / 2 - 5.2), sy * (H / 2 - 5.2), 14, 14, 4.4, -0.2, 14.4, 'BLACK', 1.3)
            CZ(sx * (W / 2 - 5.4), 14.2, 15.4, 2.6, 'STEEL', y=sy * (H / 2 - 5.4), seg=6)
        rbox(sx * (W / 2 + 0.4), 0, 5, 15, 1.8, 3, 11, 'GREY', 0.5)  # carrying handles
        rbox(sx * (W / 2 + 0.8), 0, 2.6, 10, 1.1, 10, 12.4, 'BLACK', 0.4)
    for s in (1, -1):
        rbox(0, s * (H / 2 - 1.4), W - 30, 5.4, 1.6, 3, 13, 'GREY', 0.6)
        rbox(0, s * (H / 2 - 1.4), W - 34, 1.9, 0.9, 12.6, 14.0, 'G_POD', 0.2)


def lid(s):
    """One half of the lid, its inner edge at x = 0."""
    rbox(s * 11.6, 0, 22, 34, 2.6, 11.5, 16.4, 'ARMY', 1.0)
    for y in (-11.2, 0, 11.2):
        rbox(s * 11.8, y, 16.5, 3.4, 1.2, 16.2, 17.6, 'ARMY', 0.5)
    rbox(s * 20.4, 0, 3.0, 30, 0.9, 16.1, 17.2, 'ORANGE', 0.3)


def pod():
    hull()
    lid(1)
    lid(-1)
    rbox(0, 0, 1.5, 33, 0.5, 14, 16.9, 'G_POD', 0.1)
    # The harness it hung on: a steel ring and four straps to the corners.
    CZ(0, 16.2, 18.8, 7.4, 'BLACK', seg=8, b=0.5)
    ring(0, 19.4, 5.0, 0.95, 'STEEL', axis='z')
    for sx in (1, -1):
        for sy in (1, -1):
            T([(sx * 5.4, sy * 4.2, 18.6), (sx * 14, sy * 10.4, 18.6), (sx * (W / 2 - 6), sy * (H / 2 - 6), 15.6)], 1.05, 'ORANGE')
    star = [(math.sin(i / 10 * tau) * (3.6 if i % 2 == 0 else 1.6), math.cos(i / 10 * tau) * (3.6 if i % 2 == 0 else 1.6)) for i in range(10)]
    F(star, 18.6, 19.4, 'STENCIL', 0.1)


def pod_open():
    hull()
    rbox(0, 0, 44, 33, 2.4, 11.6, 13.4, 'BLACK', 0.6)
    rbox(0, 0, 40, 29, 1.8, 12.6, 13.7, 'FOAM', 0.2)
    # The mold the gun lay in, still lit from below.
    F([(-16, -4), (-7, -4), (-5, -10), (0, -10), (-1, -3.4), (16, -3.4), (16, 1.2), (4, 1.2), (3, 4.4), (-8, 4.4), (-9, 2.2), (-16, 3.2)], 13.4, 13.9, 'G_IN', 0.0)
    for s in (1, -1):  # the lid halves have dropped open to both sides
        rbox(s * (W / 2 + 13.5), 0, 21, 34, 2.6, 1.0, 5.6, 'ARMY', 1.0)
        rbox(s * (W / 2 + 13.5), 0, 16, 28, 1.8, 5.2, 6.2, 'BLACK', 0.4)
        for y in (-12, 12):
            rbox(s * (W / 2 + 1.6), y, 6, 3.4, 1.0, 4, 9, 'STEEL', 0.4)


def chute():
    """Twelve panels full of air: every one bulges, the seams between them pull in."""
    R, top, n = 50.0, 30.0, 12
    paints = cloth('CHUTE1', (0.95, 0.22, 0.015)), cloth('CHUTE2', (0.88, 0.86, 0.80))
    for k in range(n):
        bm = bmesh.new()
        nu, nv = 12, 26
        grid = []
        for i in range(nu + 1):
            u = i / nu * 2 - 1
            row = []
            for j in range(nv + 1):
                q = 0.10 + 0.90 * j / nv
                bulge = (1 - u * u) * smooth(q)
                r = R * math.sin(q * math.pi / 2 * 0.98) * (1 + 0.055 * bulge)
                a = (k + 0.5 + u * 0.5) / n * tau
                row.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, 10 + top * math.cos(q * math.pi / 2) + 5.5 * bulge)))
            grid.append(row)
        for i in range(nu):
            for j in range(nv):
                bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
        kit._mesh(bm, paints[k % 2], 0)
        a = k / n * tau
        T([(math.cos(a) * R * math.sin(q * math.pi / 2 * 0.98), math.sin(a) * R * math.sin(q * math.pi / 2 * 0.98), 10.4 + top * math.cos(q * math.pi / 2)) for q in (0.10, 0.3, 0.5, 0.7, 0.86, 1.0)], 0.42, 'TAN')
    ring(0, 10 + top, 7.6, 0.8, 'TAN', axis='z')


def smooth(q):
    return min(1.0, q / 0.45) ** 1.5


THINGS = {'pod': (pod, False), 'pod_open': (pod_open, False), 'chute': (chute, False)}
