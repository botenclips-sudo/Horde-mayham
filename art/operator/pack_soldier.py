"""Packs the soldier's parts (soldier.py) into src/assets/soldier/ and writes src/soldierMeta.ts.

    python pack_soldier.py <renders dir> <repo root>

parts.webp  the parts, jacket and hair pale so the game can color them
tint.webp   the same layout: how much of a pixel takes the color (alpha) and the gloss that goes back on top (gray)
lit.webp    the same layout, half the size: the light of a shot, to be added
"""
import json
import os
import sys

import numpy as np
from PIL import Image

SRC, ROOT = sys.argv[1], sys.argv[2]
SPAN = 72  # game units across a render, see soldier.py
PX = 6  # pixels per game unit in the game's files
PAD = 2
WIDTH = 1024
OUT = os.path.join(ROOT, 'src/assets/soldier')
os.makedirs(OUT, exist_ok=True)


def about(name):
    p = os.path.join(SRC, name + '.json')
    return json.load(open(p)) if os.path.exists(p) else {}


def load(name, span):
    p = os.path.join(SRC, name + '.png')
    if not os.path.exists(p):
        return None
    im = Image.open(p).convert('RGBA')
    n = span * PX
    # Shrinking with the color multiplied by alpha: no dark fringes.
    return np.asarray(im.convert('RGBa').resize((n, n), Image.LANCZOS)).astype(np.float32) / 255


def straight(pm):
    al = pm[..., 3:]
    return Image.fromarray((np.dstack([np.clip(pm[..., :3] / np.maximum(al, 1e-4), 0, 1), al[..., 0]]) * 255 + 0.5).astype(np.uint8), 'RGBA')


def soft(a):
    """Lifts the blacks a little and rounds off the whites, so nothing turns into noise at the size of a thumb."""
    al = np.maximum(a[..., 3:], 1e-4)
    c = a[..., :3] / al
    top = c.max(-1, keepdims=True)
    c = c * np.where(top > 0.80, 0.80 + (top - 0.80) * 0.7, top) / np.maximum(top, 1e-4)
    c = c + (0.075 - c * 0.25) * np.clip(1 - c / 0.30, 0, 1)
    return np.dstack([np.clip(c, 0, 1) * a[..., 3:], a[..., 3]])


names = sorted(f[:-4] for f in os.listdir(SRC) if f.endswith('.png') and not f.endswith(('_mask.png', '_lit.png')) and not f.startswith('look'))
parts = {}
for n in names:
    span = about(n).get('span', SPAN)
    a, m, l = soft(load(n, span)), load(n + '_mask', span), load(n + '_lit', span)
    ys, xs = np.where(a[..., 3] > 0.02)
    x0, x1, y0, y1 = max(0, xs.min() - PAD), min(a.shape[1], xs.max() + 1 + PAD), max(0, ys.min() - PAD), min(a.shape[0], ys.max() + 1 + PAD)
    # Even sizes and places, so the half-size light lines up.
    x0, y0 = x0 // 2 * 2, y0 // 2 * 2
    x1, y1 = x0 + (x1 - x0 + 1) // 2 * 2, y0 + (y1 - y0 + 1) // 2 * 2
    if max(a[0, :, 3].max(), a[-1, :, 3].max(), a[:, 0, 3].max(), a[:, -1, 3].max()) > 0.1:
        print('CUT OFF at the edge of its canvas:', n)
    parts[n] = (a[y0:y1, x0:x1], None if m is None else m[y0:y1, x0:x1], None if l is None else l[y0:y1, x0:x1], x0 / PX - span / 2, y0 / PX - span / 2)

# Rows, tallest first.
at, x, y, row = {}, 0, 0, 0
for n, p in sorted(parts.items(), key=lambda q: -q[1][0].shape[0]):
    h, w = p[0].shape[:2]
    if x + w > WIDTH:
        x, y, row = 0, y + row + 2, 0
    at[n] = (x, y)
    x += w + 2
    row = max(row, h)
H = (y + row + 1) // 2 * 2
sheet, tint, lit = Image.new('RGBA', (WIDTH, H)), Image.new('RGBA', (WIDTH, H)), Image.new('RGBA', (WIDTH // 2, H // 2))
for n, (a, m, l, _, _) in parts.items():
    sheet.paste(straight(a), at[n])
    if m is not None:
        cover = np.clip(m[..., :3].max(-1), 0, 1)
        shade = (a[..., :3] / np.maximum(a[..., 3:], 1e-4)).mean(-1)
        gloss = np.clip((shade - 0.66) / 0.34, 0, 1) ** 1.6 * 0.75
        tint.paste(Image.fromarray((np.dstack([gloss] * 3 + [cover]) * 255 + 0.5).astype(np.uint8), 'RGBA'), at[n])
    if l is not None:
        h, w = l.shape[:2]
        im = np.asarray(straight(l).convert('RGBa').resize((w // 2, h // 2), Image.BOX)).astype(np.float32)
        top = im[..., :3].max(-1)
        out = np.dstack([np.where(top[..., None] > 0, im[..., :3] / np.maximum(top[..., None], 1) * 255, 0), np.where(top > 4, top, 0)])
        lit.paste(Image.fromarray(out.clip(0, 255).astype(np.uint8), 'RGBA'), (at[n][0] // 2, at[n][1] // 2))
kb = 0
for name, im, q, aq in (('parts', sheet, 88, 90), ('tint', tint, 70, 80), ('lit', lit, 74, 80)):
    p = os.path.join(OUT, name + '.webp')
    im.save(p, 'WEBP', quality=q, alpha_quality=aq, method=6)
    kb += os.path.getsize(p) / 1024
    print(name, im.size, round(os.path.getsize(p) / 1024), 'KB')

J = about('joints')
with open(os.path.join(ROOT, 'src/soldierMeta.ts'), 'w') as f:
    f.write('/** Written by art/operator/pack_soldier.py. */\n\n')
    f.write('/** Pixels per game unit in the sheets. */\n')
    f.write(f'export const SOLDIER_PX = {PX};\n')
    f.write('/** Every part in parts.webp: x, y, width, height in pixels, then where its corner lies in game units, the middle of the soldier at 0, 0. */\n')
    f.write('export const SOLDIER_PARTS: Record<string, [sx: number, sy: number, w: number, h: number, x: number, y: number]> = {\n')
    for n, (a, _, _, x0, y0) in sorted(parts.items()):
        h, w = a.shape[:2]
        f.write(f'  {n}: [{at[n][0]}, {at[n][1]}, {w}, {h}, {x0:.2f}, {y0:.2f}],\n')
    f.write('};\n\n')
    f.write('type XY = [x: number, y: number];\n')
    f.write('/** Where the joints of an arm are in the pictures, in game units (x forward, y to the right), and how long it really is: upper arm, forearm, how far the hand hangs below the shoulder. */\n')
    f.write('export interface ArmMeta {\n  shoulder: XY;\n  elbow: XY;\n  wrist: XY;\n  hand: XY;\n  reach: [upper: number, fore: number, drop: number];\n}\n')
    f.write(f"export const ARM_L: ArmMeta = {json.dumps(J['L'])};\nexport const ARM_R: ArmMeta = {json.dumps(J['R'])};\n")
    f.write('/** The bare right arm of the survivor. */\n')
    f.write(f"export const ARM_CIV: ArmMeta = {json.dumps(about('civfore')['R'])};\n")
    f.write('/** Where the legs are attached: the soldier leans forward, the survivor less. */\n')
    f.write(f"export const HIP: XY = {json.dumps(J['hip'])};\nexport const HIP_CIV: XY = {json.dumps(about('civfore')['hip'])};\n")
print('total', round(kb), 'KB', '| missing passes:', [n for n in names if parts[n][1] is None and not n.startswith('leg')] or 'none')
