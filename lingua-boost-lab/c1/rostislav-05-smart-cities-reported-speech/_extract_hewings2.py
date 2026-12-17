"""Second pass — extract Hewings pages for Reported Speech (book pp 64-78)."""
import fitz, pathlib

PDF = r"C:\Users\Whitenois\Desktop\Новый центр управления\09_Бурцева - флешка\УЧЕБНИКИ\MURPHY\Advanced-grammar-in-use-Martin-Hewings.pdf"
OUT = pathlib.Path(__file__).parent / "_hewings_rs_full.txt"
doc = fitz.open(PDF)

# book p.286 = PDF p.297 → offset 11. Book p.64 → PDF p.75
START = 70  # a little before to catch unit intro
END = 95
chunks = []
for i in range(START - 1, min(END, len(doc))):
    t = doc[i].get_text()
    chunks.append(f"\n\n========= PDF page {i+1} =========\n")
    chunks.append(t)

OUT.write_text("".join(chunks), encoding="utf-8")
print(f"wrote {OUT}  ({OUT.stat().st_size//1024} KB)")
