# Taisiya L7 · Image request · 12 Discover-card tiles + 1 scenic

## What's missing

The main 10 illustrations from the first batch are in place.

Still **empty**:
- **12 small square flip-card tiles** for Block 2 "Discover & Speak" (`assets/img/cards/01-houses.png` → `12-tudor.png`).
- The already-provided `05-jerusalem.png` is on disk but **not yet used**; I've wired it into Block 7 (Crusades reading) — no new art needed.

## Style guide (all 12 tiles, identical treatment)

- **Format:** square, 1024×1024 or 1200×1200, PNG.
- **Palette:** warm beige-pink base (`#F5E6DB / #FAF0E6 / #F2DCC4`) with accents in deep rose (`#C94A6E`), gold (`#C8A14A`) and the two rose reds (`#B8384E`) / cream whites (`#FDF8EC`).
- **Mood:** medieval-manuscript meets friendly A2 textbook — warm, slightly painterly, never dark/scary. No blood, no sharp violence, no brand logos, no modern text.
- **Composition:** one clear subject centred, soft illuminated edges, parchment-style background. Readable at 320×160 px (tiles are shown small on cards).
- **Text on the image:** none. (Tile labels come from the HTML.)
- **Consistency:** same art direction across all 12 — single AI model, single style prompt pattern.
- **Captions returned with each image:** one short English alt text.

## Suggested shared prompt template

> Illustrated medieval tile · warm beige-pink parchment background · deep rose and gold accents · soft painterly textbook style · square 1:1 · no text, no logo, no modern elements. Subject: **{SUBJECT}**.

## 12 tiles to generate

| # | Save as | Subject prompt | Alt text |
|---|---------|---------------|----------|
| 01 | `cards/01-houses.png` | Two medieval banners side by side — a red rose banner of Lancaster on the left, a white rose banner of York on the right, standing in a stone courtyard. | Two royal banners side by side — red rose of Lancaster, white rose of York. |
| 02 | `cards/02-roses.png` | A single red rose and a single white rose, stems crossed on an old wooden table, soft golden light. | A red rose and a white rose crossed on a wooden table. |
| 03 | `cards/03-page.png` | A seven-year-old medieval page boy in a tunic, holding a wooden practice sword, standing in a castle corridor. Gentle, not scary. | A young medieval page boy with a small wooden sword in a castle. |
| 04 | `cards/04-armour.png` | A full suit of 15th-century plate armour standing on a wooden stand in a warm armoury hall, polished metal, no person inside. | A suit of plate armour standing on a wooden stand in an armoury. |
| 05 | `cards/05-sword.png` | A single polished medieval longsword lying diagonally on a dark cloth, warm light, close-up. | A medieval longsword lying on dark cloth. |
| 06 | `cards/06-joust.png` | Two knights on horseback in a jousting tournament, holding long lances, colourful banners in the background, friendly textbook style. | Two knights jousting on horseback with lances and banners. |
| 07 | `cards/07-cross.png` | A Knights Templar — a warrior-monk in a white tunic with a big red cross on the chest, standing in front of a desert city wall (Jerusalem). | A Knights Templar in a white tunic with a red cross on the chest. |
| 08 | `cards/08-joan.png` | A teenage girl in medieval plate armour holding a banner, calm and determined face, outdoor light. Represents Joan of Arc. | A teenage girl in armour holding a banner — Joan of Arc. |
| 09 | `cards/09-code.png` | An open medieval parchment scroll with a feather quill and a wax seal, candle light, ornamental border. | An open medieval parchment scroll with a feather quill and a wax seal. |
| 10 | `cards/10-banner.png` | A medieval heraldic banner on a wooden pole, embroidered with a stylised rose crest, waving against a cloudy sky. | A medieval heraldic banner with a rose crest. |
| 11 | `cards/11-bosworth.png` | A wide muddy green field at dawn, two small camps of knights with red and white rose banners facing each other, soft mist. | Bosworth Field at dawn — two camps of knights with red and white rose banners. |
| 12 | `cards/12-tudor.png` | A decorative Tudor rose on parchment — outer petals red, inner petals white, golden centre, ornamental leaves around. | A decorative Tudor rose — red outside, white inside, gold centre. |

## Delivery

Please drop the 12 PNG files into **the same folder structure**:

```
taisiya-07-wars-of-the-roses/
  assets/
    img/
      cards/
        01-houses.png
        02-roses.png
        … (12 files total)
```

Once the `cards/` folder exists with these names, the HTML picks them up automatically — no code change needed. Each card already has `onerror=this.style.display='none'` so missing files just hide gracefully.

## Optional · trim down to 6 tiles

Per the methodology audit, 5–6 flip-cards (not 12) is the recommended lead-in. If you want to ship fewer: keep only tiles **01 (houses), 04 (armour), 06 (joust), 08 (Joan), 11 (Bosworth), 12 (Tudor rose)** — six pictures, same filenames. The JS already handles missing images, and the other six cards will just show a plain gradient background.
