"""Packs the pictures of the wave events. Usage: python pack.py <pieces dir> <nest dir> <repo root>

Writes src/assets/events.webp and src/eventAtlas.ts. Every picture keeps its middle: its box is in world units
around it, for the nest in units of its radius. nest_glow is light with alpha, to be added on top.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

PIECES, NEST, ROOT = sys.argv[1:4]
WIDTH = 700
# Pixels per world unit in the sheet (the nest: per unit of its radius, drawn about 52 wide).
PX = {'pod': 4, 'pod_open': 4, 'chute': 2.6, 'nest': 104, 'nest_dead': 80, 'nest_glow': 52}


def shine(im):
    """Light on black as light with alpha: what does not shine is empty."""
    a = np.asarray(im.convert('RGBA')).astype(float)
    rgb = a[..., :3] * (a[..., 3:] / 255)
    top = rgb.max(-1, keepdims=True)
    return Image.fromarray(np.dstack([np.where(top > 0, rgb / np.maximum(top, 1) * 255, 0), np.where(top > 5, top, 0)]).clip(0, 255).astype(np.uint8), 'RGBA')


items = {}
for n, px in PX.items():
    nest = n.startswith('nest')
    im = Image.open(f'{NEST if nest else PIECES}/{n}.png')
    im = (shine(im) if n.endswith('glow') else im).convert('RGBa')
    look = json.load(open(f"{NEST if nest else PIECES}/{n.replace('_glow', '')}.json"))
    per = im.width / look['span'] if nest else look['px']
    W, H = im.width / per, im.height / per
    im = im.resize((round(W * px), round(H * px)), Image.LANCZOS)
    x0, y0, x1, y1 = Image.fromarray(np.where(np.asarray(im)[..., 3] > 3, 255, 0).astype(np.uint8)).getbbox()
    items[n] = (im.crop((x0, y0, x1, y1)).convert('RGBA'), (x0 / px - W / 2, y0 / px - H / 2, (x1 - x0) / px, (y1 - y0) / px))

x = y = row = 0
at = {}
for n, (im, _) in sorted(items.items(), key=lambda q: -q[1][0].height):
    if x + im.width > WIDTH:
        x, y, row = 0, y + row + 2, 0
    at[n] = (x, y)
    x += im.width + 2
    row = max(row, im.height)
sheet = Image.new('RGBA', (max(at[n][0] + items[n][0].width for n in at), y + row))
for n, p in at.items():
    sheet.paste(items[n][0], p)
out = f'{ROOT}/src/assets/events.webp'
sheet.save(out, quality=86, alpha_quality=90, method=6)

with open(f'{ROOT}/src/eventAtlas.ts', 'w') as f:
    f.write('/** Written by art/events/pack.py. Where each picture is in events.webp, and the box it fills around its middle: in world units, the nest in units of its radius. */\n')
    f.write('type Cut = [x: number, y: number, w: number, h: number, dx: number, dy: number, dw: number, dh: number];\n\n')
    f.write('// prettier-ignore\nexport const EVENT_ART = {\n')
    for n in PX:
        im, box = items[n]
        f.write(f"  {n}: [{', '.join(f'{v:g}' for v in (*at[n], im.width, im.height, *(round(b, 3) for b in box)))}],\n")
    f.write('} satisfies Record<string, Cut>;\n')
print(len(PX), 'pictures,', sheet.size, os.path.getsize(out) // 1024, 'KB')
