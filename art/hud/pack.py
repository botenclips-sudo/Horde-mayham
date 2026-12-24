"""Packs the button pictures. Usage: python pack.py <renders dir> <repo root>
Writes src/assets/hud.webp: squares side by side in the order of HUD_PICS in src/hudArt.ts.
"""
import os
import re
import sys

from PIL import Image

src, root = sys.argv[1:3]
CELL = 148
order = re.findall(r"'(\w+)'", re.search(r'HUD_PICS = \[(.*?)\]', open(os.path.join(root, 'src/hudArt.ts')).read()).group(1))
sheet = Image.new('RGBA', (CELL * len(order), CELL))
for i, name in enumerate(order):
    pic = Image.open(os.path.join(src, name + '.png')).convert('RGBa').resize((CELL, CELL), Image.LANCZOS).convert('RGBA')
    sheet.paste(pic, (i * CELL, 0))
out = os.path.join(root, 'src/assets/hud.webp')
sheet.save(out, 'WEBP', quality=88, method=6, alpha_quality=90)
print(order, os.path.getsize(out) // 1024, 'KB')
