"""Packs the two pictures of front.py. Usage: python pack_front.py <front.png> <front-jacket.png> <src/assets dir>"""
import os
import sys

from PIL import Image

front, jacket, out = sys.argv[1:4]
im = Image.open(front).convert('RGBA')
box = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
im = im.crop(box)
im.save(f'{out}/soldier.webp', quality=84, method=6, alpha_quality=80)
# The jacket as a stencil at half size: alpha is where the skin's color goes.
m = Image.open(jacket).convert('RGBA').crop(box)
a = m.convert('RGBa').convert('L').resize((im.width // 2, im.height // 2), Image.LANCZOS)
s = Image.new('RGBA', a.size, (255, 255, 255, 0))
s.putalpha(a)
s.save(f'{out}/soldier-jacket.webp', quality=60, method=6, alpha_quality=70)
print(im.size, [os.path.getsize(f'{out}/{n}.webp') // 1024 for n in ('soldier', 'soldier-jacket')], 'KB')
