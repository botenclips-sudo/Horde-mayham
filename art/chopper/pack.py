"""Packs the helicopter for the game. Usage: python pack.py <renders dir> <chopper.webp>

One sheet: the body, the spinning rotor, their shadows, the position lights and a ring of blown dust.
Where each sits is written down in src/chopper.ts.
"""
import sys

import numpy as np
from PIL import Image, ImageFilter

src, out = sys.argv[1:3]
W, H = 1412, 436


def premul(path):
    a = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32) / 255
    return np.dstack([a[..., :3] * a[..., 3:], a[..., 3]])


def picture(pm):
    al = pm[..., 3:]
    return Image.fromarray((np.clip(np.dstack([pm[..., :3] / np.maximum(al, 1e-4), al]), 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')


def turned(pm, deg):
    """Rotates a premultiplied picture around its middle."""
    return np.dstack([np.asarray(Image.fromarray(pm[..., c]).rotate(deg, Image.BICUBIC)) for c in range(4)])


def spin(still):
    """Four blades smeared over the turn they make in one frame, on a faint disc of all the rest."""
    n, arc = 44, 30
    k = np.linspace(-1, 1, n)
    w = np.clip((1 - np.abs(k)) * 2.2, 0, 1)
    w /= w.sum()
    smear = sum(turned(still, arc / 2 * a) * b for a, b in zip(k, w))
    disc = sum(turned(still, 90 * i / 60) for i in range(60)) / 60
    return smear * 1.9 + disc * 0.9


def dust(n=320):
    """Air pushed down by the rotor: streaks running outward from a clear middle, denser at the front."""
    rng = np.random.default_rng(7)
    y, x = (np.mgrid[:n, :n] - (n - 1) / 2) / (n / 2)
    r, a = np.hypot(x, y), np.arctan2(y, x)
    t = np.zeros((n, n))
    for f, k in ((7, 1.0), (13, 0.8), (29, 0.7), (53, 0.45)):
        ph, tw = rng.uniform(0, 6.28, 2)
        t += k * np.sin(a * f + ph + r * (9 + tw) + 1.6 * np.sin(a * (f // 3 + 2) + tw * 3))
    streak = np.clip(0.42 + t * 0.24, 0, 1)
    noise = Image.fromarray((rng.random((40, 40)) * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC).filter(ImageFilter.GaussianBlur(3))
    puff = np.asarray(noise).astype(float) / 255
    ring = np.exp(-((r - 0.74) / 0.15) ** 2) + 0.35 * np.exp(-((r - 0.48) / 0.16) ** 2)
    al = np.clip(ring * (0.25 + 0.75 * streak) * (0.45 + 1.1 * (puff - 0.2)), 0, 1) * np.clip((1 - r) * 9, 0, 1)
    al = np.asarray(Image.fromarray((al * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.9))).astype(np.float32) / 255
    return np.dstack([al * 0.80, al * 0.76, al * 0.68, al])


def lamp(rgb, n=36):
    y, x = (np.mgrid[:n, :n] - (n - 1) / 2) / (n / 2)
    r = np.hypot(x, y)
    a = np.clip(1 - r, 0, 1) ** 2.2
    core = np.clip(1 - r * 5, 0, 1)
    return np.dstack([np.clip(a * c + core, 0, 1) for c in rgb] + [np.clip(a + core, 0, 1)])


def shade(pm, size, blur):
    al = Image.fromarray((np.clip(pm[..., 3], 0, 1) * 255).astype(np.uint8)).resize(size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(al).astype(np.float32) / 255
    return np.dstack([a * 0, a * 0, a * 0, a])


def fit(pm, size):
    return np.dstack([np.asarray(Image.fromarray(pm[..., c]).resize(size, Image.LANCZOS)) for c in range(4)])


body = premul(f'{src}/body.png')
rotor = spin(premul(f'{src}/rotor.png'))
sheet = np.zeros((H, W, 4), np.float32)


def put(pm, x, y):
    sheet[y:y + pm.shape[0], x:x + pm.shape[1]] = np.clip(pm, 0, 1)


put(fit(body, (648, 324)), 0, 0)
put(fit(rotor, (436, 436)), 652, 0)
put(dust(), 1092, 0)
put(shade(body, (216, 108), 2.2), 0, 328)
put(shade(rotor, (108, 108), 1.0), 220, 328)
for i, c in enumerate(((1.0, 0.12, 0.08), (0.10, 1.0, 0.30), (0.95, 0.97, 1.0))):
    put(lamp(c), 332 + i * 40, 328)
im = picture(sheet)
im.save(out, quality=88, alpha_quality=88, method=6, exact=False)
im.save(f'{src}/sheet.png')
print(im.size)
