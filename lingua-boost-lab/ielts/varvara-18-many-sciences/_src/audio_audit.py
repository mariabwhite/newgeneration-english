#!/usr/bin/env python3
"""Pull audio refs + surrounding transcript context from index.html so we
can see exactly what each MP3 should contain before regenerating."""
import re
import sys
from pathlib import Path
sys.stdout.reconfigure(encoding='utf-8')

root = Path(__file__).resolve().parents[1]
path = root / 'index.html'
txt = path.read_text(encoding='utf-8')
pat = re.compile(r'src="\./assets/audio/([^"]+\.mp3)"')
for m in pat.finditer(txt):
    name = m.group(1)
    s = max(0, m.start()-600)
    e = min(len(txt), m.end()+400)
    ctx = txt[s:e]
    plain = re.sub(r'<[^>]+>', ' | ', ctx)
    plain = re.sub(r'\s+', ' ', plain)
    print(f"=== {name} ===")
    print(plain[-1300:])
    print()
