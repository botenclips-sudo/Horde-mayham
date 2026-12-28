"""Turns the renders into the files the game ships.

  python pack.py <layers dir> <mask.exr> <logo.png> <src/assets dir> [title|dawn]
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import comp  # noqa: E402

layers, mask, logo, out, name = (sys.argv + ['title'])[1:6]


def webp(im, file, q, **k):
    p = os.path.join(out, file)
    im.save(p, 'WEBP', quality=q, method=6, **k)
    print(file, im.size, os.path.getsize(p) // 1024, 'KB')


if os.path.exists(f'{layers}/bg.png'):
    webp(Image.open(f'{layers}/bg.png').convert('RGB'), f'{name}-bg.webp', 74)
    he = Image.open(f'{layers}/hero.png').convert('RGBA')
    box = he.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
    print('hero box, share of the picture:', [round(v / s, 5) for v, s in zip(box, he.size * 2)])
    webp(he.crop(box), f'{name}-hero.webp', 82, alpha_quality=80)
    # The jacket on its own, as a stencil: alpha is where the skin's color goes. A quarter of the detail is plenty.
    a = Image.fromarray((np.clip(comp.load(mask)[..., 3], 0, 1) * 255).astype(np.uint8)).crop(box)
    a = a.resize((a.width // 2, a.height // 2), Image.LANCZOS)
    s = Image.new('RGBA', a.size, (255, 255, 255, 0))
    s.putalpha(a)
    webp(s, f'{name}-jacket.webp', 60, alpha_quality=70)
    if os.path.exists(f'{layers}/air.png'):
        air = Image.open(f'{layers}/air.png').convert('RGBA')
        box = air.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox()
        print('box in the air:', [round(v / s, 5) for v, s in zip(box, air.size * 2)])
        webp(air.crop(box), f'{name}-air.webp', 80, alpha_quality=80)
        # Everything in one small picture, for the build that is a single file.
        all_ = Image.open(f'{layers}/bg.png').convert('RGBA')
        all_.alpha_composite(air)
        all_.alpha_composite(he)
        webp(all_.convert('RGB').resize((1200, 1200 * he.height // he.width), Image.LANCZOS), f'{name}-small.webp', 60)
if os.path.exists(logo):
    im = Image.open(logo).convert('RGBA')
    box = im.getbbox()
    pad = 34
    im = im.crop((box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad))
    # A soft dark halo, so the letters stand on any sky.
    a = im.getchannel('A')
    halo = Image.new('RGBA', im.size, (4, 8, 14, 0))
    halo.putalpha(a.filter(ImageFilter.GaussianBlur(11)).point(lambda v: int(min(255, v * 1.3) * 0.72)))
    halo.alpha_composite(im)
    webp(halo.resize((halo.width * 2 // 3, halo.height * 2 // 3), Image.LANCZOS), 'logo.webp', 84, alpha_quality=80)
