"""Packs the faces on the radio. Usage: python pack.py <renders dir> <radio.webp> <radioAtlas.ts>

Each person is there once as a whole, with a closed mouth. The other mouths and the closed eyes are only the part of the
picture that moves, to be drawn on top."""
import os
import sys

import numpy as np
from PIL import Image

src, out, ts = sys.argv[1:4]
CELL = 224
WHO = ('hale', 'okafor')
MOUTHS = ('1', '2', '3')


def cell(who, frame):
    return Image.open(f'{src}/{who}-{frame}.png').convert('RGB').resize((CELL, CELL), Image.LANCZOS)


def moving(a, others):
    """The box around everything that is different, a little wider so that its edges are the same in all of them."""
    d = np.max([np.abs(np.asarray(o).astype(int) - np.asarray(a)).max(2) for o in others], 0) > 9
    keep = lambda line: np.where(line > 1)[0]
    xs, ys = keep(d.sum(0)), keep(d.sum(1))
    return tuple(int(v) for v in (max(0, xs[0] - 2), max(0, ys[0] - 2), min(CELL, xs[-1] + 3), min(CELL, ys[-1] + 3)))


sheet = Image.new('RGB', (CELL * len(WHO), CELL * 3))
rows, top = [], CELL
for i, who in enumerate(WHO):
    rest = cell(who, '0')
    sheet.paste(rest, (i * CELL, 0))
    talk = [cell(who, m) for m in MOUTHS]
    shut = cell(who, 'blink')
    x, y, X, Y = moving(rest, talk)
    a, b, A, B = moving(rest, [shut])
    w, h = X - x, Y - y
    # Below the faces a row for each of them: the three mouths, then the eyes.
    for k, m in enumerate(talk):
        sheet.paste(m.crop((x, y, X, Y)), (k * w, top))
    assert 3 * w + A - a <= sheet.width, (who, w, A - a)
    sheet.paste(shut.crop((a, b, A, B)), (3 * w, top))
    rows.append(f"  {who}: {{ at: [{i * CELL}, 0], mouth: [{x}, {y}, {w}, {h}], eyes: [{a}, {b}, {A - a}, {B - b}], row: {top} }},")
    # How well the edges fit: the picture put together next to the one that was painted as a whole.
    for k, whole in enumerate(talk):
        both = rest.copy()
        both.paste(sheet.crop((k * w, top, k * w + w, top + h)), (x, y))
        print(who, 'mouth', (w, h), 'off by at most', int(np.abs(np.asarray(both).astype(int) - np.asarray(whole)).max()))
    top += h
low = top
sheet = sheet.crop((0, 0, sheet.width, low))
sheet.save(out, quality=int(os.environ.get('Q', 80)), method=6)
with open(ts, 'w') as f:
    f.write('/** Written by art/radio/pack.py: where the faces are in radio.webp, and the parts of them that move. */\n')
    f.write(f'export const FACE = {CELL};\n// prettier-ignore\nexport const FACES = {{\n' + '\n'.join(rows) + '\n} as const;\n')
print(sheet.size, os.path.getsize(out), 'bytes')
