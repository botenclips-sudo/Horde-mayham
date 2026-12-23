"""Packs the map pictures from shots.mjs: one sheet of thumbnails and a big picture per map.

  python art/maps/pack.py <shots dir> <src/assets>
"""
import os
import sys

from PIL import Image, ImageEnhance

ORDER = ['lot', 'gas', 'subway', 'graveyard', 'refinery', 'outpost', 'lab']  # keep in step with src/mapPics.ts
W, H, COLS = 400, 225, 4
BIG = (1600, 560)  # the shape is also in src/missions.css
src, out = sys.argv[1:3]


def bright(im):
    im = im.point([min(255, int(255 * (v / 255) ** 0.80 * 1.06)) for v in range(256)] * 3)
    return ImageEnhance.Color(im).enhance(1.12)


sheet = Image.new('RGB', (W * COLS, H * 2), (8, 12, 16))
for i, name in enumerate(ORDER):
    im = Image.open(f'{src}/{name}.png').convert('RGB')
    # A closer look than in the game: landmarks have to read at the size of a thumb.
    k = 0.80
    w, h = im.size
    im = im.crop((int(w * (1 - k) / 2), int(h * (1 - k) / 2), int(w * (1 + k) / 2), int(h * (1 + k) / 2))).resize((W, H), Image.LANCZOS)
    sheet.paste(bright(im), (i % COLS * W, i // COLS * H))
    big = Image.open(f'{src}/{name}-wide.png').convert('RGB')
    w, h = big.size
    cut = int(w * BIG[1] / BIG[0])
    big = bright(big.crop((0, (h - cut) // 2, w, (h - cut) // 2 + cut)).resize(BIG, Image.LANCZOS))
    q = os.path.join(out, f'map-{name}.webp')
    big.save(q, 'WEBP', quality=62, method=6)
    print(name, os.path.getsize(q) // 1024, 'KB')
p = os.path.join(out, 'maps.webp')
sheet.save(p, 'WEBP', quality=72, method=6)
print(sheet.size, os.path.getsize(p) // 1024, 'KB')
