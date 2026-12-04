"""Crop the 5-item Christmas strip into 5 individual transparent PNGs.
Manual x-ranges tuned to this strip (2172x724)."""
from PIL import Image
from pathlib import Path

SRC  = Path(r'C:/Users/Whitenois/Downloads/f2db216f-6fdb-4373-ae94-256425eddda0.png')
OUT  = Path(__file__).parent / 'assets' / 'img'

# Manual x-ranges per item (tuned by eye on the 2172-wide strip)
items = [
    ('vocab-santa-cap.png',   0,   400),   # avoid tinsel sliver at ~410
    ('vocab-tinsel.png',      460, 810),   # avoid santa pom + wreath leaf
    ('vocab-wreath.png',      870, 1290),  # tighten, no bow bleed
    ('vocab-bow.png',         1350,1680),  # tighter right (no bauble ring)
    ('vocab-bauble.png',      1820,2172),  # safely past bow right edge
]

im = Image.open(SRC).convert('RGBA')
w, h = im.size
for name, x0, x1 in items:
    tile = im.crop((x0, 0, x1, h))
    bbox = tile.getbbox()
    if bbox:
        tile = tile.crop(bbox)
    pad = 20
    padded = Image.new('RGBA', (tile.size[0] + pad*2, tile.size[1] + pad*2), (0,0,0,0))
    padded.paste(tile, (pad, pad), tile)
    (OUT / name).write_bytes(b'')  # ensure overwrite path valid
    padded.save(OUT / name, 'PNG', optimize=True)
    print(f'  {name:26} {padded.size}')
print('Done.')
