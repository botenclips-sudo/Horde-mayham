"""Packs renders and decals into WebP atlases plus a TypeScript table the game reads.

  python pack.py <props dir> <decals dir> <ground dir> <src/assets/world> <src/world/atlas.ts>

Props keep their size in world units, so the game never cares about pixels.
"""
import sys, os, json, glob
import numpy as np
from PIL import Image

PROPS, DECALS, GROUND, OUT, TABLE = sys.argv[1:6]
PPU = 1.6                  # px per unit in the atlas
SRC = 2.2                  # px per unit in the renders
DPPU = 1.5                 # decals and ground
SHP = 0.8                  # shadows are soft: half the size is plenty

# Which atlas each picture goes to: shared street pieces, then one atlas per map.
from sets import SETS


def trim(im, keep=2):
    a = np.asarray(im)[..., 3] > 3
    ys, xs = np.where(a.any(1))[0], np.where(a.any(0))[0]
    if not len(ys):
        return im, (0, 0)
    y0, y1, x0, x1 = max(0, ys[0] - keep), min(im.height, ys[-1] + 1 + keep), max(0, xs[0] - keep), min(im.width, xs[-1] + 1 + keep)
    return im.crop((x0, y0, x1, y1)), (x0, y0)


def scaled(im, k):
    """Resizes with premultiplied alpha so edges don't pick up a dark fringe."""
    a = np.asarray(im.convert('RGBA')).astype(np.float32)
    al = a[..., 3:4] / 255
    pm = np.concatenate([a[..., :3] * al, a[..., 3:4]], -1)
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    ch = [np.asarray(Image.fromarray(pm[..., i]).resize((w, h), Image.LANCZOS if k < 1 else Image.BICUBIC)) for i in range(4)]
    al = np.clip(ch[3], 0, 255)
    rgb = [np.where(al > 0.5, c / np.maximum(al / 255, 1e-3), 0) for c in ch[:3]]
    return Image.fromarray(np.clip(np.dstack([*rgb, al]) + 0.5, 0, 255).astype(np.uint8), 'RGBA')


def side_tone(im):
    """Average colour of the rim: what the vertical sides are painted with."""
    a = np.asarray(im).astype(np.float32)
    al = a[..., 3] > 128
    c = a[..., :3][al]
    m = c.mean(0) if len(c) else np.array([60, 60, 60])
    return '#%02x%02x%02x' % tuple(int(v) for v in m * 0.42)


def shelf(items, width):
    """Simple shelf packing, tallest first."""
    items = sorted(items, key=lambda i: -i[1].height)
    x = y = row = 0
    pos = {}
    for key, im in items:
        if x + im.width + 2 > width:
            x, y, row = 0, y + row + 2, 0
        pos[key] = (x, y)
        x += im.width + 2
        row = max(row, im.height)
    return pos, y + row


os.makedirs(OUT, exist_ok=True)
table = {}
total = 0
for sheet, names in SETS.items():
    imgs, meta = [], {}
    for n in names:
        pj = os.path.join(PROPS, n + '.json')
        if os.path.exists(pj):
            m = json.load(open(pj))
            layers = []
            for i, top in enumerate(m['tops']):
                im, (ox, oy) = trim(Image.open(os.path.join(PROPS, f'{n}_{i}.png')).convert('RGBA'))
                k = PPU / SRC
                cx, cy = ox + im.width / 2 - m['w'] * SRC / 2, oy + im.height / 2 - m['h'] * SRC / 2
                sm = scaled(im, k)
                imgs.append((f'{n}.{i}', sm))
                layers.append(dict(key=f'{n}.{i}', x=round(cx / SRC, 1), y=round(cy / SRC, 1), w=round(im.width / SRC, 1), h=round(im.height / SRC, 1), top=round(top), base=round(m['bases'][i]), side=side_tone(im)))
            e = dict(layers=layers)
            if m['shadow'] and os.path.exists(os.path.join(PROPS, n + '_sh.png')):
                im, (ox, oy) = trim(Image.open(os.path.join(PROPS, n + '_sh.png')).convert('RGBA'))
                pp = SRC / 2
                cx, cy = ox + im.width / 2 - m['shadow'][0] * pp / 2, oy + im.height / 2 - m['shadow'][1] * pp / 2
                sm = scaled(im, SHP / pp)
                imgs.append((n + '.sh', sm))
                e['shadow'] = dict(key=n + '.sh', x=round(cx / pp, 1), y=round(cy / pp, 1), w=round(im.width / pp, 1), h=round(im.height / pp, 1))
            meta[n] = e
        else:
            im = Image.open(os.path.join(DECALS, n + '.png')).convert('RGBA')
            w, h = im.width / DPPU, im.height / DPPU
            imgs.append((n, im))
            meta[n] = dict(flat=dict(key=n, x=0, y=0, w=round(w, 1), h=round(h, 1)))
    best = None
    for W in (512, 768, 1024, 1280, 1536, 2048):
        if max(i.width for _, i in imgs) + 2 > W:
            continue
        pos, H = shelf(imgs, W)
        if H <= 2048 and (best is None or W * H < best[0]):
            best = (W * H, W, H, pos)
    _, W, H, pos = best
    at = Image.new('RGBA', (W, H))
    size = {}
    for key, im in imgs:
        at.paste(im, pos[key])
        size[key] = im.size
    f = os.path.join(OUT, sheet + '.webp')
    at.save(f, 'WEBP', quality=82, alpha_quality=88, method=5)
    total += os.path.getsize(f)
    print(sheet, at.size, os.path.getsize(f) // 1024, 'KB', len(imgs), 'pictures')

    def rect(d):
        x, y = pos[d['key']]
        w, h = size[d['key']]
        return [x, y, w, h, d['x'], d['y'], d['w'], d['h']]
    for n, e in meta.items():
        o = {'s': sheet}
        if 'flat' in e:
            o['f'] = rect(e['flat'])
        else:
            o['l'] = [dict(r=rect(l), t=l['top'], b=l['base'], c=l['side']) for l in e['layers']]
            if 'shadow' in e:
                o['h'] = rect(e['shadow'])
        table[n] = o
for f in sorted(glob.glob(os.path.join(GROUND, '*.png'))):
    n = os.path.basename(f)[:-4]
    im = Image.open(f)
    g = os.path.join(OUT, 'mat-' + n + '.webp')
    im.save(g, 'WEBP', quality=68, alpha_quality=70, method=6)
    total += os.path.getsize(g)
    print('mat', n, os.path.getsize(g) // 1024, 'KB')
with open(TABLE, 'w') as f:
    f.write("// Written by art/world/pack.py. Do not edit.\nimport type { AtlasEntry } from './assets';\n\n")
    f.write('export const ATLAS = {\n')
    for n, e in table.items():
        f.write(f'  {n}: {json.dumps(e, separators=(",", ":"))},\n')
    f.write('} as unknown as Record<string, AtlasEntry>;\n')
print('total', total // 1024, 'KB')
