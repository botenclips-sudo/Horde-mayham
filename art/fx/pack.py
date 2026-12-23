"""Packs the boss attacks and light effects.
Usage: python pack.py <renders dir> <paint dir> <fx.webp> <fx-light.webp> <fxAtlas.ts>

fx.webp holds the solid things (Blender renders, crack, web) and the soft shadows some of them throw.
fx-light.webp holds light, white on black: it is only ever added to what is there, so black shows nothing.
"""
import json
import sys

import numpy as np
from PIL import Image, ImageFilter

renders, paint, out, out_light, ts = sys.argv[1:6]
PX = 4  # pixels per game unit
SOFT = 1.5  # the same for shadows: they are blurred anyway
RENDERS = {n: PX for n in ('ice_a', 'ice_b', 'ice_c', 'bone_a', 'bone_b', 'bone_c', 'boulder', 'glob', 'pod', 'drive', 'gen_fan')} | {'gen': 3}
SHADOWS = ('boulder', 'glob', 'pod', 'drive', 'gen')
# How many game units a painted picture is high.
PAINTED = {'crack': 42, 'web': 84}
# Pictures that get their color together stay together: name, how many, how many of them in a row.
LIGHT = {'arc': (8, 2), 'zap': (3, 3), 'swirl': (1, 1), 'shock': (1, 1), 'rime': (1, 1), 'beam': (1, 1)}


def pack(items, width, mode, fill):
    """Rows, tallest first. Returns the sheet and where everything is."""
    x = y = row = 0
    at = {}
    for n, im in sorted(items.items(), key=lambda q: (-q[1].height, -q[1].width)):
        if x + im.width > width:
            x, y, row = 0, y + row + 2, 0
        at[n] = (x, y)
        x += im.width + 2
        row = max(row, im.height)
    sheet = Image.new(mode, (width, y + row), fill)
    for n, p in at.items():
        sheet.paste(items[n], p)
    return sheet, at


solid, box = {}, {}
for n, want in RENDERS.items():
    im = Image.open(f'{renders}/{n}.png').convert('RGBa')
    px = json.load(open(f'{renders}/{n}.json'))['px']
    k, W, H = want / px, im.width / px, im.height / px
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x0, y0, x1, y1 = Image.fromarray(np.where(np.asarray(im)[..., 3] > 3, 255, 0).astype(np.uint8)).getbbox()
    solid[n] = im.crop((x0, y0, x1, y1)).convert('RGBA')
    box[n] = (x0 / want - W / 2, y0 / want - H / 2, (x1 - x0) / want, (y1 - y0) / want)
    if n in SHADOWS:
        pad = 6
        a = im.getchannel(3).resize((round(W * SOFT), round(H * SOFT)), Image.BOX)
        s = Image.new('L', (a.width + pad * 2, a.height + pad * 2))
        s.paste(a, (pad, pad))
        sh = Image.new('RGBA', s.size, (0, 0, 0, 0))
        sh.putalpha(s.filter(ImageFilter.GaussianBlur(2.2)))
        solid[n + ' shadow'] = sh
        box[n + ' shadow'] = (-s.width / 2 / SOFT, -s.height / 2 / SOFT, s.width / SOFT, s.height / SOFT)
for n, high in PAINTED.items():
    im = solid[n] = Image.open(f'{paint}/{n}.png')
    k = high / im.height
    box[n] = (-im.width * k / 2, -high / 2, im.width * k, high)
sheet, at = pack(solid, 900, 'RGBA', (0, 0, 0, 0))
sheet.save(out, quality=86, alpha_quality=88, method=6)

lights = {}
for n, (count, cols) in LIGHT.items():
    ims = [Image.open(f'{paint}/{n}_{i}.png' if count > 1 else f'{paint}/{n}.png').getchannel(3) for i in range(count)]
    w, h = ims[0].size
    all_ = Image.new('L', (w * cols, h * -(-count // cols)))
    for i, im in enumerate(ims):
        all_.paste(im, (i % cols * w, i // cols * h))
    # Faint haze would turn blocky in the file, and seen on a phone it is black anyway.
    v = np.asarray(all_).astype(np.float32)
    lights[n] = Image.fromarray(np.clip((v - 3) * 255 / 252, 0, 255).astype(np.uint8))
light, lat = pack(lights, 850, 'L', 0)
light.convert('RGB').save(out_light, quality=88, method=6)


def cut(n):
    im = solid[n]
    return '[' + ', '.join(f'{v:g}' for v in (*at[n], im.width, im.height, *(round(b, 2) for b in box[n]))) + ']'


with open(ts, 'w') as f:
    f.write('/** Written by art/fx/pack.py. Where each picture (`s`) and its shadow (`h`) is in fx.webp, and the box it fills around its middle, in world units. */\n')
    f.write('type Cut = [x: number, y: number, w: number, h: number, dx: number, dy: number, dw: number, dh: number];\n\n')
    f.write('// prettier-ignore\nexport const FX = {\n')
    for n in (*RENDERS, *PAINTED):
        shadow = f", h: {cut(n + ' shadow')}" if n in SHADOWS else ''
        f.write(f'  {n}: {{ s: {cut(n)}{shadow} }},\n')
    f.write('} satisfies Record<string, { s: Cut; h?: Cut }>;\n\n')
    f.write('/** Where each light is in fx-light.webp: x, y, width, height. */\n// prettier-ignore\nexport const LIGHT = {\n')
    for n in LIGHT:
        f.write(f'  {n}: [{lat[n][0]}, {lat[n][1]}, {lights[n].width}, {lights[n].height}],\n')
    f.write('} satisfies Record<string, [x: number, y: number, w: number, h: number]>;\n')
