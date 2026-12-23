"""Puts the medal, the plate and the stars side by side. Usage: python pack.py <in dir> <out.webp>"""
import sys

from PIL import Image

CELL = 168
src, out = sys.argv[1:3]
names = ['medal', 'plate', 'star_on', 'star_off']
sheet = Image.new('RGBA', (CELL * len(names), CELL))
for i, n in enumerate(names):
    sheet.paste(Image.open(f'{src}/{n}.png').convert('RGBa').resize((CELL, CELL), Image.LANCZOS).convert('RGBA'), (i * CELL, 0))
sheet.save(out, quality=88, method=6, alpha_quality=90)
print(sheet.size)
