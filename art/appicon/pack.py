"""Puts the queen's face on its backdrop and writes every icon size. Usage: python pack.py <face.png> <public dir>"""
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

face, out = Image.open(sys.argv[1]).convert('RGBA'), sys.argv[2]
S = 1024

# A hot core behind the head that falls off to night blue, with faint rays.
y, x = np.mgrid[0:S, 0:S].astype(np.float32) / S - 0.5
r = np.hypot(x, y + 0.02)
a = np.arctan2(y + 0.02, x)
ray = np.clip(np.sin(a * 12 + 0.26) * 6, -1, 1)
t = np.clip(r / 0.74 - ray * 0.028 * np.clip(r * 5 - 1, 0, 1), 0, 1)[..., None]
stops = [(0.0, (255, 226, 120)), (0.40, (250, 164, 28)), (0.74, (206, 78, 14)), (1.0, (104, 24, 18))]
bg = np.zeros((S, S, 3), np.float32)
for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
    k = np.clip((t - t0) / (t1 - t0), 0, 1)
    k = k * k * (3 - 2 * k)
    bg = np.where(t >= t0, np.array(c0) * (1 - k) + np.array(c1) * k, bg)
icon = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8)).convert('RGBA')



def put(size):
    """The head on the backdrop, `size` of the square wide."""
    w = round(S * size)
    head = face.resize((w, w), Image.LANCZOS)
    im = icon.copy()
    layer = Image.new('RGBA', (S, S))
    layer.paste(head, ((S - w) // 2, (S - w) // 2 + round(S * 0.015)))
    own = layer.getchannel('A')
    # Its shadow on the glow, then the head, then the light its eyes and mouth give off.
    dark = Image.new('L', (S, S), 0)
    dark.paste(own, (0, round(26 * size)))
    im.paste((34, 6, 14), (0, 0), dark.filter(ImageFilter.GaussianBlur(26)).point(lambda v: int(v * 0.62)))
    im.alpha_composite(layer)
    px = np.asarray(im.convert('RGB')).astype(np.float32)
    inside = np.asarray(own).astype(np.float32)[..., None] / 255
    hot = np.clip((px[..., :1] - 225) / 30, 0, 1) * np.clip((px[..., :1] - px[..., 2:3] - 110) / 60, 0, 1) * inside
    glow = Image.fromarray((px * hot).astype(np.uint8)).filter(ImageFilter.GaussianBlur(24))
    px = 255 - (255 - px) * (255 - np.asarray(glow).astype(np.float32) * 0.9) / 255
    return Image.fromarray(np.clip(px, 0, 255).astype(np.uint8))


full = put(1.06)
for n in (512, 192):
    full.resize((n, n), Image.LANCZOS).save(f'{out}/icon-{n}.png', optimize=True)
# Phones that cut icons to a circle or a drop use this one: all of the face is inside the middle 80 percent.
put(0.84).resize((512, 512), Image.LANCZOS).save(f'{out}/icon-mask-512.png', optimize=True)
# The browser tab gets rounded corners of its own.
tab = full.resize((256, 256), Image.LANCZOS).convert('RGBA')
m = Image.new('L', (1024, 1024), 0)
ImageDraw.Draw(m).rounded_rectangle((0, 0, 1023, 1023), 220, fill=255)
tab.putalpha(m.resize((256, 256), Image.LANCZOS))
tab.resize((64, 64), Image.LANCZOS).save(f'{out}/icon-64.png', optimize=True)
