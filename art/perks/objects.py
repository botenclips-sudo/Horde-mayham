"""One function per perk, named by its id in src/data.ts. See parts.py for the shapes they share."""
import math
import random

from parts import (B, BLUEFIRE, C, CY, CZ, F, P, S, T, bomb, cartridge, coin, crystal, drone, fade, flame, heart, kit,
                   glass, lathe, leaf, loft, put, ring, sawblade, skull, slug, spark, tau, trail)


# ---------------------------------------------------------------- bullets

def hollow():
    """Three rounds with opened tips."""
    for x, y, rz, L in ((-10.5, 2, 6, 27), (10.5, 2, -6, 27), (0, -4, 0, 31)):
        put(lambda: cartridge(L, 4.6, hollow=True), (x, y, -14), (0, -90 + rz, 0))


def trigger():
    """An ammo belt."""
    for i in range(8):
        k = i - 3.5
        z = 2.6 * math.sin(i * 0.95)

        def one():
            cartridge(24, 2.55)
            C(4.6, 7.4, 0, 2.95, 'GUN')
            C(10.0, 12.6, 0, 2.95, 'GUN')
        put(one, (k * 6.1, 2.2 * math.cos(i * 0.95), -12 + z), (0, -90 + k * 1.5, 0))


def hands():
    """A magazine going in, and the turning arrow of a reload."""
    put(lambda: (kit.mag(-2.6, 7, 20, 8.4, 5.0, 'STEEL', 4.6), [put(lambda: cartridge(12.5, 1.6), (-2.2, 0, 7.2 + i * 2.9), (0, -4, 0)) for i in range(2)]), (-3.4, 0, 1.0), (0, -8, 0), 1.0)
    for a0 in (0.62, 0.62 + math.pi):
        R = 17.5
        pts = [(math.cos(a0 + 2.25 * i / 20) * R, 1.5, math.sin(a0 + 2.25 * i / 20) * R) for i in range(21)]
        T(pts, 1.25, 'G_GREEN')
        a = a0 + 2.25 + 0.10
        put(lambda: P([(-3.6, -4.2), (4.8, 0), (-3.6, 4.2), (-1.8, 0)], 2.4, 'G_GREEN', 0.3), (math.cos(a) * R, 1.5, math.sin(a) * R), (0, -math.degrees(a) - 90, 0))


def mags():
    """A double drum."""
    for s in (1, -1):
        CY(s * 10.4, -3, 10.2, 9.4, 'GUN', b=0.8)
        CY(s * 10.4, -3, 8.6, 10.2, 'BLACK', b=0.4)
        CY(s * 10.4, -3, 2.6, 11.4, 'STEEL', b=0.3)
        for i in range(12):
            a = i / 12 * tau
            CY(s * 10.4 + math.cos(a) * 6.2, -3 + math.sin(a) * 6.2, 1.35, 10.7, 'BRASS', b=0.15, seg=24)
    P([(-5.2, -6), (5.2, -6), (4.2, 12), (-4.2, 12)], 7, 'GUN', 0.6)
    P([(-3.0, 0), (3.0, 0), (2.6, 9), (-2.6, 9)], 7.5, 'ORANGE', 0.4)
    put(lambda: cartridge(17, 2.0), (-7.6, -0.8, 12.9), (0, 0, 0))
    put(lambda: cartridge(17, 2.0), (-7.6, 0.9, 16.4), (0, -3, 0))


def pierce():
    """An armor-piercing round straight through a steel plate."""
    P([(-1.6, -16), (1.6, -16), (1.6, 16), (-1.6, 16)], 30, 'PLATE', 0.6)
    for s in (1, -1):
        for z in (-13, 13):
            C(1.4, 2.6, z, 1.6, 'GUN', y=s * 12)
            C(-2.6, -1.4, z, 1.6, 'GUN', y=s * 12)
    C(1.5, 1.9, 0, 6.4, 'DARK')
    rng = random.Random(4)
    for i in range(9):  # steel bent out of the way
        a = i / 9 * tau
        h = rng.uniform(4.5, 7.0)
        put(lambda: F([(0, -2.3), (h, -0.5), (h + 0.6, 0.4), (0, 2.3)], -0.35, 0.35, 'STEEL', 0.1), (1.4, math.cos(a) * 4.9, math.sin(a) * 4.9), (math.degrees(a) - 90, -58, 0))
    put(lambda: slug(24, 4.0, 'STEELBLUE'), (13.5, 0, 0))
    C(3.5, 5.6, 0, 4.15, 'G_CYAN')
    trail(-30, 1, 3.6, 'G_CYAN')


def ricochet():
    """In, off the steel, and out again."""
    put(lambda: B(-15, 17, -3.2, 0, 26, 'GUN', 0.6), (0, 0, -10), (0, 0, 0))
    for x in (-12, 14):
        for y in (-10, 10):
            CZ(x, -10.2, -9.2, 1.3, 'STEEL', y=y)
    hit = (-1, -10)
    put(lambda: trail(-26, 0, 2.6, 'G_YELLOW'), (hit[0], 0, hit[1] + 1.2), (0, 38, 0))
    put(lambda: (trail(0, 22, 3.0, 'G_ORANGE'), put(lambda: slug(15, 3.8), (26, 0, 0))), (hit[0], 0, hit[1] + 1.2), (0, -42, 0))
    spark(hit[0], 0, hit[1] + 1.2, 1.9, 16, 9, 5)
    ring(hit[0], hit[1] + 0.3, 4.2, 0.35, 'G_YELLOW', axis='z')


def frost():
    """A round grown into ice."""
    put(lambda: cartridge(32, 4.4, 'STEELBLUE', 'STEEL'), (-13, 0, -7), (0, -28, 0))
    rng = random.Random(3)
    for i in range(20):
        k = 0.02 + 0.80 * (i // 2) / 9
        x, z = -13 + 32 * k * math.cos(0.49), -7 + 32 * k * math.sin(0.49)
        a = -28 + (rng.uniform(-34, 26) if i % 2 else rng.uniform(150, 214))
        put(lambda: crystal(rng.uniform(8.5, 13.5) * (1.05 - 0.45 * k), rng.uniform(1.6, 2.6)), (x, rng.uniform(-3, 3), z), (rng.uniform(-40, 40), a, 0))


def multi():
    """Three at once."""
    for a in (27, 0, -27):
        put(lambda: (put(lambda: slug(17, 4.2), (22, 0, 0)), trail(-4, 15, 3.0, 'G_CYAN')), (-12, -abs(a) * 0.05, 0), (0, -a, 0))


# ---------------------------------------------------------------- fire and bombs

def explode():
    """Dynamite."""
    for x, y in ((-5, 1.5), (5, 1.5), (0, -3.6), (0, 6)):
        CZ(x, -14, 9, 4.7, 'RED', y=y, b=0.5)
        CZ(x, 8.8, 9.6, 4.0, 'PAPER', y=y)
    for z in (-8, 2.5):
        F([(math.cos(a / 40 * tau) * 10.6, math.sin(a / 40 * tau) * 9.4 + 0.2) for a in range(40)], z, z + 2.6, 'BLACK', 0.3)
    T([(0, -3.6, 9), (0.6, -3.8, 12), (4, -3.6, 13.6), (6.6, -3.6, 16.6), (10, -3.6, 17.2)], 0.62, 'PAPER')
    spark(10.6, -3.6, 17.4, 1.5, 14, 6.5, 2)


def payload():
    """A missile on its way."""
    def one():
        lathe([(-13, 2.6), (-12, 3.9), (-10, 4.4), (8, 4.4)], 'WHITE')
        lathe([(8, 4.42), (11, 4.2), (15, 3.0), (18, 1.3), (19, 0.1)], 'RED')
        C(3.6, 5.6, 0, 4.5, 'ORANGE')
        C(-8, -7, 0, 4.5, 'BLACK')
        C(-14.8, -12.6, 0, 3.0, 'GUN', r2=2.4)
        for a in (45, 135, 225, 315):
            put(lambda: P([(-13, 3.6), (-13, 10.5), (-9.4, 10.5), (-3.6, 3.6)], 0.9, 'ORANGE', 0.2), rot=(a, 0, 0))
        put(lambda: flame(22, 4.2, 3, wild=0.35), (-14, 0, 0), (0, -90, 0))
    put(one, (4, 0, 3), (0, -32, 0))


def pyre():
    """A burning skull."""
    skull('G_FUSE')
    for i, (x, y, h, r) in enumerate(((-9, 6, 26, 5), (9, 6, 25, 5), (0, 9, 33, 7), (-4.5, 4, 29, 5.5), (5, 4, 28, 5.5), (-12.5, 5, 17, 3.6), (12.5, 5, 18, 3.6))):
        put(lambda: flame(h, r, i + 2), (x, y, 2.5 - abs(x) * 0.6))


def chainbombs():
    """Bombs on a chain."""
    put(lambda: bomb(8.4, 1), (-13, -2, -3.4), (0, -14, 0))
    put(lambda: bomb(6.6, 2), (13.4, -3, -5.4), (0, 12, 0))
    put(lambda: bomb(7.4, 3), (2.5, 7, 6.2), (0, 4, 0))
    for i in range(6):
        x = -6.4 + i * 2.75
        pts = [(math.cos(a / 16 * tau) * (2.3 if math.cos(a / 16 * tau) > 0 else 2.3), 0, math.sin(a / 16 * tau) * 1.35) for a in range(16)]
        put(lambda: T(pts, 0.5, 'STEEL', closed=True), (x, -5.2, -8.4 - 2.0 * math.sin((i + 0.5) / 6 * math.pi)), (90 * (i % 2) + 15, 0, 0))


# ---------------------------------------------------------------- body and blood

def tough():
    """A heart behind bolted steel."""
    heart(14, 'BLOOD')
    heart(14, 'GUN', 1.07, ((-1.2, 0, 0), (-1, 0, -0.35)))
    heart(14, 'STEEL', 1.10, ((-1.2, 0, 0), (-1, 0, -0.35)))
    for x, z in ((-3.6, 9.5), (-3.0, 4.0), (-1.5, -2.2), (0.2, -8.2), (-12.6, 8.0), (-13.0, 2.0), (-9.6, -4.2)):
        y = -9.2 * math.sqrt(max(0.05, 1 - (x / 17) ** 2 - ((z - 2) / 17) ** 2)) - 0.4
        S(x, z, 0.95, 'GUN', y=y)
    P([(4.2, 5.8), (6.8, 5.8), (6.8, 3.0), (9.6, 3.0), (9.6, 0.4), (6.8, 0.4), (6.8, -2.4), (4.2, -2.4), (4.2, 0.4), (1.4, 0.4), (1.4, 3.0), (4.2, 3.0)], 3.0, 'WHITE', 0.5, y=-9.0)


def fang(L, r, m='WHITE'):
    loft([(0, 0, 0, r, r), (L * 0.3, 0, -0.2, r * 0.94, r * 0.94), (L * 0.6, 0, -0.9, r * 0.70, r * 0.70), (L * 0.85, 0, -2.0, r * 0.34, r * 0.34), (L, 0, -2.9, 0.05, 0.05)], m)


def vampire():
    """A bite with blood on it."""
    T([(-15, 5, 5), (-11, -1.5, 8), (0, -5, 9.4), (11, -1.5, 8), (15, 5, 5)], 4.3, 'PINKFLESH')
    for x, L, r in ((-8.6, 17, 3.1), (8.6, 17, 3.1), (-3.9, 7, 2.3), (0, 6.2, 2.1), (3.9, 7, 2.3), (-13, 7, 2.2), (13, 7, 2.2)):
        put(lambda: fang(L, r, 'BONE' if r < 3 else 'WHITE'), (x, -5.6 + abs(x) ** 2 * 0.036, 7), (0, 90, 90))
    for x, z, r in ((-8.4, -13.0, 1.7), (8.8, -12.4, 1.3), (8.7, -17.2, 1.9), (-8.6, -19.6, 1.2)):
        S(x, z, r, 'T_RED', y=-6.6)
        CZ(x, z + r * 0.5, z + r * 2.3, r * 0.82, 'T_RED', y=-6.6, r2=0.05, b=0)


def bloodlust():
    """A heart that wants more."""
    heart(13, glass('T_HEART', (1.0, 0.012, 0.016), 1.0))
    rng = random.Random(8)
    for i in range(13):
        a = i / 13 * tau + 0.2
        r = 13.0 + 1.2 * math.cos(2 * a)
        put(lambda: C(0, rng.uniform(7, 11), 0, 1.5, 'BLACK', r2=0.05, seg=20, b=0), (math.cos(a) * r * 0.86, 1, math.sin(a) * r * 0.80 + 1.4), (0, -math.degrees(a) + rng.uniform(-9, 9), 0))
    T([(math.cos(a / 30 * tau) * 13.4, -1.0 + 1.6 * math.sin(a / 30 * tau * 5), math.sin(a / 30 * tau) * 11.4 + 1.2) for a in range(30)], 1.0, 'BLACK', closed=True)
    for x, z, r in ((-3, -16.4, 1.5), (2.6, -19.6, 1.8), (6, -14.6, 1.1)):
        S(x, z, r, 'T_RED', y=-3)
        CZ(x, z + r * 0.5, z + r * 2.5, r * 0.82, 'T_RED', y=-3, r2=0.05, b=0)


def headhunter():
    """Right between the eyes."""
    put(lambda: skull('G_RED'), (0, 2, 2.5), s=0.92)
    CY(0.2, 10.2, 1.5, 2.0, 'DARK', y=-9.2)
    ring(0.2, 10.2, 1.7, 0.3, 'GUN', axis='y', y=-10.0)
    ring(0, 1, 17.0, 0.75, 'G_RED', axis='y', y=-13)
    for a in range(4):
        c, s = math.cos(a * tau / 4), math.sin(a * tau / 4)
        T([(c * 13.0, -13, 1 + s * 13.0), (c * 21.5, -13, 1 + s * 21.5)], 0.75, 'G_RED', sharp=True)


# ---------------------------------------------------------------- money and luck

def notes(n=11, w=26, d=12):
    rng = random.Random(n)
    for i in range(n):
        dx, dy = rng.uniform(-0.35, 0.35), rng.uniform(-0.3, 0.3)
        F([(-w / 2 + dx, -d / 2 + dy), (w / 2 + dx, -d / 2 + dy), (w / 2 + dx, d / 2 + dy), (-w / 2 + dx, d / 2 + dy)], i * 0.55, i * 0.55 + 0.42, 'NOTE' if i % 2 else 'NOTE2', 0.05)
    z = n * 0.55
    F([(-w / 2 + 1.2, -d / 2 + 1.2), (w / 2 - 1.2, -d / 2 + 1.2), (w / 2 - 1.2, d / 2 - 1.2), (-w / 2 + 1.2, d / 2 - 1.2)], z - 0.13, z - 0.04, 'NOTE2', 0)
    F([(-w / 2 + 2, -d / 2 + 2), (w / 2 - 2, -d / 2 + 2), (w / 2 - 2, d / 2 - 2), (-w / 2 + 2, d / 2 - 2)], z - 0.12, z, 'NOTE', 0)
    B(-3.2, 3.2, -0.3, z + 0.25, d + 0.9, 'PAPER', 0.2)


def greed():
    """Bundles of notes and loose gold."""
    put(lambda: notes(), (-3, 3, -12), (0, 0, 8))
    put(lambda: notes(), (4, 4, -5.6), (0, 0, -7))
    put(lambda: notes(), (-1, 3, 0.8), (0, -3, 12))
    for x, y, z, t in ((13, -9, -11.4, (0, 0, 0)), (13.6, -9.4, -10.4, (0, 0, 20)), (12.8, -8.8, -9.4, (0, 0, 50)), (4.5, -10.5, -11.4, (0, 0, 10)), (-9, -9, -8.6, (68, 0, 24)), (18, -4, -8.4, (74, 0, -30))):
        coin(x, y, z, 4.0, t)


def magnet():
    """Pulls gold."""
    def one():
        pts = [(math.cos(a / 24 * math.pi) * 13, math.sin(a / 24 * math.pi) * 13) for a in range(25)] + [(-13, -9)] + [(-6, -9)] + [(math.cos(a / 24 * math.pi) * 6, math.sin(a / 24 * math.pi) * 6) for a in range(24, -1, -1)] + [(6, -9), (13, -9)]
        P(pts, 8, 'RED', 1.1)
        for s in (1, -1):
            B(s * 9.5 - 3.55, s * 9.5 + 3.55, -14.5, -8.6, 8.2, 'STEEL', 0.7)
    put(one, (-7, 0, 4), (0, -112, 0))
    for x, y, z, t in ((13.5, -4, 11.5, (74, 0, 30)), (16.5, 0, 1.0, (96, 12, -34)), (12.0, -5, -7.0, (62, -20, 14)), (23.5, 2, 8.0, (80, 24, 10)), (22.0, -2, -8.5, (110, 0, 40))):
        coin(x, y, z, 3.9, t)
    for z in (13, 4.2, -5.0):
        put(lambda: trail(-11, 0, 0.8, 'G_CYAN'), (10.5, 3, z), (0, 180, 0))


def crit():
    """A clover cut from emerald."""
    for a in (0, 90, 180, 270):
        put(lambda: (leaf(12, 4.2, 'EMERALD', 1.0), T([(0, -2.3, 1.5), (0, -2.5, 6), (0, -2.0, 9)], 0.34, 'GOLD')), (0, 0, 4), (0, a + 45, 0))
    S(0, 4, 2.7, 'GOLD', y=-1.6, sy=0.8)
    T([(0, 0, 3), (0.8, 0.4, -5), (3.4, 0.4, -12.5), (8.0, 0, -17.5)], 1.15, 'EMERALD')


def midas():
    """The crown on its hoard."""
    n = 60
    R = 12
    for i in range(5):
        a = i / 5 * tau - math.pi / 2
        pts = [(math.cos(a + k) * R * (1.0 + 0.16 * (1 - abs(k) / 0.63)), math.sin(a + k) * R * (1.0 + 0.16 * (1 - abs(k) / 0.63)), 4 + 11.5 * (1 - abs(k) / 0.63) ** 1.25) for k in [(-0.63 + 1.26 * j / 14) for j in range(15)]]
        T(pts, 0.75, 'GOLD', sharp=True)
        S(math.cos(a) * R * 1.17, 16.6, 1.9, 'GOLD', y=math.sin(a) * R * 1.17)
        S(math.cos(a) * R * 1.04, 1.4, 1.75, 'T_RED' if i % 2 == 0 else 'T_CYAN', y=math.sin(a) * R * 1.04, sz=1.1)
        for k in (-0.40, -0.2, 0, 0.2, 0.40):  # filled in behind the points
            h = 11.0 * (1 - abs(k) / 0.63) ** 1.25
            T([(math.cos(a + k) * R, math.sin(a + k) * R, 3), (math.cos(a + k) * R * 1.10, math.sin(a + k) * R * 1.10, 3.6 + h)], 1.35, 'GOLD', sharp=True)
    for z0, z1, r in ((-2.0, 4.4, R), (-2.6, -1.0, R + 0.9), (3.6, 4.9, R + 0.7)):
        lat = [(math.cos(i / n * tau) * r, math.sin(i / n * tau) * r) for i in range(n)]
        F(lat, z0, z1, 'GOLD', 0.5)
    CZ(0, 4.0, 5.2, R - 1.6, 'BLOOD')
    rng = random.Random(6)
    for i in range(26):
        a = i * 2.4
        d = 5 + 15 * math.sqrt(i / 26)
        coin(math.cos(a) * d, math.sin(a) * d * 0.75, -6.4 - 0.10 * d + rng.uniform(-1, 1), 3.7, (rng.uniform(-28, 28), rng.uniform(-28, 28), rng.uniform(0, 90)))


# ---------------------------------------------------------------- moving

def shoe():
    """A running shoe, its toe at +x."""
    loft([(-15.5, 0, -7.6, 2.6, 1.4), (-14, 0, -7.4, 4.6, 2.3), (-5, 0, -7.6, 4.4, 2.0), (6, 0, -7.7, 5.3, 1.8), (14, 0, -7.1, 4.4, 1.7), (17.6, 0, -6.2, 1.6, 0.9)], 'WHITE', 3.4)
    loft([(-15.2, 0, -7.2, 2.7, 0.5), (-13.8, 0, -7.4, 4.75, 0.55), (-5, 0, -7.8, 4.55, 0.5), (6, 0, -7.9, 5.45, 0.5), (14, 0, -7.3, 4.55, 0.5), (17.8, 0, -6.4, 1.7, 0.4)], 'G_CYAN', 3.0)
    loft([(-14.6, 0, -0.6, 2.4, 5.6), (-12.6, 0, 0.2, 4.0, 6.8), (-6, 0, 0.2, 4.1, 6.7), (-1, 0, -1.6, 4.1, 5.0), (5, 0, -3.2, 4.6, 3.4), (11, 0, -4.4, 4.3, 2.3), (15.6, 0, -5.2, 2.7, 1.5), (16.8, 0, -5.6, 0.8, 0.6)], 'BLUE', 2.4)
    S(-9, 6.6, 3.5, 'DARK', sx=1.45, sy=0.86, sz=0.5)
    T([(-14.4, 0, 5.4), (-12.6, -3.4, 6.4), (-7, -3.7, 6.7), (-3.6, -2.4, 5.6), (-3.0, 0, 5.2), (-3.6, 2.4, 5.6), (-7, 3.7, 6.7), (-12.6, 3.4, 6.4)], 1.0, 'BLACK', closed=True)
    P([(-6, 5.0), (-2.6, 9.2), (-0.6, 8.4), (4.4, 0.6)], 4.2, 'ORANGE', 0.7)
    for i in range(5):
        x = -1.4 + i * 1.75
        z = 4.1 - i * 1.15
        T([(x - 0.8, -4.0, z - 1.6), (x, -2.0, z + 0.7), (x + 0.4, 0, z + 1.1), (x, 2.0, z + 0.7), (x - 0.8, 4.0, z - 1.6)], 0.42, 'WHITE')
    T([(-12, -4.3, -1.6), (-6, -4.6, -4.0), (1, -4.9, -4.6), (6, -4.6, -2.4)], 0.55, 'G_CYAN')
    P([(11.4, -6.4), (17.4, -6.4), (16.6, -4.0), (13.8, -2.6), (11.0, -2.4)], 6.4, 'BLACK', 1.4)


def sprint():
    """Faster than light, nearly."""
    put(shoe, (5, 0, 2), (0, -14, 0))
    for z, L, r in ((7, 17, 0.8), (1.6, 23, 1.0), (-4, 19, 0.8)):
        trail(-13 - L, -12 + z * 0.3, r, 'G_CYAN') if z != 1.6 else None
        put(lambda: trail(-L, 0, r, 'G_CYAN'), (-12.5, -2, z - 1))


def thruster(s=1.0):
    lathe([(-12, 3.0), (-9, 4.4), (-4, 5.2), (7, 5.2), (10.5, 4.2), (12.5, 2.0), (13, 0.1)], 'WHITE')
    C(-5, -1.5, 0, 5.4, 'ORANGE')
    C(2.4, 3.2, 0, 5.35, 'BLACK')
    C(6.4, 7.2, 0, 5.35, 'BLACK')
    lathe([(-16.5, 5.0), (-14, 3.9), (-11.6, 3.2)], 'GUN')
    C(-16.6, -16.2, 0, 4.0, 'G_CYAN')
    put(lambda: flame(20, 4.4, 5, BLUEFIRE, 0.3), (-15.8, 0, 0), (0, -90, 0))


def blastdash():
    """Two jets, and the ring they leave behind."""
    for y, z in ((-6.5, -3.6), (6.5, 4.4)):
        put(thruster, (9, y, z), s=0.86)
    B(4, 12, -2.4, 3.4, 9, 'GREY', 0.8)
    for x, R, r in ((-13, 14.5, 0.9), (-18, 10.5, 0.6)):
        ring(x, 0.4, R, r, 'G_CYAN', axis='x')


def bolt(w=5.0, m='G_BOLT', s=1.0):
    P([(x * s, z * s) for x, z in ((3.5, 20), (-9.5, -1.5), (-1.8, -1.0), (-6.5, -20), (9.6, 4.4), (1.6, 3.4), (10.4, 20))], w, m, 0.7)


def thunderdash():
    """Lightning with a shock ring around it."""
    put(lambda: (bolt(6.0), bolt(4.6, 'GOLD', 1.13)), (0, 0, 1), (0, 10, 0))
    ring(0, -4, 17, 1.0, 'G_CYAN', axis='z')
    ring(0, -4, 12.5, 0.5, 'G_BLUE', axis='z')
    rng = random.Random(5)
    for i in range(7):
        a = i / 7 * tau + 0.4
        pts = [(math.cos(a + rng.uniform(-0.12, 0.12)) * d, math.sin(a + rng.uniform(-0.12, 0.12)) * d, -4 + rng.uniform(-2.4, 2.4)) for d in (12.5, 15, 17.5, 20.5)]
        T(pts, 0.35, 'G_WHITE', sharp=True)


# ---------------------------------------------------------------- gadgets

def nova():
    """A core that pushes everything away."""
    S(0, 0, 6.2, 'T_VIOLET')
    for a in range(3):
        put(lambda: ring(0, 0, 7.4, 1.0, 'GUN', axis='z'), rot=(a * 60 + 20, 35, 0))
    for R, r in ((11.5, 0.95), (15.8, 0.65), (20, 0.4)):
        ring(0, -1, R, r, 'G_VIOLET', axis='z')
    rng = random.Random(9)
    for i in range(14):
        a, d = rng.uniform(0, tau), rng.uniform(11, 20)
        S(math.cos(a) * d, rng.uniform(0, 7), rng.uniform(0.4, 0.9), 'G_VIOLET', y=math.sin(a) * d * 0.8)


def blades():
    # Tipped back a little, so the steel mirrors the light above and not the dark in front of it.
    put(lambda: sawblade(16.5, 18), (-4, -2, 1), (-24, 0, 22))
    put(lambda: sawblade(10, 14), (15.5, 3, -7), (-20, 0, -14))
    for a0, R in ((2.2, 19.6), (5.3, 19.6)):
        o = T([(math.cos(a0 + i * 0.06) * R * 0.92 - 4, -2 + math.cos(a0 + i * 0.06) * R * 0.40, 1 + math.sin(a0 + i * 0.06) * R) for i in range(18)], 0.5, 'G_ORANGE')
        o.data.materials[0] = kit.M('G_ORANGE')


def icehalo():
    """A saw frozen into a ring of ice."""
    put(lambda: sawblade(11.5, 16, 1.1, 'STEELBLUE'), rot=(-20, 0, 10))
    rng = random.Random(7)
    for i in range(15):
        a = i / 15 * 360
        put(lambda: crystal(rng.uniform(8.5, 12), rng.uniform(1.8, 2.5)), (math.cos(math.radians(a)) * 11.4, rng.uniform(-1, 1), math.sin(math.radians(a)) * 11.4), (rng.uniform(-10, 10), 90 - a, 0))
    ring(0, 0, 12.2, 0.7, 'G_ICE', axis='y', y=-1)


def one_drone():
    put(lambda: drone('G_CYAN'), rot=(10, 0, 0))


def droneswarm():
    put(lambda: drone('G_RED'), (0, -8, -6), (10, 0, 0), 0.82)
    put(lambda: drone('G_RED'), (-16, 8, 7), (10, -8, 14), 0.62)
    put(lambda: drone('G_RED'), (16, 8, 8), (10, 8, -14), 0.62)


def scavenger():
    """An ammo box somebody left behind."""
    P([(-13, -12), (13, -12), (13, 6), (-13, 6)], 13, 'OLIVE', 0.9)
    P([(-11.8, 5.6), (11.8, 5.6), (11.8, 6.4), (-11.8, 6.4)], 11.4, 'DARK', 0)
    for i in range(7):
        put(lambda: cartridge(16, 1.75), (-9.8 + i * 3.3, -1.5 + (i % 2) * 2.6, -4.8), (0, -90 + (i - 3) * 2.2, 0))
    put(lambda: (B(-13.4, 13.4, -1.2, 1.2, 14, 'OLIVE', 0.5), B(-7, 7, 1.1, 1.9, 1.4, 'GUN', 0.3)), (0, 12.4, 11), (74, 0, 0))
    for z in (-8.5, 1.5):
        B(-13.3, 13.3, z, z + 1.4, 13.6, 'OLIVE', 0.3)
    B(-2.2, 2.2, 1.2, 6.8, 14.4, 'STEEL', 0.3)
    kit.txt('7.62', -8.0, -5.6, 5.4, 13.0, 'YELLOW')
    put(lambda: cartridge(16, 1.75), (6, -14, -10.2), (0, 0, 24))
    put(lambda: cartridge(16, 1.75), (-18, -12, -10.2), (0, 0, -14))


def railstorm():
    """Nothing stops it."""
    for x, R in ((-9, 13), (2, 12), (13, 11)):
        put(lambda: (P([(-0.9, -R), (0.9, -R), (0.9, R), (-0.9, R)], R * 1.8, 'PLATE', 0.4), C(-1.0, 1.0, 0, 4.4, 'DARK'), C(-1.3, 1.3, 0, 4.9, 'G_CYAN'), C(-1.4, 1.4, 0, 4.2, 'DARK')), (x, 0, 0))
    put(lambda: slug(17, 2.9, 'STEELBLUE'), (25, 0, 0))
    trail(-32, 18, 2.2, 'G_CYAN')
    C(-26, 17.5, 0, 0.8, 'G_WHITE')
    rng = random.Random(11)
    for i in range(6):
        a0, x = rng.uniform(0, tau), -24
        pts = []
        while x < 22:
            a0 += rng.uniform(-0.9, 1.1)
            d = rng.uniform(2.4, 5.2)
            pts.append((x, math.cos(a0) * d, math.sin(a0) * d))
            x += rng.uniform(2.0, 4.6)
        T(pts, 0.24, 'G_CYAN', sharp=True)


#: perk id: how to build it, the color of the light behind it, camera turn, tilt, and how far to roll the object
PERKS = {
    'hollow': (hollow, 'amber', 14, 32), 'trigger': (trigger, 'amber', 24, 16), 'hands': (hands, 'green', 18, 10),
    'mags': (mags, 'amber', 20, 12), 'sprint': (sprint, 'cyan', 16, 14), 'tough': (tough, 'red', -16, 8),
    'greed': (greed, 'green', 24, 26), 'magnet': (magnet, 'red', 14, 14), 'pierce': (pierce, 'cyan', 34, 14),
    'ricochet': (ricochet, 'amber', 20, 18), 'vampire': (vampire, 'red', 12, 4), 'crit': (crit, 'green', 16, 8),
    'frost': (frost, 'ice', 16, 12), 'nova': (nova, 'violet', 10, 28), 'explode': (explode, 'red', 20, 18),
    'multi': (multi, 'cyan', 22, 14), 'blades': (blades, 'orange', 16, 12), 'drone': (one_drone, 'cyan', 22, 16),
    'scavenger': (scavenger, 'green', 24, 22), 'blastdash': (blastdash, 'cyan', 26, 14), 'payload': (payload, 'orange', 18, 10),
    'pyre': (pyre, 'orange', -14, 6), 'chainbombs': (chainbombs, 'orange', 10, 12), 'icehalo': (icehalo, 'ice', 16, 10),
    'droneswarm': (droneswarm, 'red', 12, 18), 'bloodlust': (bloodlust, 'red', -14, 8), 'headhunter': (headhunter, 'red', -12, 5),
    'thunderdash': (thunderdash, 'blue', 14, 22), 'midas': (midas, 'gold', 16, 20), 'railstorm': (railstorm, 'cyan', 30, 14),
}
