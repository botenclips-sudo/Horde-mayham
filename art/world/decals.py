"""Flat things on the floor, with alpha: cracks, puddles, oil, skid marks, leaves, glass, weeds, blood.

Baked with numpy at 1.5 px per unit, lit from the upper left like everything else.
Blood is baked pale (grey shading plus alpha) so the game can tint it per enemy.

Run: python decals.py <outdir> [name ...]
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw
import kit
from kit import noise, blur, smooth, disc, rbox, cells

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
ONLY = sys.argv[2:]
LIGHT = np.array([-0.55, -0.6, 0.78]) / np.linalg.norm([-0.55, -0.6, 0.78])


def hexc(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


def lit(h, k=1.0):
    dy, dx = np.gradient(h * k)
    nz = 1 / np.sqrt(dx * dx + dy * dy + 1)
    return np.clip((-dx * LIGHT[0] - dy * LIGHT[1] + LIGHT[2]) * nz / LIGHT[2], 0, 3)


def spec(h, k=1.0, p=24):
    """Moon glint on a wet surface."""
    dy, dx = np.gradient(h * k)
    nz = 1 / np.sqrt(dx * dx + dy * dy + 1)
    half = LIGHT + np.array([0, 0, 1])
    half = half / np.linalg.norm(half)
    return np.clip((-dx * half[0] - dy * half[1] + half[2]) * nz, 0, 1) ** p


def grid(w, h):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    return x - w / 2, y - h / 2


def save(name, rgb, a):
    os.makedirs(OUT, exist_ok=True)
    if rgb.ndim == 1:
        rgb = np.broadcast_to(rgb, (*a.shape, 3))
    im = np.dstack([np.clip(rgb, 0, 1), np.clip(a, 0, 1)])
    Image.fromarray((im * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, name + '.png'))


def fade(X, Y, w, h, k=0.2):
    """1 in the middle, 0 at the border of the picture."""
    q = np.maximum(np.abs(X) / (w / 2), np.abs(Y) / (h / 2))
    return 1 - smooth(q, 1 - k, 0.99)


# ------------------------------------------------------------------
def crack(name, seed, w=300, h=220, arms=3, width=1.5):
    """A crack that wanders, forks and thins out: dark groove, crumbled lip, the far edge catching light."""
    rng = np.random.default_rng(seed)
    ss = 3
    im = Image.new('L', (w * ss, h * ss))
    d = ImageDraw.Draw(im)

    def walk(x, y, a, wd, n, depth):
        for i in range(n):
            a += rng.normal(0, 0.42)
            step = rng.uniform(5, 13)
            nx, ny = x + math.cos(a) * step, y + math.sin(a) * step
            if not (6 < nx < w - 6 and 6 < ny < h - 6):
                return
            ww = wd * (1 - i / n) ** 0.7 * rng.uniform(0.6, 1.25)
            d.line([x * ss, y * ss, nx * ss, ny * ss], fill=255, width=max(1, int(ww * ss)))
            if depth < 3 and rng.random() < 0.2:
                walk(nx, ny, a + rng.choice([-1, 1]) * rng.uniform(0.6, 1.3), ww * 0.7, int((n - i) * 0.6), depth + 1)
            x, y = nx, ny
    a0 = rng.uniform(0, 2 * math.pi)
    for k in range(arms):
        walk(w / 2, h / 2, a0 + k * 2 * math.pi / arms + rng.normal(0, 0.3), width * 1.7, 30, 0)
    g = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255
    X, Y = grid(w, h)
    g = g * fade(X, Y, w, h)
    jag = noise((h, w), seed + 9, 0.8, 6, 0.8)
    crumb = np.clip(blur(g, 2.4) * 2.6 - 0.22 + 0.10 * jag, 0, 1)
    height = -g * 3 - crumb * 1.1 + 0.2 * jag * crumb
    s = lit(height, 0.8)
    dark = np.clip(g * 1.15, 0, 1)
    col = np.where((s > 1)[..., None], hexc('#8d9199'), hexc('#07080a'))
    a = np.maximum(dark * 0.92, np.clip(np.abs(s - 1) * 0.75, 0, 0.55) * smooth(crumb, 0, 0.3))
    a = np.maximum(a, crumb * 0.22)
    save(name, np.where((dark > 0.3)[..., None], hexc('#060709'), col), a)


def puddle(name, seed, w=240, h=170):
    """Standing water: wet dark rim, night sky reflected, a moon streak broken by ripples."""
    X, Y = grid(w, h)
    f = noise((h, w), seed, 16, 160, 1.6) * 0.75 + noise((h, w), seed + 1, 4, 30, 1.2) * 0.13
    r = np.hypot(X / (w * 0.40), Y / (h * 0.38))
    lvl = 0.78 - r + f * 0.26
    lvl -= (1 - fade(X, Y, w, h, 0.18)) * 1.5
    water = smooth(lvl, 0.0, 0.06)
    wet = smooth(lvl, -0.24, 0.0)
    rip = noise((h, w), seed + 5, 3, 26, 1.1) * 0.35 + noise((h, w), seed + 6, 20, 90, 1.4) * 0.8
    sky = smooth(-(X * 0.5 + Y * 0.8) / h + rip * 0.10, -0.75, 0.75)
    rgb = hexc('#090d14') + sky[..., None] * (hexc('#38485e') - hexc('#090d14')) * 0.85
    streak = smooth(np.sin((X * 0.9 + Y * 0.5) / 26 + rip * 1.5 + seed) + rip * 0.35, 1.0, 1.5) * sky
    rgb = rgb + streak[..., None] * hexc('#8ea6c4') * 0.30
    edge = np.clip(1 - np.abs(lvl - 0.035) / 0.03, 0, 1) * smooth(noise((h, w), seed + 8, 8, 60, 1), -0.6, 0.6)
    rgb = rgb + edge[..., None] * hexc('#6d829c') * 0.5
    a = np.maximum(water * 0.93, wet * 0.5)
    rgb = np.where((water > 0.02)[..., None], rgb, hexc('#0b0d11'))
    save(name, rgb, a)


def oil(name, seed, w=150, h=120):
    """An oil stain soaked into the ground, with drips."""
    rng = np.random.default_rng(seed)
    X, Y = grid(w, h)
    f = noise((h, w), seed, 8, 80, 1.5) * 0.55 + noise((h, w), seed + 1, 1.5, 12, 1) * 0.16
    lvl = 0.62 - np.hypot(X / (w * 0.40), Y / (h * 0.40)) + f * 0.32
    for _ in range(12):
        a, q, r = rng.uniform(0, 6.3), rng.uniform(0.5, 0.95), rng.uniform(1.5, 6)
        lvl = np.maximum(lvl, 0.25 * smooth(r - np.hypot(X - math.cos(a) * q * w * 0.42, Y - math.sin(a) * q * h * 0.42), -1, 2))
    lvl -= (1 - fade(X, Y, w, h, 0.15)) * 1.5
    core = smooth(lvl, 0.1, 0.5)
    a = smooth(lvl, 0.0, 0.16) * 0.5 + core * 0.34
    gl = spec(noise((h, w), seed + 4, 5, 40, 1.3) * 1.2, 1, 40) * core
    save(name, hexc('#08090b') + gl[..., None] * hexc('#4a5a78') * 0.5, a)


def skid(name, seed, w=420, h=130):
    """Two burnt rubber tracks curving to a stop."""
    X, Y = grid(w, h)
    y0 = 24 * ((X + w / 2) / w) ** 2.2 - 12
    tr = noise((h, w), seed, 0.7, 5, 0.6)
    lon = np.repeat(noise((h, w // 24 + 2), seed + 1, 0.8, 8, 0.5), 24, axis=1)[:, :w]
    a = 0
    for o in (-26, 26):
        q = np.abs(Y - y0 - o)
        rib = 0.75 + 0.25 * np.sin((Y - y0 - o) * 2.0)
        a = np.maximum(a, smooth(9.5 - q, 0, 3) * rib)
    t = (X + w / 2) / w
    a = a * smooth(t, 0.02, 0.35) * smooth(1 - t, 0.0, 0.03) * np.clip(0.62 + 0.24 * tr + 0.22 * lon, 0, 1)
    save(name, hexc('#0a0b0d'), a * 0.78)


def scatter(name, seed, w, h, n, kind):
    """Leaves, glass shards, gravel or a grass tuft drawn as little shapes at 4x and scaled down."""
    rng = np.random.default_rng(seed)
    ss = 4
    im = Image.new('RGBA', (w * ss, h * ss))
    sh = Image.new('L', (w * ss, h * ss))
    d, ds = ImageDraw.Draw(im), ImageDraw.Draw(sh)
    for i in range(n):
        if kind == 'tuft':
            a = rng.uniform(0, 2 * math.pi)
            q = abs(rng.normal(0, 0.10))
            x, y = w / 2 + math.cos(a) * q * w, h / 2 + math.sin(a) * q * h
            l = rng.uniform(0.18, 0.36) * min(w, h)
            b = a + rng.normal(0, 0.5)
            pts = []
            bend = rng.normal(0, 0.5)
            wd = rng.uniform(0.9, 1.7)
            for s_ in (-1, 1):
                for t in ((0, .35, .7, 1) if s_ < 0 else (.7, .35, 0)):
                    c = b + bend * t
                    k = wd * (1 - t) * s_
                    pts.append(((x + math.cos(c) * l * t - math.sin(c) * k) * ss, (y + math.sin(c) * l * t + math.cos(c) * k) * ss))
            c = kit.lin(rng.choice(['#4c5a34', '#5f6a3c', '#3b472b', '#726a42'])) ** (1 / 2.2) * rng.uniform(0.7, 1.15)
        else:
            a, q = rng.uniform(0, 2 * math.pi), rng.uniform(0, 1) ** (0.8 if kind != 'gravel' else 0.55)
            x, y = w / 2 + math.cos(a) * q * w * 0.44, h / 2 + math.sin(a) * q * h * 0.44
            t = rng.uniform(0, 2 * math.pi)
            if kind == 'leaf':
                l, wd = rng.uniform(4, 7), rng.uniform(1.6, 2.8)
                pts = [(math.cos(u) * l, math.sin(u) * wd * (1 - 0.35 * math.cos(u))) for u in np.linspace(0, 2 * math.pi, 12)[:-1]]
                c = hexc(rng.choice(['#6a4a26', '#7c5a2a', '#523a22', '#84682f', '#43351f'])) * rng.uniform(0.7, 1.1)
            elif kind == 'glass':
                r = rng.uniform(1.0, 3.6)
                pts = [(math.cos(u) * r * rng.uniform(0.4, 1), math.sin(u) * r * rng.uniform(0.4, 1)) for u in np.sort(rng.uniform(0, 6.28, 4))]
                c = hexc('#9fc0cc') * rng.uniform(0.35, 1.2)
            else:
                r = rng.uniform(0.7, 2.7)
                pts = [(math.cos(u) * r * rng.uniform(0.7, 1), math.sin(u) * r * rng.uniform(0.7, 1)) for u in np.linspace(0, 6.28, 7)[:-1]]
                c = hexc(rng.choice(['#77756e', '#5b5a55', '#8b8780', '#4a4843'])) * rng.uniform(0.7, 1.1)
            pts = [((x + px * math.cos(t) - py * math.sin(t)) * ss, (y + px * math.sin(t) + py * math.cos(t)) * ss) for px, py in pts]
        ds.polygon([(px + 1.1 * ss, py + 1.3 * ss) for px, py in pts], fill=150)
        d.polygon(pts, fill=(*[int(np.clip(v, 0, 1) * 255) for v in c], 255))
        if kind == 'leaf':
            m = len(pts) // 2
            d.line([pts[0], pts[m]], fill=(30, 22, 12, 120), width=2)
            d.polygon(pts[m:] + [pts[0]], fill=(*[int(np.clip(v * 0.78, 0, 1) * 255) for v in c], 255))
        elif kind == 'gravel':
            d.polygon(pts[2:5], fill=(*[int(np.clip(v * 1.25, 0, 1) * 255) for v in c], 255))
    sha = Image.new('RGBA', im.size, (0, 0, 0, 0))
    sha.putalpha(sh)
    out = Image.alpha_composite(sha, im)
    out.resize((w, h), Image.LANCZOS).save(os.path.join(OUT, name + '.png'))


def edge_dirt(name, seed, w=600, h=78):
    """Grime blown against the foot of a wall. Tiles left to right; the wall is on top."""
    r = kit.Relief((w) / 1.5, h / 1.5, grid=1.5)
    from props import _tile_x
    f = _tile_x(r, seed, 6, 90, 1.4)[:h, :w]
    g = _tile_x(r, seed + 1, 0.7, 6, 0.6)[:h, :w]
    y = np.arange(h, dtype=np.float32)[:, None] / h
    lvl = 1.05 - y * 1.75 + 0.22 * f + 0.10 * g
    a = smooth(lvl, 0.0, 1.0) * 0.78
    grain = smooth(_tile_x(r, seed + 2, 0.6, 2.2, 0.1)[:h, :w] + lvl * 1.2, 2.3, 2.9)
    rgb = hexc('#17161a') * (1 + 0.2 * g[..., None])
    rgb = rgb + grain[..., None] * hexc('#6d6a62') * 0.8
    save(name, rgb, np.maximum(a, grain * smooth(lvl, -0.35, 0.2) * 0.85))


def blood(name, seed, size=128, drops=26, spray=0.0, gut=0.0):
    """A splat for tinting: brightness carries the wet shine, alpha the thickness. `spray` throws it to the right."""
    rng = np.random.default_rng(seed)
    n = size
    X, Y = grid(n, n)
    f = noise((n, n), seed, 5, 44, 1.5)
    ff = noise((n, n), seed + 1, 1.2, 9, 0.9)
    cx = -n * 0.22 * spray
    a = np.arctan2(Y, X - cx)
    q = np.hypot((X - cx) / (1 + 0.5 * spray), Y)
    r0 = n * (0.20 + 0.05 * gut)
    lvl = (r0 - q) / r0 + 0.34 * f + 0.05 * ff
    h = np.clip(lvl * 1.7, 0, 1)
    for i in range(drops):
        t = rng.normal(0, 0.42) if rng.random() < spray else rng.uniform(0, 2 * math.pi)
        reach = rng.uniform(0, 1)
        d0 = r0 * 0.9 + reach * n * (0.17 + 0.30 * spray)
        s = rng.uniform(0.7, 4.2) * (1.3 - 0.85 * reach) * n / 128
        ln = s * (1 + rng.uniform(0, 2.4) * (0.15 + spray))
        x0, y0 = cx + math.cos(t) * d0, math.sin(t) * d0
        U = (X - x0) * math.cos(t) + (Y - y0) * math.sin(t)
        V = -(X - x0) * math.sin(t) + (Y - y0) * math.cos(t)
        e = 1 - np.hypot(U / (ln + 0.4), V / (s * (1 - 0.35 * np.clip(U / (ln + 1), -1, 1)) + 0.4))
        h = np.maximum(h, np.clip(e * 1.8, 0, 1))
        if rng.random() < 0.10 + 0.14 * spray:
            v = np.abs(-(X - cx) * math.sin(t) + Y * math.cos(t))
            u = (X - cx) * math.cos(t) + Y * math.sin(t)
            h = np.maximum(h, np.clip((1.3 * n / 128 - v) * 0.8, 0, 0.5) * ((u > 0) & (u < d0)))
    if gut:
        for i in range(int(12 * gut)):
            t, d0 = rng.uniform(0, 6.3), rng.uniform(0, r0 * 1.1)
            e = 1 - np.hypot((X - cx - math.cos(t) * d0) / rng.uniform(3, 8), (Y - math.sin(t) * d0) / rng.uniform(2.5, 5))
            h = np.maximum(h, np.clip(e, 0, 1) * 1.6 + 0.45 * (e > 0))
    h = h * (1 - smooth(np.maximum(np.abs(X), np.abs(Y)) / (n / 2), 0.88, 1))
    alpha = smooth(h, 0.05, 0.3)
    sm = blur(h, 1.3) * 3.4 + ff * 0.12
    sh = 0.58 * (0.5 + 0.5 * lit(sm, 0.8)) + 0.42 * spec(sm, 0.9, 26) * smooth(h, 0.35, 0.85)
    # Dried darker rim, thinner where it soaked in.
    rim = np.clip(1 - np.abs(h - 0.2) / 0.15, 0, 1)
    sh = sh * (1 - 0.34 * rim) * (0.86 + 0.14 * smooth(f, -1, 1))
    v = np.clip(sh, 0, 1)
    save(name, np.dstack([v, v, v]), alpha * (0.66 + 0.34 * smooth(h, 0.2, 0.7)))


# ------------------------------------------------------------------ graveyard, outpost and lab
def clump(name, seed, n=104, blades=150):
    """A clump of long dead grass, seen from above: blades arching out from the root."""
    rng = np.random.default_rng(seed)
    ss = 3
    im, al, hi = Image.new('RGB', (n * ss, n * ss), (40, 40, 22)), Image.new('L', (n * ss, n * ss), 0), Image.new('L', (n * ss, n * ss), 0)
    d, da, dh = ImageDraw.Draw(im), ImageDraw.Draw(al), ImageDraw.Draw(hi)
    tones = [hexc(c) for c in ('#242b16', '#3b4122', '#5b5832', '#7a6d42')]
    c0 = n * ss / 2
    for i in range(blades):
        a = rng.uniform(0, 6.3)
        l = rng.uniform(0.35, 1) ** 0.7 * (n / 2 - 4) * ss
        x, y = c0 + rng.normal(0, 3.5 * ss), c0 + rng.normal(0, 3.5 * ss)
        t = rng.random() * 2.99
        c = (tones[int(t)] * (1 - t % 1) + tones[int(t) + 1] * (t % 1)) * rng.uniform(0.7, 1.15) * (0.55 + 0.45 * i / blades)
        col = tuple(int(v * 255) for v in np.clip(c, 0, 1))
        pts, b = [(x, y)], a
        for k in range(4):
            b += rng.normal(0.08, 0.16)
            x, y = x + math.cos(b) * l / 4, y + math.sin(b) * l / 4
            pts.append((x, y))
        for k in range(4):
            w = max(1, int((4 - k) * 0.8 * ss * 0.8))
            d.line([pts[k], pts[k + 1]], fill=col, width=w)
            da.line([pts[k], pts[k + 1]], fill=255, width=w)
            dh.line([pts[k], pts[k + 1]], fill=int(90 + 150 * i / blades - k * 18), width=w)
    f = lambda q: np.asarray(q.resize((n, n), Image.LANCZOS), np.float32) / 255
    h = f(hi)
    sh = blur(f(al), 3) * 0.6
    a = f(al)
    sha = np.roll(sh, (4, 4), (0, 1)) * (1 - a)
    rgb = f(im) * (0.5 + 0.5 * lit(h * 6, 0.8))[..., None]
    out = np.clip(a + sha, 0, 1)
    save(name, rgb * (a / np.maximum(out, 1e-3))[..., None], out)


SNOW = ('#8496a9', '#b4c1cd')


def snowy(h, k=0.5):
    """Colours of the snow ground for a height map, so drifts melt into it."""
    s = lit(h, k)
    c = hexc(SNOW[0]) + (hexc(SNOW[1]) - hexc(SNOW[0])) * smooth(s, 0.62, 1.35)[..., None]
    return c * (0.55 + 0.45 * s[..., None]) * 0.96


def drift(name, seed, w=300, h=150):
    """Wind-blown snow heaped into a long soft hump with a sharp lee edge."""
    X, Y = grid(w, h)
    n = noise((h, w), seed, 40, 200, 1.8)
    q = np.hypot(X / (w * 0.42), (Y + 0.10 * h * np.sin(X / w * 4 + seed)) / (h * 0.34)) + 0.16 * n
    z = np.sqrt(np.clip(1 - q, 0, 1)) * 24 + 2.0 * noise((h, w), seed + 1, 18, 90, 1.7)
    save(name, snowy(z), smooth(1 - q, 0.02, 0.34) * fade(X, Y, w, h, 0.12))


def snow_edge(name, seed, w=600, h=96):
    """Snow banked up against a wall. Top edge sits on the wall; tiles left to right."""
    X, Y = grid(w, h)
    y = Y + h / 2
    a = np.zeros((h, w), np.float32)
    rng = np.random.default_rng(seed)
    x = np.arange(w)
    line = sum(rng.uniform(4, 11) / k ** 0.7 * np.sin(x * 2 * math.pi * k / w + rng.uniform(0, 6.3)) for k in range(1, 9)) + h * 0.5
    d = (line[None, :] - y) / (h * 0.42)
    z = np.clip(d + 0.25, 0, 1.4) ** 0.7 * 9 + 2.2 * noise((h, w), seed + 1, 16, 90, 1.6)
    a = smooth(d, -0.18, 0.34) * (1 - smooth(y, h - 6, h - 1))
    save(name, snowy(z), a)


def prints(name, seed, w=300, h=56, n=7):
    """Boot prints crossing the snow."""
    rng = np.random.default_rng(seed)
    X, Y = grid(w, h)
    z = np.zeros((h, w), np.float32)
    for i in range(n):
        cx = -w / 2 + 24 + i * (w - 48) / (n - 1)
        cy = (9 if i % 2 else -9) + rng.normal(0, 1.4)
        t = (0.14 if i % 2 else -0.14) + rng.normal(0, 0.08)
        U, V = (X - cx) * math.cos(t) + (Y - cy) * math.sin(t), -(X - cx) * math.sin(t) + (Y - cy) * math.cos(t)
        sole = np.minimum(np.hypot((U - 4) / 8.4, V / 4.6) - 1, np.hypot((U + 7.5) / 4.4, V / 3.7) - 1) * 4
        k = smooth(-sole, -1.2, 1.2)
        z = np.minimum(z, -k * (5 + 0.8 * np.sin(U * 2.1)))
        z = np.maximum(z, np.where(z > -0.3, np.clip(1 - np.abs(sole - 2) / 2, 0, 1) * 1.2, z))
    m = blur((np.abs(z) > 0.15).astype(np.float32), 1.2)
    c = snowy(z, 0.55) * (1 + np.clip(z, -5, 0)[..., None] * 0.05)
    save(name, c, np.clip(m * 1.2, 0, 1) * 0.92)


def tread(name, seed, w=380, h=116):
    """Two tyre tracks pressed into the snow. Tiles left to right."""
    X, Y = grid(w, h)
    n = noise((h, w), seed, 3, 20, 1.0)
    z = np.zeros((h, w), np.float32)
    P = w / 38
    for cy in (-38, 38):
        v = Y - cy
        inn = smooth(13 - np.abs(v), -1.5, 1.5)
        ch = np.sin((X + np.abs(v) * 0.9) * 2 * math.pi / P)
        z += -inn * (4.2 + 1.3 * ch + 0.4 * n) + np.clip(1 - np.abs(np.abs(v) - 15.5) / 3.5, 0, 1) * 1.6
    m = smooth(blur((np.abs(z) > 0.2).astype(np.float32), 1.6), 0.1, 0.8)
    c = snowy(z, 0.5) * (1 + np.clip(z, -6, 0)[..., None] * 0.045)
    save(name, c, m * 0.85)


def frost(name, seed, n=150):
    """A round sheet of ice with a ragged rim, cracked from the middle."""
    rng = np.random.default_rng(seed)
    X, Y = grid(n, n)
    q, a = np.hypot(X, Y) / (n * 0.446), np.arctan2(Y, X)
    f = noise((n, n), seed, 4, 40, 1.2)
    edge = q + 0.05 * np.sin(a * 7 + seed) + 0.035 * np.sin(a * 13) + 0.03 * f
    al = smooth(1 - edge, 0.0, 0.05)
    c = hexc('#5f8ea8') + (hexc('#a9cbdc') - hexc('#5f8ea8')) * smooth(f + 1.4 * (q - 0.5), -1.2, 1.6)[..., None]
    ck = np.zeros((n, n), np.float32)
    for k in range(9):
        t, x, y = k * 0.7 + rng.normal(0, 0.2), 0.0, 0.0
        for i in range(9):
            t += rng.normal(0, 0.3)
            nx, ny = x + math.cos(t) * n * 0.055, y + math.sin(t) * n * 0.055
            ck = np.maximum(ck, np.clip(1.1 - kit.seg(X, Y, x, y, nx, ny) / (1.5 - i * 0.12), 0, 1))
            x, y = nx, ny
    rim = np.clip(1 - np.abs(1 - edge - 0.035) / 0.045, 0, 1)
    c = c + (hexc('#eef8fd') - c) * np.maximum(ck * 0.75, rim * 0.85)[..., None]
    save(name, c, al * (0.62 + 0.3 * np.maximum(ck, rim)))


def biohazard(name, seed, n=330):
    """The biohazard sign in worn floor paint, drawn to its official proportions."""
    X, Y = grid(n, n)
    u = n / 58
    X, Y = X / u, Y / u + 2.2
    cres = np.full((n, n), 99.0, np.float32)
    hole = np.full((n, n), 99.0, np.float32)
    for k in range(3):
        a = -math.pi / 2 + k * 2 * math.pi / 3
        ca, sa = math.cos(a), math.sin(a)
        out = np.hypot(X - 11 * ca, Y - 11 * sa) - 15
        cut = np.hypot(X - 15 * ca, Y - 15 * sa) - 10.5
        # The mouth of each crescent.
        U, V = X * ca + Y * sa, -X * sa + Y * ca
        gap = np.maximum(np.abs(V) - 2, 15 - U)
        cres = np.minimum(cres, np.maximum(np.maximum(out, -cut), -gap))
        slit = np.maximum(np.abs(V) - 0.5, -U)
        hole = np.minimum(hole, np.maximum(slit, np.hypot(X, Y) - 6.8))
    core = np.hypot(X, Y) - 3
    sign = np.maximum(np.maximum(cres, -core), -hole)
    ring = np.maximum(np.abs(np.hypot(X, Y) - 11.4) - 1.75, -(cres - 1))
    m = smooth(-np.minimum(sign, ring) * u, -0.8, 0.8)
    wear = 0.8 * noise((n, n), seed, 1.2, 14, 0.9) + 0.8 * noise((n, n), seed + 1, 14, 120, 1.2)
    keep = 1 - np.clip(smooth(wear, 0.1, 1.1) * 0.9, 0, 1)
    save(name, hexc('#c79a2c') * (1 + 0.05 * noise((n, n), seed + 2, 1, 6, 0.6))[..., None], m * keep * 0.9)


# ------------------------------------------------------------------ the evacuation
def scorch(name, seed, w=420, h=340):
    """Where something burnt out: soot thrown outwards in streaks, tarmac blistered in the middle, pale ash on top."""
    X, Y = grid(w, h)
    a = np.arctan2(Y / h, X / w)
    q = np.hypot(X / (w * 0.5), Y / (h * 0.5))
    # Streaks run along the radius: noise read in polar space.
    U = np.stack([np.cos(a), np.sin(a)], -1)
    rng = np.random.default_rng(seed)
    ray = np.zeros_like(X)
    for k in range(26):
        t = rng.uniform(0, 2 * math.pi)
        ray += rng.uniform(-1, 1) * np.exp(-((1 - (U[..., 0] * math.cos(t) + U[..., 1] * math.sin(t))) * rng.uniform(30, 260)))
    f = noise((h, w), seed, 20, 150, 1.6)
    ff = noise((h, w), seed + 1, 0.8, 10, 0.8)
    lvl = 0.78 - q + 0.075 * f + 0.17 * np.clip(ray, -1.4, 1.6) * smooth(q, 0.1, 0.5) + 0.03 * ff
    soot = smooth(lvl, -0.10, 0.52) * (1 - smooth(q, 0.86, 0.99))
    blister = noise((h, w), seed + 2, 1.4, 7, 0.7) * smooth(lvl, 0.25, 0.6)
    s = lit(blister * 1.1, 1.0)
    ash = smooth(noise((h, w), seed + 3, 3, 46, 1.3) + 0.35 * ff, 0.75, 1.9) * smooth(lvl, 0.28, 0.6)
    rgb = hexc('#0a0908') * (0.6 + 0.5 * s)[..., None]
    rgb = rgb * (1 - ash[..., None] * 0.55) + ash[..., None] * hexc('#5d5a55') * (0.75 + 0.25 * s)[..., None] * 0.55
    # A few live-looking rust flecks from the bodywork.
    fleck = smooth(noise((h, w), seed + 4, 0.6, 3.5, 0.5), 2.0, 2.6) * smooth(lvl, 0.1, 0.4)
    rgb = rgb + fleck[..., None] * hexc('#6a3516') * 0.7
    save(name, rgb, np.maximum(soot * 0.90, fleck * 0.8))


def burn(name, seed, n=150):
    """What a blast leaves on any floor: soot in rays, darkest in the middle. Small and soft, it is stamped all the time."""
    X, Y = grid(n, n)
    a, q = np.arctan2(Y, X), np.hypot(X, Y) / (n / 2)
    rng = np.random.default_rng(seed)
    ray = sum(rng.uniform(0.3, 1.0) * np.exp(-((np.angle(np.exp(1j * (a - rng.uniform(0, 6.283)))) / rng.uniform(0.03, 0.12)) ** 2)) for _ in range(30))
    f, ff = noise((n, n), seed, 8, 60, 1.4), noise((n, n), seed + 1, 1.2, 9, 0.9)
    lvl = 0.62 - q + 0.30 * np.clip(ray, 0, 1.3) * (1 - q) + 0.10 * f + 0.05 * ff
    soot = smooth(lvl, -0.05, 0.60) * (1 - smooth(q, 0.8, 0.98))
    ash = smooth(ff + 0.7 * f, 0.5, 1.6) * smooth(lvl, 0.2, 0.5)
    save(name, hexc('#080706') + (ash * 0.22)[..., None] * hexc('#6d6862'), soot * 0.82)


def drag(name, seed, w=330, h=84):
    """Somebody was dragged off to the right: dried, streaky, thinner the further it goes."""
    X, Y = grid(w, h)
    t = (X + w / 2) / w
    mid = 9 * np.sin(t * 5.2 + 0.6) + 5 * np.sin(t * 11)
    lon = np.repeat(noise((h, w // 30 + 2), seed, 0.8, 7, 0.5), 30, axis=1)[:, :w]
    lon = blur(lon, 2.5) * 1.6
    f = noise((h, w), seed + 1, 1.0, 16, 1.0)
    a = 0
    for o, wd, k in ((-11, 8.5, 1.0), (10, 7.0, 0.85), (0, 17, 0.45)):
        a = np.maximum(a, smooth(wd - np.abs(Y - mid - o), 0, 5) * k)
    a = a * np.clip(0.50 + 0.42 * lon + 0.26 * f, 0, 1) * smooth(t, 0.015, 0.09) * (1 - smooth(t, 0.35, 0.97) * 0.95)
    pool = 1 - np.hypot((X + w * 0.35) / 42, (Y - mid) / 25) + 0.30 * noise((h, w), seed + 2, 9, 46, 1.6)
    wet = smooth(pool, 0.0, 0.10)
    a = np.maximum(a, wet * (0.86 + 0.06 * f)) * fade(X, Y, w, h, 0.05)
    sm = blur(np.clip(pool, 0, 0.5), 1.5) * 9
    sh = 0.62 + 0.38 * lit(blur(np.clip(a, 0, 1), 1.0) * 2.0, 0.9)
    gl = spec(sm + 0.05 * f, 0.9, 22) * smooth(pool, 0.05, 0.3) * 0.16
    rim = np.clip(1 - np.abs(pool - 0.05) / 0.07, 0, 1) * 0.35
    save(name, hexc('#330a08') * (sh * (1 - rim))[..., None] + gl[..., None] * hexc('#9c6a62'), a * 0.84)


def shells(name, seed, w=120, h=104, n=34):
    """Spent brass where somebody stood and fired until it was over."""
    rng = np.random.default_rng(seed)
    ss = 6
    im, sh = Image.new('RGBA', (w * ss, h * ss)), Image.new('L', (w * ss, h * ss))
    d, ds = ImageDraw.Draw(im), ImageDraw.Draw(sh)
    for i in range(n):
        a, q = rng.uniform(0, 6.283), abs(rng.normal(0, 0.19))
        x, y = w / 2 + math.cos(a) * q * w, h / 2 + math.sin(a) * q * h
        if not (8 < x < w - 8 and 8 < y < h - 8):
            continue
        t = rng.uniform(0, 6.283)
        l, r = 3.6, 1.05

        def quad(u0, u1, v0, v1, ox=0.0, oy=0.0):
            return [((x + ox + u * math.cos(t) - v * math.sin(t)) * ss, (y + oy + u * math.sin(t) + v * math.cos(t)) * ss) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
        ds.polygon(quad(-l, l, -r, r, 1.0, 1.3), fill=170)
        # Lit from the upper left: find which long side that is.
        up = -1 if (-math.sin(t) * -0.55 + math.cos(t) * -0.6) < 0 else 1
        tone = rng.uniform(0.75, 1.05)
        c = lambda k: (*[int(np.clip(v * k * tone, 0, 1) * 255) for v in hexc('#b98a3a')], 255)
        d.polygon(quad(-l, l, -r, r), fill=c(0.55))
        d.polygon(quad(-l, l, -r * (1 if up < 0 else -0.25), r * (0.25 if up < 0 else 1)), fill=c(1.0))
        d.polygon(quad(-l, l, r * up * 0.35, r * up * 0.65), fill=c(1.55))
        d.polygon(quad(-l, -l + 0.8, -r * 1.12, r * 1.12), fill=c(0.8))
        d.polygon(quad(l - 0.7, l, -r * 0.8, r * 0.8), fill=(16, 12, 8, 255))
    sha = Image.new('RGBA', im.size, (0, 0, 0, 0))
    sha.putalpha(sh)
    Image.alpha_composite(sha, im).resize((w, h), Image.LANCZOS).save(os.path.join(OUT, name + '.png'))


# Letters as a hand draws them: strokes of a spray can, each a list of points.
GLYPHS = {
    'S': [[(38, -44), (12, -56), (-22, -52), (-38, -30), (-26, -8), (10, 6), (32, 22), (32, 46), (4, 58), (-34, 46)]],
    'O': [[(4, -57), (-26, -46), (-40, -8), (-30, 40), (0, 57), (31, 40), (39, 0), (28, -42), (2, -58)]],
    'N': [[(-32, 56), (-34, 0), (-31, -56)], [(-31, -56), (0, 2), (31, 56)], [(31, 56), (33, 0), (32, -58)]],
    'G': [[(34, -40), (10, -57), (-22, -48), (-39, -6), (-28, 42), (4, 57), (33, 42), (36, 8)], [(38, 6), (22, 5), (4, 7)]],
    'A': [[(-36, 57), (-16, 0), (1, -57)], [(1, -57), (18, 0), (37, 56)], [(-22, 18), (0, 15), (24, 19)]],
}


def spray(name, seed, words, w, h, color, size=1.0, gap=122):
    """Words sprayed in a hurry: soft edges, runs of paint, half of it worn off again."""
    rng = np.random.default_rng(seed)
    X, Y = grid(w, h)
    d = np.full((h, w), 99.0, np.float32)
    drips = []
    n = len(words)
    for i, ch in enumerate(words):
        if ch == ' ':
            continue
        ox, tilt, k = (i - (n - 1) / 2) * gap * size, rng.uniform(-0.1, 0.1), size * rng.uniform(0.94, 1.05)
        for stroke in GLYPHS[ch]:
            # A smooth line through the points.
            P_ = np.array(stroke, np.float32) * k + rng.normal(0, 1.6 * size, (len(stroke), 2))
            pts = []
            for t in np.linspace(0, len(P_) - 1.001, 90 if len(P_) > 4 else 30):
                q = int(t)
                u = t - q
                p0, p1, p2, p3 = P_[max(q - 1, 0)], P_[q], P_[min(q + 1, len(P_) - 1)], P_[min(q + 2, len(P_) - 1)]
                pts.append(0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3))
            c, s_ = math.cos(tilt), math.sin(tilt)
            pts = [(ox + x * c - y * s_, x * s_ + y * c) for x, y in pts]
            for (ax, ay), (bx, by) in zip(pts, pts[1:]):
                vx, vy = bx - ax, by - ay
                u = np.clip(((X - ax) * vx + (Y - ay) * vy) / (vx * vx + vy * vy + 1e-6), 0, 1)
                d = np.minimum(d, np.hypot(X - ax - u * vx, Y - ay - u * vy))
            drips.append(pts[int(rng.integers(len(pts) // 4, len(pts) - 2))])
    f = noise((h, w), seed + 1, 1.0, 8, 0.9)
    r = 9.0 * size ** 0.6
    core = smooth(r + 1.2 * noise((h, w), seed + 2, 20, 90, 1) - d, -1.6, 2.6)
    mist = np.exp(-(np.maximum(d - r + 2, 0) / 7.5)) * smooth(noise((h, w), seed + 3, 0.4, 1.6, 0.1), 0.1, 1.6) * 0.75
    for x, y in drips:
        l = rng.uniform(10, 24)
        core = np.maximum(core, smooth(1.9 - np.abs(X - x - 0.8 * np.sin(Y / 5)), 0, 1.2) * ((Y > y) & (Y < y + l)) * 0.9)
    wear = smooth(noise((h, w), seed + 4, 1.0, 12, 0.9) * 0.9 + noise((h, w), seed + 5, 12, 100, 1.2) * 0.7, 0.35, 1.5)
    a = np.maximum(core, mist * 0.6) * (1 - 0.85 * wear) * fade(X, Y, w, h, 0.04)
    save(name, hexc(color) * (1 + 0.09 * f)[..., None], a * 0.86)


def fuel(name, seed, w=520, h=260):
    """Spilled petrol: a wet dark film with the rainbow it always has, and a trail somebody poured on purpose."""
    X, Y = grid(w, h)
    rng = np.random.default_rng(seed)
    f = blur(noise((h, w), seed, 30, 170, 1.8), 2.0)
    ff = blur(noise((h, w), seed + 1, 9, 40, 1.4), 1.2)
    lvl = 0.92 - np.hypot((X - w * 0.22) / (w * 0.23), (Y + h * 0.10) / (h * 0.32)) + 0.30 * f + 0.06 * ff
    t = np.clip((w * 0.22 - X) / (w * 0.66), 0, 1)
    line = -h * 0.10 + h * 0.40 * t ** 1.5 + 9 * np.sin(t * 9) + 4 * np.sin(t * 23)
    on = (X < w * 0.24) & (X > -w * 0.45 + 6 * ff)
    lvl = np.maximum(lvl, np.where(on, (1 - np.abs(Y - line) / (12.5 - 6 * t + 3.5 * ff)) * 0.42, -1))
    for _ in range(16):
        q = rng.uniform(0.05, 0.95)
        x, r = w * 0.22 - q * w * 0.66, rng.uniform(1.5, 5)
        y = -h * 0.10 + h * 0.40 * q ** 1.5 + rng.normal(0, 17)
        lvl = np.maximum(lvl, (1 - np.hypot(X - x, Y - y) / r) * 0.2)
    lvl = lvl - smooth(np.maximum(np.abs(X) / (w / 2), np.abs(Y) / (h / 2)), 0.86, 0.99) * 2
    film = smooth(lvl, 0.0, 0.06)
    # Interference colours follow how thick the film is.
    thick = 1.7 * np.clip(lvl, 0, 1.2) + 0.55 * f + 0.10 * ff
    hue = np.stack([0.5 + 0.5 * np.cos(6.283 * (thick * 1.5 + o)) for o in (0.0, 0.36, 0.68)], -1)
    sheen = smooth(blur(noise((h, w), seed + 3, 30, 150, 1.6), 2) + 0.2 * ff, -0.6, 0.9) * film
    sky = smooth(-(X * 0.4 + Y * 0.9) / h + 0.12 * f, -0.8, 0.8)
    rgb = hexc('#0a0b0f') + sky[..., None] * hexc('#1f2836') * 0.6 + hue * sheen[..., None] * np.array([0.17, 0.13, 0.21], np.float32)
    rim = np.clip(1 - np.abs(lvl - 0.045) / 0.04, 0, 1)
    rgb = rgb + rim[..., None] * hexc('#5c6a80') * 0.35
    wet = smooth(lvl, -0.14, 0.0)
    save(name, rgb, np.maximum(film * 0.86, wet * 0.34))


def pothole(name, seed, w=170, h=140):
    """The top layer gave way: a broken edge, a gravel bed, a little water in the deepest part."""
    X, Y = grid(w, h)
    f = noise((h, w), seed, 14, 90, 1.6)
    chip = np.round(noise((h, w), seed + 1, 4, 22, 1.1) * 2) / 2
    lvl = 0.66 - np.hypot(X / (w * 0.43), Y / (h * 0.43)) + 0.15 * f + 0.05 * chip
    hole = smooth(lvl, 0.0, 0.03)
    grit = noise((h, w), seed + 2, 1.0, 4.5, 0.4)
    bed = lit(grit * 0.55, 0.9)
    rgb = hexc('#2b2927') * bed[..., None] * (1 + 0.16 * grit)[..., None]
    # The rim above it blocks the light from the upper left and catches it on the far side.
    far = np.roll(np.roll(hole, 7, 0), 6, 1)
    near = np.roll(np.roll(hole, -4, 0), -4, 1)
    shade = blur(np.clip(hole - far, 0, 1), 1.6)
    glint = blur(np.clip(hole - near, 0, 1), 0.7)
    rgb = rgb * (1 - 0.82 * np.clip(shade * 1.3, 0, 1))[..., None] + (glint * 0.16)[..., None] * hexc('#b9c2cc')
    wet = smooth(lvl + 0.03 * grit, 0.36, 0.40)
    sky = smooth(-(X * 0.5 + Y * 0.8) / h + noise((h, w), seed + 3, 5, 30, 1.2) * 0.14, -0.6, 0.6)
    water = hexc('#0a0d13') + sky[..., None] * (hexc('#2c3848') - hexc('#0a0d13')) * 0.9
    rgb = rgb * (1 - wet[..., None]) + wet[..., None] * water
    # Around it the tarmac is crazed and sunken.
    ring = smooth(lvl, -0.22, 0.0) * (1 - hole)
    craze = smooth(np.abs(noise((h, w), seed + 4, 3, 24, 1.0)), 0.10, 0.0) * ring
    a = np.maximum(np.maximum(hole * 0.97, ring * 0.30), craze * 0.7)
    save(name, np.where((hole > 0.3)[..., None], rgb, hexc('#0b0c0e')), a * fade(X, Y, w, h, 0.08))


ALL = {
    'crack_a': lambda n: crack(n, 1, 340, 240, 3), 'crack_b': lambda n: crack(n, 2, 300, 200, 2, 1.3),
    'crack_c': lambda n: crack(n, 6, 240, 240, 4, 1.7), 'crack_d': lambda n: crack(n, 9, 380, 150, 2, 1.2),
    'puddle_a': lambda n: puddle(n, 3), 'puddle_b': lambda n: puddle(n, 11, 300, 190), 'puddle_c': lambda n: puddle(n, 24, 160, 130),
    'oil_a': lambda n: oil(n, 2), 'oil_b': lambda n: oil(n, 7, 110, 100),
    'skid': lambda n: skid(n, 1),
    'burn': lambda n: burn(n, 6), 'scorch': lambda n: scorch(n, 4), 'drag': lambda n: drag(n, 3), 'shells': lambda n: shells(n, 2), 'sos': lambda n: spray(n, 5, 'SOS', 390, 170, '#c4552a'), 'nogas': lambda n: spray(n, 9, 'NO GAS', 620, 128, '#b9b9ae', 0.8), 'fuel': lambda n: fuel(n, 4),
    'pothole_a': lambda n: pothole(n, 3), 'pothole_b': lambda n: pothole(n, 11, 120, 104),
    'leaves_a': lambda n: scatter(n, 1, 150, 110, 34, 'leaf'), 'leaves_b': lambda n: scatter(n, 2, 90, 80, 13, 'leaf'),
    'glass_a': lambda n: scatter(n, 3, 110, 90, 90, 'glass'),
    'gravel_a': lambda n: scatter(n, 4, 130, 100, 110, 'gravel'),
    'tuft_a': lambda n: scatter(n, 5, 58, 58, 44, 'tuft'), 'tuft_b': lambda n: scatter(n, 6, 42, 42, 26, 'tuft'),
    'edge_dirt': lambda n: edge_dirt(n, 1),
    'clump_a': lambda n: clump(n, 1), 'clump_b': lambda n: clump(n, 2, 78, 100),
    'drift_a': lambda n: drift(n, 1), 'drift_b': lambda n: drift(n, 5, 200, 120), 'snow_edge': lambda n: snow_edge(n, 1),
    'prints': lambda n: prints(n, 1), 'tread': lambda n: tread(n, 1), 'biohazard': lambda n: biohazard(n, 1), 'frost': lambda n: frost(n, 3),
    'blood_1': lambda n: blood(n, 1, 112, 16), 'blood_2': lambda n: blood(n, 2, 112, 22), 'blood_3': lambda n: blood(n, 8, 112, 12),
    'blood_4': lambda n: blood(n, 4, spray=1.0, drops=30), 'blood_5': lambda n: blood(n, 5, spray=0.9, drops=40), 'blood_6': lambda n: blood(n, 13, spray=1.0, drops=22),
    'blood_7': lambda n: blood(n, 7, 150, 34, gut=1), 'blood_8': lambda n: blood(n, 16, 150, 44, 0.3, 1),
}
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for k, f in ALL.items():
        if not ONLY or k in ONLY:
            f(k)
    print('done', len(ALL))
