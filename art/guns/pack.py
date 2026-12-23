"""Packs the gun renders. Usage: python pack.py <renders dir> <assets dir> <gunAtlas.ts>

Side views are cropped to what shows, halo included, and centred in equal cells, so plain CSS can
show one. Top views are placed in game units: the muzzle where the game fires from, the grip in
the player's hand.
"""
import json
import os
import re
import sys

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
src, out, ts = sys.argv[1:4]
data = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/data.ts')).read()
LEN = {m[0]: int(m[1]) for m in re.findall(r"\{ id: '(\w+)', name: '[^']*', kind: '\w+'.*?length: (\d+)", data)}

CELL = (520, 240)  # one side view
GAP = 4  # empty edge inside each cell, so a neighbour never bleeds in when scaled
COLS = 4
PX = 3.2  # top view pixels per game unit


def load(p):
    return np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255


def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255


def compose(name, view, r1, r2, k):
    """Gun plus the halo of what glows, premultiplied."""
    a, g = load(f'{src}/{name}_{view}.png'), load(f'{src}/{name}_{view}_glow.png')
    pad = int(r2 * 2.2)
    a, g = (np.pad(q, ((pad, pad), (pad, pad), (0, 0))) for q in (a, g))
    lit = np.clip(g[..., :3] * g[..., 3:] - 0.35, 0, 1) * 1.5
    h = (blur(lit, r1) * 0.9 + blur(lit, r2) * 1.3) * k
    rgb = a[..., :3] * a[..., 3:] + h * (1 - a[..., 3:] * 0.45)
    return np.clip(np.dstack([rgb, np.clip(np.maximum(a[..., 3], h.max(-1)), 0, 1)]), 0, 1), pad


def picture(pm):
    """Premultiplied array to a normal picture."""
    al = pm[..., 3:]
    return Image.fromarray((np.dstack([np.clip(pm[..., :3] / np.maximum(al, 1e-4), 0, 1), al[..., 0]]) * 255 + 0.5).astype(np.uint8), 'RGBA')


def resize(im, size):
    """Resizing in premultiplied space, so edges don't pick up dark fringes."""
    return im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')


def rimmed(im):
    """The soldier's pale outline, so a dark gun reads on a dark floor."""
    a = im.getchannel('A').filter(ImageFilter.GaussianBlur(1.5)).point(lambda v: min(255, int(v * 1.7)))
    rim = Image.new('RGBA', im.size, (225, 242, 255, 0))
    rim.putalpha(a.point(lambda v: int(v * 0.62)))
    rim.alpha_composite(im)
    return rim


def shelf(items, width):
    """Rows of pictures, tallest first."""
    x = y = row = 0
    at = {}
    for n, im in sorted(items.items(), key=lambda q: -q[1].height):
        if x + im.width > width:
            x, y, row = 0, y + row + 2, 0
        at[n] = (x, y)
        x += im.width + 2
        row = max(row, im.height)
    sheet = Image.new('RGBA', (width, y + row))
    for n, (px, py) in at.items():
        sheet.paste(items[n], (px, py))
    return sheet, at


side, top, place = {}, {}, {}
for n, gl in LEN.items():
    pm, _ = compose(n, 'side', 5, 16, 1)
    ys, xs = np.where(pm[..., 3] > 0.03)
    im = picture(pm[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
    k = min((CELL[0] - GAP * 2) / im.width, (CELL[1] - GAP * 2) / im.height)
    side[n] = resize(im, (round(im.width * k), round(im.height * k)))

    pm, pad = compose(n, 'top', 2, 6, 0.8)
    x0, x1, y0, y1, hand = json.load(open(f'{src}/{n}_top.json'))
    im = picture(pm)
    cm = (x1 - x0) / (im.width - pad * 2)
    x0, x1, y0, y1 = x0 - pad * cm, x1 + pad * cm, y0 - pad * cm, y1 + pad * cm
    muzzle = x1 - pad * cm - 1
    sx = (6 + gl - 11) / (muzzle - hand)
    # Long guns come out thin at this scale; the game wants chunky.
    sy = min(max(sx, 0.92), 27 / (y1 - y0 - pad * cm * 2))
    w, h = (x1 - x0) * sx, (y1 - y0) * sy
    top[n] = rimmed(resize(im, (max(1, round(w * PX)), max(1, round(h * PX)))))
    place[n] = (6 + gl - (muzzle - x0) * sx, -h / 2 - (y0 + y1) / 2 * sy, w, h)

a = Image.new('RGBA', (CELL[0] * COLS, CELL[1] * -(-len(LEN) // COLS)))
for i, im in enumerate(side.values()):
    a.paste(im, (i % COLS * CELL[0] + (CELL[0] - im.width) // 2, i // COLS * CELL[1] + (CELL[1] - im.height) // 2))
b, bp = shelf(top, 512)
os.makedirs(out, exist_ok=True)
a.save(f'{out}/guns.webp', quality=78, alpha_quality=85, method=6)
b.save(f'{out}/guns_top.webp', quality=84, alpha_quality=70, method=6)
with open(ts, 'w') as f:
    f.write('/** Written by art/guns/pack.py. */\n')
    f.write('type R4 = [x: number, y: number, w: number, h: number];\n\n')
    f.write('/** Guns in guns.webp, left to right and top to bottom, in equal cells. */\n')
    f.write(f'export const SIDE_COLS = {COLS};\nexport const SIDE_CELL: [w: number, h: number] = [{CELL[0]}, {CELL[1]}];\n')
    f.write('export const SIDE = [\n' + ''.join(f"  '{n}',\n" for n in LEN) + '];\n\n')
    f.write('/** Each gun in guns_top.webp, and the box it fills in the player\'s hands, in world units. */\nexport const TOP: Record<string, { s: R4; d: R4 }> = {\n')
    for n in LEN:
        d = ', '.join(f'{v:.1f}' for v in place[n])
        f.write(f'  {n}: {{ s: [{bp[n][0]}, {bp[n][1]}, {top[n].width}, {top[n].height}], d: [{d}] }},\n')
    f.write('};\n')
for n in ('guns', 'guns_top'):
    print(n, Image.open(f'{out}/{n}.webp').size, os.path.getsize(f'{out}/{n}.webp') // 1024, 'KB')
