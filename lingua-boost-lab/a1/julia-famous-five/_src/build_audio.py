#!/usr/bin/env python3
"""Regenerate every data-say TTS phrase in Famous Five as a real MP3 via edge-tts.
Replaces all Web-Speech-API fallbacks (per NO Web Speech protocol).

Filename = SHA-1(text)[:16] + '.mp3' so the matching JS can compute the same name
at runtime via crypto.subtle.digest('SHA-1', ...).

Idempotent: skip if mp3 already exists and >1 KB. Parallel 5 workers.
"""
from __future__ import annotations

import concurrent.futures
import hashlib
import os
import re
import subprocess
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / 'index.html'
OUT = ROOT / 'assets' / 'audio'
OUT.mkdir(parents=True, exist_ok=True)

VOICE_F = 'en-GB-SoniaNeural'   # neutral BrE female (Bella-style)
RATE = '-5%'


def sha1_name(text: str) -> str:
    return hashlib.sha1(text.encode('utf-8')).hexdigest()[:16]


def extract_phrases(html_path: Path) -> list[str]:
    html = html_path.read_text(encoding='utf-8')
    pat = re.compile(r'data-say="([^"]+)"')
    seen: set[str] = set()
    out: list[str] = []
    for m in pat.finditer(html):
        t = m.group(1).strip()
        if not t or t in seen:
            continue
        seen.add(t)
        out.append(t)
    return out


def tts(text: str) -> tuple[str, str]:
    name = sha1_name(text) + '.mp3'
    out = OUT / name
    if out.exists() and out.stat().st_size > 1024:
        return (name, f'skip ({out.stat().st_size // 1024} KB) · {text[:50]}')
    proc = subprocess.run(
        ['edge-tts', '-v', VOICE_F, f'--rate={RATE}', '--write-media', str(out), '--text', text],
        capture_output=True, text=True,
    )
    if proc.returncode != 0:
        return (name, f'FAIL: {proc.stderr.strip()[:140]} · {text[:50]}')
    # Guard against 0-byte artefacts (edge-tts 403 pattern) · delete and signal fail
    if not out.exists() or out.stat().st_size < 1024:
        if out.exists():
            try: out.unlink()
            except Exception: pass
        return (name, f'FAIL: empty/tiny file · {text[:50]}')
    return (name, f'ok ({out.stat().st_size // 1024} KB) · {text[:50]}')


def main() -> int:
    phrases = extract_phrases(HTML)
    print(f'Found {len(phrases)} unique data-say phrases')
    print(f'Writing MP3s into {OUT}')
    workers = int(os.environ.get('WORKERS', '5'))
    results: list[tuple[str, str]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        futures = {pool.submit(tts, t): t for t in phrases}
        for fut in concurrent.futures.as_completed(futures):
            name, status = fut.result()
            results.append((name, status))
    done = sum(1 for _, s in results if s.startswith('ok') or s.startswith('skip'))
    fail = [r for r in results if r[1].startswith('FAIL')]
    print(f'Done · ok/skip={done}/{len(phrases)} · fail={len(fail)}')
    for n, s in fail[:20]:
        print(f'  FAIL  {n}  {s}')
    return 1 if fail else 0


if __name__ == '__main__':
    raise SystemExit(main())
