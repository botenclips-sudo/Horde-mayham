"""Light and marks that no model makes: lightning, a black hole, beams, shock waves, cracks, webs.
Usage: python paint.py <out dir> [name...]

White pictures get their color in the game (`light` in src/fx.ts): how bright a spot is says how much of it
shows, and the brightest spots stay white whatever the color. The beam and the crack repeat along x.
"""
import math
import os
import random
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

SS = 2  # painted this much larger, then shrunk
tau = math.tau


def noise(h, w, cell, seed, octaves=4, wrap_x=False, wrap_y=False, rough=0.55):
    """Soft noise from 0 to 1 with details down to `cell` / 2 ** octaves pixels."""
    rng = np.random.default_rng(seed)
    out, amp, total = np.zeros((h, w), np.float32), 1.0, 0.0
    for o in range(octaves):
        c = cell / 2 ** o
        gh, gw = max(2, round(h / c)), max(2, round(w / c))
        g = rng.random((gh, gw)).astype(np.float32)
        y, x = np.arange(h) * gh / h, np.arange(w) * gw / w
        # Wraps around where it has to meet itself, mirrors elsewhere.
        yy, xx = np.meshgrid(y, x, indexing='ij')
        out += amp * map_coordinates(np.pad(g, 2, mode='wrap'), [yy + 2, xx + 2], order=3)
        total += amp
        amp *= rough
    out /= total
    return np.clip((out - 0.5) * 1.6 + 0.5, 0, 1)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def far(h, w, pts):
    """How far every pixel is from a line through `pts`, and the width factor (third value) at the nearest spot."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    best = np.full((h, w), 1e9, np.float32)
    wide = np.zeros((h, w), np.float32)
    for (x0, y0, w0), (x1, y1, w1) in zip(pts, pts[1:]):
        dx, dy = x1 - x0, y1 - y0
        t = np.clip(((xx - x0) * dx + (yy - y0) * dy) / (dx * dx + dy * dy + 1e-6), 0, 1)
        # Compared by distance over width, so a thick stem wins against its own thin twig.
        d = np.hypot(xx - x0 - t * dx, yy - y0 - t * dy)
        k = d < best
        best = np.where(k, d, best)
        wide = np.where(k, w0 + (w1 - w0) * t, wide)
    return best, wide


def jag(rng, x0, y0, x1, y1, sway, depth, rough=0.95):
    """A lightning path: halve every piece and push its middle aside, short pieces `rough` times as hard as long ones."""
    pts = [(x0, y0), (x1, y1)]
    for d in range(depth):
        new = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            k = rng.uniform(-1, 1) * sway * L * (rough ** d)
            nx, ny = -(b[1] - a[1]) / (L + 1e-6), (b[0] - a[0]) / (L + 1e-6)
            u = rng.uniform(0.40, 0.60)
            new += [(a[0] + (b[0] - a[0]) * u + nx * k, a[1] + (b[1] - a[1]) * u + ny * k), b]
        pts = new
    return pts


def glow(d, w, core, halo, reach):
    """A hot thread: solid in the middle, a tight glow, a faint wide one."""
    r = np.maximum(d - core * w, 0)
    return np.clip(np.exp(-(r / (0.9 * SS)) ** 1.5) * np.minimum(1, w * 1.6) + halo * w * np.exp(-r / (reach * 0.28)) + halo * 0.45 * w * np.exp(-r / reach), 0, 1)


# ------------------------------------------------------------------ lightning

def arc(seed, W=256, H=64):
    """A stretch of lightning from the left edge to the right one, with twigs."""
    rng = random.Random(seed)
    w, h = W * SS, H * SS
    main = jag(rng, 0, h / 2, w, h / 2, 0.085, 6, 1.28)
    top = max(abs(y - h / 2) for _, y in main) / (h * 0.27)
    main = [(x, h / 2 + (y - h / 2) / max(1, top)) for x, y in main]
    d, k = far(h, w, [(x, y, 1.0) for x, y in main])
    v = glow(d, k, 0.75 * SS, 0.34, 9 * SS)
    # A second, thinner thread that leaves and rejoins the first.
    i, j = sorted(rng.sample(range(6, len(main) - 6), 2))
    if j - i > 10:
        side = jag(rng, *main[i], *main[j], 0.24, 5)
        d, k = far(h, w, [(x, y, 0.42) for x, y in side])
        v = np.maximum(v, glow(d, k, 0.35 * SS, 0.30, 5 * SS) * 0.9)
    for _ in range(rng.randint(3, 5)):
        i = rng.randrange(5, len(main) - 12)
        a = rng.choice((-1, 1)) * rng.uniform(0.45, 1.05)
        L = rng.uniform(22, 52) * SS
        x, y = main[i]
        twig = jag(rng, x, y, x + math.cos(a) * L, y + math.sin(a) * L * 0.8, 0.22, 4)
        n = len(twig) - 1
        d, k = far(h, w, [(p[0], p[1], 0.62 * (1 - q / n) ** 0.7 + 0.03) for q, p in enumerate(twig)])
        v = np.maximum(v, glow(d, k, 0.5 * SS, 0.30, 6 * SS))
    # Nothing may touch the long sides.
    yy = np.abs(np.arange(h) - h / 2 + 0.5) / (h / 2)
    return v * (1 - smooth(0.78, 1.0, yy))[:, None]


def zap(seed, W=112):
    """Where lightning strikes: threads running out in all directions."""
    rng = random.Random(seed)
    w = W * SS
    c = w / 2
    yy, xx = np.mgrid[0:w, 0:w].astype(np.float32)
    r = np.hypot(xx - c, yy - c)
    v = np.exp(-(r / (0.10 * w)) ** 1.6) + 0.35 * np.exp(-r / (0.13 * w))
    n = rng.randint(7, 9)
    for i in range(n):
        a = (i + rng.uniform(-0.3, 0.3)) / n * tau
        L = c * rng.uniform(0.52, 0.93)
        line = jag(rng, c, c, c + math.cos(a) * L, c + math.sin(a) * L, 0.20, 5)
        m = len(line) - 1
        d, k = far(w, w, [(p[0], p[1], (1 - q / m) ** 0.8 * 0.9 + 0.02) for q, p in enumerate(line)])
        v = np.maximum(v, glow(d, k, 0.55 * SS, 0.32, 5 * SS))
    return np.clip(v, 0, 1) * (1 - smooth(0.90, 1.0, r / c))


# ------------------------------------------------------------------ the black hole

def swirl(W=320, seed=5):
    """Matter on its way in: spiral arms of hot gas, brightest at the inner edge."""
    w = W * SS
    c = w / 2
    yy, xx = np.mgrid[0:w, 0:w].astype(np.float32)
    x, y = (xx - c + 0.5) / c, (yy - c + 0.5) / c
    r = np.hypot(x, y) + 1e-5
    a = np.arctan2(y, x)
    # Noise laid out along log spirals: one step in means a step around.
    turn = 2.6
    u = (a + turn * np.log(r)) / tau % 1
    n = 1024
    N = noise(n, n, 150, seed, 6, True, True, 0.62)
    F = noise(n, n, 34, seed + 1, 4, True, True, 0.6)
    v = np.clip((np.log(r) + 3.2) / 3.2, 0, 0.999)
    streak = map_coordinates(gaussian_filter(N, (0, 0)), [v * n * 0.5, u * n], order=1, mode='wrap')
    fine = map_coordinates(F, [v * n * 0.6, u * n], order=1, mode='wrap')
    arms = 0.5 + 0.5 * np.cos(3 * (a + turn * np.log(r)) + 2.4 * (streak - 0.5))
    g = 0.24 + 0.76 * smooth(0.25, 0.95, arms * 0.62 + streak * 0.55)
    g *= 0.45 + 0.95 * fine
    fall = np.exp(-((r - 0.21) / 0.27) ** 2) * (r > 0.21) + smooth(0.10, 0.21, r) * (r <= 0.21)
    tail = 0.38 * (1 - smooth(0.35, 0.97, r)) * smooth(0.18, 0.34, r)
    z = g * (fall * 1.1 + tail)
    z += np.exp(-((r - 0.175) / 0.020) ** 2) * 0.55  # the ring of light around the hole
    return np.clip(z, 0, 1) * smooth(0.11, 0.165, r)


# ------------------------------------------------------------------ waves and beams

def shock(W=384, seed=7):
    """A shock wave: a sharp front with torn dust behind it."""
    w = W * SS
    c = w / 2
    yy, xx = np.mgrid[0:w, 0:w].astype(np.float32)
    x, y = (xx - c + 0.5) / c, (yy - c + 0.5) / c
    r = np.hypot(x, y)
    u = (np.arctan2(y, x) / tau) % 1
    n = 1024
    N = noise(n, n, 60, seed, 5, True, True, 0.6)
    wob = map_coordinates(noise(8, n, 90, seed + 2, 4, True), [np.full_like(u, 3), u * n], order=1, mode='wrap')
    front = 0.945 + 0.022 * (wob - 0.5)
    rays = map_coordinates(N, [r * 220, u * n * 4 % n], order=1, mode='wrap')
    line = np.exp(-(np.abs(r - front) / 0.0065) ** 1.4) + 0.40 * np.exp(-(np.abs(r - front) / 0.022) ** 1.4)
    dust = (r < front) * np.exp(-(front - r) / 0.115) * (0.10 + 0.95 * smooth(0.38, 0.86, rays))
    return np.clip(line * (0.62 + 0.5 * wob) + dust * 0.75, 0, 1) * (1 - smooth(0.985, 1.0, r))


def rime(W=384, seed=11):
    """The cold air behind the frost wave: streaks of rime pointing outward."""
    w = W * SS
    c = w / 2
    yy, xx = np.mgrid[0:w, 0:w].astype(np.float32)
    x, y = (xx - c + 0.5) / c, (yy - c + 0.5) / c
    r = np.hypot(x, y)
    u = (np.arctan2(y, x) / tau) % 1
    n = 1024
    A = noise(n, n, 40, seed, 5, True, True, 0.62)
    B = noise(n, n, 120, seed + 1, 5, True, True, 0.6)
    ray = map_coordinates(A, [r * 90, u * n * 5 % n], order=1, mode='wrap')
    cloud = map_coordinates(B, [r * 500, u * n], order=1, mode='wrap')
    back = np.clip((0.93 - r) / 0.40, 0, 1)
    fall = (r < 0.93) * (1 - back) ** 1.7
    v = fall * (0.18 + 0.85 * smooth(0.40, 0.80, ray)) * (0.35 + 0.9 * cloud)
    v += np.exp(-(np.abs(r - 0.925) / 0.018) ** 1.5) * (0.35 + 0.5 * cloud)
    return np.clip(v, 0, 1) * (1 - smooth(0.96, 1.0, r))


def beam(W=256, H=80, seed=3):
    """A stretch of a laser. Repeats along x."""
    w, h = W * SS, H * SS
    yy = (np.arange(h) - h / 2 + 0.5)[:, None] / (h / 2)
    n1 = noise(h, w, 60 * SS, seed, 5, True, False, 0.6)
    n2 = noise(4, w, 44 * SS, seed + 1, 5, True, False, 0.55)[1:2]
    n3 = noise(4, w, 26 * SS, seed + 2, 4, True, False, 0.55)[1:2]
    mid = (n2 - 0.5) * 0.10
    d = np.abs(yy - mid)
    core = np.exp(-(d / (0.055 + 0.030 * n3)) ** 2.4)
    sheath = 0.55 * np.exp(-(np.abs(yy) / 0.26) ** 1.7) * (0.55 + 0.75 * n1)
    halo = 0.24 * np.exp(-np.abs(yy) / 0.30)
    # Two loose threads winding around it.
    x = np.arange(w)[None, :] / w * tau
    v = core + sheath + halo
    for k, p, amp in ((2, 0.4, 0.23), (3, 2.1, 0.17)):
        y0 = np.sin(k * x + p) * amp + (n3 - 0.5) * 0.24
        v += 0.62 * np.exp(-(np.abs(yy - y0) / 0.022) ** 1.6) * (0.45 + 0.55 * np.sin(k * x + p + 1.2))
    return np.clip(v, 0, 1) * (1 - smooth(0.80, 1.0, np.abs(yy)))


def crack(W=448, H=112, seed=9):
    """The floor splitting open, lit from below. Color picture, repeats along x."""
    w, h = W * SS, H * SS
    u = h / 64  # one part in 64 of the height
    rng = random.Random(seed)
    # A path that ends at the height it starts, so the picture can follow itself.
    main = jag(rng, 0, h / 2, w, h / 2, 0.10, 6, 1.08)
    gap = np.full((h, w), 1e9, np.float32)

    def cut(pts):
        nonlocal gap
        for off in (-w, 0, w):
            d, q = far(h, w, [(x + off, y, s) for x, y, s in pts])
            gap = np.minimum(gap, d - q)
    cut([(x, y, (3.4 + 2.4 * math.sin(i * 1.7) * math.sin(i * 0.6)) * u) for i, (x, y) in enumerate(main)])
    for _ in range(12):
        i = rng.randrange(2, len(main) - 2)
        a = rng.choice((-1, 1)) * rng.uniform(0.5, 1.3)
        L = rng.uniform(12, 25) * u
        x, y = main[i]
        t = jag(rng, x, y, x + math.cos(a) * L * rng.choice((-1, 1)), y + math.sin(a) * L, 0.2, 4)
        cut([(px, py, 1.8 * u * (1 - q / (len(t) - 1)) ** 0.8) for q, (px, py) in enumerate(t)])
    lump = noise(h, w, 9 * u, seed + 1, 4, True)
    e = gap + (lump - 0.5) * 2.4 * u
    open_ = 1 - smooth(-0.5 * u, 0.4 * u, e)
    deep = smooth(0.2, 1.0, np.clip(-e / (4.5 * u), 0, 1))
    rim = np.exp(-np.clip(e, 0, None) / (1.4 * u)) * (1 - open_)
    air = np.exp(-np.clip(e, 0, None) / (8.0 * u)) * (1 - open_)
    hot = np.stack([open_, open_ * (0.10 + 0.72 * deep ** 1.4), open_ * (0.13 + 0.46 * deep ** 2)], -1)
    rgb = hot + rim[..., None] * np.array([0.62, 0.05, 0.08]) + air[..., None] * np.array([0.40, 0.012, 0.045])
    a = np.clip(open_ + rim * 0.9 + air * 0.62, 0, 1)
    edge = 1 - smooth(0.72, 1.0, np.abs((np.arange(h) - h / 2 + 0.5) / (h / 2)))[:, None]
    return np.dstack([np.clip(rgb / np.maximum(a, 1e-3)[..., None], 0, 1), a * edge])


# ------------------------------------------------------------------ web

def web(W=224, seed=6):
    """A torn web you are stuck in. Color picture."""
    rng = random.Random(seed)
    w = W * SS
    c = w / 2
    n = 11
    spokes = []
    a = 0.2
    for i in range(n):
        a += tau / n * rng.uniform(0.72, 1.28)
        spokes.append((a, c * rng.uniform(0.74, 0.97)))
    d = np.full((w, w), 1e9, np.float32)
    bead = np.zeros((w, w), np.float32)

    def draw(pts):
        nonlocal d
        q, k = far(w, w, pts)
        d = np.minimum(d, q - k)
    yy, xx = np.mgrid[0:w, 0:w].astype(np.float32)
    for a, L in spokes:
        side = rng.uniform(-0.05, 0.05)
        draw([(c + math.cos(a + side * u) * L * u, c + math.sin(a + side * u) * L * u, (1.5 - 0.7 * u) * SS) for u in np.linspace(0, 1, 7)])
        d = np.minimum(d, np.hypot(xx - c - math.cos(a + side) * L, yy - c - math.sin(a + side) * L) - 2.6 * SS)
    for ring in range(1, 8):
        for i in range(n):
            if rng.random() < 0.05 + 0.035 * ring:
                continue
            (a0, L0), (a1, L1) = spokes[i], spokes[(i + 1) % n]
            if a1 < a0:
                a1 += tau
            u0, u1 = (ring + rng.uniform(-0.16, 0.16)) / 7.6, (ring + rng.uniform(-0.16, 0.16)) / 7.6
            p0 = (math.cos(a0) * L0 * u0, math.sin(a0) * L0 * u0)
            p1 = (math.cos(a1) * L1 * u1, math.sin(a1) * L1 * u1)
            m = ((p0[0] + p1[0]) / 2 * 0.80, (p0[1] + p1[1]) / 2 * 0.80)  # sags toward the middle
            pts = []
            for t in np.linspace(0, 1, 8):
                x = (1 - t) ** 2 * p0[0] + 2 * t * (1 - t) * m[0] + t * t * p1[0]
                y = (1 - t) ** 2 * p0[1] + 2 * t * (1 - t) * m[1] + t * t * p1[1]
                pts.append((c + x, c + y, 0.55 * SS))
            draw(pts)
            if rng.random() < 0.5:
                q = pts[rng.randrange(2, 6)]
                d = np.minimum(d, np.hypot(xx - q[0], yy - q[1]) - rng.uniform(0.9, 1.7) * SS)
    for i in range(5):  # clots of silk near the middle
        a, r = rng.uniform(0, tau), rng.uniform(0.05, 0.42) * c
        d = np.minimum(d, np.hypot(xx - c - math.cos(a) * r, yy - c - math.sin(a) * r) - rng.uniform(1.6, 3.6) * SS)
    line = 1 - smooth(-0.45 * SS, 0.55 * SS, d)
    shade = gaussian_filter(np.roll(line, (3 * SS, 3 * SS), (0, 1)), 2.0 * SS)
    lit = np.clip(0.80 + 0.35 * (gaussian_filter(line, 0.8 * SS) - gaussian_filter(np.roll(line, (SS, SS), (0, 1)), 0.8 * SS)) * 3, 0.5, 1.0)
    a = np.clip(line * 0.96 + (1 - line) * shade * 0.9, 0, 1)
    k = (line * 0.96 / np.maximum(a, 1e-3))[..., None]
    rgb = k * lit[..., None] * np.array([0.93, 0.95, 1.0]) + (1 - k) * np.array([0.02, 0.02, 0.05])
    return np.dstack([rgb, a])


PAINT = {
    **{f'arc_{i}': (lambda i=i: arc(20 + i)) for i in range(8)},
    **{f'zap_{i}': (lambda i=i: zap(40 + i)) for i in range(3)},
    'swirl': swirl, 'shock': shock, 'rime': rime, 'beam': beam, 'crack': crack, 'web': web,
}

if __name__ == '__main__':
    out, only = sys.argv[1], sys.argv[2:]
    os.makedirs(out, exist_ok=True)
    for name, f in PAINT.items():
        if only and name not in only and name.split('_')[0] not in only:
            continue
        v = f()
        if v.ndim == 2:
            v = np.dstack([np.ones((*v.shape, 3)), v])
        h, w = v.shape[0] // SS, v.shape[1] // SS
        # Shrunk with the color weighed by how much it shows, or dark seams creep in.
        p = np.dstack([v[..., :3] * v[..., 3:], v[..., 3]]).astype(np.float32).reshape(h, SS, w, SS, 4).mean((1, 3))
        rgb = np.where(p[..., 3:] > 1e-4, p[..., :3] / np.maximum(p[..., 3:], 1e-4), 1)
        Image.fromarray((np.clip(np.dstack([rgb, p[..., 3]]), 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(f'{out}/{name}.png')
        print('painted', name, w, h)
