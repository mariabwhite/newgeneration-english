"""Crop 5 suspect portraits from the bottom row of scene-suspects-lineup.png.
The source is 2172x724. The 5 portrait frames occupy the bottom ~55% of the image, in 5 columns."""
from PIL import Image
from pathlib import Path

SRC = Path(r'C:/Users/Whitenois/Downloads/5b7af71e-6830-4631-a479-145be34b7fa3.png')
OUT = Path(__file__).parent / 'assets' / 'img'

im = Image.open(SRC).convert('RGBA')
w, h = im.size
print(f'Source: {w}x{h}')

# Portraits occupy bottom ~55% of image (rows ~310-700), in 5 equal columns
# Observed: the frames start at approximately x = 650 onward (after Nora/July scene)
# Actually: portraits span the FULL width in the bottom row
y0 = int(h * 0.42)  # row start (just below the main scene with Nora+July)
y1 = int(h * 0.98)
# 5 equal columns across full width — each ~434px wide
col_w = w / 5
# Portrait inset: each frame has some padding left/right
inset_x = 30
inset_y = 10

names = ['suspect-grinch.png', 'suspect-krampus.png', 'suspect-jack.png', 'suspect-scrooge.png', 'suspect-santa.png']

for i, name in enumerate(names):
    cx0 = int(i * col_w + inset_x)
    cx1 = int((i + 1) * col_w - inset_x)
    tile = im.crop((cx0, y0 + inset_y, cx1, y1 - inset_y))
    tile.save(OUT / name, 'PNG', optimize=True)
    print(f'  {name:28} {tile.size}  from x={cx0}..{cx1}')
print('Done.')
