#!/usr/bin/env python3
"""Generate MP3 for each chapter-read-aloud ([data-play] buttons).
Filename = SHA-1(collected-chapter-text)[:16] + '.mp3' — identical scheme to short data-say.

The matching JS in index.html already handles this transparently:
`say(text, 0.85)` on data-play computes the same SHA-1 and plays the file if present.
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

VOICE_F = 'en-GB-SoniaNeural'
RATE = '-5%'


def sha1_name(text: str) -> str:
    return hashlib.sha1(text.encode('utf-8')).hexdigest()[:16]


def extract_chapter_texts(html_path: Path) -> list[tuple[str, str]]:
    """Mimic the JS logic: for each [data-play="X"] button → collect <p> text from #X.
    Returns list of (play_id, joined_text).
    """
    html = html_path.read_text(encoding='utf-8')
    # All [data-play] IDs
    play_ids = re.findall(r'data-play="([^"]+)"', html)
    play_ids = list(dict.fromkeys(play_ids))  # dedupe keep order
    out = []
    for pid in play_ids:
        # Find the element with id=pid and capture its inner HTML up to the matching close
        # We rely on non-nested <section>/<div> boundaries — crude but fits this file's shape
        m = re.search(rf'id="{re.escape(pid)}"[^>]*>', html)
        if not m:
            continue
        start = m.end()
        # Pull a safe-ish slice: next 8000 chars, extract all <p>...</p>
        slice_ = html[start:start + 12000]
        ps = re.findall(r'<p[^>]*>(.*?)</p>', slice_, flags=re.S)
        # Strip tags, collapse whitespace, mimic JS `.replace(/—/g,',')` + `.trim()`
        text_parts = []
        for p in ps:
            txt = re.sub(r'<[^>]+>', '', p)
            txt = txt.replace('&amp;', '&').replace('&nbsp;', ' ').replace('&quot;', '"')
            txt = re.sub(r'\s+', ' ', txt).strip()
            if txt:
                text_parts.append(txt)
        joined = ' '.join(text_parts).replace('—', ',').strip()
        if joined:
            out.append((pid, joined))
    return out


def tts(pid: str, text: str) -> tuple[str, str]:
    name = sha1_name(text) + '.mp3'
    out = OUT / name
    if out.exists() and out.stat().st_size > 1024:
        return (pid, f'skip ({out.stat().st_size // 1024} KB)')
    proc = subprocess.run(
        ['edge-tts', '-v', VOICE_F, f'--rate={RATE}', '--write-media', str(out), '--text', text],
        capture_output=True, text=True,
    )
    if proc.returncode != 0:
        return (pid, f'FAIL: {proc.stderr.strip()[:140]}')
    if not out.exists() or out.stat().st_size < 1024:
        if out.exists():
            try: out.unlink()
            except Exception: pass
        return (pid, f'FAIL: empty')
    return (pid, f'ok ({out.stat().st_size // 1024} KB · name={name})')


def main() -> int:
    chapters = extract_chapter_texts(HTML)
    print(f'Found {len(chapters)} chapter-read targets')
    workers = int(os.environ.get('WORKERS', '3'))
    results: list[tuple[str, str]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        futures = {pool.submit(tts, pid, t): pid for pid, t in chapters}
        for fut in concurrent.futures.as_completed(futures):
            pid, status = fut.result()
            results.append((pid, status))
            print(f'  {pid:<20}  {status}')
    fail = [r for r in results if r[1].startswith('FAIL')]
    print(f'Done · ok/skip={len(results) - len(fail)}/{len(chapters)} · fail={len(fail)}')
    return 1 if fail else 0


if __name__ == '__main__':
    raise SystemExit(main())
