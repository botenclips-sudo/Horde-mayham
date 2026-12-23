"""Packs the tools. Usage: python pack.py <renders dir> <tools.webp> <toolAtlas.ts>

Each picture keeps its middle, so the game can turn it on the spot, and gets a soft shadow of its own.
"""
import json
import os
import re
import sys

import numpy as np
from PIL import Image, ImageFilter

src, out, ts = sys.argv[1:4]
here = os.path.dirname(os.path.abspath(__file__))
NAMES = re.findall(r"'(\w+)': \(\w+, (?:True|False)\)", open(f'{here}/things.py').read())
PX = 4  # pixels per game unit
SOFT = 1.5  # the same for shadows: they are blurred anyway
WIDTH = 640
# How far these turn in one frame, in degrees. The smear of that turn makes them look fast.
SPIN = {'saw': 17, 'saw_ice': 17, 'glaive': 26}


def smear(im, turn):
    """Trails the picture's own turn behind it. (It turns clockwise in the game.)"""
    n = 12
    sheet = np.zeros((im.height, im.width, 4), np.float32)
    for i in range(1, n + 1):
        q = np.asarray(im.rotate(turn * i / n, Image.BICUBIC)).astype(np.float32) / 255
        sheet += q * (1 - i / (n + 1)) * 1.5 / n
    a = np.asarray(im).astype(np.float32) / 255
    return Image.fromarray((np.clip(a + sheet * (1 - a[..., 3:]), 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBa')


items = {}
for n in NAMES:
    im = Image.open(f'{src}/{n}.png').convert('RGBa')
    px = json.load(open(f'{src}/{n}.json'))['px']
    k, W, H = PX / px, im.width / px, im.height / px
    if n in SPIN:
        im = smear(im, SPIN[n])
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    # Cut to what shows.
    x0, y0, x1, y1 = Image.fromarray(np.where(np.asarray(im)[..., 3] > 3, 255, 0).astype(np.uint8)).getbbox()
    items[n] = (im.crop((x0, y0, x1, y1)).convert('RGBA'), (x0 / PX - W / 2, y0 / PX - H / 2, (x1 - x0) / PX, (y1 - y0) / PX))
    pad = 5
    a = im.getchannel(3).resize((round(W * SOFT), round(H * SOFT)), Image.BOX)
    s = Image.new('L', (a.width + pad * 2, a.height + pad * 2))
    s.paste(a, (pad, pad))
    s = s.filter(ImageFilter.GaussianBlur(2.0))
    sh = Image.new('RGBA', s.size, (0, 0, 0, 0))
    sh.putalpha(s)
    items[n + ' shadow'] = (sh, (-s.width / 2 / SOFT, -s.height / 2 / SOFT, s.width / SOFT, s.height / SOFT))

# Rows, tallest first.
x = y = row = 0
at = {}
for n, (im, _) in sorted(items.items(), key=lambda q: -q[1][0].height):
    if x + im.width > WIDTH:
        x, y, row = 0, y + row + 2, 0
    at[n] = (x, y)
    x += im.width + 2
    row = max(row, im.height)
sheet = Image.new('RGBA', (WIDTH, y + row))
for n, p in at.items():
    sheet.paste(items[n][0], p)
sheet.save(out, quality=86, alpha_quality=90, method=6)


def rect(n):
    im, box = items[n]
    return '[' + ', '.join(f'{v:g}' for v in (*at[n], im.width, im.height, *(round(b, 2) for b in box))) + ']'


with open(ts, 'w') as f:
    f.write('/** Written by art/tools/pack.py. Where each picture (`s`) and its shadow (`h`) is in tools.webp, and the box it fills around its middle, in world units. */\n')
    f.write('type Cut = [x: number, y: number, w: number, h: number, dx: number, dy: number, dw: number, dh: number];\n\n')
    f.write('// prettier-ignore\nexport const TOOLS = {\n')
    for n in NAMES:
        f.write(f"  {n}: {{ s: {rect(n)}, h: {rect(n + ' shadow')} }},\n")
    f.write('} satisfies Record<string, { s: Cut; h: Cut }>;\n')
print(len(NAMES), 'tools,', sheet.size, os.path.getsize(out) // 1024, 'KB')
