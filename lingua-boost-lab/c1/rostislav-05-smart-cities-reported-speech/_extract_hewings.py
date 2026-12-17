"""Extract Reported Speech units from Hewings' Advanced Grammar in Use PDF."""
import fitz, re, pathlib

PDF = r"C:\Users\Whitenois\Desktop\Новый центр управления\09_Бурцева - флешка\УЧЕБНИКИ\MURPHY\Advanced-grammar-in-use-Martin-Hewings.pdf"
OUT = pathlib.Path(__file__).parent / "_hewings_reported_speech.txt"

doc = fitz.open(PDF)
print(f"total pages: {len(doc)}")

# 1) Find TOC entries mentioning "reported"
print("\n=== TOC entries matching 'report' or 'speech' ===")
toc = doc.get_toc()
hits = [t for t in toc if re.search(r"report|speech|said|told|ask", t[1], re.I)]
for lvl, title, page in hits:
    print(f"  p.{page:>3}  [{lvl}]  {title}")

# 2) Scan every page for "Reported speech" headings to find unit boundaries
print("\n=== Pages whose first 3 lines contain 'reported' ===")
report_pages = []
for i in range(len(doc)):
    text = doc[i].get_text()
    head = "\n".join(text.split("\n")[:4])
    if re.search(r"reported", head, re.I):
        print(f"  p.{i+1}  head: {head[:120].strip()}")
        report_pages.append(i)

# 3) Also scan for units 35-45 (reported speech area in Hewings)
print("\n=== Pages matching 'Unit \\d\\d' header + 'speech/said/told/ask/report' nearby ===")
for i in range(len(doc)):
    text = doc[i].get_text()
    m = re.search(r"Unit\s+(\d{1,2})", text[:400])
    if not m: continue
    unit = int(m.group(1))
    if 30 <= unit <= 50 and re.search(r"report|speech|said|told|ask|verb", text[:1500], re.I):
        print(f"  p.{i+1}  Unit {unit}  snippet: {text[:300].strip()[:180]!r}")

# 4) Dump pages 100-180 area where units 35-45 tend to live
print("\n=== Full text dump of likely reported-speech unit pages ===")
out_lines = []
for i, p in enumerate(doc):
    txt = p.get_text()
    if re.search(r"Unit\s+(3[5-9]|4[0-5])\b", txt[:300]) or re.search(r"reported speech", txt, re.I):
        head = txt[:120].replace("\n"," | ")
        out_lines.append(f"\n\n========= PAGE {i+1}  ({head[:80]}) =========\n")
        out_lines.append(txt)

OUT.write_text("".join(out_lines), encoding="utf-8")
print(f"\nwrote {OUT}  ({OUT.stat().st_size//1024} KB)")
