"""The icons of the app's shortcuts (hold the game's icon on the home screen), from the game's own symbols.

python art/appicon/shortcuts.py        # writes public/go-*.png
"""
import re
from PIL import Image, ImageDraw, ImageFilter

SIZE = 192
SYMBOLS = {'daily': '📅', 'story': '🎖', 'coop': '👥'}

source = open('src/iconAtlas.ts').read()
cell, cols = (int(re.search(rf'ICON_{k} = (\d+)', source).group(1)) for k in ('CELL', 'COLS'))
icons = re.findall(r"'([^']+)'", source[source.index('export const ICONS'):])
atlas = Image.open('src/assets/icons.webp').convert('RGBA')

for name, symbol in SYMBOLS.items():
    i = icons.index(symbol)
    x, y = i % cols * cell, i // cols * cell
    icon = atlas.crop((x, y, x + cell, y + cell))
    icon = icon.crop(icon.getbbox())
    k = SIZE * 0.52 / max(icon.size)
    icon = icon.resize((round(icon.width * k), round(icon.height * k)), Image.LANCZOS)
    glow = Image.new('L', (SIZE, SIZE))
    ImageDraw.Draw(glow).ellipse([SIZE * 0.14] * 2 + [SIZE * 0.86] * 2, fill=150)
    glow = glow.filter(ImageFilter.GaussianBlur(SIZE * 0.13))
    out = Image.composite(Image.new('RGB', (SIZE, SIZE), '#4a3a18'), Image.new('RGB', (SIZE, SIZE), '#0b1622'), glow)
    out.paste(icon, ((SIZE - icon.width) // 2, (SIZE - icon.height) // 2), icon)
    out.save(f'public/go-{name}.png', optimize=True)
