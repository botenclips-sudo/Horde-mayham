"""Pictures for HQ > Training that no other list of models has: the target, the piggy bank and the shot of adrenaline.

One function each, named by its picture in src/trainingPage.ts. x is right, z is up, the camera looks along +y; an
object is about 40 units wide. Paints and shapes come from ../guns/kit.py and ../perks/parts.py.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'perks'))
from parts import B, C, CY, CZ, P, S, T, coin, glass, kit, put, ring, tau  # noqa: E402

kit.PAINT.update({
    'PIG': ((0.80, 0.20, 0.27), 0.0, 0.16, 0.0, (0, 0, 0)),
    'PIG2': ((0.62, 0.10, 0.17), 0.0, 0.20, 0.0, (0, 0, 0)),
    'EYE': ((0.006, 0.006, 0.008), 0.0, 0.08, 0.0, (0, 0, 0)),
})


def target():
    """Three in the middle."""
    CY(0, 0, 17.4, 4.6, 'GUN', b=0.7)
    for i, (r, m) in enumerate(((16.0, 'WHITE'), (12.6, 'RED'), (9.2, 'WHITE'), (5.8, 'RED'), (2.5, 'YELLOW'))):
        CY(0, 0, r, 5.0 + i * 0.5, m, b=0.22)
    rng = random.Random(3)
    for x, z in ((0.7, 0.9), (-3.0, 2.4), (2.6, -2.9)):
        CY(x, z, 1.25, 0.3, 'DARK', y=-3.75)
        ring(x, z, 1.35, 0.28, 'STEEL', axis='y', y=-3.7)
        for k in range(6):  # cracks in the paint
            a = k / 6 * tau + rng.uniform(-0.3, 0.3)
            n = rng.uniform(2.0, 3.4)
            T([(x + math.cos(a) * 1.4, -3.62, z + math.sin(a) * 1.4), (x + math.cos(a + 0.2) * n, -3.5, z + math.sin(a + 0.2) * n)], 0.13, 'DARK', sharp=True)
    for s in (1, -1):  # the stand
        put(lambda: B(-1.3, 1.3, -14, 0, 2.4, 'GUN', 0.4), (s * 9.5, 3.4, -12), (0, -s * 14, 0))
    B(-9, 9, -20.5, -18.6, 2.2, 'GUN', 0.4, y=3.4)


def piggy():
    """A piggy bank, and the coin that goes in."""
    S(0, 0, 12.4, 'PIG', sx=1.22, sy=0.98, sz=0.94)
    S(12.4, 2.6, 8.0, 'PIG', sx=0.98, sy=0.98, sz=0.96)
    C(18.6, 21.6, 1.0, 3.7, 'PIG', b=0.9)
    C(21.4, 21.8, 1.0, 3.1, 'PIG2', b=0.1)
    for y in (-1.25, 1.25):
        C(21.6, 22.0, 1.2, 0.75, 'DARK', y=y, b=0)
    for s in (1, -1):
        S(17.0, 5.0, 1.15, 'EYE', y=s * 5.0)
        S(17.7, 5.5, 0.36, 'WHITE', y=s * 5.6)
        put(lambda: P([(-4.0, -1.0), (3.6, -1.0), (3.0, 4.4), (0.9, 8.0), (-0.6, 8.0), (-3.2, 4.0)], 2.2, 'PIG', 0.95), (11.0, s * 5.0, 8.2), (s * -26, 22, 32 * s))
        for x in (-8.4, 8.0):
            CZ(x, -15.4, -7, 3.1, 'PIG', y=s * 5.6, r2=3.7, b=0.6)
            CZ(x, -15.9, -14.3, 3.2, 'PIG2', y=s * 5.6, b=0.4)
    pts = [(-14.6 - i * 0.42, math.sin(i * 0.85) * 1.7, 2.4 + math.cos(i * 0.85) * 1.7) for i in range(16)]
    T(pts, 0.75, 'PIG')
    B(-5.2, 3.6, 11.0, 12.05, 1.7, 'DARK', 0.3)
    put(lambda: coin(0, 0, 0, 5.6), (-0.8, 0, 14.6), (90, 0, 0))


def stim():
    """Straight to the heart."""
    def one():
        C(-9, -4.4, 0, 5.0, glass('T_TUBE', (0.30, 0.42, 0.50), 0.25))
        C(-3.4, 10.5, 0, 5.0, glass('T_STIM', (0.05, 0.75, 0.04), 0.9))
        C(-4.6, -3.2, 0, 5.05, 'BLACK', b=0.3)
        C(-21, -4.8, 0, 1.5, 'WHITE')
        C(-22.6, -20.6, 0, 5.2, 'ORANGE', b=0.6)
        C(-10.6, -8.6, 0, 7.6, 'ORANGE', b=0.7)
        C(10.2, 12.6, 0, 5.2, 'ORANGE', b=0.6)
        C(12.4, 16.4, 0, 2.7, 'STEEL', r2=1.5)
        C(16.2, 30.0, 0, 0.62, 'CHROME', r2=0.4)
        for i in range(5):
            x = -2.6 + i * 2.7
            T([(x, -5.1 * math.cos(k / 10 * 1.3 - 0.2), 5.06 * math.sin(k / 10 * 1.3 - 0.2)) for k in range(11)], 0.2, 'BLACK')
    put(one, (-2, 0, 1), (0, 36, 0))
    S(23.2, -18.3, 1.5, 'T_STIM', sz=1.25)


# name: what builds it, the light from behind, and where the camera stands (degrees to the right, degrees up)
PERKS = {
    'target': (target, 'red', -24, 10),
    'piggy': (piggy, 'gold', 34, 14),
    'stim': (stim, 'green', -10, 12),
}
