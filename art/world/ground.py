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
    n = N
    dome, tone, gap = aggregate(n, 170, 2)
    grain = spectrum(n, 1, 0.5, 3, 0.1)
    mid = spectrum(n, 3, 8, 70, 1.2)
    big = spectrum(n, 4, 70, 420, 1.3)
    cr = crack_map(n, 3, 11, 30, 1.25, 0.62)
    fine = crack_map(n, 7, 31, 16, 0.75, 0.42)
    crack = np.maximum(cr, fine * 0.7)
    lip = np.clip(blur(crack, 2.2) * 2.2, 0, 1)
    h = dome * 0.55 + grain * 0.12 + mid * 0.5 - lip * 1.4 - crack * 3
    s = lit(h, 0.5)
    base = mix(hexc('#34383f'), hexc('#464a51'), smooth(big, -1.5, 1.5))
    # Each stone has its own grey; a few are pale, the worn patches show more of them.
    worn = smooth(mid + big * 0.5, -0.6, 1.6)
    base = base * (0.8 + 0.42 * tone[..., None])
    pale = smooth(tone, 0.86, 0.95) * (0.25 + 0.75 * worn) * dome
    base = mix(base, hexc('#8d8e8b'), pale * 0.62)
    base = mix(base, hexc('#1f2226'), gap * 0.5)
    rgb = base * (0.45 + 0.55 * s[..., None])
    rgb = rgb * (1 - crack[..., None] * 0.8)
    # Pale dust along the cracks.
    dust = np.clip(blur(crack, 4) * 1.5 - crack * 1.2, 0, 1)
    rgb = mix(rgb, hexc('#6a675e'), dust * 0.3)
    save('asphalt', rgb)


ALL = {'asphalt': asphalt}
if __name__ == '__main__':
    for k, f in ALL.items():
        if not ONLY or k in ONLY:
            f()
