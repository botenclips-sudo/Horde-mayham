"""Bakes the seamless ground materials and the flat floor decals (cracks, puddles, stains, litter).

Everything is a height map lit from the upper left, the same direction as the props in
build_world.py, so floor and props look like they share one moon. All noise is periodic, so
every material tiles without a seam.

Run: python ground.py <outdir> [name ...]
"""
import sys, os
import numpy as np
from PIL import Image

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
ONLY = sys.argv[2:]
N = 512              # tile size in px
PPU = 1.5            # px per world unit: one tile covers 341 units
LIGHT = np.array([-0.55, -0.6, 0.78])
LIGHT = LIGHT / np.linalg.norm(LIGHT)


# ------------------------------------------------------------------ periodic noise
def spectrum(n, seed, lo, hi, slope=1.0):
    """White noise band-passed between wavelengths lo..hi px: tiles by construction. Mean 0, std 1."""
    rng = np.random.default_rng(seed)
    f = np.fft.rfft2(rng.standard_normal((n, n)).astype(np.float32))
    ky = np.fft.fftfreq(n)[:, None]
    kx = np.fft.rfftfreq(n)[None, :]
    k = np.hypot(kx, ky)
    k[0, 0] = 1
    w = k ** -slope * np.exp(-(k * lo) ** 2) * (1 - np.exp(-(k * hi) ** 2))
    w[0, 0] = 0
    a = np.fft.irfft2(f * w, s=(n, n)).astype(np.float32)
    return (a - a.mean()) / (a.std() + 1e-9)


def blur(a, s):
    n, m = a.shape[:2]
    ky = np.fft.fftfreq(n)[:, None]
    kx = np.fft.rfftfreq(m)[None, :]
    g = np.exp(-2 * (np.pi * s) ** 2 * (kx * kx + ky * ky))
    if a.ndim == 3:
        return np.stack([np.fft.irfft2(np.fft.rfft2(a[..., i]) * g, s=(n, m)) for i in range(a.shape[2])], -1).astype(np.float32)
    return np.fft.irfft2(np.fft.rfft2(a) * g, s=(n, m)).astype(np.float32)


def voronoi(n, cells, seed, warp=None, warp_amt=0.0, jitter=0.9):
    """Periodic Voronoi: (distance to nearest edge in px, id of the nearest cell)."""
    rng = np.random.default_rng(seed)
    g = np.arange(cells)
    cs = n / cells
    px = (np.tile(g, (cells, 1)) + 0.5 + (rng.random((cells, cells)) - 0.5) * jitter) * cs
    py = (np.tile(g[:, None], (1, cells)) + 0.5 + (rng.random((cells, cells)) - 0.5) * jitter) * cs
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    if warp is not None:
        x = x + warp[0] * warp_amt
        y = y + warp[1] * warp_amt
    cx = np.floor(x / cs).astype(int)
    cy = np.floor(y / cs).astype(int)
    d1 = np.full((n, n), 1e9, np.float32)
    d2 = np.full((n, n), 1e9, np.float32)
    ids = np.zeros((n, n), np.int32)
    for oy in range(-2, 3):
        for ox in range(-2, 3):
            ix, iy = cx + ox, cy + oy
            wx, wy = ix % cells, iy % cells
            qx = px[wy, wx] + (ix - wx) * cs
            qy = py[wy, wx] + (iy - wy) * cs
            d = np.hypot(qx - x, qy - y)
            near = d < d1
            d2 = np.where(near, d1, np.minimum(d2, d))
            ids = np.where(near, wy * cells + wx, ids)
            d1 = np.where(near, d, d1)
    return (d2 - d1) * 0.5, ids


def lit(height, strength=1.0):
    """Shading of a height map (periodic): 1 on flat ground, brighter on slopes facing the light."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5 * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.5 * strength
    nz = 1 / np.sqrt(dx * dx + dy * dy + 1)
    s = (-dx * LIGHT[0] - dy * LIGHT[1] + LIGHT[2]) * nz / LIGHT[2]
    return np.clip(s, 0, 2.4)


def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def hexc(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


def mix(a, b, t):
    return a + (b - a) * t[..., None]


def save(name, rgb, alpha=None, q=86):
    os.makedirs(OUT, exist_ok=True)
    a = np.clip(rgb * 255 + 0.5, 0, 255).astype(np.uint8)
    if alpha is None:
        im = Image.fromarray(a)
    else:
        im = Image.fromarray(np.dstack([a, np.clip(alpha * 255 + 0.5, 0, 255).astype(np.uint8)]))
    im.save(os.path.join(OUT, name + '.png'))
    print(name, im.size)


def crack_map(n, cells, seed, amt=14, width=1.1, keep=0.5, rough=2.2):
    """Hairline cracks: Voronoi edges bent by smooth noise plus a little jitter, broken up so they start and stop."""
    warp = [spectrum(n, seed + i, 26, 260, 1.8) * amt + spectrum(n, seed + 5 + i, 3, 22, 1.2) * rough for i in (1, 2)]
    d, _ = voronoi(n, cells, seed, warp, 1.0)
    mask = smooth(spectrum(n, seed + 3, 40, 260, 1.2), 0.9 - keep * 1.8, 1.2 - keep * 1.8)
    w = width * np.clip(0.75 + 0.4 * spectrum(n, seed + 4, 8, 80, 1), 0.25, 2)
    return np.clip(1.25 - d / w, 0, 1) * mask


def aggregate(n, cells, seed):
    """Tightly packed little stones: (height, random tone per stone 0..1, gap mask)."""
    d, ids = voronoi(n, cells, seed)
    rng = np.random.default_rng(seed + 50)
    tone = rng.random(cells * cells).astype(np.float32)[ids]
    r = n / cells * 0.5
    dome = smooth(d, 0, r * 0.8)
    return dome, tone, 1 - smooth(d, 0, r * 0.35)


# ------------------------------------------------------------------ materials
def asphalt():
    """Old tarmac: fine grit, a few pale stones, hairline cracks. The big stains and cracks are separate decals."""
    n = N
    grit = spectrum(n, 1, 0.5, 2.2, 0.2)
    grain = spectrum(n, 2, 0.9, 5, 0.6)
    mid = spectrum(n, 3, 6, 60, 1.0)
    fine = crack_map(n, 6, 31, 18, 0.7, 0.36)
    lip = np.clip(blur(fine, 1.6) * 2, 0, 1)
    s = lit(grit * 0.75 + grain * 0.45 + mid * 0.22 - fine * 2.4 - lip * 0.6, 0.5)
    base = mix(hexc('#34373d'), hexc('#42454b'), smooth(mid, -1.8, 1.8))
    base = base * (1 + 0.09 * grit + 0.05 * grain)[..., None]
    stone = spectrum(n, 7, 0.8, 2.8, 0.0)
    base = mix(base, hexc('#92938f'), smooth(stone, 1.45, 2.3) * 0.5)
    base = mix(base, hexc('#121417'), smooth(-stone, 1.4, 2.4) * 0.55)
    rgb = base * (0.5 + 0.5 * s[..., None])
    rgb = rgb * (1 - fine[..., None] * 0.6)
    save('asphalt', rgb)


def concrete():
    """Poured slabs, 64 units (96 px... eight to a tile would be too busy) apart, with worn edges and stains."""
    n = N
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    size = n / 4
    u, v = x % size, y % size
    edge = np.minimum(np.minimum(u, size - u), np.minimum(v, size - v))
    wob = spectrum(n, 9, 3, 30, 1.0)
    joint = 1 - smooth(edge + wob * 0.35, 0.6, 1.9)
    rng = np.random.default_rng(5)
    ident = rng.random((4, 4)).astype(np.float32)[(y // size).astype(int), (x // size).astype(int)]
    grit = spectrum(n, 11, 0.5, 2.5, 0.2)
    mid = spectrum(n, 13, 5, 60, 1.1)
    big = spectrum(n, 14, 40, 260, 1.4)
    cr = crack_map(n, 4, 41, 22, 0.8, 0.34)
    pit = smooth(spectrum(n, 15, 0.9, 5, 0.4), 2.0, 2.8)
    h = grit * 0.22 + mid * 0.5 + smooth(edge, 0, 4) * 1.6 - joint * 3 - cr * 2.6 - pit * 1.4
    s = lit(h, 0.5)
    base = mix(hexc('#54565a'), hexc('#686a6b'), smooth(big, -1.6, 1.6)) * (0.93 + 0.14 * ident[..., None])
    base = base * (1 + 0.035 * grit + 0.04 * mid)[..., None]
    base = mix(base, hexc('#33342f'), smooth(big + 0.6 * mid, 0.9, 2.6) * 0.5)
    rgb = base * (0.45 + 0.55 * s[..., None]) * (1 - np.maximum(joint * 0.72, cr * 0.65))[..., None]
    rgb = mix(rgb, hexc('#2c3226'), blur(joint, 3) * 0.35 * smooth(mid, -0.4, 1.4))
    save('concrete', rgb)


def wear():
    """How much paint has rubbed off: a tileable alpha used to erase road markings."""
    n = N
    a = 0.8 * spectrum(n, 21, 1.2, 14, 0.9) + 0.8 * spectrum(n, 22, 14, 120, 1.2)
    cr = crack_map(n, 9, 51, 12, 0.9, 0.7)
    m = np.clip(smooth(a, 0.0, 1.0) * 0.92 + 0.16 + cr, 0, 1)
    save('wear', np.ones((n, n, 3), np.float32), m)


def blades(n, seed, count, length, tones, wind=-1.05, spread=0.75, patch=None, ss=2):
    """Paints short grass blades, back to front, wrapping round the edges. Returns (rgb, height)."""
    from PIL import ImageDraw
    rng = np.random.default_rng(seed)
    m = n * ss
    im, hi = Image.new('RGB', (m, m), tuple(int(c * 255) for c in tones[0])), Image.new('L', (m, m), 20)
    d, dh = ImageDraw.Draw(im), ImageDraw.Draw(hi)
    xs, ys = rng.random(count) * m, rng.random(count) * m
    for i in range(count):
        x, y = xs[i], ys[i]
        a = wind + rng.normal(0, spread)
        l = length * ss * rng.uniform(0.5, 1.25)
        k = patch[int(y / ss) % n, int(x / ss) % n] if patch is not None else 0.0
        t = np.clip(0.5 + 0.28 * k + rng.normal(0, 0.24), 0, 0.999) * (len(tones) - 1)
        c = tones[int(t)] * (1 - t % 1) + tones[int(t) + 1] * (t % 1)
        c = c * rng.uniform(0.72, 1.18) * (0.55 + 0.45 * i / count)
        col = tuple(int(np.clip(v * 255, 0, 255)) for v in c)
        bx, by = x + np.cos(a) * l * 0.55, y + np.sin(a) * l * 0.55
        a2 = a + rng.normal(0, 0.5)
        ex, ey = bx + np.cos(a2) * l * 0.45, by + np.sin(a2) * l * 0.45
        h = int(60 + 190 * i / count)
        for ox in ((0, -m, m) if min(x, ex) < l or max(x, ex) > m - l else (0,)):
            for oy in ((0, -m, m) if min(y, ey) < l or max(y, ey) > m - l else (0,)):
                d.line([x + ox, y + oy, bx + ox, by + oy], fill=col, width=3)
                d.line([bx + ox, by + oy, ex + ox, ey + oy], fill=col, width=2)
                dh.line([x + ox, y + oy, bx + ox, by + oy, ex + ox, ey + oy], fill=h, width=2)
    f = lambda q: np.asarray(q.resize((n, n), Image.LANCZOS), np.float32) / 255
    return f(im), f(hi)


def grass():
    """Dead cemetery grass over black soil, combed by the wind, with yellowed and bald patches."""
    n = N
    big = spectrum(n, 61, 50, 260, 1.4)
    tones = [hexc(c) for c in ('#10140d', '#1e2716', '#2c361e', '#434527', '#5c5636')]
    rgb, h = blades(n, 62, 15000, 11, tones, patch=big)
    s = lit(blur(h, 0.7) * 7 + spectrum(n, 63, 10, 90, 1.2) * 0.8, 0.8)
    soil = mix(hexc('#17130e'), hexc('#2a231a'), smooth(spectrum(n, 64, 0.8, 7, 0.7), -1.5, 1.5)) * (0.55 + 0.45 * lit(spectrum(n, 65, 0.8, 9, 0.8) * 1.2, 0.8))[..., None]
    bald = smooth(spectrum(n, 66, 14, 120, 1.2) - 0.35 * big + (0.5 - h) * 1.2, 1.15, 1.9)
    rgb = rgb * (0.55 + 0.45 * s[..., None])
    save('grass', mix(rgb, soil, bald) * 1.35)


def gravel():
    """Trodden gravel path: two sizes of stone pressed into dirt."""
    n = N
    d1, t1, g1 = aggregate(n, 74, 71)
    d2, t2, g2 = aggregate(n, 44, 72)
    big = spectrum(n, 73, 30, 260, 1.4)
    show = smooth(spectrum(n, 74, 6, 50, 1.0), 0.2, 0.9)
    h = d1 * 2.0 * (1 - show) + d2 * 3.4 * show + 0.3 * spectrum(n, 75, 0.6, 3, 0.3)
    tone = t1 * (1 - show) + t2 * show
    gap = g1 * (1 - show) + g2 * show
    base = mix(hexc('#3f3a33'), hexc('#6f6a60'), tone) * (0.92 + 0.08 * spectrum(n, 76, 0.7, 4, 0.4))[..., None]
    base = mix(base, hexc('#1d1915'), gap * 0.85)
    mud = smooth(big + 0.5 * spectrum(n, 77, 5, 40, 1.0), 0.8, 2.0)
    base = mix(base, hexc('#2c251c'), mud * 0.75)
    save('gravel', base * (0.42 + 0.58 * lit(h * (1 - 0.6 * mud), 0.75)[..., None]))


def deck():
    """Riveted steel deck: raised tread lugs worn shiny, seams every 114 units, rust creeping out of them."""
    n = N
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    k = n / 40
    cx, cy = np.floor(x / k), np.floor(y / k)
    u, v = x - (cx + 0.5) * k, y - (cy + 0.5) * k
    sg = np.where((cx + cy) % 2 == 0, 1, -1)
    a, b = (u + sg * v) * 0.7071, (u - sg * v) * 0.7071
    lug = np.clip(1.25 - np.hypot(a / (k * 0.44), b / (k * 0.17)), 0, 1)
    size = n / 3
    pu, pv = x % size, y % size
    ed = np.minimum(np.minimum(pu, size - pu), np.minimum(pv, size - pv))
    seam = 1 - smooth(ed, 0.5, 1.8)
    flat = smooth(ed, 9, 11)
    riv = np.zeros((n, n), np.float32)
    for i in range(8):
        o = (i + 0.5) * size / 8
        for q in (np.hypot(pu - o, pv - 5.5), np.hypot(pu - o, size - pv - 5.5), np.hypot(pu - 5.5, pv - o), np.hypot(size - pu - 5.5, pv - o)):
            riv = np.maximum(riv, np.clip(1 - q / 2.6, 0, 1) ** 0.5)
    rng = np.random.default_rng(81)
    ident = rng.random((3, 3)).astype(np.float32)[np.minimum(pv * 0 + y // size, 2).astype(int), np.minimum(x // size, 2).astype(int)]
    grit, mid, big = spectrum(n, 82, 0.6, 3, 0.3), spectrum(n, 83, 5, 60, 1.1), spectrum(n, 84, 40, 260, 1.4)
    h = lug * 2.0 * flat + riv * 2.2 + smooth(ed, 0, 3) * 1.6 - seam * 2.5 + grit * 0.12
    base = mix(hexc('#33383a'), hexc('#43494b'), ident) * (1 + 0.05 * mid + 0.03 * grit)[..., None]
    base = mix(base, hexc('#7d8789'), lug * flat * smooth(big + 0.4 * mid, -0.6, 1.4) * 0.55)
    base = mix(base, hexc('#8a9394'), riv * 0.35)
    rust = smooth(0.8 * spectrum(n, 85, 2, 18, 1.0) + 0.9 * spectrum(n, 86, 20, 160, 1.2) + (1 - smooth(ed, 0, 16)) * 0.9, 1.25, 2.1)
    base = mix(base, hexc('#4a2b1a') * (1 + 0.18 * spectrum(n, 87, 0.7, 4, 0.4))[..., None], rust * 0.8)
    base = mix(base, hexc('#14171a'), smooth(big + 0.8 * mid, 1.0, 2.6) * 0.55)
    save('deck', base * (0.42 + 0.58 * lit(h, 0.7)[..., None]) * (1 - seam * 0.7)[..., None])


def snow():
    """Wind-packed snow: soft drifts and a glitter of crystals."""
    n = N
    big, mid = spectrum(n, 91, 60, 300, 1.8), spectrum(n, 92, 16, 90, 1.6)
    grain = spectrum(n, 94, 0.6, 3, 0.3)
    s = lit(big * 7 + mid * 2.1 + grain * 0.12, 0.5)
    base = mix(hexc('#8496a9'), hexc('#b4c1cd'), smooth(s, 0.62, 1.35))
    base = base * (1 + 0.018 * grain)[..., None]
    spark = smooth(spectrum(n, 95, 0.5, 1.6, 0.0), 3.0, 3.6)
    save('snow', base * (0.55 + 0.45 * s[..., None]) * 0.92 + spark[..., None] * 0.25)


def ice():
    """A frozen lake: dark water under clear ice, frost feathers, trapped bubbles and white fractures."""
    n = N
    big, mid = spectrum(n, 101, 60, 300, 1.7), spectrum(n, 102, 10, 80, 1.4)
    base = mix(hexc('#22394a'), hexc('#43637a'), smooth(big + 0.3 * mid, -1.6, 1.8))
    frost = smooth(mid + 0.7 * spectrum(n, 103, 1.5, 14, 0.9) + 0.5 * big, 0.9, 2.6)
    base = mix(base, hexc('#9fb8c8'), frost * 0.42)
    deep = crack_map(n, 4, 104, 26, 2.6, 0.6, 1.2)
    fine = crack_map(n, 7, 105, 20, 0.9, 0.55, 1.2)
    base = mix(base, hexc('#5f8299'), blur(deep, 3.0) * 0.45)
    base = mix(base, hexc('#d6e6ee'), np.clip(deep * 0.45 + fine * 0.6, 0, 1) * 0.7)
    base = mix(base, hexc('#0f2230'), np.clip(np.roll(deep, (3, 2), (0, 1)) - deep, 0, 1) * 0.5)
    d, ids = voronoi(n, 30, 106)
    rng = np.random.default_rng(107)
    r = (rng.random(900) ** 6 * 5.0).astype(np.float32)[ids]
    cs = n / 30
    cen = np.clip(1 - np.abs((cs * 0.5 - d) - r) / 0.8, 0, 1) * (r > 1.1)
    base = mix(base, hexc('#c4dbe6'), cen * 0.35)
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    sheen = smooth(spectrum(n, 108, 50, 260, 1.8), 0.4, 2.0)
    base = base + sheen[..., None] * np.array([0.05, 0.07, 0.085], np.float32)
    save('ice', base * (0.72 + 0.28 * lit(mid * 0.5 - deep * 2 - fine, 0.6)[..., None]))


def tiled(name, count, c0, c1, grout, seed, gloss, miss, crackk):
    """Square floor tiles with worn faces, chipped corners, cracked ones and a few gone altogether."""
    n = N
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    size = n / count
    ix, iy = np.floor(x / size).astype(int) % count, np.floor(y / size).astype(int) % count
    u, v = x - np.floor(x / size) * size, y - np.floor(y / size) * size
    rng = np.random.default_rng(seed)
    ident, tilt = rng.random((count, count)).astype(np.float32)[iy, ix], rng.normal(0, 1, (count, count, 2)).astype(np.float32)[iy, ix]
    gone = (rng.random((count, count)) < miss)[iy, ix]
    ed = np.minimum(np.minimum(u, size - u), np.minimum(v, size - v))
    corner = np.hypot(np.minimum(u, size - u), np.minimum(v, size - v))
    grit, mid, big = spectrum(n, seed + 1, 0.6, 3, 0.3), spectrum(n, seed + 2, 5, 60, 1.1), spectrum(n, seed + 3, 40, 260, 1.4)
    chip = smooth(3.4 * np.clip(spectrum(n, seed + 4, 4, 30, 1) - 0.7, 0, 2) - corner * 0.5, 0, 1)
    joint = 1 - smooth(ed + 0.25 * mid, 0.7, 1.7)
    cr = crack_map(n, max(4, count // 2), seed + 5, 12, 0.8, crackk) * (1 - joint)
    face = (u - size / 2) * tilt[..., 0] * 0.012 + (v - size / 2) * tilt[..., 1] * 0.012
    bare = np.maximum(gone, chip)
    h = smooth(ed, 0, 2.2) * 1.5 + face + 0.06 * grit - joint * 2 - cr * 2 - bare * 2.4 + bare * 0.8 * spectrum(n, seed + 6, 0.9, 8, 0.7)
    base = mix(hexc(c0), hexc(c1), ident) * (1 + 0.03 * mid + 0.02 * grit)[..., None]
    base = mix(base, hexc('#3a3833') * (1 + 0.2 * spectrum(n, seed + 7, 0.8, 5, 0.5))[..., None], bare)
    base = mix(base, hexc(grout), np.maximum(joint * 0.9, cr * 0.75))
    dirt = smooth(big + 0.7 * mid + 0.4 * (1 - smooth(ed, 0, 7)), 0.5, 2.2)
    base = mix(base, hexc('#23211c'), dirt * 0.55)
    s = lit(h, 0.55)
    wet = gloss * smooth(-big, -0.2, 2.2) * (1 - bare)
    save(name, base * (0.45 + 0.55 * s[..., None]) * (1 + wet * 0.16)[..., None])


def tiles():
    """Subway platform and shop floor: small, dirty, warm grey tiles."""
    tiled('tiles', 20, '#4b4a44', '#605e56', '#1c1a17', 111, 0.4, 0.0, 0.30)


def clinic():
    """Lab floor: large cool tiles, once spotless."""
    tiled('clinic', 6, '#525e61', '#5f6c6f', '#1a2123', 131, 1.0, 0.0, 0.34)


def acid():
    """Poison: a deep, glossy liquid with slow swirls. Quarter size, it is always moving."""
    n = 256
    a, b = spectrum(n, 141, 26, 150, 1.6), spectrum(n, 142, 26, 150, 1.6)
    y, x = np.mgrid[0:n, 0:n]
    f = spectrum(n, 143, 12, 110, 1.6)[(y + (b * 14).astype(int)) % n, (x + (a * 14).astype(int)) % n]
    f = blur(f, 1.6)
    base = mix(hexc('#10240a'), hexc('#2c5a12'), smooth(f, -1.7, 1.5))
    # Two currents that don't quite mix, and the sky mirrored on the swells.
    vein = np.exp(-((f - 0.35) / 0.13) ** 2) + 0.6 * np.exp(-((f + 0.75) / 0.10) ** 2)
    base = mix(base, hexc('#78b829'), np.clip(vein, 0, 1) * 0.42)
    s = lit(f * 5.0, 0.8)
    save('acid', base * (0.72 + 0.28 * s[..., None]) + (smooth(s, 1.25, 1.75) * 0.30)[..., None] * hexc('#c4f07a'))


def foam():
    """What swims on the poison: strings and rafts of small bubbles, on a clear ground."""
    n = 256
    warp = (spectrum(n, 151, 20, 90, 1.4), spectrum(n, 152, 20, 90, 1.4))
    d, _ = voronoi(n, 5, 153, warp, 9.0)
    band = np.exp(-(d / 7.0) ** 2) * smooth(spectrum(n, 154, 26, 120, 1.4), -0.5, 0.9)
    rng = np.random.default_rng(155)
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    light, al = np.zeros((n, n), np.float32), np.zeros((n, n), np.float32)
    left = 520
    for _ in range(30000):
        cx, cy = rng.random(2) * n
        if rng.random() > band[int(cy) % n, int(cx) % n] * 0.9 + 0.004:
            continue
        r = 0.9 + rng.random() ** 3 * 4.2
        dx, dy = (x - cx + n / 2) % n - n / 2, (y - cy + n / 2) % n - n / 2
        q = np.hypot(dx, dy)
        inside = smooth(-q, -r - 0.6, -r + 0.4)
        rim = np.clip(1 - np.abs(q - r + 0.7) / 0.95, 0, 1)
        shine = np.clip(1 - np.hypot(dx + r * 0.38, dy + r * 0.42) / max(0.7, r * 0.34), 0, 1)
        shade = np.clip(rim * (0.55 + 0.45 * np.clip((-dx - dy) / (r * 1.2) + 0.4, 0, 1)) + shine, 0, 1)
        light = light * (1 - inside) + np.maximum(shade, 0.25) * inside
        al = np.maximum(al * (1 - inside), np.maximum(rim * 0.8, np.maximum(shine, inside * 0.28)))
        left -= 1
        if not left:
            break
    save('foam', mix(hexc('#4c8c1a'), hexc('#dcff9c'), light), al)


ALL = {f.__name__: f for f in (asphalt, concrete, wear, grass, gravel, deck, snow, ice, tiles, clinic, acid, foam)}
if __name__ == '__main__':
    for k, f in ALL.items():
        if not ONLY or k in ONLY:
            f()
