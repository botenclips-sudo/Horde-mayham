"""The picture chat apps show under a link to the game: 1200 x 630, from the shipped title layers.

  python share.py ../../src/assets ../../public/share.jpg
"""
import sys

import numpy as np
from PIL import Image, ImageFilter

src, out = sys.argv[1:3]
HERO_BOX = (0.35, 0.18889)  # left and top of the soldier's layer, as in src/title.ts
W, H = 1200, 630


def layer(name):
    return Image.open(f'{src}/{name}.webp').convert('RGBA')


pic = layer('title-bg')
pic.alpha_composite(layer('title-hero'), (round(HERO_BOX[0] * pic.width), round(HERO_BOX[1] * pic.height)))
# The soldier in the middle, the queen on the right, room for the logo on the left.
h = pic.height
w = round(h * W / H)
x = 112
pic = pic.crop((x, 0, x + w, h)).resize((W, H), Image.LANCZOS).convert('RGB')

# Shade under the logo, top left.
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
d = np.hypot((xx - 210) / 520, (yy - 120) / 300)
k = 1 - 0.62 * np.clip(1 - d, 0, 1)[..., None]
pic = Image.fromarray((np.asarray(pic) * k).astype(np.uint8)).convert('RGBA')
logo = layer('logo')
lw = 456
logo = logo.resize((lw, round(logo.height * lw / logo.width)), Image.LANCZOS)
at = (30, 28)
sh = Image.new('L', pic.size, 0)
sh.paste(logo.getchannel('A'), (at[0], at[1] + 8))
pic.paste((4, 8, 14), (0, 0), sh.filter(ImageFilter.GaussianBlur(14)).point(lambda v: int(v * 0.8)))
pic.alpha_composite(logo, at)
pic.convert('RGB').save(out, quality=84, optimize=True, progressive=True)
