"""Build Word-Formation practice PDF from daniella-workbook-01 (tab-lexis).
   Peach-branding, student-facing, answer key at the end.
   MCQ options are shuffled deterministically (seed=42) so correct ≠ position 1.
"""
import io, random, re, sys
from pathlib import Path
from bs4 import BeautifulSoup
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor, white, black
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer,
    Table, TableStyle, PageBreak, KeepTogether
)
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT

sys.stdout.reconfigure(encoding="utf-8")

HERE = Path(__file__).parent
HTML = HERE / "index.html"
OUT  = HERE / "word-formation-practice.pdf"

# ── Palette ───────────────────────────────────────────────────────────────
PEACH   = HexColor("#FFB07A")
PEACH2  = HexColor("#FF9457")
ORANGE  = HexColor("#F77F3A")
ORANGE2 = HexColor("#E85D1F")
CORAL   = HexColor("#F26B6B")
PINK    = HexColor("#EC7DA3")
GOLD    = HexColor("#E8B96A")
INK     = HexColor("#2a1a0d")
MUTE    = HexColor("#7a5a46")
CREAM   = HexColor("#FFF6EC")
PEACH_BG= HexColor("#FFE4CF")

# ── Fonts (Cyrillic-capable) ─────────────────────────────────────────────
pdfmetrics.registerFont(TTFont("Body",   "C:/Windows/Fonts/calibri.ttf"))
pdfmetrics.registerFont(TTFont("BodyB",  "C:/Windows/Fonts/calibrib.ttf"))
pdfmetrics.registerFont(TTFont("BodyI",  "C:/Windows/Fonts/calibrii.ttf"))
from reportlab.pdfbase.pdfmetrics import registerFontFamily
registerFontFamily("Body", normal="Body", bold="BodyB", italic="BodyI")

# ── Parse HTML ────────────────────────────────────────────────────────────
soup = BeautifulSoup(HTML.read_text(encoding="utf-8"), "html.parser")
tab  = soup.find(id="tab-lexis")

def clean(t):  return re.sub(r"\s+", " ", t).strip()

BLOCKS = {
    "L-A": {"title":"Negative prefixes · un / in / im / il / ir / dis / mis / non", "color": CORAL,  "ids":["gLA2"]},
    "L-B": {"title":"Nouns from verbs · action → thing",                            "color": ORANGE, "ids":["gLB2"]},
    "L-C": {"title":"Nouns from adjectives · quality → thing",                      "color": PINK,   "ids":["gLC2"]},
    "L-D": {"title":"Adjectives from nouns / verbs",                                "color": PEACH2, "ids":["gLD2"]},
    "L-E": {"title":"Verbs from adjectives / nouns · state → action",               "color": ORANGE2,"ids":["gLE2"]},
    "L-F": {"title":"Adverbs from adjectives · -ly",                                "color": GOLD,   "ids":["gLF2"]},
}

def extract():
    """Walk tab-lexis cards in order, split by block borders."""
    cards = tab.select(":scope > section > div.card")
    data = []
    current = None
    for card in cards:
        tag = card.select_one(".task-tag")
        if not tag: continue
        label = clean(tag.get_text())
        # Block header card (has only a title in task-tag, starts with "Block L-X")
        m = re.match(r"Block (L-[A-F])", label)
        if m:
            current = m.group(1)
            # extract info rules from .info paragraph
            info = card.select_one("p.info")
            rules = []
            if info:
                for line in info.get_text("\n").split("\n"):
                    line = clean(line)
                    if line and not line.lower().startswith("main pattern") and \
                       not line.lower().startswith("which prefix") and \
                       not line.lower().startswith("trick"):
                        rules.append(line)
                heading = clean(info.get_text(" "))
            data.append({"type":"block", "code":current, "rules":info})
            continue
        # MCQ card
        mcq_rows = card.select(".mcq-row")
        if mcq_rows:
            items = []
            for row in mcq_rows:
                q = clean(row.select_one(".mcq-q").get_text(" "))
                opts = [b.get_text(strip=True) for b in row.select(".mcq-opts button")]
                ans_v = row.get("data-ans","").strip()
                ans_text = None
                for b in row.select(".mcq-opts button"):
                    if b.get("data-v","") == ans_v:
                        ans_text = b.get_text(strip=True); break
                if ans_text is None: ans_text = ans_v
                items.append({"q":q, "opts":opts, "ans":ans_text})
            data.append({"type":"mcq", "block":current, "label":label, "items":items})
            continue
        # Gap-fill card
        gap = card.select_one(".gapfill, .cloze")
        if gap:
            items = []
            # Each <p> is one item
            ps = gap.select(":scope > p")
            for p in ps:
                inputs = p.select("input")
                caps_el = p.select_one(".caps")
                num_el = p.select_one(".b")
                # Build sentence by walking children
                parts = []
                ans_list = []
                for node in p.children:
                    if getattr(node,"name",None) == "input":
                        parts.append("___________")
                        ans_list.append(node.get("data-a","").split("|")[0])
                    elif getattr(node,"name",None) == "span" and "caps" in node.get("class",[]):
                        parts.append(f" [{node.get_text(strip=True).upper()}]")
                    elif getattr(node,"name",None) == "span" and "b" in node.get("class",[]):
                        parts.append(node.get_text(strip=True))
                    elif isinstance(node, str):
                        parts.append(node)
                    else:
                        parts.append(node.get_text(" "))
                sentence = clean("".join(parts))
                items.append({"sentence":sentence, "ans":" / ".join(ans_list)})
            data.append({"type":"gap", "block":current, "label":label, "items":items})
    return data

DATA = extract()

# ── Shuffle MCQ options (seed=42, correct must NOT be first) ──────────────
rng = random.Random(42)
def shuffle_opts(opts, correct):
    pool = list(opts)
    for _ in range(50):
        rng.shuffle(pool)
        if pool[0] != correct:
            return pool
    return pool

for d in DATA:
    if d["type"] == "mcq":
        for it in d["items"]:
            it["opts"] = shuffle_opts(it["opts"], it["ans"])

# ── Styles ────────────────────────────────────────────────────────────────
H1 = ParagraphStyle("H1", fontName="BodyB", fontSize=22, leading=26,
                    textColor=INK, spaceAfter=4)
H2 = ParagraphStyle("H2", fontName="BodyB", fontSize=15, leading=19,
                    textColor=white, spaceAfter=2, spaceBefore=0)
H3 = ParagraphStyle("H3", fontName="BodyB", fontSize=12.5, leading=16,
                    textColor=INK, spaceAfter=4, spaceBefore=8)
TAG= ParagraphStyle("TAG", fontName="BodyB", fontSize=8.5, leading=11,
                    textColor=white)
BODY= ParagraphStyle("BODY", fontName="Body", fontSize=10.5, leading=14,
                     textColor=INK, spaceAfter=3)
Q   = ParagraphStyle("Q",   fontName="Body", fontSize=10.5, leading=14.5,
                     textColor=INK, leftIndent=0, spaceAfter=2)
OPT = ParagraphStyle("OPT", fontName="Body", fontSize=10, leading=13,
                     textColor=INK, leftIndent=16, spaceAfter=1)
MUTED = ParagraphStyle("MUTED", fontName="BodyI", fontSize=9, leading=12,
                       textColor=MUTE, spaceAfter=4)
ANS = ParagraphStyle("ANS", fontName="Body", fontSize=9.5, leading=13,
                     textColor=INK, spaceAfter=1)

# ── Build story ───────────────────────────────────────────────────────────
PAGE_W, PAGE_H = A4
MARGIN_L = 16*mm
MARGIN_R = 16*mm
MARGIN_T = 18*mm
MARGIN_B = 16*mm

def header_footer(canvas, doc):
    canvas.saveState()
    # top peach ribbon
    canvas.setFillColor(PEACH)
    canvas.rect(0, PAGE_H-8*mm, PAGE_W, 8*mm, fill=1, stroke=0)
    canvas.setFillColor(ORANGE2)
    canvas.setFont("BodyB", 9)
    canvas.drawString(MARGIN_L, PAGE_H-5.5*mm, "Daniella · Workbook · Word Formation Practice")
    canvas.setFillColor(INK)
    canvas.drawRightString(PAGE_W-MARGIN_R, PAGE_H-5.5*mm, "newgeneration-english.ru")
    # bottom
    canvas.setFillColor(MUTE)
    canvas.setFont("Body", 8.5)
    canvas.drawString(MARGIN_L, 9*mm, "B2+ · EGE 26-31 format · 60 MCQ + 58 gap-fill = 118 items")
    canvas.drawRightString(PAGE_W-MARGIN_R, 9*mm, f"page {doc.page}")
    canvas.restoreState()

doc = BaseDocTemplate(str(OUT), pagesize=A4,
                      leftMargin=MARGIN_L, rightMargin=MARGIN_R,
                      topMargin=MARGIN_T, bottomMargin=MARGIN_B,
                      title="Word Formation Practice · Daniella",
                      author="New Generation English")
frame = Frame(MARGIN_L, MARGIN_B, PAGE_W-MARGIN_L-MARGIN_R,
              PAGE_H-MARGIN_T-MARGIN_B, showBoundary=0)
doc.addPageTemplates([PageTemplate(id="main", frames=[frame], onPage=header_footer)])

story = []

# ── COVER ─────────────────────────────────────────────────────────────────
story.append(Spacer(1, 12*mm))
story.append(Paragraph("Word Formation Practice", H1))
story.append(Paragraph("<font color='#FF9457'><b>Tab 2 · Lexis</b></font> · из твоего конспекта · 6 blocks · EGE 26-31", BODY))
story.append(Spacer(1, 6*mm))

cover_tbl = Table([
    ["Block", "Theme", "Items"],
    ["L-A", "Negative prefixes · un/in/im/il/ir/dis/mis/non", "12 MCQ + 10 gap"],
    ["L-B", "Nouns from verbs · action → thing",              "10 MCQ + 10 gap"],
    ["L-C", "Nouns from adjectives · quality → thing",        "10 MCQ + 10 gap"],
    ["L-D", "Adjectives from nouns/verbs",                    "10 MCQ + 10 gap"],
    ["L-E", "Verbs from adjectives/nouns",                    "10 MCQ + 10 gap"],
    ["L-F", "Adverbs · -ly",                                  "10 MCQ + 8 gap"],
], colWidths=[20*mm, 110*mm, 48*mm])
cover_tbl.setStyle(TableStyle([
    ("FONT",(0,0),(-1,0),"BodyB",10.5),
    ("FONT",(0,1),(-1,-1),"Body",10),
    ("TEXTCOLOR",(0,0),(-1,0), white),
    ("BACKGROUND",(0,0),(-1,0), ORANGE2),
    ("BACKGROUND",(0,1),(0,-1), CREAM),
    ("TEXTCOLOR",(0,1),(-1,-1), INK),
    ("ROWBACKGROUNDS",(1,1),(-1,-1),[white, HexColor("#FFF9F0")]),
    ("GRID",(0,0),(-1,-1),0.5, PEACH),
    ("LEFTPADDING",(0,0),(-1,-1),6),("RIGHTPADDING",(0,0),(-1,-1),6),
    ("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),
    ("VALIGN",(0,0),(-1,-1),"MIDDLE"),
]))
story.append(cover_tbl)
story.append(Spacer(1, 6*mm))

how_tbl = Table([[Paragraph(
    "<b>How to use.</b> Read the whole sentence first. After <i>the / a / an / my / this</i> → noun. "
    "After <i>be / seem</i> → adjective. After an article + adj → noun comes next. "
    "The CAPS word in brackets is the <b>root</b> — your job is the right form. "
    "Check your answers against the Answer Key on the last pages.",
    BODY)]],
    colWidths=[158*mm])
how_tbl.setStyle(TableStyle([
    ("BACKGROUND",(0,0),(-1,-1), PEACH_BG),
    ("LEFTPADDING",(0,0),(-1,-1),8),("RIGHTPADDING",(0,0),(-1,-1),8),
    ("TOPPADDING",(0,0),(-1,-1),6),("BOTTOMPADDING",(0,0),(-1,-1),6),
    ("LINEBEFORE",(0,0),(0,-1), 3, ORANGE2),
]))
story.append(how_tbl)
story.append(PageBreak())

# ── 16 SUFFIXES + 8 PREFIXES REFERENCE ────────────────────────────────────
story.append(Paragraph("Reference · 16 suffixes + 8 negative prefixes", H3))

suffixes = [
    ("-tion / -sion", "noun from verb", "act → action"),
    ("-ment",         "noun from verb", "develop → development"),
    ("-ity",          "noun from adj",  "simple → simplicity"),
    ("-ness",         "noun from adj",  "kind → kindness"),
    ("-ance / -ence", "noun",           "import → importance"),
    ("-er / -or",     "doer",           "teach → teacher"),
    ("-ist",          "specialist",     "science → scientist"),
    ("-ful",          "adj «full of»",  "hope → hopeful"),
    ("-less",         "adj «without»",  "hope → hopeless"),
    ("-ous",          "adj",            "danger → dangerous"),
    ("-able / -ible", "adj",            "respect → respectable"),
    ("-al",           "adj",            "nation → national"),
    ("-ly",           "adverb",         "quick → quickly"),
    ("-en",           "verb",           "wide → widen"),
    ("-ise / -ize",   "verb",           "modern → modernise"),
    ("-hood",         "noun",           "child → childhood"),
]
sfx_tbl = Table([[f"<b>{s}</b>", f"<font color='#7a5a46'>{d}</font>", f"<i>{e}</i>"] for s,d,e in suffixes],
                colWidths=[32*mm, 42*mm, 62*mm])
sfx_tbl = Table(
    [[Paragraph(f"<b>{s}</b>", BODY),
      Paragraph(f"<font color='#7a5a46'>{d}</font>", BODY),
      Paragraph(f"<i>{e}</i>", BODY)] for s,d,e in suffixes],
    colWidths=[30*mm, 46*mm, 60*mm])
sfx_tbl.setStyle(TableStyle([
    ("ROWBACKGROUNDS",(0,0),(-1,-1),[white, HexColor("#FFF6EC")]),
    ("GRID",(0,0),(-1,-1),0.3, PEACH),
    ("LEFTPADDING",(0,0),(-1,-1),6),("RIGHTPADDING",(0,0),(-1,-1),6),
    ("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3),
]))
story.append(sfx_tbl)
story.append(Spacer(1, 4*mm))

story.append(Paragraph("8 negative prefixes", H3))
prefixes = [
    ("un-",  "the default · unhappy"),
    ("in-",  "before most · incorrect"),
    ("im-",  "before m, p · impossible"),
    ("il-",  "before l · illegal"),
    ("ir-",  "before r · irrational"),
    ("dis-", "reversal · disagree"),
    ("mis-", "wrongly · misunderstand"),
    ("non-", "absence · nonsense"),
]
pfx_tbl = Table(
    [[Paragraph(f"<b>{p}</b>", BODY), Paragraph(d, BODY)] for p,d in prefixes],
    colWidths=[22*mm, 114*mm])
pfx_tbl.setStyle(TableStyle([
    ("ROWBACKGROUNDS",(0,0),(-1,-1),[HexColor("#FFEEEA"), white]),
    ("GRID",(0,0),(-1,-1),0.3, CORAL),
    ("LEFTPADDING",(0,0),(-1,-1),6),("RIGHTPADDING",(0,0),(-1,-1),6),
    ("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3),
]))
story.append(pfx_tbl)
story.append(PageBreak())

# ── BLOCKS ────────────────────────────────────────────────────────────────
def block_banner(code, title, color):
    t = Table(
        [[Paragraph(f"<b>Block {code}</b>&nbsp;·&nbsp;{title}", H2)]],
        colWidths=[PAGE_W - MARGIN_L - MARGIN_R]
    )
    t.setStyle(TableStyle([
        ("BACKGROUND",(0,0),(-1,-1), color),
        ("LEFTPADDING",(0,0),(-1,-1),10),("RIGHTPADDING",(0,0),(-1,-1),10),
        ("TOPPADDING",(0,0),(-1,-1),6),("BOTTOMPADDING",(0,0),(-1,-1),6),
    ]))
    return t

def task_tag(label, color):
    t = Table([[Paragraph(label, TAG)]], colWidths=[PAGE_W - MARGIN_L - MARGIN_R])
    t.setStyle(TableStyle([
        ("BACKGROUND",(0,0),(-1,-1), color),
        ("LEFTPADDING",(0,0),(-1,-1),8),("RIGHTPADDING",(0,0),(-1,-1),8),
        ("TOPPADDING",(0,0),(-1,-1),3),("BOTTOMPADDING",(0,0),(-1,-1),3),
    ]))
    return t

ANSWERS = []  # [(block, label, [(num,ans), ...]), ...]

# Group by block
by_block = {}
current_block = None
for d in DATA:
    if d["type"] == "block":
        current_block = d["code"]
        by_block.setdefault(current_block, [])
        continue
    by_block.setdefault(current_block, []).append(d)

ORDER = ["L-A","L-B","L-C","L-D","L-E","L-F"]
for code in ORDER:
    meta = BLOCKS[code]
    story.append(block_banner(code, meta["title"], meta["color"]))
    story.append(Spacer(1, 3*mm))

    for ex in by_block.get(code, []):
        story.append(task_tag(ex["label"], meta["color"]))
        story.append(Spacer(1, 2*mm))
        ans_list = []

        if ex["type"] == "mcq":
            for i, it in enumerate(ex["items"], 1):
                q = it["q"]
                # highlight CAPS/root span [text]
                q = re.sub(r"\s+", " ", q).strip()
                # replace [X] markers that came from caps into bold
                q_html = re.sub(r"\[([A-Z][A-Z\-/ ]+)\]", r"<b>[\1]</b>", q)
                story.append(Paragraph(f"<b>{i}.</b> {q_html}", Q))
                opt_row = "&nbsp;&nbsp;".join(
                    f"<b>{chr(65+j)}.</b> {o}" for j,o in enumerate(it["opts"])
                )
                story.append(Paragraph(opt_row, OPT))
                story.append(Spacer(1, 1.5*mm))
                letter = chr(65 + it["opts"].index(it["ans"]))
                ans_list.append((i, f"{letter} · {it['ans']}"))

        elif ex["type"] == "gap":
            for i, it in enumerate(ex["items"], 1):
                s = it["sentence"]
                # Remove auto-inserted " N." number since we have our own
                s = re.sub(r"^\d+\.\s*", "", s)
                # Mark CAPS token
                s = re.sub(r"\[([A-Z][A-Z\-/ ]+)\]", r"<b>[\1]</b>", s)
                story.append(Paragraph(f"<b>{i}.</b> {s}", Q))
                story.append(Spacer(1, 2*mm))
                ans_list.append((i, it["ans"]))

        story.append(Spacer(1, 4*mm))
        ANSWERS.append((code, ex["label"], ans_list))

    story.append(Spacer(1, 4*mm))

story.append(PageBreak())

# ── ANSWER KEY ────────────────────────────────────────────────────────────
story.append(Paragraph("Answer Key", H1))
story.append(Paragraph("Self-check · compare your answers only after you've finished a block.", MUTED))
story.append(Spacer(1, 3*mm))

for code, label, pairs in ANSWERS:
    story.append(Paragraph(f"<b><font color='#E85D1F'>{label}</font></b>", BODY))
    # 3 columns of answers
    cols = 3
    rows = (len(pairs) + cols - 1) // cols
    grid = [[""]*cols for _ in range(rows)]
    for idx, (n, a) in enumerate(pairs):
        r = idx % rows
        c = idx // rows
        grid[r][c] = Paragraph(f"<b>{n}.</b> {a}", ANS)
    t = Table(grid, colWidths=[(PAGE_W - MARGIN_L - MARGIN_R)/cols]*cols)
    t.setStyle(TableStyle([
        ("VALIGN",(0,0),(-1,-1),"TOP"),
        ("LEFTPADDING",(0,0),(-1,-1),2),("RIGHTPADDING",(0,0),(-1,-1),2),
        ("TOPPADDING",(0,0),(-1,-1),1),("BOTTOMPADDING",(0,0),(-1,-1),1),
    ]))
    story.append(t)
    story.append(Spacer(1, 3*mm))

doc.build(story)
print(f"OK: {OUT}")
print(f"size: {OUT.stat().st_size/1024:.1f} KB")
