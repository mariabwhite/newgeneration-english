"""Crop 3 sticker sheets into 21 individual transparent PNGs."""
from PIL import Image
from pathlib import Path

DL = Path(r'C:/Users/Whitenois/Downloads')
OUT = Path(__file__).parent / 'assets' / 'img'
OUT.mkdir(parents=True, exist_ok=True)

def crop_grid(src_name, rows, cols, filenames):
    im = Image.open(DL / src_name).convert('RGBA')
    w, h = im.size
    tw, th = w // cols, h // rows
    i = 0
    for r in range(rows):
        for c in range(cols):
            if i >= len(filenames):
                break
            tile = im.crop((c*tw, r*th, (c+1)*tw, (r+1)*th))
            # auto-trim empty rows/cols to tight bbox
            bbox = tile.getbbox()
            if bbox:
                tile = tile.crop(bbox)
            # add small transparent padding so stickers breathe
            pad = max(10, tile.size[0] // 40)
            padded = Image.new('RGBA', (tile.size[0] + pad*2, tile.size[1] + pad*2), (0,0,0,0))
            padded.paste(tile, (pad, pad), tile)
            out_path = OUT / filenames[i]
            padded.save(out_path, 'PNG', optimize=True)
            print(f'  {out_path.name:34} {padded.size}')
            i += 1

print('--- TREES (6) ---')
crop_grid(
    '1ab812c7-1e36-48ec-bfdc-7f4b91a4015f.png',
    rows=2, cols=3,
    filenames=[
        'sticker-tree-waving.png',
        'sticker-tree-twirl.png',
        'sticker-tree-bow.png',
        'sticker-tree-hop.png',
        'sticker-tree-spin.png',
        'sticker-tree-hug.png',
    ]
)

print('--- CHRISTMAS ITEMS (10) ---')
crop_grid(
    '746e8107-4999-4f5d-8b86-1bec4ab2b092.png',
    rows=2, cols=5,
    filenames=[
        'sticker-holly.png',
        'sticker-snowflake.png',
        'sticker-candy-cane.png',
        'sticker-present.png',
        'sticker-gingerbread.png',
        'sticker-bell.png',
        'sticker-mittens.png',
        'sticker-cocoa.png',
        'sticker-stocking.png',
        'sticker-snowman.png',
    ]
)

print('--- YULE BALL (5) ---')
crop_grid(
    '6e5a9b16-e6bb-44ac-b4b8-605a8d5ed758.png',
    rows=1, cols=5,
    filenames=[
        'sticker-yule-snitch.png',
        'sticker-yule-wand.png',
        'sticker-yule-butterbeer.png',
        'sticker-yule-icicle.png',
        'sticker-yule-sparkle.png',
    ]
)

print('\nDone.')
