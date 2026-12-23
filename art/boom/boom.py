"""Explosions, seen from straight above: a rolling volume of fire that cools into smoke, marched through
pixel by pixel. Two flipbooks: fire (barrels, grenades, rockets) and poison (bursting bloaters).

  python boom.py <src/assets>          needs numpy, scipy, pillow; about a minute on 4 cores
  PX=128 STEPS=24 python boom.py out   quick look

A sheet holds 16 pictures in 4 rows. They are not evenly spaced in time: the start is fast and gets
more of them. `PACE` must match src/boom.ts.
"""
import math
import os
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

PX = int(os.environ.get('PX', 256))
STEPS = int(os.environ.get('STEPS', 60))
FRAMES, COLS = 16, 4
PACE = 0.62        # picture = (FRAMES - 1) * t ** PACE
N = 128            # size of the noise volume
LIGHT = np.array([-0.50, -0.55, 0.67])


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def perlin(res, seed):
    """Seamless gradient noise with `res` cells along each side."""
    r = np.random.default_rng(seed)
    g = r.normal(size=(res, res, res, 3)).astype(np.float32)
    g /= np.linalg.norm(g, axis=-1, keepdims=True)
    u = (np.arange(N, dtype=np.float32) + 0.5) / N * res
    i = np.floor(u).astype(int)
    f = u - i
    w = f * f * f * (f * (f * 6 - 15) + 10)
    out = np.zeros((N, N, N), np.float32)
    for dz in (0, 1):
        for dy in (0, 1):
            for dx in (0, 1):
                gg = g[np.ix_((i + dz) % res, (i + dy) % res, (i + dx) % res)]
                d = gg[..., 0] * (f - dx)[None, None, :] + gg[..., 1] * (f - dy)[None, :, None] + gg[..., 2] * (f - dz)[:, None, None]
                k = (w if dx else 1 - w)[None, None, :] * (w if dy else 1 - w)[None, :, None] * (w if dz else 1 - w)[:, None, None]
                out += d * k
    return out


def volumes():
    """Billows (round puffs with dark creases) and plain clouds, both 0..1."""
    bil = sum(np.abs(perlin(4 * 2 ** k, 10 + k)) * 2.0 / 1.75 ** k for k in range(4))
    fbm = sum(perlin(4 * 2 ** k, 30 + k) / 1.9 ** k for k in range(4))
    bil = (bil - bil.min()) / (np.percentile(bil, 99.7) - bil.min())
    fbm = (fbm - fbm.mean()) / fbm.std() * 0.22 + 0.5
    return np.clip(bil, 0, 1).astype(np.float32), np.clip(fbm, 0, 1).astype(np.float32)


def look(vol, x, y, z):
    s = np.broadcast_shapes(np.shape(x), np.shape(y), np.shape(z))
    c = np.stack([np.broadcast_to(v, s).ravel() * N for v in (z, y, x)])
    return map_coordinates(vol, c, order=1, mode='grid-wrap').reshape(s)


FIRE = dict(ramp=[(0.0, (0, 0, 0)), (0.30, (0.20, 0.012, 0.002)), (0.48, (0.85, 0.11, 0.012)), (0.66, (1.25, 0.42, 0.05)), (0.84, (1.45, 0.92, 0.30)), (1.05, (1.6, 1.45, 0.95))],
            smoke=(0.072, 0.064, 0.061), lit=(0.38, 0.39, 0.45), under=(1.0, 0.27, 0.035), dust=(0.13, 0.11, 0.09), life=1.0, seed=0.0)
POISON = dict(ramp=[(0.0, (0, 0, 0)), (0.30, (0.025, 0.09, 0.006)), (0.48, (0.13, 0.42, 0.02)), (0.66, (0.34, 0.86, 0.07)), (0.84, (0.72, 1.15, 0.26)), (1.05, (1.15, 1.35, 0.72))],
              smoke=(0.034, 0.058, 0.018), lit=(0.28, 0.42, 0.17), under=(0.32, 0.95, 0.06), dust=(0.07, 0.12, 0.03), life=0.92, seed=0.37)


def ramp(k, T):
    xs = [a for a, _ in k]
    return np.stack([np.interp(T, xs, [c[i] for _, c in k]) for i in range(3)], -1)


def frame(job):
    kind, i, bil, fbm = job
    K = dict(fire=FIRE, poison=POISON)[kind]
    t = (i / (FRAMES - 1)) ** (1 / PACE)
    u = (np.arange(PX, dtype=np.float32) + 0.5) / PX * 2 - 1
    X, Y = np.meshgrid(u, u)
    grow = 1 - (1 - t) ** 3.6
    R = 0.20 + 0.60 * grow
    span = 0.42 + 0.58 * grow          # the noise swells with the ball
    heat = 1.30 * math.exp(-2.9 * t * K['life'] ** -1) + 0.10 * (1 - t)
    gone = smooth(np.float32(t), 0.26, 0.92)
    s = K['seed']

    def density(x, y, z, fine=True):
        r = np.sqrt(x * x + y * y + z * z * 1.25)
        k = 0.36 / span
        b = look(bil, x * k + s, y * k + 0.13 * t, z * k - 0.30 * t + s)
        edge = R * (0.66 + 0.62 * b)
        d = smooth(edge - r, -0.02, 0.13)
        c = look(fbm, x * k * 1.7 + 0.31, y * k * 1.7 + s, z * k * 1.7 - 0.45 * t) if fine else 0.5
        # It tears open while it thins out.
        d = d * smooth(c, gone * 0.78 - 0.16, gone * 0.78 + 0.10) if fine else d * (1 - 0.6 * gone)
        return d, b, c, r

    jitter = np.random.default_rng(i).uniform(-0.5, 0.5, (PX, PX)).astype(np.float32)
    col = np.zeros((PX, PX, 3), np.float32)
    through = np.ones((PX, PX), np.float32)
    dz = 2.0 / STEPS
    sigma = 11.0 * (1 - 0.62 * gone)
    for j in range(STEPS):
        z0 = 1 - (j + 0.5) * dz
        live = through > 0.01
        if abs(z0) > R * 1.30 + dz or not live.any():
            continue
        x, y = X[live], Y[live]
        # Every ray starts a little off, or the steps would show as terraces.
        z = z0 + jitter[live] * dz
        d, b, c, r = density(x, y, z)
        on = d > 0.004
        if not on.any():
            continue
        q = np.zeros((live.sum(), 3), np.float32)
        a = np.zeros(live.sum(), np.float32)
        x, y, z, d, b, c, r = x[on], y[on], z[on], d[on], b[on], c[on], r[on]
        # Puffs cool from their tips inwards; the creases stay hot the longest.
        T = heat * (1.22 - 0.42 * r / R) - (0.10 + 0.62 * min(1, t * 2.4)) * (b - 0.30) + 0.30 * (c - 0.5)
        T = np.where(r < R * 0.5, np.maximum(T, heat * 0.9), T)
        shade = 0
        for h, w in ((0.07, 0.40), (0.20, 0.60)):
            shade = shade + w * density(x + LIGHT[0] * h, y + LIGHT[1] * h, z + LIGHT[2] * h, False)[0]
        moon = np.exp(-2.6 * shade)
        glow = np.exp(-1.7 * r / R) * heat
        body = np.array(K['smoke'], np.float32) * (0.45 + 0.75 * (1 - b))[:, None]
        body = body * (0.55 + moon[:, None] * np.array(K['lit'], np.float32) * 4.6) + np.array(K['under'], np.float32) * (glow * 0.16 * (0.4 + 0.6 * b))[:, None]
        q[on] = ramp(K['ramp'], T) * 1.05 + body
        a[on] = 1 - np.exp(-d * sigma * dz * 4)
        w = through[live] * a
        col[live] += q * w[:, None]
        through[live] -= w
    al = 1 - through
    fade = 1 - 0.35 * smooth(np.float32(t), 0.30, 0.55) - 0.65 * smooth(np.float32(t), 0.50, 1.0)
    # Dust racing outwards along the ground, underneath it all.
    rr = np.hypot(X, Y)
    n = look(fbm, X * 0.5 + s, Y * 0.5, np.float32(0.1 + 0.1 * t))
    Rd = 0.30 + 0.62 * (1 - (1 - t) ** 3.0)
    dust = np.exp(-((rr - Rd) / (0.05 + 0.10 * grow)) ** 2) * smooth(n, 0.30, 0.72) * (1 - smooth(np.float32(t), 0.10, 0.62)) * 0.55 * smooth(np.float32(t), 0.0, 0.03)
    dust = dust * (1 - smooth(rr, 0.9, 1.0))
    col = col + (through * dust)[..., None] * np.array(K['dust'], np.float32) * (1 + 1.6 * heat)
    al = (al + through * dust) * fade
    col = col * fade
    # Keep hot colors hot: roll off instead of clipping.
    rgb = col / np.maximum(al, 1e-4)[..., None]
    rgb = 1 - np.exp(-rgb * 1.55)
    rgb = np.clip(rgb, 0, 1) ** (1 / 1.22)
    grey = rgb.mean(-1, keepdims=True)
    rgb = np.clip(grey + (rgb - grey) * 1.12, 0, 1)
    al = al * (1 - smooth(rr, 0.93, 0.995))
    im = np.dstack([rgb * al[..., None], al])
    im = gaussian_filter(im, (0.45, 0.45, 0))
    a = im[..., 3:4]
    out = np.dstack([np.where(a > 1e-3, im[..., :3] / np.maximum(a, 1e-3), 0), a])
    return i, (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    bil, fbm = volumes()
    for kind in sys.argv[2:] or ('fire', 'poison'):
        rows = math.ceil(FRAMES / COLS)
        sheet = Image.new('RGBA', (COLS * PX, rows * PX))
        with Pool(4) as pool:
            for i, a in pool.imap_unordered(frame, [(kind, i, bil, fbm) for i in range(FRAMES)]):
                sheet.paste(Image.fromarray(a, 'RGBA'), (i % COLS * PX, i // COLS * PX))
        f = os.path.join(out, f'boom-{kind}.webp')
        sheet.save(f, 'WEBP', quality=80, alpha_quality=80, method=6)
        print(kind, sheet.size, os.path.getsize(f) // 1024, 'KB')
