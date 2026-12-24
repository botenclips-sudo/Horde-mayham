"""Shot-up shell: bullet craters with splintered plates, wet flesh inside and ichor running out.

Usage: python wounds.py <out.webp>

One sheet, 8 pictures side by side in three rows. First row: what happens to the shell (cracks, tilted
splinters, the pale broken edge, the dark hole), works on any color. Second row: the wet part in grey,
the game (src/wounds.ts) dyes it in the color that enemy bleeds. Third row: its shine, which stays white.
"""
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
from scipy.spatial import cKDTree

OUT = sys.argv[1]
CELL = 128
K = 5  # drawn this much larger, then shrunk
N = CELL * K
LIGHT = np.array([-0.5, -0.55, 0.67])
LIGHT /= np.linalg.norm(LIGHT)

yy, xx = np.mgrid[0:N, 0:N]
X, Y = (xx + 0.5) / N * 2 - 1, (yy + 0.5) / N * 2 - 1  # -1..1 across the picture


def step(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(rng, cells, octaves=4):
    """Cloudy noise around 0, about -1..1."""
    out = np.zeros((N, N))
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        n = cells * 2 ** o
        g = rng.standard_normal((n + 3, n + 3))
        out += amp * zoom(g, (N / n) , order=3)[:N, :N][:N, :N]
        tot += amp
        amp *= 0.5
    return out / tot


def lit(h, rough=1.0):
    """How much light a height field catches: 1 = flat ground, more = facing the light. And its shine."""
    gy, gx = np.gradient(h * rough, 2 / N)
    n = np.stack([-gx, -gy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    d = np.clip(n @ LIGHT, 0, None) / LIGHT[2]
    half = LIGHT + np.array([0, 0, 1])
    half /= np.linalg.norm(half)
    return d, np.clip(n @ half, 0, 1)


def capsule(ax, ay, bx, by, ra, rb):
    """Signed distance to a drop shape from a to b, thick ra to rb."""
    dx, dy = bx - ax, by - ay
    t = np.clip(((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1)
    return np.hypot(X - ax - t * dx, Y - ay - t * dy) - (ra + (rb - ra) * t)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def crater(seed, holes, reach, runs):
    """holes = [(x, y, r)], reach = how far the cracks go, runs = how many streams of ichor."""
    rng = np.random.default_rng(seed)
    wob = noise(rng, 4, 3)
    # How deep inside the wound: below 0 inside a hole.
    d = np.full((N, N), 9.0)
    for hx, hy, hr in holes:
        ang = np.arctan2(Y - hy, X - hx)
        jag = sum(rng.uniform(0.04, 0.11) * np.cos(ang * k + rng.uniform(0, 6.3)) for k in (2, 3, 5, 7))
        d = smin(d, (np.hypot(X - hx, Y - hy) - hr * (1 + jag)), 0.06)
    # The shell breaks into plates: small near the hole, large farther out.
    pts = []
    for hx, hy, hr in holes:
        for rad, n in ((hr * 1.12, 9), (hr * 1.6, 9), (hr * 2.35, 9), (hr * 3.4, 10)):
            a0 = rng.uniform(0, 6.3)
            for i in range(n):
                a = a0 + (i + rng.uniform(-0.3, 0.3)) * 2 * np.pi / n
                q = rad * rng.uniform(0.88, 1.12)
                pts.append((hx + np.cos(a) * q, hy + np.sin(a) * q))
    pts = np.array(pts)
    P = np.stack([X + wob * 0.02, Y + np.roll(wob, 71, 0) * 0.02], -1).reshape(-1, 2)
    dist, idx = cKDTree(pts).query(P, k=2)
    gap = (dist[:, 1] - dist[:, 0]).reshape(N, N)
    cell = idx[:, 0].reshape(N, N)
    # A splinter whose middle lies in the hole is gone altogether: the hole gets corners.
    cd = np.array([min(np.hypot(px - hx, py - hy) - hr * 1.18 for hx, hy, hr in holes) for px, py in pts])
    gone = (cd < 0)[cell]
    inner = np.where(gone, np.minimum(d, 0.03) - 0.03, d)
    hole = gaussian_filter((inner < 0).astype(float), K * 0.5)
    hole = step(0.35, 0.65, hole)
    # Cracks get thinner and stop.
    far = np.clip(d / reach, 0, 1)
    width = 0.045 * (1 - far) ** 1.3
    lucky = rng.random(len(pts))
    keep = np.where(lucky[idx[:, 0]] + lucky[idx[:, 1]] > 0.75 + 0.75 * far.reshape(-1), 1, 0).reshape(N, N)
    keep = gaussian_filter(keep.astype(float), K * 1.2)
    crack = (1 - step(0, 1, gap / np.maximum(width, 1e-4))) * (far < 1) * step(0.3, 0.7, keep)
    # Splinters lean and stick up.
    lean = rng.normal(0, 1, (len(pts), 3)) * [0.55, 0.55, 0.03]
    near = step(1.0, 0.1, far)
    rel = P.reshape(N, N, 2) - pts[cell]
    h = (lean[cell, 0] * rel[..., 0] + lean[cell, 1] * rel[..., 1] + lean[cell, 2]) * near
    h += 0.05 * step(0.09, 0.0, inner) * (1 - hole)  # shell bent up around the hole
    h -= crack * 0.05
    h = gaussian_filter(h, K * 0.45)
    light, shine = lit(h)
    # The broken edge shows how thick the shell is: pale where it faces the light, dark opposite.
    depth = -np.where(inner < 0, inner, 0)
    wall = step(0.055, 0.02, depth) * hole
    ey, ex = np.gradient(gaussian_filter(inner, K * 1.2))
    el = np.hypot(ex, ey) + 1e-9
    # Down in the hole the ground falls away from the edge: its wall faces inward.
    face = -(ex / el * LIGHT[0] + ey / el * LIGHT[1])

    a_dark = np.clip(crack * 0.95 + np.clip(1 - light, 0, 1) * 0.95 * near, 0, 1)
    a_lite = np.clip((light - 1.03) * 1.0, 0, 0.8) * near + step(0.93, 1.0, shine) * 0.35 * near * (light > 1.05)
    # Crisp bright lip right at the edge of the hole and along the cracks, on the lit side.
    lip = step(0.03, 0.0, np.abs(inner - 0.006)) * (1 - hole) * np.clip(-face * 1.1, 0, 1)
    a_lite = np.clip(a_lite * (1 - crack) + lip * 0.8, 0, 0.92)
    grime = step(0.5, 0.0, d / reach) * 0.35 * (1 - hole)

    # Shell row, colors premultiplied: grime, dark, light, then the hole on top.
    rgb = np.zeros((N, N, 3))
    al = np.zeros((N, N))

    def over(color, a):
        nonlocal rgb, al
        a = np.clip(a, 0, 1)
        rgb = np.asarray(color) * a[..., None] + rgb * (1 - a[..., None])
        al = a + al * (1 - a)

    over([0.05, 0.025, 0.04], grime)
    over([0.03, 0.015, 0.03], a_dark)
    over([1.0, 0.95, 0.86], a_lite)
    pit = np.array([0.045, 0.02, 0.035]) * np.ones((N, N, 3))
    horn = np.array([0.80, 0.70, 0.56]) * np.clip(0.25 + 1.15 * face, 0.06, 1.25)[..., None]
    inside = pit * (1 - wall[..., None]) + horn * wall[..., None]
    over_a = hole
    rgb = inside * over_a[..., None] + rgb * (1 - over_a[..., None])
    al = over_a + al * (1 - over_a)
    # The shell throws its shadow into the hole from the side the light comes from.
    shell = np.dstack([rgb, al])

    # Wet row: lumpy flesh at the bottom of the hole, then ichor pooling and running out of it.
    lumps = noise(rng, 9, 3)
    fh = 0.05 * lumps - depth * 0.5
    fl, fs = lit(gaussian_filter(fh, K * 0.6), 1.5)
    flesh_a = step(0.016, 0.06, depth) * hole
    soft = np.roll(gaussian_filter(hole, K * 3), (int(N * 0.045), int(N * 0.045)), (0, 1))
    shade = 1 - step(0.95, 0.25, soft) * hole
    flesh = np.clip((0.06 + 0.40 * fl) * (0.35 + 0.65 * step(0.4, 1.0, shade)), 0, 1)
    flesh_s = step(0.965, 0.995, fs) * step(0.5, 1.0, shade)

    # The hole has filled up to a wavy line, and spills over where the shell is broken lowest.
    level = 0.018 + 0.014 * noise(rng, 5, 2)
    pool = np.where(hole > 0.5, level - depth, 9.0)
    pool = np.minimum(pool, 0.5)
    for i in range(runs):
        hx, hy, hr = holes[i % len(holes)]
        a = rng.uniform(0, 6.3)
        x, y, r = hx + np.cos(a) * hr * 0.72, hy + np.sin(a) * hr * 0.72, hr * rng.uniform(0.2, 0.28)
        long = rng.integers(4, 7)
        for k in range(long):
            a += rng.uniform(-0.6, 0.6)
            q = hr * rng.uniform(0.2, 0.32)
            nx, ny = x + np.cos(a) * q, y + np.sin(a) * q
            r2 = max(0.016, r * rng.uniform(0.55, 0.92)) if k < long - 1 else r * 1.5
            pool = smin(pool, capsule(x, y, nx, ny, r, r2), 0.03)
            x, y, r = nx, ny, r2
        for _ in range(3):  # drops that went their own way
            b = a + rng.uniform(-0.9, 0.9)
            q = rng.uniform(1.6, 5) * r + 0.03
            pool = np.minimum(pool, np.hypot(X - x - np.cos(b) * q, Y - y - np.sin(b) * q) - rng.uniform(0.010, 0.026))
    pool = gaussian_filter(pool, K * 0.5) + wob * 0.010
    wet = step(0.008, -0.008, pool)
    # A flat liquid with a rounded rim, not a ball: rises within a few pixels, then only ripples.
    ph = 0.026 * np.sqrt(np.clip(-pool / 0.03, 0, 1)) + 0.016 * noise(rng, 8, 3)
    pl, ps = lit(gaussian_filter(ph, K * 0.6), 1.6)
    # Deep means dark: the shell throws a shadow on it, and the middle is lighter than the far edge.
    deep = step(0.0, 0.10, depth) * hole
    tone = (0.30 + 0.70 * step(0.15, 1.0, shade)) * (1 - 0.35 * deep * step(0.3, -0.5, X * 0.5 + Y * 0.6))
    clot = step(0.35, 0.9, noise(rng, 10, 2)) * deep * 0.55
    liquid = np.clip(0.02 + 0.66 * pl - 0.22 * step(-0.02, 0.0, pool), 0, 1) * tone * (1 - clot)
    liquid_s = step(0.984, 0.998, ps) * step(-0.004, -0.02, pool) * step(0.3, 0.9, tone)
    grey = flesh * (1 - wet) + liquid * wet
    spec = flesh_s * 0.6 * flesh_a * (1 - wet) + liquid_s * wet
    wa = np.clip(np.maximum(flesh_a, wet), 0, 1)
    # Stays inside the picture.
    fade = step(1.0, 0.9, np.hypot(X, Y))[..., None]
    g = np.clip(grey * 1.15, 0, 1) * wa
    hi = np.clip(spec, 0, 1) * wa
    return shell * fade, np.dstack([g, g, g, wa]) * fade, np.dstack([hi, hi, hi, hi]) * fade


def shrink(pm):
    s = pm.reshape(CELL, K, CELL, K, 4).mean((1, 3))
    a = s[..., 3:4]
    rgb = np.where(a > 1e-3, s[..., :3] / np.maximum(a, 1e-3), 0)
    return (np.clip(np.dstack([rgb, a]), 0, 1) * 255 + 0.5).astype(np.uint8)


JOBS = [
    (3, [(0, 0, 0.23)], 0.6, 1),
    (11, [(0.02, 0, 0.27)], 0.62, 2),
    (23, [(-0.05, 0.03, 0.2), (0.24, -0.14, 0.11)], 0.55, 1),
    (31, [(0, 0, 0.3)], 0.6, 3),
    (47, [(-0.2, 0.08, 0.24), (0.2, -0.1, 0.2)], 0.55, 3),
    (59, [(-0.02, -0.2, 0.17), (0.18, 0.12, 0.2), (-0.26, 0.2, 0.14)], 0.5, 3),
    (71, [(-0.36, 0.16, 0.11), (-0.13, 0.06, 0.16), (0.12, -0.06, 0.16), (0.36, -0.18, 0.1)], 0.42, 2),
    (83, [(-0.3, -0.2, 0.13), (0.0, 0.0, 0.2), (0.3, 0.2, 0.13)], 0.48, 3),
]
sheet = Image.new('RGBA', (CELL * len(JOBS), CELL * 3))
for i, job in enumerate(JOBS):
    for row, pic in enumerate(crater(*job)):
        sheet.paste(Image.fromarray(shrink(pic)), (i * CELL, row * CELL))
sheet.save(OUT, 'WEBP', quality=86, method=6, alpha_quality=85)
print(sheet.size, OUT)
