#!/usr/bin/env python3
"""Replace the REPLACE_ME placeholder on each §s09b mic-row listen button
with its correct MP3 path (keyed by the row's data-target text)."""
import re, sys
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / 'index.html'

MAP = {
    "Peer review protects scientific integrity.": "s09b-model-01-peer-review.mp3",
    "Neural networks now match radiologists in image analysis.": "s09b-model-02-neural-networks.mp3",
    "Many scientific breakthroughs depend on patient, careful observation over decades.": "s09b-model-03-breakthroughs.mp3",
    "Researchers analyse enormous datasets to identify patterns that classical statistics would miss.": "s09b-model-04-datasets.mp3",
    "Confirmation bias distorts even expert judgement when the evidence contradicts prior belief.": "s09b-model-05-confirmation-bias.mp3",
    "From a long-term perspective, ethical considerations must guide every new technology that reshapes daily life.": "s09b-model-06-ethics.mp3",
    "Until quantum-resistant encryption becomes the industry standard, sensitive institutional data will remain exposed to long-term risk.": "s09b-model-07-encryption.mp3",
}

txt = HTML.read_text(encoding='utf-8')
touched = 0

# Walk every mic-row and swap REPLACE_ME with the correct path
pattern = re.compile(
    r'(<div class="mic-row" data-target="([^"]+)">.*?<button class="mic-listen" data-src=")REPLACE_ME(")',
    re.DOTALL,
)

def repl(m):
    global touched
    target = m.group(2)
    mp3 = MAP.get(target)
    if not mp3:
        print(f'WARN: no mp3 for target {target!r}')
        return m.group(0)
    touched += 1
    return f'{m.group(1)}assets/audio/{mp3}{m.group(3)}'

txt = pattern.sub(repl, txt)
HTML.write_text(txt, encoding='utf-8')
print(f'patched {touched} rows')
