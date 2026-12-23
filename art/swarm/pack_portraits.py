"""Trims the portraits and saves one small file each.

  python pack_portraits.py <portraits dir> <repo root>    -> src/assets/foes/<name>.webp
"""
import glob
import os
import sys

from PIL import Image, ImageChops, ImageFilter

SIDE = 380  # the longest side, in pixels
# What burns gets a halo: how bright a spot has to be (0..255), how strong its halo is.
HALO = {'train': (250, 1.0), 'barrel': (205, 0.7), 'necro': (178, 0.3)}


def halo(im, least, power):
    """Lets the brightest spots spill light around them, also over the empty part of the picture."""
    flat = Image.new('RGB', im.size)
    flat.paste(im, mask=im.getchannel('A'))
    hot = flat.convert('L').point(lambda v: 255 if v >= least else 0).filter(ImageFilter.MinFilter(5))
    light = Image.new('RGB', im.size)
    light.paste(flat, mask=hot)
    out = Image.new('RGB', im.size)
    for r in (6, 18, 44):
        out = ImageChops.add(out, light.filter(ImageFilter.GaussianBlur(r)).point(lambda v: min(255, int(v * power))))
    # Gone before the edge of the picture, or the halo ends in a straight line.
    fade = Image.new('L', im.size)
    fade.paste(255, (26, 26, im.width - 26, im.height - 26))
    fade = fade.filter(ImageFilter.GaussianBlur(11))
    out = ImageChops.multiply(out, Image.merge('RGB', (fade, fade, fade)))
    a = ImageChops.lighter(im.getchannel('A'), out.convert('L'))
    # The light carries its own color where nothing was.
    rgb = ImageChops.add(flat, out)
    return Image.merge('RGBa', (*[ImageChops.darker(c, a) for c in rgb.split()], a)).convert('RGBA')

src, repo = sys.argv[1:3]
out = os.path.join(repo, 'src', 'assets', 'foes')
os.makedirs(out, exist_ok=True)
total = 0
for f in sorted(glob.glob(os.path.join(src, '*.png'))):
    im = Image.open(f).convert('RGBA')
    name = os.path.basename(f)[:-4]
    if name in HALO:
        im = halo(im, *HALO[name])
    im = im.crop(im.getchannel('A').point(lambda a: 255 if a > 10 else 0).getbbox())
    k = SIDE / max(im.size)
    im = im.convert('RGBa').resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).convert('RGBA')
    path = os.path.join(out, name + '.webp')
    im.save(path, quality=80, method=6, alpha_quality=80)
    total += os.path.getsize(path)
print(f'{total / 1024:.0f} KB')
