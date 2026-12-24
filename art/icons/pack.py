"""Packs the icon renders. Usage: python pack.py <renders dir> <icons.webp> <iconAtlas.ts> <renders dir of ../loot>"""
import os
import sys

from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from icons import ICONS

src, out, ts, loot = sys.argv[1:5]
CELL, COLS = 104, 12


def from_loot(name):
    """Its first picture, on a dark plate a little fatter than itself like the emblems."""
    pic = Image.open(f'{loot}/{name}_0.png').convert('RGBA')
    pic = pic.crop(pic.getbbox()).resize((112, 112), Image.LANCZOS)
    im = Image.new('RGBA', (124, 124))
    edge = Image.new('L', im.size)
    edge.paste(pic.getchannel('A'), (6, 6))
    im.paste((8, 10, 13, 255), (0, 0), edge.filter(ImageFilter.MaxFilter(9)))
    im.alpha_composite(pic, (6, 6))
    return im


sheet = Image.new('RGBA', (COLS * CELL, -(-len(ICONS) // COLS) * CELL))
for i, (e, (name, color)) in enumerate(ICONS.items()):
    im = Image.open(f'{src}/{ord(e[0]):x}.png') if color else from_loot(name)
    im = im.convert('RGBa').resize((CELL - 4, CELL - 4), Image.LANCZOS).convert('RGBA')
    sheet.paste(im, (i % COLS * CELL + 2, i // COLS * CELL + 2))
sheet.save(out, quality=76, alpha_quality=60, method=6)
rows = [list(ICONS)[i:i + COLS] for i in range(0, len(ICONS), COLS)]
with open(ts, 'w') as f:
    f.write('/** Written by art/icons/pack.py. The symbols that have a picture in icons.webp, in order. */\n')
    f.write(f'export const ICON_CELL = {CELL};\nexport const ICON_COLS = {COLS};\nexport const ICON_ROWS = {len(rows)};\n// prettier-ignore\nexport const ICONS = [\n')
    for r in rows:
        f.write('  ' + ' '.join(f"'{e}'," for e in r) + '\n')
    f.write('];\n')
print(len(ICONS), 'icons', sheet.size, os.path.getsize(out) // 1024, 'KB')
