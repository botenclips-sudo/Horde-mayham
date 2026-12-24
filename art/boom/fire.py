"""A fire that never ends: 16 pictures in a circle, for whatever burns. Seen from above and a little from the
front, so its tongues reach up the screen. Same noise, same marching as the explosions in boom.py.

  python fire.py <src/assets>          needs numpy, scipy, pillow; half a minute on 4 cores
  STEPS=30 python fire.py /tmp/out     quick look
"""
import math
import os
import sys
from multiprocessing import Pool

import numpy as np
from boom import FIRE, look, ramp, smooth, volumes
from PIL import Image
from scipy.ndimage import gaussian_filter

W, H = 112, 144                 # one picture; src/fire.ts reads them back from the sheet
FRAMES, COLS = 16, 8
STEPS = int(os.environ.get('STEPS', 70))
TALL = 1.75                     # how high it reaches, in radii of what burns
LEAN = 0.95                     # how much of that height you see
SUB = 2


def frame(job):
    i, bil, fbm = job
    t = i / FRAMES
    w, h = W * SUB, H * SUB
    k = 2.3 / w                 # world units per pixel: the picture is 2.3 radii wide
    X, Y = np.meshgrid((np.arange(w, dtype=np.float32) + 0.5 - w / 2) * k, (np.arange(h, dtype=np.float32) + 0.5 - h) * k + 0.62)
    jitter = np.random.default_rng(i).uniform(-0.5, 0.5, (h, w)).astype(np.float32)
    col = np.zeros((h, w, 3), np.float32)
    through = np.ones((h, w), np.float32)
    dz = TALL / STEPS
    for j in range(STEPS):
        z = TALL - (j + 0.5 + jitter) * dz
        q = np.clip(z / TALL, 0, 1)
        x, y = X, Y + z * LEAN
        # The hot air drags the noise upwards; one whole turn of it is one round of the film.
        up = z * 0.30 - t
        sway = look(fbm, x * 0.20 + 0.4, y * 0.20, up + 0.2) - 0.5
        sway2 = look(fbm, x * 0.20 + 0.9, y * 0.20 + 0.5, up + 0.7) - 0.5
        x = x + sway * 1.35 * q ** 0.8
        y = y + sway2 * 0.9 * q ** 0.8
        # Tongues: noise that is stretched along the way up, so it tears into strands and not into puffs.
        c = look(fbm, x * 0.85 + 0.31, y * 0.85, up * 1.0)
        b = look(bil, x * 0.55, y * 0.55, up * 1.0 + 0.5)
        r = np.hypot(x, y * 1.1)
        R = 0.66 * (1 - q) ** 0.75 * smooth(q, -0.10, 0.10)
        reach = 1.0 - 1.5 * np.clip(0.62 - c, 0, 1)      # some strands climb high, some stay low
        edge = R * np.clip(reach, 0.05, 1.3) - 0.10 * b * q
        d = smooth(edge - r, -0.02, 0.10)
        rim = np.clip(r / np.maximum(edge, 0.04), 0, 1.2)
        T = 0.96 - 0.44 * q - 0.54 * rim ** 2.0 * (0.8 + 0.2 * q) + 0.62 * (c - 0.5) - 0.16 * smooth(q, 0.16, 0.0)
        a = 1 - np.exp(-d * 6.5 * dz * (1.15 - 0.6 * q))
        e = ramp(FIRE['ramp'], np.clip(T, 0, 1.02)) * 1.2
        # Cold tips are thin, or they would look like brown paper.
        a = a * smooth(T, 0.22, 0.56)
        lay = through * a
        col += e * lay[..., None]
        through -= lay
    al = 1 - through
    rgb = col / np.maximum(al, 1e-4)[..., None]
    rgb = np.clip(1 - np.exp(-rgb * 1.75), 0, 1) ** (1 / 1.18)
    grey = rgb.mean(-1, keepdims=True)
    rgb = np.clip(grey + (rgb - grey) * 1.25, 0, 1)
    im = gaussian_filter(np.dstack([rgb * al[..., None], al]), (0.8, 0.8, 0))
    im = im.reshape(H, SUB, W, SUB, 4).mean((1, 3))
    a = im[..., 3:]
    out = np.dstack([np.where(a > 1e-3, im[..., :3] / np.maximum(a, 1e-3), 0), a])
    return i, (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    bil, fbm = volumes()
    sheet = Image.new('RGBA', (COLS * W, math.ceil(FRAMES / COLS) * H))
    with Pool(int(os.environ.get('P', 4))) as pool:
        for i, a in pool.imap_unordered(frame, [(i, bil, fbm) for i in range(FRAMES)]):
            sheet.paste(Image.fromarray(a, 'RGBA'), (i % COLS * W, i // COLS * H))
    f = os.path.join(sys.argv[1], 'fire.webp')
    sheet.save(f, 'WEBP', quality=82, alpha_quality=82, method=6)
    print(sheet.size, os.path.getsize(f) // 1024, 'KB')
