# L4 · Grammar Remedy · Infinitive — To or Not To? · B1–B2 · Rostislav

Source: `Downloads/Grammar_Remedy_Rostislav.docx` (2026-12-10 10:20, Maria).

Series: **Red Clinic · The Infinitive**. 5 live lessons. Correctional focus — removes systemic oral-speech errors, automates the choice between TO + V / bare V / gerund.

Palette (Red series): Burgundy `#761E2B`, Crimson `#AC3646`, Graphite `#231D20`, Ivory `#F6EEE3`, Gold `#C8A477`.

## Load distribution (across the whole series)
- Speaking — 45%
- Grammar practice — 30%
- Reading & Listening — 15%
- Grammar theory — 10%

## Mapping DOCX → live lessons
| Lesson | DOCX blocks | Focus |
|---|---|---|
| L4 (this file) | 01 Diagnostic Clinic + 02 Full Infinitive | Find+correct 15, Speaking-10, When-to-use-TO, Verb Bank 20, MCQ-15, Speak-10 |
| L5 next | 03 Bare Infinitive (make/let/help) + 04 Special (would rather / had better / why not) | Modal chart, make/let/help+passive, special constructions, contrasts |
| L6 next | 05 Verbs of Perception + 06 Infinitive vs Gerund — Revision | see/hear/watch, -ing vs bare, stop/remember/forget/try/regret/mean |
| L7 next | 07 Reading + 08 Listening | *The Advice Nobody Asked For* 300–350w, dialogue Brian/Emma/Matthew |
| L8 next | 09 Mixed Grammar Gym + 10 Final Speaking + Error Clinic | Spiral drill mix, pressure speaking 10 prompts, 10-point assessment |

## L4 route (90 min core)
| Block | Section | Minutes |
|---|---|---|
| Red opener | S01 Hero + warm-up (6 openers) | 5 |
| Diagnostic Clinic | S02 Find+Correct 15 (error-detective + reveal) | 15 |
| Speaking — Experience | S03 Personal prompts × 10 | 15 |
| Full Infinitive — theory | S04 When to use TO + Verb Bank 20 flip-cards | 15 |
| Practice A | S05 MCQ × 15 (shuffled, seed 42) | 15 |
| Speaking — Decisions | S06 Decisions/Plans/Intentions × 10 | 15 |
| Error Clinic + HW | S07 Teacher assessment + homework & error bank | 10 |

## Audio
- `audio/s01-model.mp3` — Teacher model answer for warm-up (Brian).
- `audio/s04-verb-bank.mp3` — 20 verbs pronounced slowly (Amy).
- `audio/s04-examples.mp3` — 10 infinitive example sentences (Brian).

## Attach to cabinet (fill lesson UUID at deploy time)
```sql
UPDATE lessons SET
  topic='Grammar Remedy L1 · The Infinitive: To or Not To? · B1–B2',
  homework_module_url='https://newgeneration-english.ru/lingua-boost-lab/ielts/rostislav-04-infinitive-remedy/',
  homework_module_title='🩸 L4 · Grammar Remedy — Infinitive: To or Not To?',
  updated_at=now()
WHERE id='<lesson-uuid>';
```

## Interactive exercise types used
- Error detective (click-to-reveal) — S02
- MCQ shuffled (seed 42) — S05, S07 mini-check
- Flip cards — S04 Verb Bank
- Speak cards (open prompts) — S01, S03, S06, HW
- Gap-fill with alt-answers — S05 optional transforms
