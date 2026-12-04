"""Remove bleed — keep only the largest connected opaque component in each vocab PNG."""
from PIL import Image
from pathlib import Path
try:
    from scipy.ndimage import label
    import numpy as np
except ImportError:
    print("scipy/numpy missing — run: pip install scipy numpy"); exit(1)

OUT = Path(__file__).parent / 'assets' / 'img'
names = ['vocab-santa-cap.png', 'vocab-tinsel.png', 'vocab-wreath.png', 'vocab-bow.png', 'vocab-bauble.png']

for name in names:
    p = OUT / name
    im = Image.open(p).convert('RGBA')
    arr = np.array(im)
    alpha = arr[:, :, 3]
    mask = alpha > 30
    labelled, n = label(mask)
    if n <= 1:
        print(f'  {name:26} 1 component · kept as-is'); continue
    sizes = np.bincount(labelled.ravel())
    sizes[0] = 0
    biggest = sizes.argmax()
    keep = (labelled == biggest)
    new_alpha = np.where(keep, alpha, 0).astype(np.uint8)
    arr[:, :, 3] = new_alpha
    out = Image.fromarray(arr, 'RGBA')
    bbox = out.getbbox()
    if bbox: out = out.crop(bbox)
    pad = 20
    padded = Image.new('RGBA', (out.size[0] + pad*2, out.size[1] + pad*2), (0,0,0,0))
    padded.paste(out, (pad, pad), out)
    padded.save(p, 'PNG', optimize=True)
    print(f'  {name:26} {n} components -> kept biggest · {padded.size}')
print('Done.')
