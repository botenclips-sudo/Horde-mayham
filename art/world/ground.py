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


ALL = {'asphalt': asphalt, 'concrete': concrete, 'wear': wear}
if __name__ == '__main__':
    for k, f in ALL.items():
        if not ONLY or k in ONLY:
            f()
