"""Packs the perk pictures. Usage: python pack.py <renders dir> <perks.webp> <perkAtlas.ts>
FROM and TALL as for render.py; NAME=GEAR names what is written GEAR_COLS and so on."""
import os
import re
import sys

import numpy as np
from PIL import Image, ImageFilter

src, out, ts = sys.argv[1:4]
here = os.path.dirname(os.path.abspath(__file__))
# The order and the light color come from the table at the end of objects.py (which needs Blender to import).
FROM, NAME = os.environ.get('FROM', 'objects.py'), os.environ.get('NAME', 'PERK')
PERKS = re.findall(r"'(\w+)': \([\w.]+, '(\w+)', -?\d+, -?\d+[,)]", open(f'{here}/{FROM}').read())
LIGHT = {
    'amber': '#ffb04a', 'green': '#58e873', 'cyan': '#45c4ff', 'red': '#ff5040', 'ice': '#90e0ff', 'violet': '#a870ff',
    'orange': '#ff8238', 'blue': '#5a8cff', 'gold': '#ffce45', 'steel': '#c9d6de',
}
COLS = min(6, len(PERKS))


def load(p):
    return np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255


def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255


cells = []
for name, mood in PERKS:
    a, g = load(f'{src}/{name}.png'), load(f'{src}/{name}_glow.png')
    H, W = a.shape[:2]
    # A halo around what glows, gone before it reaches the edge of the cell.
    lit = np.clip(g[..., :3] * g[..., 3:] - 0.25, 0, 1) * 1.3
    halo = blur(lit, W / 60) * 0.7 + blur(lit, W / 22) * 1.0
    y, x = np.mgrid[:H, :W]
    edge = np.minimum(np.minimum(x, W - 1 - x), np.minimum(y, H - 1 - y)) / (W * 0.09)
    halo *= np.clip(edge, 0, 1)[..., None] ** 1.3
    rgb = a[..., :3] * a[..., 3:] + halo * (1 - a[..., 3:] * 0.5)
    al = np.clip(np.maximum(a[..., 3], halo.max(-1)), 0, 1)
    cells.append(np.dstack([np.clip(rgb / np.maximum(al, 1e-4)[..., None], 0, 1), al]))

H, W = cells[0].shape[:2]
rows = (len(cells) + COLS - 1) // COLS
sheet = np.zeros((rows * H, COLS * W, 4), np.float32)
for i, c in enumerate(cells):
    y, x = i // COLS * H, i % COLS * W
    sheet[y:y + H, x:x + W] = c
Image.fromarray((sheet * 255 + 0.5).astype(np.uint8), 'RGBA').save(out, quality=80, alpha_quality=85, method=6)
with open(ts, 'w') as f:
    f.write(f'/** Written by art/perks/pack.py. What is in {os.path.basename(out)}, in order, with the light each one sits in. */\n')
    f.write(f'export const {NAME}_COLS = {COLS};\nexport const {NAME}_ROWS = {rows};\n')
    f.write(f'// prettier-ignore\nexport const {NAME}_LIGHT: Record<string, string> = {{\n')
    for i in range(0, len(PERKS), 5):
        f.write('  ' + ' '.join(f"{n}: '{LIGHT[m]}'," for n, m in PERKS[i:i + 5]) + '\n')
    f.write('};\n')
print(len(PERKS), 'pictures,', f'{COLS * W}x{rows * H},', os.path.getsize(out) // 1024, 'KB')
