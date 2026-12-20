# L5 · Rostislav · Data Leak Revision · B2 · 23.12.2026

Series: **Rostislav main track · Mixed-Revision** (not Red Clinic). Palette and shell mirror L2/L3 — the standard NG orange/navy/gold on cream, not L4's burgundy.

## Anchor

Fictional smart city **Volta**. Monday morning: the public dashboard (traffic / air quality / badge entries) is dark; by afternoon, 40 000 commuters' badge logs are in attackers' hands; mayor denies, CTO admits, journalist breaks the story.

Narrative purpose: give Rostislav a single stage where Present Simple vs Continuous edges, irregular past forms, reported speech frames, and TO/bare particle choices all show up naturally. All content pinned to **B2 lexicon** — no C1 academic register, no ubiquitous/salient/expedient, no low-frequency idioms.

## 16 sections (90-min live · each grammar block → speaking transfer immediately)

| # | Section | Mechanic | Minutes |
|---|---|---|---|
| S01 | Hero + Dictation 60 sec · 5 diagnostic sentences | teacher-read dictation + reveal | 5 |
| S02 | Diagnostic Clinic · Find+Correct × 15 (4 PS/PC · 4 irreg · 4 reported · 3 TO/bare) | error-detective with reveal | 10 |
| S03 | **Speaking** · Two Truths & a Lie (Data edition) | provocation | 7 |
| S04 | Irregular Verbs · the IT/city 30 | flip bank + cloze × 15 + pronunciation drill | 12 |
| S05 | **Speaking** · Breaking-News Sprint · 10 cards | forced irregular past | 6 |
| S06 | Present Simple vs Continuous · 4 edges revision | theory + MCQ × 10 + error-detective × 5 | 10 |
| S07 | **Speaking** · Live Newsroom · 10 cues | forced tense choice | 6 |
| S08 | Reported Speech · 3 maps (statements / Qs / commands) | drill × 15 + say/tell × 5 | 10 |
| S09 | **Speaking** · News Desk Relay · 6-step chain | backshift + time/place shift | 7 |
| S10 | TO-particle clinic · 6 patterns in one bag | MCQ × 15 + object+TO slot × 8 | 10 |
| S11 | **Speaking** · Guess my Plan (data career edition) × 5 | forced TO-triggers | 6 |
| S12 | Reading audio-first · *Monday the Dashboard Went Dark* (240–260 w) | MP3 + MCQ × 5 + T/F/NS × 6 + vocab × 5 | 10 |
| S13 | **Speaking** · Pass the Message · 3 role cards | reported + chain-of-whispers | 7 |
| S14 | Writing mini × 2 · TOEFL Email (120 w) + IELTS Task 2 opener (100 w) | timed | — (HW) |
| S15 | Workbook · 2 subtabs · Lesson today + Notebook L2→L5 cumulative | drill × 26 | — (HW) |
| S16 | Exit ticket · 10 fast checks | 3 PS/PC + 3 reported + 2 irreg + 2 TO/bare | 3 |

## Hard rules applied

- **ENGLISH-only** — pre-push `grep [а-яА-ЯёЁ]` must return 0 in index.html
- **MCQ shuffle** — `Math.random` Fisher-Yates, **no seed**; author distribution checked so `data-a="0"` ≤ 30 %
- **Answer leak** — `Target:` / `Sample:` / `Model:` blocks hidden by `display:none` until Reveal click
- **Reading** — audio-first (pre-listen MCQ before text is visible)
- **Workbook** — exactly 2 subtabs under `.wb-head`: Lesson · today + Notebook · L2→L5 (English labels per Lab canon, precedent L2)
- **Address** — "You" with capital letter (adult)
- **No Web Speech** — edge-tts MP3 only (`audio/s01-dictation.mp3`, `audio/s12-reading.mp3`)
- **Hero** — background image with gradient overlay, not separate `<img>`
- **Lab width** — 1040 px (series consistency with L2 and L3)
- **Speaking after every grammar section** — green `.section.speaking` class, provocation games (not "say X sentences")

## Palette (same as L2 / L3)

- Orange `#E8542B` (accent) · Orange-2 `#C63F1A`
- Navy `#1E3A5F` (hero overlay, workbook deep-blue card backs)
- Gold `#F4C84B` (brand, provocation highlight)
- Cream `#EFEEE9` (bg)
- Ink `#1B1815` (text)
- Green `#4A7C3F` (speaking sections)

## Audio

- `audio/s01-dictation.mp3` — 5 dictation sentences, en-GB-RyanNeural, 2-second gaps between items (teacher reference playback)
- `audio/s12-reading.mp3` — full 260-word passage, en-US-JennyNeural, news-anchor pace

Build via `_build_audio.py` (edge-tts, retry on 403 per `reference_edge_tts_403_retry.md`).

## Attach to cabinet

```sql
UPDATE lessons SET
  topic='23:12 · Grammar Remedy L2 · Data Leak Revision (PS/PC · irregular past · reported · TO particle) · B2',
  homework_module_url='https://newgeneration-english.ru/lingua-boost-lab/ielts/rostislav-05-data-leak-revision/',
  homework_module_title='🩸 L5 · Red Clinic · Data Leak Revision · B2',
  updated_at=now()
WHERE id='<lesson-uuid-23-dec>';
```

## Workflow

1. Write HTML in this folder (done in a single pass).
2. Run `_build_audio.py` → edge-tts → 2 MP3s.
3. Open locally in Chrome `file://…\index.html` → Maria smoke-reviews.
4. Iterate until «ok пушь».
5. Then `git add` + commit + push + IndexNow ping + live URL.
