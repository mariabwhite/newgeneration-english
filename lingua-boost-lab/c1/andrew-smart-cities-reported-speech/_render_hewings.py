"""Render Hewings PDF pages as images — the PDF text layer is sparse."""
import fitz, pathlib, os

PDF = r"C:\Users\Whitenois\Desktop\Новый центр управления\09_Бурцева - флешка\УЧЕБНИКИ\MURPHY\Advanced-grammar-in-use-Martin-Hewings.pdf"
OUT = pathlib.Path(__file__).parent / "_hewings_pages"
OUT.mkdir(exist_ok=True)

doc = fitz.open(PDF)
# Reported speech is book pp 64-78 → PDF pages ≈ 75-89 (offset+11)
# Scan wider: PDF pages 70-95
for i in range(70, 96):
    page = doc[i - 1]
    pix = page.get_pixmap(dpi=120)
    out = OUT / f"pdf-p{i:03d}.png"
    pix.save(str(out))
print(f"wrote {len(list(OUT.glob('*.png')))} pages to {OUT}")
