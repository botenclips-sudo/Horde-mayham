"""Models that belong to one map: gas station, subway, graveyard, refinery, outpost and lab."""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from kit import *
from props import _tile_x, fibres, wall_top, barrier, crate

FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'


def text(r, s, size, cx=0, cy=0, angle=0.0, spread=0):
    """Mask of a painted word, `size` units tall."""
    n, m = r.shape
    im = Image.new('L', (m, n))
    f = ImageFont.truetype(FONT, int(size * r.grid * 1.35))
    d = ImageDraw.Draw(im)
    d.text((m / 2 + cx * r.grid, n / 2 + cy * r.grid), s, font=f, fill=255, anchor='mm', stroke_width=int(spread * r.grid))
    if angle:
        im = im.rotate(-math.degrees(angle), resample=Image.BICUBIC, center=(m / 2 + cx * r.grid, n / 2 + cy * r.grid))
    return np.asarray(im, np.float32) / 255


def dome(d, r):
    """Height of a round bar whose edge is where d = 0 and radius r."""
    return np.sqrt(np.clip(r * r - (d + r) ** 2, 0, None))


# ------------------------------------------------------------------ gas station
def pump(seed=1):
    """A fuel pump from above: red canopy cap, brand plate, hoses looping out of both sides."""
    r = Relief(58, 58, base=0)
    X, Y = r.X, r.Y
    body = rbox(X, Y, 0, 0, 15, 20, 4)
    hose = np.full(r.shape, 99.0, np.float32)
    for s in (-1, 1):
        for a, b in (((s * 14, -8), (s * 22, -13)), ((s * 22, -13), (s * 25, -3)), ((s * 25, -3), (s * 22, 9)), ((s * 22, 9), (s * 15, 12))):
            hose = np.minimum(hose, seg(X, Y, *a, *b) - 1.7)
    r.mask = (body < 0) | (hose < 0)
    r.z = np.where(body < 0, 54 + 5 * bevel(body, 3.5), 20 + dome(hose, 1.7))
    r.col[:] = lin('#121315')
    r.rough[:] = 0.55
    r.paint(inside(body, 0.3), '#c9c8c0', 0.35, 0, 0.5)
    r.paint(inside(body, 0.3) * inside(np.abs(Y) - 11.5, 0.3), '#a51d17', 0.32, 0, 0.7)
    r.z -= np.clip(1 - np.abs(np.abs(Y) - 11.5) / 0.4, 0, 1) * inside(body, 0.3) * 0.7
    t = text(r, 'FUEL', 6.4)
    r.paint(t, '#f0eee2', 0.4)
    r.paint(inside(rbox(X, Y, 0, 16, 8, 1.6, 0.5), 0.2), '#d9a520', 0.4)
    for s in (-1, 1):
        n = rbox(X, Y, s * 15.5, 13, 2.2, 4.2, 1)
        r.z = np.where(n < 0, 46 + 3 * bevel(n, 1.5), r.z)
        r.mask |= n < 0
        r.paint(inside(n, 0.3), '#c79a1c', 0.4)
    r.scratches(seed, 12, 9)
    r.rust(seed + 1, 0.35, 9)
    r.grunge(seed + 2, 0.4, '#3a342a', 12)
    return [r]


def island(L=446, W=36, seed=1):
    """Pump island: a raised kerb with bollards, a bin and the stumps of the canopy posts."""
    r = Relief(L, W, base=0)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, L / 2 - 1, W / 2 - 1, 14)
    r.mask = d < 0
    r.z = 9 * bevel(d, 2.5) + 0.12 * r.n(seed, 1, 8, 1)
    r.col[:] = lin('#77756d')
    r.col *= (1 + 0.08 * r.n(seed + 1, 5, 60, 1.3))[..., None]
    r.rough[:] = 0.92
    rim = inside(-(d + 5.5), 0.3) * inside(d, 0.3)
    st = ((X + Y) / 12) % 2 < 1
    worn = smooth(r.n(seed + 2, 1.2, 12, 1), -1.1, 0.0)
    r.paint(rim * worn * st, '#c79a1c', 0.6)
    r.paint(rim * worn * ~st, '#1a1a19', 0.7)
    for px in (-152, 152):
        q = np.hypot(X - px, Y)
        r.z = np.where(q < 9, 60, r.z)
        r.paint(inside(q - 9, 0.3), '#8f9498', 0.4, 0.7)
        r.paint(inside(np.abs(q - 7) - 0.5, 0.3), '#2a2c2e', 0.6)
        r.z -= inside(q - 6.4, 0.3) * 3
        r.paint(inside(q - 6.4, 0.3), '#14161a', 0.9)
    for px in (-206, 206):
        q = np.hypot(X - px, Y)
        r.z = np.where(q < 5, 30 + 3 * np.sqrt(np.clip(1 - (q / 5) ** 2, 0, 1)), r.z)
        r.paint(inside(q - 5, 0.3), '#c79a1c', 0.4, 0, 0.4)
        r.paint(inside(np.abs(q - 3.2) - 0.7, 0.2), '#17171a', 0.4)
    q = np.hypot(X - 34, Y)
    r.z = np.where(q < 9.5, 32 - 9 * inside(q - 7.8, 0.4), r.z)
    r.paint(inside(q - 9.5, 0.3), '#2f4438', 0.5, 0.3)
    r.paint(inside(q - 7.8, 0.3), '#08090a', 0.95)
    r.paint(inside(np.hypot(X - 32, Y + 2) - 3.4, 0.6) * 0.8, '#a59c88', 0.8)
    for px, py, w in ((-70, 3, 9), (80, -4, 7), (-20, -6, 5)):
        r.paint(smooth(w - np.hypot((X - px) / 1.6, Y - py) + r.n(seed + 7, 2, 14, 1), 0, 3) * 0.6, '#17171a', 0.4, 0, 0.3)
    r.grunge(seed + 5, 0.45, '#35322b', 16)
    return [r]


def dumpster(seed=1):
    """A steel skip: one lid shut, one open over a heap of bags."""
    r = Relief(82, 122, base=0)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, 37, 57, 3)
    ribs = np.minimum(rbox(np.abs(X), ((Y + 60) % 22) - 11, 38.2, 0, 1.6, 2.4, 0.5), 99)
    r.mask = (d < 0) | ((ribs < 0) & (np.abs(Y) < 55))
    r.z = np.where(d < 0, 40 + 1.5 * bevel(d, 1.5), 30)
    r.col[:] = lin('#2f5a45')
    r.rough[:] = 0.5
    r.metal[:] = 0.3
    r.coat[:] = 0.2
    lid = inside(rbox(X, Y, 0, -27, 34, 26, 2), 0.4)
    r.z += lid * (2.2 + 0.8 * np.sin(X * 0.62))
    r.paint(lid, '#1c2723', 0.42, 0, 0.3)
    hole = inside(rbox(X, Y, 0, 27.5, 33.5, 25.5, 2), 0.4)
    r.z = np.where(hole > 0.5, 14, r.z)
    r.paint(hole, '#0b0c0d', 0.6, 0, 0)
    rng = np.random.default_rng(seed)
    wr = r.n(seed + 1, 1.0, 9, 0.9)
    for k in range(15):
        cx, cy, s = rng.uniform(-27, 27), rng.uniform(8, 47), rng.uniform(8, 13)
        q, an = np.hypot((X - cx) / 1.12, Y - cy), np.arctan2(Y - cy, X - cx)
        rim = s * (1 + 0.07 * np.sin(an * 5 + cx) + 0.04 * np.sin(an * 11 + cy))
        t = np.clip(q / rim, 0, 1)
        if k % 5 == 4:   # a cardboard box among the bags
            c0 = rbox(X, Y, cx, cy, s * 0.8, s * 0.6, 0.5)
            z = np.where(c0 < 0, 42 + 0.5 * (np.abs(X - cx) < 0.8), 0)
            m, c = (c0 < 0), '#7d6440'
        else:
            z = 24 + s * 1.05 * np.sqrt(np.clip(1 - t * t, 0, 1)) + 0.55 * wr + 1.2 * np.sin(an * 13 + cx) * np.clip(1 - t * 1.6, 0, 1) + 2.0 * inside(np.hypot(X - cx, Y - cy) - 2, 0.8)
            m, c = q < rim, ['#1a1d22', '#1f3a2c', '#17191d', '#2b2f36'][k % 4]
        m = m & (hole > 0.5) & (z > r.z)
        r.z = np.where(m, np.minimum(z, 45), r.z)
        r.paint(m * 1.0, c, 0.26 if k % 5 != 4 else 0.85, 0, 0.4 if k % 5 != 4 else 0)
    r.paint(text(r, 'WASTE', 9, 0, -27, 0) * 0.7 * (r.n(seed + 6, 1, 8, 1) > -0.6), '#b9bdb6', 0.6)
    r.rust(seed + 8, 0.52, 13, area=1 - hole)
    r.scratches(seed + 9, 24, 14, area=1 - hole)
    r.grunge(seed + 10, 0.4, '#2e2a22', 16)
    return [r]


def shelf(seed=1, L=108, W=22):
    """A shop shelf knocked flat, its stock spilled over it."""
    rng = np.random.default_rng(seed)
    r = Relief(L, W, base=0)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, L / 2 - 1, W / 2 - 1, 1)
    r.mask = d < 0
    r.z = 5 + 1.4 * inside(-(d + 1.6), 0.3)
    r.col[:] = lin('#6d7276')
    r.metal[:] = 0.4
    r.rough[:] = 0.45
    for k in range(26):
        cx, cy = rng.uniform(-L / 2 + 6, L / 2 - 6), rng.uniform(-W / 2 + 5, W / 2 - 5)
        w, h = rng.uniform(1.8, 4.5), rng.uniform(1.8, 3.6)
        b = rbox(X, Y, cx, cy, w, h, 0.6) if rng.random() < 0.6 else np.hypot(X - cx, Y - cy) - w * 0.7
        c = rng.choice(['#a32a1d', '#c79a1c', '#2b5aa0', '#3b7d3b', '#d6d2c4', '#7a4a22'])
        z = 6 + rng.uniform(3, 8)
        r.z = np.where(b < 0, np.maximum(r.z, z * (0.9 + 0.1 * bevel(b, 1))), r.z)
        r.paint(inside(b, 0.25), c, 0.45)
    r.grunge(seed + 1, 0.45, '#35322b', 10)
    return [r]


# ------------------------------------------------------------------ subway
def pillar(seed=1):
    """A tiled station column, chipped at the corners."""
    r = Relief(52, 52, base=0)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, 24, 24, 3) + np.clip(r.n(seed, 2, 14, 1.1) - 1.0, 0, 2) * 1.4
    r.mask = d < 0
    r.z = 88 + 2.5 * bevel(d, 2.5)
    r.col[:] = lin('#7f8c86')
    r.rough[:] = 0.4
    core = inside(d + 7, 0.4)
    ring = inside(d, 0.3) * (1 - core)
    along = np.where(np.abs(X) > np.abs(Y), Y, X)
    g = np.clip(1 - np.abs((along % 6) - 3) / 0.45, 0, 1) * ring
    r.z -= g * 0.8 - core * 1.2
    r.paint(g * 0.8, '#2a2f2c', 0.9)
    r.paint(core, '#6b6a64', 0.93)
    r.z += core * 0.25 * r.n(seed + 1, 0.8, 7, 0.8)
    st = ((X + Y) / 9) % 2 < 1
    band = inside(np.abs(d + 5.5) - 1.6, 0.3)
    r.paint(band * st, '#c79a1c', 0.55)
    r.paint(band * ~st, '#191917', 0.6)
    q = np.hypot(np.abs(X) - 9, np.abs(Y) - 9)
    r.z += inside(q - 1.3, 0.3) * 4
    r.paint(inside(q - 1.3, 0.3), '#6d4326', 0.8, 0.4)
    r.rust(seed + 3, 0.35, 9, area=core)
    r.grunge(seed + 4, 0.5, '#2b2822', 12)
    return [r]


def wagon(seed=1, L=292, W=74, tag=True, base_col='#8f979c', stripe='#27477c', dirty=0.5):
    """A metro car roof: ribbed steel, air conditioning boxes, and somebody's tag."""
    r = Relief(L, W, base=0)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, L / 2 - 2, W / 2 - 2, 7)
    r.mask = d < 0
    a = np.abs(Y) / (W / 2)
    r.z = 58 - 15 * np.clip(a - 0.45, 0, 1) ** 1.6 * 2.4 + 1.5 * bevel(d, 3)
    rib = np.abs(((Y + 100) % 5.2) - 2.6)
    r.z += np.clip(1 - rib / 0.8, 0, 1) * 1.1 * (a < 0.62)
    r.col[:] = lin(base_col)
    r.metal[:] = 0.6
    r.rough[:] = 0.42
    r.paint(inside(np.abs(np.abs(Y) - W * 0.40) - 2.6, 0.3), stripe, 0.4, 0.2, 0.3)
    # Windows glimpsed on the sloping sides.
    win = inside(np.abs(np.abs(Y) - W * 0.462) - 1.7, 0.3) * ((X % 34) > 7) * (np.abs(X) < L / 2 - 16)
    r.paint(win, '#0b1016', 0.08, 0, 1)
    seam = np.clip(1 - np.abs((X % 48) - 24) / 0.5, 0, 1)
    r.z -= seam * 0.9
    r.paint(seam * 0.6, '#1c1f22', 0.8)
    for cx in (-L * 0.36, L * 0.13, L * 0.38) if tag else (-L * 0.33, 0, L * 0.33):
        b = rbox(X, Y, cx, 0, 21, 14, 2.5)
        r.z = np.where(b < 0, 66 + 1.5 * bevel(b, 2), r.z)
        r.paint(inside(b, 0.3), '#777e83', 0.45, 0.6)
        for s in (-1, 1):
            q = np.hypot(X - cx - s * 10, Y)
            r.z -= inside(q - 7.6, 0.3) * 3
            r.paint(inside(q - 7.6, 0.3), '#15181b', 0.8, 0.2)
            blade = (np.sin(np.arctan2(Y, X - cx - s * 10) * 5 + 0.6 * q) > 0.1) & (q < 6.8) & (q > 1.8)
            r.z += blade * 1.6
            r.paint(blade * 0.9, '#545b61', 0.5, 0.6)
    tagged = np.zeros(r.shape, np.float32)
    if tag:
        for s, sz, cx, cy, col, edge in (('HORDE', 21, -34, 3, '#d23c7a', '#141014'), ('NO EXIT', 11, 72, -21, '#3cc1b4', '#0d1414'), ('RUN', 13, 76, 20, '#e0b32a', '#16130c')):
            m0 = text(r, s, sz, cx, cy, -0.06, 1.3)
            m1 = text(r, s, sz, cx, cy, -0.06, 0)
            w = smooth(r.n(seed + 9, 1, 9, 0.9), -1.8, -0.4)
            r.paint(m0 * w, edge, 0.6, 0)
            tagged = np.maximum(tagged, m0)
            r.paint(m1 * w, lin(col) * (0.8 + 0.4 * smooth(Y - cy, -8, 8))[..., None], 0.5, 0)
    r.scratches(seed + 1, 40, 22)
    r.rust(seed + 2, 0.42 * dirty * 2, 18, area=1 - 0.8 * tagged)
    r.grunge(seed + 3, dirty, '#2e2a24', 22)
    return [r]


def track(L=340, W=112, seed=1):
    """Rails on sleepers in ballast. Tiles left to right, baked into the floor."""
    r = Relief(L, W, base=-4)
    X, Y = r.X, r.Y
    r.mask[:] = True
    rng = np.random.default_rng(seed)
    # Ballast: packed stones, tileable because the cell pattern repeats every L units.
    d, ident = cells_tile(X + L / 2, Y, 6.2, seed, L)
    r.z = 1.4 + 2.6 * np.clip(d / 1.6, 0, 1) ** 0.6 + 1.6 * ident + 0.6 * _tile_x(r, seed + 1, 0.7, 5, 0.7)
    r.col = lin('#55504a') * (0.55 + 0.75 * ident[..., None])
    r.rough[:] = 0.95
    r.paint(np.clip(1 - d / 0.8, 0, 1) * 0.7, '#14120f', 1)
    n = 10
    for k in range(n):
        cx = (k + 0.5) * L / n - L / 2
        s = rbox(X, Y, cx + rng.normal(0, 0.8), 0, 7.4, 44, 1) + 0.5 * r.n(seed + 5 + k, 2, 12, 1)
        g = fibres(r.shape, seed + 20 + k, 26, 0)
        z = 7 + 0.35 * g
        r.z = np.where(s < 0, z * (0.75 + 0.25 * bevel(s, 1.2)), r.z)
        r.paint(inside(s, 0.4), lin('#3d2d20') * (1 + 0.22 * g[..., None]) * rng.uniform(0.75, 1.2), 0.9)
        for y in (-23, 23):
            p = rbox(X, Y, cx, y, 5.6, 6.4, 0.6)
            r.z = np.where(p < 0, 8.4, r.z)
            r.paint(inside(p, 0.3), '#5a4334', 0.7, 0.5)
            for o in (-3.6, 3.6):
                b = np.hypot(X - cx - o, Y - y - np.sign(o) * 4.6) - 1.1
                r.z = np.where(b < 0, 9.8, r.z)
                r.paint(inside(b, 0.2), '#2e2a27', 0.5, 0.8)
    for y in (-23, 23):
        q = np.abs(Y - y)
        r.z = np.where(q < 3.1, 10.5, r.z)
        r.z = np.where(q < 1.9, 15 + 0.8 * np.sqrt(np.clip(1 - (q / 1.9) ** 2, 0, 1)), r.z)
        r.paint(inside(q - 3.1, 0.2), '#4a3325', 0.8, 0.4)
        r.paint(inside(q - 1.5, 0.2), '#a9b0b6', 0.16, 1.0)
    r.paint(smooth(_tile_x(r, seed + 40, 6, 60, 1.4), 0.6, 2.2) * 0.6 * (np.abs(np.abs(Y) - 23) > 3), '#1a1713', 0.7)
    return [r]


def cells_tile(X, Y, size, seed, L):
    """Voronoi that repeats every L units along x."""
    m = max(1, round(L / size))
    size = L / m
    gx, gy = np.floor(X / size).astype(int), np.floor(Y / size).astype(int)

    def h(ix, iy, k):
        v = np.sin((ix % m) * 127.1 + iy * 311.7 + k * 74.7 + seed * 19.19) * 43758.5453
        return (v - np.floor(v)).astype(np.float32)
    d1 = np.full(X.shape, 1e9, np.float32)
    d2 = d1.copy()
    ident = np.zeros(X.shape, np.float32)
    for oy in range(-2, 3):
        for ox in range(-2, 3):
            ix, iy = gx + ox, gy + oy
            d = np.hypot((ix + 0.5 + (h(ix, iy, 1) - 0.5) * 0.9) * size - X, (iy + 0.5 + (h(ix, iy, 2) - 0.5) * 0.9) * size - Y)
            near = d < d1
            d2 = np.where(near, d1, np.minimum(d2, d))
            ident = np.where(near, h(ix, iy, 3), ident)
            d1 = np.where(near, d, d1)
    return (d2 - d1) * 0.5, ident


def fluo(seed=1):
    """A fluorescent ceiling light hanging on two wires."""
    r = Relief(70, 18, base=0)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, 32, 6.5, 1.5)
    r.mask = d < 0
    r.z = 5 + 3 * np.clip(1 - np.abs(Y) / 7, 0, 1) + 1 * bevel(d, 1)
    r.col[:] = lin('#9aa09e')
    r.metal[:] = 0.5
    r.rough[:] = 0.4
    for s in (-1, 1):
        q = np.hypot(X - s * 20, Y) - 1.5
        r.z += inside(q, 0.3) * 2
        r.paint(inside(q, 0.3), '#23272a', 0.6)
    r.rust(seed, 0.3, 8)
    r.grunge(seed + 1, 0.4, '#2e2c26', 9)
    return [r]


# ------------------------------------------------------------------ graveyard
def stone(r, seed, col='#6c706b', moss=0.5):
    """Weathered stone on whatever is already shaped: grain, pits, cracks, lichen."""
    r.rough[:] = 0.94
    r.col[:] = lin(col)
    r.col *= (1 + 0.09 * r.n(seed, 5, 60, 1.3) + 0.05 * r.n(seed + 1, 0.6, 4, 0.5))[..., None]
    r.z += (0.16 * r.n(seed + 2, 0.8, 6, 0.8) - np.clip(r.n(seed + 3, 1.2, 8, 0.8) - 1.9, 0, 1) * 1.3) * r.mask
    cd, _ = cells(r.X + 5 * r.n(seed + 4, 4, 30, 1.5), r.Y + 5 * r.n(seed + 5, 4, 30, 1.5), 40, seed)
    ck = np.clip(1.1 - cd / 0.3, 0, 1) * smooth(r.n(seed + 6, 14, 80, 1.2), 0.3, 0.9)
    r.z -= ck * 1.0
    r.paint(ck * 0.8, '#1b1c19', 0.95)
    m = smooth(r.n(seed + 7, 4, 40, 1.4) + 0.5 * r.n(seed + 8, 0.8, 6, 0.7), 1.6 - moss * 1.8, 3.0 - moss * 1.8)
    r.paint(m * 0.8, '#3c4a2a', 0.98)
    r.z += m * 0.35 * r.mask


def crypt(seed=1, L=180, W=130):
    """A mausoleum: slate gable roof over a stone cornice, iron cross on the ridge, one corner caved in."""
    b = Relief(L, W, base=0)
    X, Y = b.X, b.Y
    d = rbox(X, Y, 0, 0, L / 2 - 1.5, W / 2 - 1.5, 2) + np.clip(b.n(seed, 3, 18, 1.1) - 1.3, 0, 2)
    b.mask = d < 0
    step = inside(d + 6, 0.3)
    b.z = 58 + 1.5 * bevel(d, 1.5) + step * 4
    stone(b, seed + 10, '#757a74', 0.55)
    # Roof: rows of slates on two slopes.
    ry = np.abs(Y) / (W / 2 - 9)
    roof = inside(rbox(X, Y, 0, 0, L / 2 - 9, W / 2 - 9, 1), 0.3)
    rows = 8
    v = ry * rows
    row = np.floor(v)
    f = v - row
    u = (X + (row % 2) * 7.5 + np.sign(Y) * 3) / 15
    cu = np.abs(u - np.floor(u) - 0.5)
    slate = 66 + 22 * (1 - ry) - 2.2 * (1 - f) + 1.0
    slate = slate - np.clip(1 - (0.5 - cu) * 15 / 0.6, 0, 1) * 1.1
    idn = np.sin(row * 12.98 + np.floor(u) * 78.23 + np.sign(Y) * 3.1 + seed) * 43758.5
    idn = idn - np.floor(idn)
    slate += (idn - 0.5) * 1.6
    gone = (idn > 0.955)
    caved = smooth(26 - np.hypot(X - L * 0.33, Y + W * 0.24) + 6 * b.n(seed + 3, 3, 20, 1.1), 0, 1.5)
    rz = np.where(gone, slate - 4, slate)
    b.z = np.where(roof > 0.5, rz * (1 - caved) + (30 + 3 * b.n(seed + 4, 3, 20, 1)) * caved, b.z)
    sc = lin('#3f454b') * (0.7 + 0.6 * idn[..., None])
    b.paint(roof, sc, 0.72, 0, 0.1)
    b.paint(roof * gone * 0.9, '#0c0c0c', 1)
    b.paint(roof * caved * 0.96, '#070707', 1)
    # Bare rafters across the hole.
    for k in range(4):
        rf = np.maximum(np.abs(X - L * 0.33 + 24 - k * 15) - 2.1, Y + 3) + 1.4 * np.clip(b.n(seed + 30 + k, 2, 10, 1), 0, 2)
        m = inside(rf, 0.4) * caved * roof * ((k != 2) | (Y < -W * 0.3))
        b.z = np.where(m > 0.5, 62 + 20 * (1 - ry), b.z)
        b.paint(m, '#4a3524', 0.9)
    moss = smooth(b.n(seed + 5, 5, 50, 1.4) + 0.5 * b.n(seed + 6, 0.8, 6, 0.7), 0.7, 2.0) * roof * (1 - caved)
    b.paint(moss * 0.75, '#36452a', 0.98)
    ridge = inside(np.abs(Y) - 3.4, 0.4) * roof * (1 - caved)
    b.z = np.where(ridge > 0.5, 90 + 1.4 * np.sqrt(np.clip(1 - (Y / 3.4) ** 2, 0, 1)) - 0.8 * (np.abs((X % 18) - 9) < 0.5), b.z)
    b.paint(ridge, '#6a6f69', 0.9)
    for sx in (-1, 1):
        for sy in (-1, 1):
            q = np.hypot(X - sx * (L / 2 - 8), Y - sy * (W / 2 - 8))
            b.z = np.where(q < 5.5, 72 + 5 * np.sqrt(np.clip(1 - (q / 5.5) ** 2, 0, 1)), b.z)
            b.paint(inside(q - 5.5, 0.3), '#7d827b', 0.9)
    # The cross stands above it all, as its own layer.
    c = Relief(40, 26, base=92)
    cr = np.minimum(rbox(c.X, c.Y, 2, 0, 16, 2.6, 0.8), rbox(c.X, c.Y, 6.5, 0, 2.6, 9.5, 0.8))
    c.mask = cr < 0
    c.z = 102 + 2.2 * bevel(cr, 1.6)
    c.col[:] = lin('#33373a')
    c.metal[:] = 0.7
    c.rough[:] = 0.5
    c.rust(seed + 20, 0.6, 6)
    c.off = (-L * 0.12, 0)
    return [b, c]


def angel(seed=1):
    """A weeping angel on a stepped plinth, wings half open."""
    b = Relief(74, 74, base=0)
    X, Y = b.X, b.Y
    d = rbox(X, Y, 0, 0, 34, 34, 2)
    b.mask = d < 0
    b.z = 14 + bevel(d, 1.5) + 8 * inside(d + 7, 0.3) + 8 * inside(d + 13, 0.3)
    stone(b, seed, '#7a7f79', 0.5)
    s = Relief(92, 66, base=34)
    X, Y = s.X, s.Y
    s.z[:] = 34
    ax = np.abs(X)
    # Wings: overlapping feathers fanning out from the shoulders.
    for k in range(9):
        a = -0.62 + k * 0.17
        l = 40 - abs(k - 2.5) * 3.4
        ex, ey = 6 + math.cos(a) * l, -4 + math.sin(a) * l
        f = seg(ax, Y, 6, -4, ex, ey) - (4.2 - 0.12 * k)
        z = 62 - k * 1.6 + 2.2 * np.sqrt(np.clip(1 - np.clip(f + 4.2, 0, 4.2) ** 2 / 17.6, 0, 1))
        m = (f < 0) & (z > s.z)
        s.z = np.where(m, z, s.z)
        s.mask |= f < 0
    robe = np.hypot(X / 13, (Y - 3) / 12)
    zr = 60 + 12 * np.sqrt(np.clip(1 - robe ** 2, 0, 1)) + 0.9 * np.cos(np.arctan2(Y - 3, X) * 11)
    s.z = np.where((robe < 1) & (zr > s.z), zr, s.z)
    s.mask |= robe < 1
    head = np.hypot(X, Y - 2.5)
    s.z = np.where(head < 6.6, 80 + 6.6 * np.sqrt(np.clip(1 - (head / 6.6) ** 2, 0, 1)), s.z)
    hands = np.hypot(ax / 4.2, (Y - 12.5) / 5)
    s.z = np.where((hands < 1) & (s.z < 78), 76 + 2.5 * np.sqrt(np.clip(1 - hands ** 2, 0, 1)), s.z)
    stone(s, seed + 30, '#8a8f88', 0.42)
    # Black tears down the plinth.
    b.paint(smooth(5 - np.abs(b.X + 3 + 2 * b.n(seed + 9, 6, 30, 1)), 0, 3) * smooth(b.Y, 12, 20) * 0.7, '#121311', 0.6)
    return [b, s]


def headstone(seed=1, kind=0):
    """A headstone tipped back so you can read its face from above."""
    r = Relief(36, 34, base=0)
    X, Y = r.X, r.Y
    w = 12.6
    if kind == 0:      # round top
        d = np.maximum(np.abs(X) - w, Y - 11)
        d = np.maximum(d, np.where(Y < -1, np.hypot(X, Y + 1) - w, -9))
    elif kind == 1:    # cross
        d = np.minimum(rbox(X, Y, 0, -1, 3.6, 13, 0.8), rbox(X, Y, 0, -5, 11, 3.4, 0.8))
        d = np.minimum(d, rbox(X, Y, 0, 9.5, 9, 3.4, 1))
    else:              # gothic point, broken
        d = np.maximum(np.abs(X) - w + 1, Y - 11)
        d = np.maximum(d, (np.abs(X) * 0.75 - (Y + 13)) * 0.8)
        d = np.maximum(d, -(X * 0.6 + Y * 0.8 + 11.5 + 1.2 * r.n(seed, 2, 10, 1)) * 0.9)
    r.mask = d < 0
    # Face slopes up to the back edge: tall at the top, low at the foot.
    r.z = 10 + np.clip((11 - Y) / 24, 0, 1) * 24 + 1.6 * bevel(d, 1.6)
    stone(r, seed, ['#80857e', '#777c78', '#6f746f'][kind], 0.5)
    carve = np.zeros(r.shape, np.float32)
    if kind == 0:
        carve = np.maximum(text(r, 'RIP', 5.6, 0, -3.2), inside(np.minimum(np.abs(Y - 3) - 0.35, 99) + 99 * (np.abs(X) > 7.5), 0.2))
        carve = np.maximum(carve, inside(np.abs(Y - 5.6) - 0.35 + 99 * (np.abs(X) > 5.5), 0.2))
    elif kind == 2:
        carve = np.maximum(inside(rbox(X, Y, 0, 0, 0.9, 5), 0.2), inside(rbox(X, Y, 0, -1.8, 3, 0.9), 0.2))
    r.z -= carve * 1.1
    r.paint(carve * 0.75, '#1d201c', 0.95)
    return [r]


def mound(seed=1, flowers=False):
    """The grave itself: a long hump of packed earth."""
    rng = np.random.default_rng(seed)
    r = Relief(46, 64, base=0)
    X, Y = r.X, r.Y
    q = ((np.abs(X) / 18) ** 3 + (np.abs(Y) / 27) ** 3) ** (1 / 3) + 0.05 * r.n(seed, 4, 24, 1.2)
    r.mask = q < 1.12
    r.z = 7 * np.sqrt(np.clip(1.15 - q, 0, 1)) + 0.7 * r.n(seed + 1, 1.0, 8, 0.8) * (q < 1.1)
    r.col[:] = lin('#3a2c1f')
    r.col *= (1 + 0.22 * r.n(seed + 2, 1.2, 12, 0.9))[..., None]
    r.rough[:] = 0.97
    peb = r.n(seed + 3, 0.9, 4, 0.4) > 2.0
    r.z += peb * 0.9
    r.paint(peb * 0.8, '#77705f', 0.9)
    r.paint(smooth(r.n(seed + 4, 4, 24, 1.2), 0.7, 1.8) * 0.7, '#3f4a2a', 0.98)
    if flowers:
        for k in range(9):
            cx, cy = rng.normal(0, 4.5), -9 + rng.normal(0, 5)
            a = np.arctan2(Y - cy, X - cx)
            p = np.hypot(X - cx, Y - cy) - 2.6 * (0.72 + 0.28 * np.cos(a * 5 + k))
            r.z = np.where(p < 0, 9 + k * 0.25, r.z)
            r.paint(inside(p, 0.25), rng.choice(['#a5273a', '#cbb6b0', '#7d1a2a']), 0.7)
            r.paint(inside(np.hypot(X - cx, Y - cy) - 0.8, 0.2), '#c79a1c', 0.7)
        for k in range(8):
            a = rng.uniform(0, 6.3)
            l = seg(X, Y, 0, -9, math.cos(a) * 10, -9 + math.sin(a) * 10) - 0.5
            m = (l < 0) & (r.z < 8.5)
            r.paint(m * 1.0, '#33452a', 0.8)
    return [r]


def pit(seed=1):
    """An open grave: something dug its way out. Earth thrown to the right."""
    r = Relief(128, 108, base=-60)
    X, Y = r.X, r.Y
    n = r.n(seed, 4, 30, 1.2)
    hole = rbox(X, Y, -16, 0, 24, 40, 5) + 2.4 * n + 0.9 * r.n(seed + 1, 1, 7, 0.8)
    heap = np.hypot((X - 32) / 25, Y / 45) + 0.13 * n
    rim = np.hypot(np.maximum(np.abs(X + 16) - 22, 0) / 15, np.maximum(np.abs(Y) - 38, 0) / 13) + 0.12 * r.n(seed + 2, 3, 20, 1)
    r.mask = (heap < 1.05) | (rim < 1.0) | (hole < 0)
    crumbs = r.n(seed + 3, 1.0, 8, 0.7)
    r.z = np.where(heap < 1.05, 18 * np.sqrt(np.clip(1.06 - heap, 0, 1)) + 1.1 * crumbs, 0.0)
    r.z = np.maximum(r.z, np.where(rim < 1, 3.6 * (1 - rim) + 0.6 * crumbs, 0))
    depth = smooth(-hole, 0, 5)
    r.z = np.where(hole < 0, 1 - 52 * depth + 1.4 * crumbs * (1 - depth), r.z)
    r.col[:] = lin('#3d2d1f')
    r.col *= (1 + 0.24 * r.n(seed + 4, 1.2, 12, 0.9))[..., None]
    r.rough[:] = 0.97
    peb = crumbs > 1.9
    r.paint(peb * 0.8, '#7a7263', 0.9)
    r.paint(depth * 0.97, '#030202', 1)
    # Splintered coffin boards across one end.
    for k, (cx, cy, a, l) in enumerate(((-24, 30, 0.35, 22), (-6, 33, -0.2, 18), (-30, -34, 1.2, 13))):
        U = (X - cx) * math.cos(a) + (Y - cy) * math.sin(a)
        V = -(X - cx) * math.sin(a) + (Y - cy) * math.cos(a)
        p = rbox(U, V, 0, 0, l, 3.4, 0.5) + 0.9 * np.clip(r.n(seed + 9 + k, 1, 6, 0.8), 0, 2) * (np.abs(U) > l - 4)
        r.z = np.where(p < 0, 7 + k + 0.3 * fibres(r.shape, seed + k, 20), r.z)
        r.mask |= p < 0
        r.paint(inside(p, 0.3), lin('#5d4128') * (0.9 + 0.18 * fibres(r.shape, seed + 20 + k, 24)[..., None]), 0.85)
    return [r]


def tree(seed=1, R=120):
    """A dead tree: bare branches reaching out over the wall. Trunk and crown lean apart."""
    rng = np.random.default_rng(seed)
    low = Relief(R * 1.2, R * 1.2, base=0, grid=3)
    top = Relief(R * 2, R * 2, base=70, grid=3)

    def limb(r, x, y, a, w, n, z, dz, depth):
        for i in range(n):
            a += rng.normal(0, 0.22)
            st = rng.uniform(5, 10)
            nx, ny = x + math.cos(a) * st, y + math.sin(a) * st
            ww = w * (1 - 0.75 * i / n)
            if max(abs(nx), abs(ny)) > r.w / 2 - 4:
                return
            x0, x1 = int((min(x, nx) + r.w / 2 - ww - 1) * r.grid), int((max(x, nx) + r.w / 2 + ww + 2) * r.grid)
            y0, y1 = int((min(y, ny) + r.h / 2 - ww - 1) * r.grid), int((max(y, ny) + r.h / 2 + ww + 2) * r.grid)
            sl = (slice(max(0, y0), y1), slice(max(0, x0), x1))
            d = seg(r.X[sl], r.Y[sl], x, y, nx, ny) - ww
            zz = z + ww * np.sqrt(np.clip(1 - np.clip((d + ww) / ww, 0, 1) ** 2, 0, 1))
            m = d < 0
            r.z[sl] = np.where(m & ((zz > r.z[sl]) | ~r.mask[sl]), zz, r.z[sl])
            r.mask[sl] |= m
            z += dz
            if depth < 3 and i > 0 and rng.random() < 0.55:
                limb(r, nx, ny, a + rng.choice([-1, 1]) * rng.uniform(0.4, 1.0), ww * 0.62, int((n - i) * 0.8) + 1, z, dz, depth + 1)
            x, y = nx, ny
    for k in range(6):
        limb(low, 0, 0, k * 1.05 + rng.normal(0, 0.2), 5.0, 5, 3, 0, 3)
    q = np.hypot(low.X, low.Y)
    low.z = np.where(q < 10.5, 40 + 2 * low.n(seed, 1, 8, 1), low.z)
    low.mask |= q < 10.5
    for k in range(7):
        limb(top, 0, 0, k * 0.9 + rng.normal(0, 0.25), 5.6, 15, 78, 2.5, 0)
    q = np.hypot(top.X, top.Y)
    top.z = np.where(q < 9, 86, top.z)
    top.mask |= q < 9
    for r in (low, top):
        r.col[:] = lin('#4a4038')
        r.col *= (1 + 0.2 * r.n(seed + 1, 1, 10, 0.8))[..., None]
        r.rough[:] = 0.95
        r.z += 0.4 * r.n(seed + 2, 0.8, 5, 0.6) * r.mask
        r.paint(smooth(r.n(seed + 3, 3, 24, 1.2), 0.8, 2) * 0.6, '#3d4a2c', 0.98)
    return [low, top]


def lantern(seed=1):
    """An iron cemetery lantern on a post."""
    r = Relief(28, 28, base=0)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, 9.5, 9.5, 1.5)
    r.mask = d < 0
    m = np.maximum(np.abs(X), np.abs(Y))
    r.z = 6 + 9 * np.clip(1 - m / 9.5, 0, 1) ** 0.8
    r.col[:] = lin('#23262a')
    r.metal[:] = 0.7
    r.rough[:] = 0.5
    r.z -= np.clip(1 - np.abs(np.abs(X) - np.abs(Y)) / 0.8, 0, 1) * -0.9
    r.z = np.where(np.hypot(X, Y) < 2.2, 17, r.z)
    r.rust(seed, 0.5, 6)
    return [r]


def candles(seed=1):
    """Grave candles in red glass, one knocked over."""
    r = Relief(26, 22, base=0, grid=6)
    X, Y = r.X, r.Y
    for cx, cy, s in ((-6, -2, 3.4), (3, 3, 3.0), (7, -4, 2.6)):
        q = np.hypot(X - cx, Y - cy)
        r.mask |= q < s
        r.z = np.where(q < s, 8 - 2.5 * inside(q - s + 0.8, 0.2), r.z)
        r.paint(inside(q - s, 0.2), '#7d1712', 0.12, 0, 1)
        r.paint(inside(q - s + 0.8, 0.2), '#d9c9a8', 0.6, 0, 0)
        r.paint(inside(q - 0.9, 0.2), '#ffcf6a', 0.4, emit=('#ffb03a', 5))
    return [r]


# ------------------------------------------------------------------ refinery
def hazard(r, m, period=12, seed=1, worn=True):
    """Yellow and black stripes inside mask m."""
    st = ((r.X + r.Y) / period) % 2 < 1
    w = smooth(r.n(seed, 1.2, 12, 1), -1.3, -0.2) if worn else 1
    r.paint(m * w * st, '#c79a1c', 0.5)
    r.paint(m * w * ~st, '#17171a', 0.55)


def tank(seed=1):
    """Storage tank: a square concrete plinth the size of its collision box, with the round tank standing on it."""
    b = Relief(206, 206, base=0, grid=3)
    X, Y = b.X, b.Y
    d = rbox(X, Y, 0, 0, 100, 100, 4) + np.clip(b.n(seed, 3, 18, 1.1) - 1.6, 0, 2) * 1.5
    b.mask = d < 0
    b.z = 15 * bevel(d, 2.5) + 0.15 * b.n(seed + 1, 0.9, 7, 0.8)
    b.col[:] = lin('#6b6b66')
    b.col *= (1 + 0.08 * b.n(seed + 2, 6, 60, 1.3))[..., None]
    b.rough[:] = 0.92
    hazard(b, inside(np.abs(d + 5.5) - 2.6, 0.3), 14, seed + 3)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * 80, sy * 80
            # Feed pipe from the corner valve into the shell.
            p = seg(X, Y, cx, cy, sx * 52, sy * 52) - 5.4
            b.z = np.where(p < 0, 24 + dome(p, 5.4), b.z)
            b.paint(inside(p, 0.3), '#4b5a52', 0.45, 0.5)
            f = np.hypot(X - cx, Y - cy)
            b.z = np.where(f < 9, 26 + 1.5 * bevel(f - 9, 1.5), b.z)
            b.paint(inside(f - 9, 0.3), '#3a4044', 0.45, 0.7)
            a = np.arctan2(Y - cy, X - cx)
            wheel = np.minimum(np.abs(f - 9.5) - 1.3, np.where(f < 9.5, np.abs(np.sin(a * 2 + 0.4)) * f * 0.5 - 0.9, 9))
            b.z = np.where(wheel < 0, 36, b.z)
            b.mask |= wheel < 0
            b.paint(inside(wheel, 0.25), '#a02318', 0.35, 0, 0.5)
    stain = smooth(b.n(seed + 5, 5, 50, 1.4), 0.5, 2.0)
    b.paint(stain * (b.z < 17) * 0.75, '#2c3114', 0.3, 0, 0.4)
    b.rust(seed + 6, 0.35, 16)
    b.grunge(seed + 7, 0.5, '#2b2822', 20)
    t = Relief(184, 184, base=14, grid=3)
    X, Y = t.X, t.Y
    q, a = np.hypot(X, Y), np.arctan2(Y, X)
    t.mask = q < 88
    t.z = 100 + 11 * (1 - q / 88) + 1.5 * bevel(q - 88, 3)
    t.col[:] = lin('#7d8580')
    t.metal[:] = 0.45
    t.rough[:] = 0.42
    t.col *= (1 + 0.05 * np.sin(np.floor(a / (math.pi / 8)) * 5.1)[..., None])
    for k in range(16):
        s = np.abs(np.sin(a - (k + 0.5) * math.pi / 16)) * q
        w = np.clip(1 - s / 0.6, 0, 1) * (q > 16)
        t.z += w * 0.7
    for rr in (18, 54):
        t.z += np.clip(1 - np.abs(q - rr) / 0.7, 0, 1) * 0.8
    # Painted warning on the lower half.
    band = inside(np.abs(q - 68) - 8.5, 0.3) * (np.abs(np.sin(a - math.pi / 2)) > 0) * (np.abs(((a - math.pi / 2 + math.pi) % (2 * math.pi)) - math.pi) < 0.85)
    t.paint(band * (t.n(seed + 9, 1.2, 12, 1) > -1.2), '#b8901a', 0.45, 0.1)
    im = Image.new('L', (t.shape[1], t.shape[0]))
    f = ImageFont.truetype(FONT, int(12.5 * t.grid))
    for i, ch in enumerate('TOXIC'):
        an = math.pi / 2 - (i - 2) * 0.24
        g = Image.new('L', im.size)
        ImageDraw.Draw(g).text((im.size[0] / 2 + math.cos(an) * 68 * t.grid, im.size[1] / 2 + math.sin(an) * 68 * t.grid), ch, font=f, fill=255, anchor='mm')
        g = g.rotate(math.degrees(math.pi / 2 - an), resample=Image.BICUBIC, center=(im.size[0] / 2 + math.cos(an) * 68 * t.grid, im.size[1] / 2 + math.sin(an) * 68 * t.grid))
        im = Image.fromarray(np.maximum(np.asarray(im), np.asarray(g)))
    t.paint(np.asarray(im, np.float32) / 255, '#141414', 0.5)
    # Hatch, vent stack, gauge.
    for cx, cy, rr, h, c in ((-34, -30, 14, 5, '#5b6461'), (36, -34, 8, 16, '#6e7673'), (4, 0, 10, 4, '#59615e')):
        e = np.hypot(X - cx, Y - cy)
        base = 100 + 11 * (1 - math.hypot(cx, cy) / 88)
        t.z = np.where(e < rr, base + h + bevel(e - rr, 1.6), t.z)
        t.paint(inside(e - rr, 0.3), c, 0.4, 0.6)
        n = max(6, int(rr * 0.8))
        for k in range(n):
            o = np.hypot(X - cx - math.cos(k * 2 * math.pi / n) * (rr - 2), Y - cy - math.sin(k * 2 * math.pi / n) * (rr - 2)) - 0.8
            t.z += inside(o, 0.25) * 1.2
        t.z -= np.clip(1 - np.abs(e - rr + 4) / 0.5, 0, 1) * 0.9
    e = np.hypot(X - 36, Y + 34)
    t.z = np.where(e < 4.8, 104, t.z)
    t.paint(inside(e - 4.8, 0.3), '#050606', 0.9)
    # Railing round the rim.
    rail = np.abs(q - 83.5) - 1.2
    t.z = np.where(rail < 0, 116 + dome(rail, 1.2), t.z)
    t.paint(inside(rail, 0.25), '#c79a1c', 0.4, 0.2)
    for k in range(20):
        an = k * math.pi / 10
        o = np.hypot(X - math.cos(an) * 83.5, Y - math.sin(an) * 83.5) - 2.1
        t.z = np.where(o < 0, 118, t.z)
        t.paint(inside(o, 0.25), '#8d6d16', 0.4, 0.4)
    t.rust(seed + 11, 0.46, 20, area=1 - 0.92 * inside(np.abs(q - 68) - 10, 1) * (Y > 34))
    t.scratches(seed + 12, 30, 20)
    t.grunge(seed + 13, 0.45, '#2b2822', 24)
    return [b, t]


def pipes(L=242, W=30, seed=1):
    """Two pipes on brackets, bending into the floor at both ends."""
    r = Relief(L, W, base=0)
    X, Y = r.X, r.Y
    r.rough[:] = 0.4
    for k, (y, rad, c) in enumerate(((-6.4, 5.8, '#a5801c'), (6.6, 5.2, '#4d6157'))):
        p = seg(X, Y, -L / 2 + 8, y, L / 2 - 8, y) - rad
        z = 24 + dome(p, rad)
        r.z = np.where(p < 0, z, r.z)
        r.mask |= p < 0
        r.paint(inside(p, 0.3), c, 0.38, 0.35, 0.3)
        for fx in np.arange(-L / 2 + 14 + 22 * k, L / 2 - 8, 62):
            f = rbox(X, Y, fx, y, 2.6, rad + 1.7, 0.6)
            r.z = np.where(f < 0, 24 + np.sqrt(np.clip((rad + 1.7) ** 2 - (Y - y) ** 2, 0, None)), r.z)
            r.mask |= f < 0
            r.paint(inside(f, 0.25), '#53595b', 0.45, 0.7)
            r.z -= np.clip(1 - np.abs(X - fx) / 0.4, 0, 1) * inside(f, 0.2) * 1.2
        # Flow arrows and a stencilled label.
        for ax in np.arange(-L / 2 + 44 + 30 * k, L / 2 - 20, 124):
            t = np.maximum(np.abs(Y - y) - (3.0 - np.abs(X - ax) * 0.6), np.abs(X - ax - 1.6) - 3.4)
            r.paint(inside(t, 0.2) * 0.85, '#e8e4d2', 0.5)
    for bx in np.arange(-L / 2 + 40, L / 2 - 20, 80):
        b = rbox(X, Y, bx, 0, 2, W / 2 - 1.5, 0.5)
        r.z = np.where((b < 0) & (r.z < 20), 17, r.z)
        r.mask |= b < 0
        r.paint(inside(b, 0.25) * (r.z < 20), '#3c4245', 0.5, 0.6)
    # One leak.
    r.rust(seed + 1, 0.62, 12)
    r.scratches(seed + 2, 20, 12)
    r.grunge(seed + 3, 0.4, '#231f1a', 12)
    return [r]


def cabinet(seed=1, w=62, h=46):
    """Control cabinet: louvred steel box, live warning lamps, a cable running out."""
    r = Relief(w, h, base=0)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, w / 2 - 1, h / 2 - 1, 2)
    r.mask = d < 0
    r.z = 50 + 1.5 * bevel(d, 1.8)
    r.col[:] = lin('#59666a')
    r.metal[:] = 0.35
    r.rough[:] = 0.42
    lv = inside(rbox(X, Y, -11, -3, 14, 13, 1), 0.3)
    r.z += lv * 1.1 * np.sin(Y * 2 * math.pi / 4.2)
    r.paint(lv * (np.sin(Y * 2 * math.pi / 4.2) < -0.2), '#15191b', 0.7)
    pn = rbox(X, Y, 16, -6, 9, 9.5, 1)
    r.z = np.where(pn < 0, 53, r.z)
    r.paint(inside(pn, 0.25), '#1b2022', 0.3, 0.3)
    for i, (cx, cy, c) in enumerate(((11, -11, '#ff3b22'), (16, -11, '#ffb52e'), (21, -11, '#38e06a'))):
        o = np.hypot(X - cx, Y - cy) - 1.7
        r.z += inside(o, 0.25) * 1.2
        r.paint(inside(o, 0.25), c, 0.2, emit=(c, 2.6))
    sc = rbox(X, Y, 16, -3, 6.6, 3.6, 0.5)
    r.paint(inside(sc, 0.2), '#0c2a1b', 0.1, 0, 1, emit=('#2f9c63', 0.8))
    w1 = np.clip(1 - np.abs(Y + 3 + 1.8 * np.sin(X * 1.3) * np.exp(-((X - 16) / 4) ** 2)) / 0.45, 0, 1) * inside(sc, 0.2)
    r.paint(w1, '#8affc0', 0.2, emit=('#8affc0', 3))
    hazard(r, inside(rbox(X, Y, 0, h / 2 - 5, w / 2 - 3, 2.2, 0.5), 0.3), 7, seed + 2)
    # Lightning sign
    tri = np.maximum(np.abs(X + 11) * 0.87 + (Y - 14) * 0.5 - 2.2, -(Y - 14) - 2.6)
    r.paint(inside(tri, 0.25), '#e0b32a', 0.5)
    r.rust(seed + 3, 0.42, 9)
    r.scratches(seed + 4, 14, 10)
    r.grunge(seed + 5, 0.4, '#26231e', 12)
    return [r]


def vent(seed=1, R=62):
    """Steam vent: a cast ring with worn hazard paint and a heavy grate over a glowing shaft. Baked into the floor."""
    r = Relief(2 * R + 8, 2 * R + 8, base=-14)
    X, Y = r.X, r.Y
    q, a = np.hypot(X, Y), np.arctan2(Y, X)
    r.mask = q < R
    r.z = np.where(q < 47, -12.0, 1.6 + 1.2 * bevel(np.abs(q - 54.5) - 7.5, 1.4))
    r.col[:] = lin('#4b5053')
    r.metal[:] = 0.6
    r.rough[:] = 0.5
    ring = inside(np.abs(q - 55) - 4.6, 0.3)
    st = np.floor(a / (math.pi / 14)) % 2 == 0
    worn = smooth(r.n(seed, 1.2, 12, 1), -1.0, 0.1)
    r.paint(ring * worn * st, '#c79a1c', 0.55, 0.1)
    r.paint(ring * worn * ~st, '#17171a', 0.6, 0.1)
    for k in range(12):
        o = np.hypot(X - math.cos(k * math.pi / 6) * 49, Y - math.sin(k * math.pi / 6) * 49) - 1.6
        r.z += inside(o, 0.25) * 1.5
    shaft = q < 46.6
    heat = np.clip(1 - q / 50, 0, 1) ** 1.4 * (0.75 + 0.3 * r.n(seed + 7, 6, 40, 1.4))
    r.paint(shaft * 1.0, '#090503', 0.9, 0, 0, emit=lin('#ff4a14') * np.clip(0.012 + 0.10 * heat, 0, 1)[..., None])
    bars = np.minimum(np.abs(((X + 100) % 7.6) - 3.8) - 1.25, np.abs(((Y + 100) % 23) - 11.5) - 1.6)
    g = (bars < 0) & shaft
    r.z = np.where(g, 0.6 + 0.8 * np.clip(-bars / 0.8, 0, 1), r.z)
    r.paint(g * 1.0, '#4c5256', 0.45, 0.75)
    r.emit[g] = 0
    r.rust(seed + 3, 0.5, 10, area=(q > 46) | g)
    r.grunge(seed + 4, 0.45, '#201d19', 14)
    return [r]


def channel(L=340, W=104, seed=1):
    """Toxic run-off under steel grating. Tiles left to right and is baked into the floor."""
    r = Relief(L, W, base=-22)
    X, Y = r.X, r.Y
    r.mask[:] = True
    a = np.abs(Y)
    trough = a < 36
    slime = _tile_x(r, seed, 6, 40, 1.4)
    foam = _tile_x(r, seed + 1, 1.2, 9, 0.9)
    r.z = np.where(trough, -19 + 0.9 * slime + 0.25 * foam, 0.0)
    r.col[:] = lin('#454a4a')
    r.rough[:] = 0.5
    r.metal[:] = 0.5
    g1 = lin('#3a4a12') * (1 + 0.35 * np.clip(slime, -1.5, 1.5)[..., None])
    r.paint(trough * 1.0, g1 * 0.5, 0.1, 0, 1, emit=lin('#7fae18') * np.clip(0.035 + 0.055 * slime, 0.004, 0.2)[..., None])
    r.paint(trough * smooth(foam + 0.7 * slime, 1.2, 2.2) * 0.8, '#7c8a3c', 0.7, 0, 0, emit=('#8fae2c', 0.05))
    # Lips with hazard paint.
    lip = (a >= 36) & (a < 46)
    r.z = np.where(lip, 1.8 + 1.0 * np.clip(np.minimum(a - 36, 46 - a) / 1.2, 0, 1), r.z)
    st = ((X + L / 2 + Y) / 10) % 2 < 1
    worn = smooth(_tile_x(r, seed + 2, 1.2, 12, 1.0), -1.1, 0.0)
    r.paint(lip * worn * st, '#b88d18', 0.55, 0.1)
    r.paint(lip * worn * ~st, '#17171a', 0.6, 0.1)
    # Grating: long bars, cross rods, panel frames every 68 units.
    lb = np.abs(((Y + 36) % 6.0) - 3.0) - 0.85
    cb = np.abs(((X + L / 2) % 17.0) - 8.5) - 0.7
    fr = np.minimum(np.abs(((X + L / 2) % 68.0) - 34.0) * -1 + 32.4, 99)
    g = trough & ((lb < 0) | (cb < 0) | (fr < 0))
    zg = np.where(fr < 0, 1.2, np.where(lb < 0, 0.8, 0.1))
    r.z = np.where(g, zg, r.z)
    r.paint(g * 1.0, '#50565a', 0.42, 0.75)
    r.emit[g] = 0
    out = a >= 46
    r.z = np.where(out, 0.15 * _tile_x(r, seed + 7, 1, 8, 0.8), r.z)
    r.paint(out * 1.0, '#3c4142', 0.6, 0.4)
    rust = smooth(_tile_x(r, seed + 4, 3, 26, 1.2) + 0.5 * _tile_x(r, seed + 5, 0.8, 5, 0.6), 0.9, 1.7) * ((a >= 36) | g)
    r.paint(rust * 0.85, '#5a2f17', 0.9, 0.1)
    return [r]


# ------------------------------------------------------------------ frozen outpost
def snow_on(r, seed, amount=0.5, depth=3.0, size=26, area=None, melt=2.4):
    """Snow lying on whatever is already sculpted: one smooth blanket with a few soft-edged melted patches."""
    f = r.n(seed, size * 0.4, size * 2.5, 1.6)
    m = smooth(f, 1.25 - amount * 2.6, 1.6 - amount * 2.6) * r.mask
    if area is not None:
        m = m * area
    k = r.mask.astype(np.float32)
    soft = blur(r.z * k, melt * r.grid) / np.maximum(blur(k, melt * r.grid), 0.05)
    edge = np.clip(blur(k, melt * 0.8 * r.grid) * 2 - 1, 0, 1)
    z = soft + depth * (0.35 + 0.65 * edge) * (1 + 0.2 * r.n(seed + 2, 9, 60, 1.7)) + 0.05 * r.n(seed + 4, 0.8, 5, 0.6)
    r.z = r.z + (np.maximum(z, r.z * 0.4 + z * 0.6) - r.z) * m
    r.paint(m, lin('#aebdcd') * (1 + 0.02 * r.n(seed + 3, 0.6, 4, 0.5))[..., None], 0.7, 0, 0)
    return m


def hut(seed=1, L=224, W=144):
    """Field hut: corrugated gable roof under a thick blanket of snow, lit skylights, a smoking stove pipe."""
    r = Relief(L, W, base=0, grid=3)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, L / 2 - 2, W / 2 - 2, 2)
    r.mask = d < 0
    ry = np.abs(Y) / (W / 2)
    r.z = 58 + 26 * (1 - ry) + 1.3 * np.sin(X * 2 * math.pi / 6.4)
    r.col[:] = lin('#6b2f28')
    r.col *= (0.85 + 0.3 * (np.sin(np.floor((X + 200) / 38) * 7.3 + np.sign(Y)) * 0.5 + 0.5))[..., None]
    r.metal[:] = 0.3
    r.rough[:] = 0.5
    r.z -= np.clip(1 - np.abs(((X + 200) % 38) - 19) / 0.6, 0, 1) * 1.0
    r.rust(seed, 0.5, 16)
    edge = inside(np.abs(d + 2.2) - 1.6, 0.3)
    r.z += edge * 1.4
    r.paint(edge, '#3d3029', 0.8)
    # Skylights with somebody still home.
    for cx, cy in ((-58, 32), (46, 33), (-20, -34)):
        s = rbox(X, Y, cx, cy, 13, 9.5, 1)
        zz = 58 + 26 * (1 - abs(cy) / (W / 2)) + 3.4
        r.z = np.where(s < 0, zz + 1.0 * inside(-(s + 1.8), 0.3), r.z)
        r.paint(inside(s, 0.3), '#2e2b28', 0.5, 0.4)
        gl = inside(s + 1.9, 0.25) * (np.abs(X - cx) > 0.8)
        r.paint(gl, '#ffb95e', 0.15, 0, 1, emit=('#ffa040', 1.5))
    keep = np.ones(r.shape, np.float32)
    for cx, cy in ((-58, 32), (46, 33), (-20, -34)):
        keep *= smooth(rbox(X, Y, cx, cy, 14.5, 11, 4) + 0.8 * r.n(seed + 4, 8, 30, 1.4), 0, 2.5)
    # Snow has slid off two stretches of roof, right down to the eaves.
    slid = np.ones(r.shape, np.float32)
    for cx, hw, sy in ((72, 34, 1), (-84, 19, -1), (10, 13, 1)):
        q = np.maximum(np.abs(X - cx + 3 * np.sin(Y * 0.09)) - hw - 1.5 * r.n(seed + 5, 6, 40, 1.4), 14 - sy * Y + 3 * r.n(seed + 7, 8, 50, 1.4))
        slid *= smooth(q, -0.6, 1.4)
    m = snow_on(r, seed + 6, 0.97, 6.5, 70, keep * slid, 5.0)
    p = Relief(40, 40, base=70, grid=4)
    q = np.hypot(p.X, p.Y)
    p.mask = q < 9.5
    p.z = np.where(q < 9.5, 106 + 3.5 * (1 - q / 9.5), 70)
    p.col[:] = lin('#3f4447')
    p.metal[:] = 0.6
    p.rough[:] = 0.5
    inn = np.abs(q - 7.4) - 0.6
    p.paint(inside(inn, 0.25), '#0b0a09', 0.9)
    p.rust(seed + 20, 0.5, 6)
    snow_on(p, seed + 21, 0.35, 1.6, 10)
    p.off = (34, -20)
    return [r, p]


def snowbank(w=204, h=58, seed=1):
    """A wall of sandbags drifted over with snow: bags show along the foot, a soft crest on top."""
    horiz = w >= h
    r = Relief(w, h, base=0)
    U, V = (r.X, r.Y) if horiz else (r.Y, r.X)
    L, T = (w, h) if horiz else (h, w)
    r.rough[:] = 0.92
    r.col[:] = lin('#6e6350')
    # Bags: three rows deep, laid like bricks.
    bw, bh = 25.0, T / 3 - 0.6
    row = np.floor((V + T / 2 - 1) / bh)
    u = U + L / 2 + (row % 2) * bw / 2
    ui = np.floor(u / bw)
    jit = np.sin(ui * 12.9 + row * 78.2 + seed) * 43758.5
    jit = jit - np.floor(jit)
    bu, bv = (u % bw) - bw / 2, ((V + T / 2 - 1) % bh) - bh / 2
    q = (np.abs(bu) / (bw / 2 - 0.3)) ** 3.2 + (np.abs(bv) / (bh / 2 - 0.2)) ** 2.6
    end = np.abs(U) < L / 2 - 2
    r.mask = (q < 1) & end & (np.abs(V) < T / 2 - 0.6)
    lift = np.where(row == 1, 24, 13) + jit * 2
    r.z = np.where(r.mask, lift + 7 * np.sqrt(np.clip(1 - q, 0, 1)) + 0.25 * r.n(seed + 1, 0.6, 3, 0.4), 0)
    r.col *= (0.8 + 0.35 * jit)[..., None]
    weave = np.sin(r.X * 5.2) * np.sin(r.Y * 5.2)
    r.col *= (1 + 0.05 * weave)[..., None]
    # The drift itself.
    wob = r.n(seed + 2, 14, 80, 1.6)
    dd = np.hypot(np.maximum(np.abs(U) - (L / 2 - T / 2 - 2), 0), V + 1.5) / (T / 2 - 1.5) + 0.13 * wob
    snow = 35 * np.sqrt(np.clip(1 - np.clip(dd, 0, 1) ** 2.4, 0, 1)) + 2.4 * r.n(seed + 4, 12, 60, 1.6) + 0.05 * r.n(seed + 8, 0.8, 5, 0.6)
    k = smooth(snow - r.z, -2.0, 0.6) * (dd < 0.97)
    r.z = np.where(dd < 0.97, r.z + (np.maximum(snow, r.z) - r.z) * k, r.z)
    r.mask |= (k > 0.5)
    r.paint(k, lin('#aebdcd') * (1 + 0.02 * r.n(seed + 6, 0.6, 4, 0.5))[..., None], 0.7)
    return [r]


def pine(seed=1, R=70):
    """A snow-laden pine from above: tiers of branches, each a stem with needles sweeping off it."""
    rng = np.random.default_rng(seed)
    r = Relief(R * 2 + 6, R * 2 + 6, base=10, grid=3)
    r.z[:] = 10
    r.rough[:] = 0.9
    r.col[:] = lin('#14211a')
    snow = np.zeros(r.shape, np.float32)

    def stroke(x0, y0, x1, y1, w, z0, z1, col, load):
        g, hw = r.grid, r.w / 2
        i0, i1 = int((min(x0, x1) + hw - w - 1) * g), int((max(x0, x1) + hw + w + 1) * g) + 1
        j0, j1 = int((min(y0, y1) + hw - w - 1) * g), int((max(y0, y1) + hw + w + 1) * g) + 1
        sl = (slice(max(0, j0), j1), slice(max(0, i0), i1))
        X, Y = r.X[sl], r.Y[sl]
        dx, dy = x1 - x0, y1 - y0
        t = np.clip(((X - x0) * dx + (Y - y0) * dy) / (dx * dx + dy * dy + 1e-6), 0, 1)
        d = np.hypot(X - x0 - t * dx, Y - y0 - t * dy) - w * (1 - 0.65 * t)
        z = z0 + (z1 - z0) * t + np.sqrt(np.clip(w * w - (d + w) ** 2, 0, None))
        m = (d < 0) & (z > r.z[sl])
        r.z[sl] = np.where(m, z, r.z[sl])
        r.mask[sl] |= m
        r.col[sl] = np.where(m[..., None], col, r.col[sl])
        snow[sl] = np.where(m, load, snow[sl])
    tiers = 6
    for t in range(tiers):
        rt = R * (1 - t / (tiers + 0.6)) * 0.98
        n = 12 - t
        ph = rng.uniform(0, 6.3)
        zc = 34 + t * 15
        for k in range(n):
            a = ph + (k + rng.uniform(-0.16, 0.16)) * 2 * math.pi / n
            ln = rt * rng.uniform(0.84, 1.0)
            zt = zc - ln * 0.34
            load = rng.uniform(0.35, 1.0)
            tone = lin('#1d3527') * rng.uniform(0.75, 1.35)
            for s in np.arange(ln * 0.12, ln * 0.97, 1.9):
                f = s / ln
                x, y = math.cos(a) * s, math.sin(a) * s
                tw = (ln * 0.34) * (1 - f) ** 0.7 + 2.6
                for sg in (-1, 1):
                    b = a + sg * rng.uniform(0.62, 0.86)
                    zz = zc + (zt - zc) * f
                    stroke(x, y, x + math.cos(b) * tw, y + math.sin(b) * tw, 1.25, zz, zz - tw * 0.32, tone * rng.uniform(0.85, 1.2), load if rng.random() < 0.72 else 0)
            stroke(0, 0, math.cos(a) * ln, math.sin(a) * ln, 1.7, zc + 1.2, zt + 0.8, tone * 0.8, load)
    q = np.hypot(r.X, r.Y)
    top = q < 4.5
    r.z = np.where(top, 34 + tiers * 15 + 8 * (1 - q / 4.5), r.z)
    r.mask |= top
    snow = np.where(top, 1, snow)
    m = smooth(blur(snow, 1.1 * r.grid) + 0.18 * r.n(seed + 9, 3, 20, 1.2), 0.34, 0.62) * r.mask
    soft = blur(r.z, 0.7 * r.grid)
    r.z = r.z + m * (np.maximum(soft - r.z, 0) * 0.7 + 1.2)
    r.paint(m, '#aebdcd', 0.7)
    return [r]


def fueltank(seed=1, col='#7e2a1e', word='FUEL', snow=0.0):
    """A squat round fuel drum with a filler cap and a sight gauge."""
    r = Relief(62, 62, base=0)
    X, Y = r.X, r.Y
    q, a = np.hypot(X, Y), np.arctan2(Y, X)
    r.mask = q < 28
    r.z = 44 + 5 * np.sqrt(np.clip(1 - (q / 30) ** 2, 0, 1)) + 1.4 * np.clip(1 - np.abs(q - 26.2) / 1.2, 0, 1) - 0.9 * np.clip(1 - np.abs(q - 22) / 0.7, 0, 1)
    r.col[:] = lin(col)
    r.rough[:] = 0.36
    r.coat[:] = 0.5
    r.metal[:] = 0.2
    r.paint(inside(np.abs(q - 26.2) - 1.1, 0.25), '#c79a1c', 0.4, 0.2)
    c = np.hypot(X, Y + 12)
    r.z = np.where(c < 5, 55 + bevel(c - 5, 1.2), r.z)
    r.paint(inside(c - 5, 0.25), '#8c9296', 0.35, 0.8)
    r.z += inside(rbox(X, Y, 0, -12, 4.2, 0.9, 0.3), 0.2) * 1.6
    r.paint(text(r, word, 7.6, 0, 3), '#efe9d6', 0.5)
    tr = np.maximum(np.abs(X) * 0.87 + (Y - 14.5) * 0.5 - 2.6, -(Y - 14.5) - 3.0)
    r.paint(inside(tr, 0.25), '#e0b32a', 0.5)
    r.rust(seed, 0.42, 10)
    r.scratches(seed + 1, 14, 10)
    r.grunge(seed + 2, 0.35, '#26231e', 12)
    if snow:
        snow_on(r, seed + 5, snow, 2.4, 16)
    return [r]


# ------------------------------------------------------------------ hive lab
def glass(L=184, seed=1, W=24):
    """Glass partition: a steel sill, posts, and thick laminated panes, one of them starred by a hit."""
    r = Relief(L, W, base=0)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, L / 2 - 1.5, 9.6, 1.5)
    r.mask = d < 0
    r.z = 9 + 1.2 * bevel(d, 1.2)
    r.col[:] = lin('#59656a')
    r.metal[:] = 0.6
    r.rough[:] = 0.38
    r.paint(inside(np.abs(np.abs(Y) - 6.8) - 0.5, 0.2), '#1c2326', 0.7)
    r.grunge(seed, 0.4, '#23221e', 12)
    r.scratches(seed + 1, 16, 9)
    g = Relief(L, 14, base=9)
    X, Y = g.X, g.Y
    n = max(1, round(L / 60))
    pw = (L - 6) / n
    u = (X + (L - 6) / 2) % pw
    post = np.minimum(u, pw - u) < 2.4
    post |= np.abs(X) > L / 2 - 5
    pane = np.abs(Y) < 2.7
    inx = np.abs(X) < L / 2 - 2
    g.mask = ((np.abs(Y) < 4.6) & post | pane) & inx
    g.z = np.where(post & (np.abs(Y) < 4.6), 58, np.where(pane, 54 + 0.7 * (np.abs(Y) < 1.7), 9))
    g.col[:] = lin('#8fd0cf')
    g.rough[:] = 0.06
    g.coat[:] = 1
    g.paint(pane * (np.abs(Y) > 1.7), '#d8f6f3', 0.08, 0, 1, emit=('#8fe6e0', 0.35))
    ck = np.zeros(g.shape, np.float32)
    rng = np.random.default_rng(seed)
    for k in range(5):
        cx = rng.uniform(-L / 2 + 10, L / 2 - 10)
        ck = np.maximum(ck, np.clip(1 - np.abs(X - cx - (Y * rng.uniform(-1.6, 1.6))) / 0.35, 0, 1))
    g.paint(ck * pane, '#f4ffff', 0.3, emit=('#bff5f0', 0.5))
    pm = post & (np.abs(Y) < 4.6)
    g.paint(pm * 1.0, '#6d777c', 0.35, 0.8)
    g.emit[pm] = 0
    return [r, g]


def specimen(seed=1, broken=False):
    """A growth tube: steel base with cables, and a glass column of lit fluid with something curled up in it."""
    b = Relief(62, 62, base=0)
    X, Y = b.X, b.Y
    d = rbox(X, Y, 0, 0, 28, 28, 7)
    b.mask = d < 0
    b.z = 15 + 1.6 * bevel(d, 2)
    b.col[:] = lin('#4d575b')
    b.metal[:] = 0.6
    b.rough[:] = 0.4
    q, a = np.hypot(X, Y), np.arctan2(Y, X)
    for k in range(4):
        an = k * math.pi / 2 + math.pi / 4
        c = np.hypot(X - math.cos(an) * 31, Y - math.sin(an) * 31) - 4.2
        b.z += inside(c, 0.3) * 4
        b.paint(inside(c, 0.3), '#23292c', 0.5, 0.6)
    for k, (x0, y0, x1, y1) in enumerate(((-27, 8, -18, 14), (27, -10, 17, -15), (8, 27, 13, 17))):
        s = seg(X, Y, x0, y0, x1, y1) - 1.8
        b.z = np.where(s < 0, 19 + dome(s, 1.8), b.z)
        b.paint(inside(s, 0.25), ['#7a2a1c', '#20262a', '#2b5a3c'][k], 0.5)
    lamp = rbox(X, Y, 0, 25.4, 6, 1.1, 0.4)
    c0 = '#ff3b22' if broken else '#3fe89a'
    b.paint(inside(lamp, 0.2), c0, 0.2, emit=(c0, 2.4))
    if broken:
        b.paint(smooth(b.n(seed + 3, 4, 26, 1.2) + 0.03 * (Y + X), 0.1, 0.9) * 0.85, '#123a28', 0.08, 0, 1, emit=('#1f6b48', 0.1))
    b.rust(seed + 4, 0.25, 9)
    b.grunge(seed + 5, 0.4, '#1f211e', 12)
    t = Relief(54, 54, base=15)
    X, Y = t.X, t.Y
    q, a = np.hypot(X, Y), np.arctan2(Y, X)
    if broken:
        jag = 21.5 + 1.0 * np.sin(a * 9 + seed)
        up = 34 + 16 * np.clip(np.sin(a * 5 + seed * 1.7) + 0.6 * np.sin(a * 11), -0.4, 1.4)
        ring = np.abs(q - 22) - 1.5 + 9 * (np.sin(a * 5 + seed * 1.7) + 0.6 * np.sin(a * 11) < -0.55)
        t.mask = (q < 20.6) | (ring < 0)
        t.z = np.where(ring < 0, up, 18 + 1.2 * t.n(seed + 6, 2, 12, 1))
        t.col[:] = lin('#0d1f19')
        t.rough[:] = 0.1
        t.coat[:] = 1
        t.paint(inside(ring, 0.25), '#bfe9e2', 0.08, 0, 1, emit=('#5fbfae', 0.12))
        for k in range(9):
            rng = np.random.default_rng(seed * 31 + k)
            cx, cy = rng.normal(0, 9), rng.normal(0, 9)
            an = rng.uniform(0, 6.3)
            U, V = (X - cx) * math.cos(an) + (Y - cy) * math.sin(an), -(X - cx) * math.sin(an) + (Y - cy) * math.cos(an)
            s = np.maximum(np.abs(U) - 4 + V * 0.9, np.abs(V) - 2.4)
            t.z = np.where((s < 0) & (q < 20), 21 + k * 0.3, t.z)
            t.paint(inside(s, 0.2) * (q < 20), '#a9d9d2', 0.05, 0, 1, emit=('#4f9f92', 0.2))
        return [b, t]
    t.mask = q < 24
    t.z = np.where(q < 21, 66 + 5 * np.sqrt(np.clip(1 - (q / 21) ** 2, 0, 1)), 72 + 1.2 * bevel(np.abs(q - 22.5) - 1.5, 1))
    t.rough[:] = 0.05
    t.coat[:] = 1
    swirl = t.n(seed + 7, 5, 30, 1.3)
    g = np.clip(1 - q / 25, 0, 1) ** 0.6
    t.col[:] = lin('#1d6b4a')
    t.emit = lin('#2fd08a') * (0.16 + 0.62 * g * (1 + 0.16 * swirl))[..., None]
    # The occupant: head, shoulders and folded limbs, seen through the fluid.
    U = X * math.cos(0.5) + Y * math.sin(0.5)
    V = -X * math.sin(0.5) + Y * math.cos(0.5)
    body = np.minimum(np.hypot(U / 11.5, (V - 1.5) / 6.4) - 1, np.hypot(U / 5.0, (V + 3.6) / 5.4) - 1)
    for s in (-1, 1):
        body = np.minimum(body, (seg(U, V, s * 9.5, 1, s * 6.5, 10) - 2.5) / 8)
        body = np.minimum(body, (seg(U, V, s * 3.5, 5, s * 4.5, 14) - 2.6) / 8)
    dark = smooth(-body, -0.10, 0.22)
    t.emit *= (1 - 0.86 * dark)[..., None]
    t.col = mix(t.col, lin('#0a241a'), dark * 0.8)
    for k in range(16):
        rng = np.random.default_rng(seed * 17 + k)
        rr, an = rng.uniform(3, 19), rng.uniform(0, 6.3)
        o = np.hypot(X - math.cos(an) * rr, Y - math.sin(an) * rr) - rng.uniform(0.4, 1.1)
        t.emit += lin('#a8ffd8') * (inside(o, 0.3) * 0.8)[..., None]
    rim = np.abs(q - 22.5) - 1.5
    t.paint(inside(rim, 0.25), '#7d888c', 0.3, 0.8)
    t.emit[rim < 0] = 0
    for k in range(8):
        an = k * math.pi / 4
        o = np.hypot(X - math.cos(an) * 22.5, Y - math.sin(an) * 22.5) - 1.0
        t.z += inside(o, 0.2) * 1.2
    return [b, t]


def lab_bench(L=204, W=44, seed=1):
    """Steel lab bench left in a hurry: monitor, microscope, flasks, a rack of samples, papers and blood."""
    rng = np.random.default_rng(seed)
    r = Relief(L, W, base=0)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, L / 2 - 2, W / 2 - 2, 2)
    r.mask = d < 0
    r.z = 30 + 1.2 * bevel(d, 1.4) + 0.05 * r.n(seed, 1, 8, 1)
    r.col[:] = lin('#79858a')
    r.metal[:] = 0.55
    r.rough[:] = 0.32
    r.paint(inside(np.abs(d + 3.4) - 0.4, 0.2) * 0.6, '#2b3236', 0.6)
    k = L / 204
    # Papers first, everything else stands on them.
    for i in range(6):
        cx, cy, an = rng.uniform(-90, 90) * k, rng.uniform(-10, 11), rng.normal(0, 0.4)
        U, V = (X - cx) * math.cos(an) + (Y - cy) * math.sin(an), -(X - cx) * math.sin(an) + (Y - cy) * math.cos(an)
        p = rbox(U, V, 0, 0, 5, 6.6, 0.3)
        r.z = np.where(p < 0, 31.7 + i * 0.15, r.z)
        r.paint(inside(p, 0.2), '#bdbcae', 0.85, 0)
        r.paint(inside(p + 1, 0.2) * (np.sin(V * 3.2) > 0.5) * 0.7, '#4b4d4c', 0.85, 0)
    # Monitor and keyboard
    mx = -62 * k
    m = rbox(X, Y, mx, -13, 15, 2.6, 0.8)
    r.z = np.where(m < 0, 50, r.z)
    r.paint(inside(m, 0.25), '#15191c', 0.35, 0.2)
    sc = rbox(X, Y, mx, -9.4, 13.4, 1.4, 0.3)
    r.z = np.where(sc < 0, 45, r.z)
    r.paint(inside(sc, 0.2), '#7fe8ff', 0.1, 0, 1, emit=('#4fd0f0', 2.2))
    kb = rbox(X, Y, mx, 3, 12, 4.2, 0.8)
    r.z = np.where(kb < 0, 32.6 + 0.7 * ((X % 2.2 > 0.5) & (Y % 2.2 > 0.5)), r.z)
    r.paint(inside(kb, 0.2), '#22272a', 0.6, 0)
    # Microscope
    ux = -14 * k
    for q, z, c in ((rbox(X, Y, ux, 0, 7, 9, 2), 35, '#cfd4d2'), (np.hypot(X - ux, Y + 2) - 4.2, 48, '#2a3034'), (np.hypot(X - ux, Y - 4) - 2.6, 54, '#15181a'), (rbox(X, Y, ux, -7, 2.4, 3, 1), 46, '#cfd4d2')):
        r.z = np.where(q < 0, z + bevel(q, 1.2), r.z)
        r.paint(inside(q, 0.25), c, 0.3, 0.1, 0.4)
    # Flasks and beakers of glowing samples
    for cx, cy, s, c in ((14, -9, 4.6, '#38e08a'), (24, -2, 3.6, '#ff4fb8'), (12, 8, 3.2, '#f0a52a'), (33, -10, 3.0, '#38e08a')):
        q = np.hypot(X - cx * k, Y - cy)
        r.z = np.where(q < s, 38 + 3 * np.sqrt(np.clip(1 - (q / s) ** 2, 0, 1)), r.z)
        r.paint(inside(q - s, 0.2), '#d5efea', 0.05, 0, 1)
        r.paint(inside(q - s * 0.72, 0.3), c, 0.05, 0, 1, emit=(c, 0.75))
        r.z = np.where(q < s * 0.3, 45, r.z)
    # Sample rack
    rk = rbox(X, Y, 58 * k, -7, 13, 5.6, 0.8)
    r.z = np.where(rk < 0, 37, r.z)
    r.paint(inside(rk, 0.25), '#394146', 0.5, 0.3)
    for i in range(6):
        for j in range(2):
            q = np.hypot(X - (58 * k - 10 + i * 4), Y + 9.4 - j * 4.8) - 1.4
            c = ['#c3262a', '#38e08a', '#c3262a', '#f0a52a', '#c3262a', '#4fd0f0'][(i + j * 2) % 6]
            r.z = np.where(q < 0, 41, r.z)
            r.paint(inside(q, 0.2), c, 0.1, 0, 1, emit=(c, 0.35))
    tray = rbox(X, Y, 82 * k, 6, 9.5, 7, 1.5)
    r.z = np.where(tray < 0, 33 - 1.2 * (tray < -1.2), r.z)
    r.paint(inside(tray, 0.25), '#9aa5a9', 0.22, 0.85)
    for i in range(3):
        s = seg(X, Y, 78 * k + i * 3.4, 2, 77 * k + i * 3.8, 10) - 0.6
        r.z = np.where(s < 0, 33.4, r.z)
        r.paint(inside(s, 0.15), '#d9dee0', 0.15, 0.9)
    # Somebody was dragged off it.
    bl = smooth(r.n(seed + 9, 3, 22, 1.2) + 1.6 - np.hypot((X - 36 * k) / (30 * k), (Y - 9) / 9) * 1.6, 0.7, 1.3) * (r.z < 34)
    r.paint(bl * 0.9, '#3d0705', 0.12, 0, 0.8)
    r.grunge(seed + 10, 0.3, '#24241f', 16)
    return [r]


def console(seed=1):
    """Laser control pedestal: sloped desk with a screen the game lights up."""
    r = Relief(46, 38, base=0)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, 20, 15.5, 3)
    r.mask = d < 0
    r.z = 26 - Y * 0.32 + 1.4 * bevel(d, 2)
    r.col[:] = lin('#3c464b')
    r.metal[:] = 0.5
    r.rough[:] = 0.36
    s = rbox(X, Y, 0, -3.6, 14.5, 7.2, 1)
    r.z -= inside(s, 0.3) * 1.2
    r.paint(inside(s, 0.25), '#0a0d0f', 0.08, 0, 1)
    for i in range(5):
        k = rbox(X, Y, -11 + i * 5.5, 8, 1.9, 1.5, 0.4)
        r.z += inside(k, 0.2) * 1.2
        r.paint(inside(k, 0.2), ['#c3262a', '#6d777c', '#6d777c', '#d6a322', '#6d777c'][i], 0.3)
    hazard(r, inside(rbox(X, Y, 0, 12.8, 18, 1.3, 0.4), 0.25), 5, seed)
    r.scratches(seed + 1, 8, 6)
    r.grunge(seed + 2, 0.35, '#1f211e', 9)
    return [r]


def drainage(seed=1, S=54):
    """Square floor drain, baked into the floor."""
    r = Relief(S + 6, S + 6, base=-10)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, S / 2, S / 2, 1.5)
    r.mask = d < 0
    hole = d < -5
    r.z = np.where(hole, -9, 1.2 + 0.8 * bevel(np.abs(d + 2.5) - 2.5, 0.8))
    r.col[:] = lin('#59656a')
    r.metal[:] = 0.7
    r.rough[:] = 0.42
    r.paint(hole * 1.0, '#030404', 0.9, 0)
    g = hole & ((np.abs(((X + 100) % 6.2) - 3.1) < 1.15) | (np.abs(Y) < 1.6))
    r.z = np.where(g, 0.6, r.z)
    r.paint(g * 1.0, '#4c575c', 0.4, 0.8)
    r.rust(seed, 0.4, 7, area=(~hole) | g)
    r.grunge(seed + 1, 0.45, '#1f1d19', 10)
    return [r]


def panel_top(L=400, T=44, seed=1, col='#4c565b', glow='#58d8e8', strip=True, haz=False):
    """Tileable top of a steel wall: bolted panels, a cable tray, a light strip along both lips."""
    r = Relief(L, T, base=0)
    U, V = r.X, r.Y
    pl = 80.0
    u = (U + L / 2) % pl
    i = np.floor((U + L / 2) / pl)
    j = np.minimum(u, pl - u)
    a = np.abs(V)
    r.mask = a < T / 2 - 0.8
    r.z = 8 + 1.4 * np.clip(j / 1.0, 0, 1) + 1.2 * np.clip((T / 2 - 0.8 - a) / 1.6, 0, 1) - 2.6 * (np.abs(V + 3) < 7.5)
    h = np.sin(i * 45.3 + seed * 7.7) * 43758.5
    h = h - np.floor(h)
    r.col[:] = lin(col)
    r.col *= (0.88 + 0.24 * h)[..., None] * (1 + 0.05 * _tile_x(r, seed, 5, 60, 1.3))[..., None]
    r.metal[:] = 0.55
    r.rough[:] = 0.42
    r.paint((1 - np.clip(j / 0.9, 0, 1)) * 0.9, '#14181a', 0.8)
    for k, (y, rad, c) in enumerate(((-7.4, 2.2, '#22282b'), (-3, 1.7, '#7a2a1c'), (0.8, 1.9, '#2b3236'))):
        p = np.abs(V - y - 0.5 * np.sin((U + L / 2) * 2 * math.pi / L * (3 + k))) - rad
        r.z = np.where(p < 0, 6.2 + dome(p, rad), r.z)
        r.paint(inside(p, 0.25), c, 0.45, 0.1)
    cl = (np.abs(u - pl / 2) < 1.6) & (np.abs(V + 3) < 8)
    r.z = np.where(cl, 9.6, r.z)
    r.paint(cl * 1.0, '#5f6a6f', 0.4, 0.7)
    for y in (-T / 2 + 4.2, T / 2 - 4.2):
        for x in (6, 28, 52, 74):
            o = np.hypot(u - x, V - y) - 1.1
            r.z += inside(o, 0.2) * 0.9
            r.paint(inside(o, 0.2), '#8a959a', 0.3, 0.8)
    if haz:
        st = ((U + L / 2 + V) / 10) % 2 < 1
        m = inside(np.abs(V - 13.5) - 2.6, 0.3) * smooth(_tile_x(r, seed + 3, 1.2, 12, 1), -1.1, 0)
        r.paint(m * st, '#b88d18', 0.5)
        r.paint(m * ~st, '#17171a', 0.55)
    if strip:
        m = inside(np.abs(V - 13.5) - 1.1, 0.2) * ((u > 6) & (u < pl - 6)) * (h > 0.18)
        r.paint(m, glow, 0.2, 0, 1, emit=(glow, 1.7))
    rust = smooth(_tile_x(r, seed + 4, 3, 26, 1.2) + 0.5 * _tile_x(r, seed + 5, 0.8, 5, 0.6), 1.0 if not haz else 0.6, 1.9) * (r.emit.sum(-1) == 0)
    r.paint(rust * 0.8, '#5a2f17', 0.9, 0.1)
    r.paint(smooth(_tile_x(r, seed + 6, 8, 80, 1.4), 0.4, 2.0) * 0.5 * (r.emit.sum(-1) == 0), '#1c1c1a', 0.9)
    return [r]


def snow_top(L=400, T=44, seed=1):
    """Tileable top of a timber palisade under snow."""
    r = Relief(L, T, base=0)
    U, V = r.X, r.Y
    n = 20
    w = L / n
    u = (U + L / 2) % w - w / 2
    i = np.floor((U + L / 2) / w)
    h = np.sin(i * 45.3 + seed * 7.7) * 43758.5
    h = h - np.floor(h)
    q = np.hypot(u / (w / 2 - 0.4), V / (T / 2 - 1.5 - 2 * h)) ** 1.0
    sq = np.maximum(np.abs(u) / (w / 2 - 0.4), np.abs(V) / (T / 2 - 1.5 - 2 * h))
    e = 0.5 * q + 0.5 * sq
    r.mask = e < 0.99
    r.z = 5 + 3 * h + 2 * np.sqrt(np.clip(1 - e ** 3, 0, 1)) + 0.4 * np.sin(np.hypot(u, V * 0.4) * 2.6)
    r.col[:] = lin('#4d3a28')
    r.col *= (0.7 + 0.5 * h)[..., None] * (1 + 0.12 * np.sin(np.hypot(u, V * 0.4) * 2.6 + h * 9))[..., None]
    r.rough[:] = 0.9
    wob = _tile_x(r, seed + 1, 12, 70, 1.6)
    s = smooth(wob * 3.2 + 15.0 - np.abs(V + 1.5), -0.8, 1.6)
    z = 14 + 2.2 * _tile_x(r, seed + 3, 12, 80, 1.6) - (np.abs(V + 1.5) / 15) ** 2 * 5
    r.z = r.z * (1 - s) + np.maximum(z, r.z * 0.4 + z * 0.6) * s
    r.mask |= s > 0.4
    r.paint(s, lin('#aebdcd') * (1 + 0.02 * _tile_x(r, seed + 5, 0.6, 4, 0.5))[..., None], 0.7)
    return [r]


def snowed(layers, seed, amount, depth):
    snow_on(layers[0], seed, amount, depth, 18)
    return layers


def register(reg):
    # Gas station
    reg('pump', lambda: pump(1))
    reg('island', lambda: island())
    reg('dumpster', lambda: dumpster(2))
    reg('shelf_a', lambda: shelf(1))
    reg('shelf_b', lambda: shelf(6))
    # Subway
    reg('pillar', lambda: pillar(1))
    reg('wagon', lambda: wagon(1))
    reg('metro', lambda: wagon(9, 268, 96, False, '#b9c0c6', '#2457b0', 0.22))
    reg('track', lambda: track())
    reg('barrier_s', lambda: barrier(48, 128, 9))
    reg('fluo', lambda: fluo(1))
    # Graveyard
    reg('crypt', lambda: crypt(1))
    reg('crypt_b', lambda: crypt(5))
    reg('angel', lambda: angel(1))
    for k in range(3):
        reg('grave_%d' % k, lambda k=k: headstone(k + 1, k))
    reg('mound', lambda: mound(1))
    reg('mound_f', lambda: mound(4, True))
    reg('pit', lambda: pit(1))
    reg('tree', lambda: tree(3))
    reg('lantern', lambda: lantern(1))
    reg('candles', lambda: candles(1))
    reg('stone_h', lambda: wall_top(400, 44, 3, '#4c504b', '#666b64'))
    reg('stone_v', lambda: turn(wall_top(400, 44, 8, '#4c504b', '#666b64')))
    # Refinery
    reg('tank', lambda: tank(1))
    reg('pipes_h', lambda: pipes(242, 30, 1))
    reg('pipes_v', lambda: turn(pipes(222, 30, 4)))
    reg('cabinet', lambda: cabinet(1))
    reg('vent', lambda: vent(1))
    reg('channel', lambda: channel(340, 104, 1))
    reg('steel_h', lambda: panel_top(400, 44, 2, '#4a4f4d', strip=False, haz=True))
    reg('steel_v', lambda: turn(panel_top(400, 44, 6, '#4a4f4d', strip=False, haz=True)))
    # Frozen outpost
    reg('hut', lambda: hut(1))
    reg('snowbank_h', lambda: snowbank(204, 58, 1))
    reg('snowbank_v', lambda: snowbank(58, 204, 4))
    reg('crate_snow', lambda: snowed(crate(62, 46, 5), 7, 0.62, 3.2))
    reg('drum_snow', lambda: fueltank(3, snow=0.3))
    reg('pine', lambda: pine(1))
    reg('pine_b', lambda: pine(4, 54))
    reg('snow_h', lambda: snow_top(400, 44, 1))
    reg('snow_v', lambda: turn(snow_top(400, 44, 5)))
    # Hive lab
    reg('glass_h', lambda: glass(184, 1))
    reg('glass_v', lambda: turn(glass(114, 4)))
    reg('tube_a', lambda: specimen(1))
    reg('tube_b', lambda: specimen(2, True))
    reg('bench_h', lambda: lab_bench(204, 44, 1))
    reg('bench_v', lambda: turn(lab_bench(164, 44, 5)))
    reg('bench_s', lambda: turn(lab_bench(134, 44, 9)))
    reg('console', lambda: console(1))
    reg('drainage', lambda: drainage(1))
    reg('panel_h', lambda: panel_top(400, 44, 1))
    reg('panel_v', lambda: turn(panel_top(400, 44, 5)))
    # Subway walls
    reg('tiled_h', lambda: wall_top(400, 44, 11, '#7d8a83', '#5c635f'))
    reg('tiled_v', lambda: turn(wall_top(400, 44, 13, '#7d8a83', '#5c635f')))
