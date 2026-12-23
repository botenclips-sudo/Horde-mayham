"""Snow on the wind and frost on glass. Usage: python storm.py <storm.webp> [preview.png]

One grey sheet, white = snow. Left to right: `drift`, wisps of blown snow (512 x 256, repeats both ways, the wind
blows along x), and `frost`, ice ferns growing out of the upper left corner of the screen (320 x 320).
src/world/storm.ts turns white into opaque.
"""
import math
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates

W, H, F = 512, 256, 320


def noise(cx, cy, seed, octaves=3, rough=0.5):
    """Soft noise that repeats, stretched `cx` by `cy` pixels."""
    rng = np.random.default_rng(seed)
    out, amp, total = np.zeros((H, W)), 1.0, 0.0
    for o in range(octaves):
        gw, gh = max(2, round(W / cx * 2 ** o)), max(2, round(H / cy * 2 ** o))
        g = np.pad(rng.random((gh, gw)), 2, mode='wrap')
        yy, xx = np.meshgrid(np.arange(H) * gh / H, np.arange(W) * gw / W, indexing='ij')
        out += amp * map_coordinates(g, [yy + 2, xx + 2], order=3)
        total += amp
        amp *= rough
    return np.clip(out / total, 0, 1)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bent(img, dy, dx):
    yy, xx = np.meshgrid(np.arange(H), np.arange(W), indexing='ij')
    return map_coordinates(img, [yy + dy, xx + dx], order=1, mode='grid-wrap')


def drift():
    sway = (noise(190, 70, 1, 2) - 0.5) * 46
    out = np.zeros((H, W))
    for i, (cx, cy, power, a) in enumerate([(150, 9, 7, 0.75), (90, 5, 9, 0.6), (230, 20, 3.5, 0.5)]):
        # Where noise crosses its middle there is a thin line: stretched along the wind, those are the wisps.
        ridge = (1 - np.abs(2 * noise(cx, cy, 10 + i, 2, 0.45) - 1)) ** power
        out = np.maximum(out, bent(ridge, sway * (1 - 0.2 * i), 0) * a)
    # Snow comes in clouds with clear air between them.
    cloud = smooth(0.34, 0.72, bent(noise(150, 52, 4, 3), sway * 0.8, 0))
    out = out * (0.12 + 0.88 * cloud) + 0.20 * cloud * noise(40, 14, 5, 3)
    # Single grains that catch the light.
    rng = np.random.default_rng(8)
    grains = np.zeros((H, W))
    for _ in range(420):
        grains[rng.integers(H), rng.integers(W)] = rng.uniform(0.4, 1)
    grains = gaussian_filter(grains, (0.55, 3.2), mode='wrap')
    return np.clip(out + grains / grains.max() * 0.7 * (0.3 + 0.7 * cloud), 0, 1)


def fern(d, rng, x, y, a, length, width, depth, bright):
    """One frond: a stem that bends a little, with side needles at 60 degrees, longest low on the stem."""
    n = max(4, int(length / (13 if depth > 1 else 9)))
    bend = rng.uniform(-0.5, 0.5) / n
    step = length / n
    for i in range(n):
        x2, y2 = x + math.cos(a) * step, y + math.sin(a) * step
        k = 1 - i / n
        d.line((x, y, x2, y2), fill=int(255 * bright * (0.4 + 0.6 * k)), width=max(1, round(width * (0.35 + 0.65 * k))))
        if depth and i:
            for s in (-1, 1):
                if rng.random() < 0.94:
                    fern(d, rng, x2, y2, a + s * rng.uniform(0.95, 1.08), length * 0.34 * (0.25 + 0.75 * k) * rng.uniform(0.75, 1.1), width * 0.55, depth - 1, bright * 0.8)
        x, y, a = x2, y2, a + bend


def frost():
    ss = 3
    n = F * ss
    rng = random.Random(12)
    v = np.zeros((F, F))
    for i in range(24):
        # Along both edges, the longest ones close to the corner, all leaning inward. Every frond is its own
        # sheet of ice: where two cross you see the front one, not a white patch.
        along = ((i // 2) / 12 + rng.uniform(0, 0.06)) ** 1.1
        size = (1 - along) ** 0.7 * rng.uniform(0.34, 0.62) + 0.07
        a = math.pi / 2 - rng.uniform(0.15, 1.0)
        x, y = along * n * 0.96, -4.0
        if i % 2:
            x, y, a = y, x, math.pi / 2 - a
        lines = Image.new('L', (n, n), 0)
        fern(ImageDraw.Draw(lines), rng, x, y, a, size * n * 0.75, 6.0, 2, rng.uniform(0.6, 1))
        one = np.asarray(lines.resize((F, F), Image.LANCZOS)).astype(np.float64) / 255
        body = np.clip(gaussian_filter(one, 3.2) * 2.2, 0, 1)
        v = v * (1 - 0.72 * body) + one * 0.9 + body * 0.10
    v = np.clip(v, 0, 1)
    yy, xx = np.mgrid[0:F, 0:F] / F
    # Between the needles the glass is clouded, most in the corner.
    near = np.clip(1 - np.hypot(xx, yy) / 0.8, 0, 1)
    edge = np.clip(1 - np.minimum(xx, yy) / 0.12, 0, 1) * np.clip(1.05 - np.maximum(xx, yy), 0, 1)
    fog = gaussian_filter(v, 9) * 0.55 + 0.42 * near ** 2 + 0.30 * edge ** 2
    fade = smooth(1.0, 0.72, np.maximum(xx, yy))
    return np.clip((v * 0.8 + fog * 0.55) * fade, 0, 1)


sheet = np.zeros((max(H, F), W + 2 + F))
sheet[:H, :W] = drift()
sheet[:F, W + 2:] = frost()
im = Image.fromarray((sheet * 255 + 0.5).astype(np.uint8))
im.convert('RGB').save(sys.argv[1], quality=80, method=6)
if len(sys.argv) > 2:
    # Two tiles of drift and the frost, over a night-blue ground.
    g = np.zeros((F, W * 2 + 8 + F, 3)) + np.array([0.20, 0.25, 0.33])
    m = np.zeros(g.shape[:2])
    m[:H, :W] = m[:H, W:W * 2] = sheet[:H, :W]
    m[:F, W * 2 + 8:] = sheet[:F, W + 2:]
    Image.fromarray(((g + (np.array([0.92, 0.96, 1]) - g) * m[..., None]) * 255).astype(np.uint8)).save(sys.argv[2])
