"""Glow, tone curve and color for the title picture.

  python comp.py preview <all.exr> <out.png>
  python comp.py layers <bg.exr> <hero.exr> <out dir> [<air.exr> <ghost.exr>]      the last two: dawn.py's helicopter
"""
import os
import sys

import bpy
import numpy as np
from PIL import Image


def load(path):
    im = bpy.data.images.load(os.path.abspath(path))
    im.colorspace_settings.name = 'Non-Color'
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[::-1].copy()


def blur(a, s):
    """Gaussian through the frequency domain, edges held. Wide ones run on a small copy."""
    k = max(1, int(s // 5))
    h, w = a.shape[:2]
    if k > 1:
        im = np.stack([np.asarray(Image.fromarray(a[..., i], 'F').resize((max(8, w // k), max(8, h // k)), Image.BOX)) for i in range(a.shape[2])], -1)
        q = blur(im, s / k)
        return np.stack([np.asarray(Image.fromarray(q[..., i], 'F').resize((w, h), Image.BICUBIC)) for i in range(a.shape[2])], -1)
    r = max(1, int(s * 3))
    x = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2).astype(np.float32)
    x /= x.sum()
    for ax in (0, 1):
        pad = [(0, 0)] * 3
        pad[ax] = (r, r)
        p = np.pad(a, pad, 'edge')
        p = np.moveaxis(p, ax, 0)
        out = sum(x[i] * p[i:i + a.shape[ax]] for i in range(2 * r + 1))
        a = np.moveaxis(out, 0, ax)
    return a


def glow(rgb, W, k=1.0):
    hot = np.minimum(np.maximum(rgb - 0.85, 0), 26)
    u = W / 1920
    return k * (0.16 * blur(hot, 5 * u) + 0.10 * blur(hot, 16 * u) + 0.060 * blur(hot, 48 * u) + 0.034 * blur(hot, 130 * u))


def tone(c, exposure=1.0):
    """Khronos PBR Neutral, so the eyes and the fire keep their color, then a gentle film curve and grade."""
    c = np.maximum(c, 0) * exposure
    m = c.min(-1, keepdims=True)
    off = np.where(m < 0.08, m - 6.25 * m * m, 0.04)
    c = c - off
    p = c.max(-1, keepdims=True)
    start, desat = 0.76, 0.12
    d = 1 - start
    np_ = 1 - d * d / (p + d - start)
    q = c * np_ / np.maximum(p, 1e-6)
    g = 1 - 1 / (desat * (p - np_) + 1)
    c = np.where(p < start, c, q * (1 - g) + np_ * g)
    c = np.clip(c, 0, 1)
    s = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
    # Film curve: deeper shadows, same whites.
    s = s + 0.13 * (s - 0.42) * (1 - (2 * s - 1) ** 2) * 1.6
    l = (s @ np.array([0.2126, 0.7152, 0.0722], np.float32))[..., None]
    s = l + (s - l) * 1.16
    # Cold shadows, warm lights.
    s = s + (1 - l) ** 3 * np.array([-0.012, 0.004, 0.020]) + l ** 2 * np.array([0.020, 0.004, -0.018])
    return np.clip(s, 0, 1)


def save(a, path):
    n = np.random.default_rng(1).normal(0, 0.0035, a.shape[:2])[..., None]  # a breath of grain against banding
    a = a.copy()
    a[..., :3] += n
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path)


if __name__ == '__main__':
    E = float(os.environ.get('EXPOSE', 1.0))
    if sys.argv[1] == 'preview':
        a = load(sys.argv[2])[..., :3]
        save(tone(a + glow(a, a.shape[1]), E), sys.argv[3])
    else:
        bg, he, out = load(sys.argv[2])[..., :3], load(sys.argv[3]), sys.argv[4]
        os.makedirs(out, exist_ok=True)
        W = bg.shape[1]
        a = he[..., 3:4]
        light = he[..., :3]  # premultiplied
        # The flash shines on what is behind the soldier. The soldier only catches glow from lights they don't cover.
        own = glow(light, W)
        save(tone(bg + glow(bg, W) + own, E), f'{out}/bg.png')
        col = light / np.maximum(a, 1e-4) + (glow(bg * (1 - a), W) + own) * 0.55
        rgba = np.concatenate([tone(col, E), a], -1)
        save(rgba, f'{out}/hero.png')
        if len(sys.argv) > 5:
            # The helicopter hangs in the haze: what it adds to the picture without it, divided by how much it covers.
            air, a = load(sys.argv[5])[..., :3], load(sys.argv[6])[..., 3:4]
            disc = blur(a, 1.6)
            a = np.where((a > 0.01) & (a < 0.9), disc, a)  # the rotor comes out grainy
            col = np.clip((air - bg * (1 - a)) / np.maximum(a, 0.02), 0, 30)
            save(np.concatenate([tone(col + glow(np.where(a > 0, air, bg), W), E), np.where(a > 0.012, a, 0)], -1), f'{out}/air.png')
