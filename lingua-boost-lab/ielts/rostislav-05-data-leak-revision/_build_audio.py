"""Build the two MP3s for rostislav-05-data-leak-revision v3.

- audio/s02-dictation.mp3    — 5 grammar-dictation sentences, en-GB-RyanNeural (slow pace, natural B2 read-twice).
- audio/s08-support-call.mp3 — ~1-min dialogue, agent (en-GB-SoniaNeural) vs customer (en-GB-RyanNeural).

Retry per reference_edge_tts_403_retry.md: on 0-byte or 403, delete and retry up to 3× with 5-sec backoff.
"""
from __future__ import annotations

import asyncio
import os
import sys
import time
from pathlib import Path

import edge_tts

HERE = Path(__file__).resolve().parent
AUDIO = HERE / "audio"
AUDIO.mkdir(exist_ok=True)

DICTATION_LINES = [
    "I usually check my emails before I leave for work.",
    "More and more people are becoming aware of online privacy risks.",
    "Someone stole my phone and broke into my account.",
    "The support agent asked me whether I had received the email.",
    "The company made me change my password immediately.",
]

SUPPORT_CALL_TURNS = [
    ("agent",    "Good morning. Can you tell me what happened?"),
    ("customer", "I received a strange email yesterday, and now I can't access my account."),
    ("agent",    "Have you changed your password recently?"),
    ("customer", "No, I haven't."),
    ("agent",    "Please check your recovery email. Don't open any unfamiliar links."),
    ("customer", "How long will it take to restore my account?"),
    ("agent",    "We will contact you within twenty-four hours."),
]

AGENT_VOICE = "en-GB-SoniaNeural"
CUSTOMER_VOICE = "en-GB-RyanNeural"


async def synth_single(out: Path, text: str, voice: str, rate: str) -> bool:
    try:
        comm = edge_tts.Communicate(text, voice, rate=rate)
        await comm.save(str(out))
        if out.stat().st_size > 2048:
            return True
        out.unlink(missing_ok=True)
        return False
    except Exception as exc:
        print(f"  ! edge-tts error ({voice}): {exc}", flush=True)
        out.unlink(missing_ok=True)
        return False


async def build_dictation() -> bool:
    out = AUDIO / "s02-dictation.mp3"
    if out.exists() and out.stat().st_size > 2048:
        print(f"ok   skip {out.name} (exists, {out.stat().st_size} B)", flush=True)
        return True
    text_parts = []
    for i, line in enumerate(DICTATION_LINES, 1):
        text_parts.append(f"Sentence {i}. {line} ... Again. {line}")
    full = " ... ".join(text_parts)
    for attempt in range(1, 4):
        print(f"gen  {out.name} attempt {attempt}/3 (en-GB-RyanNeural, rate=-15%)", flush=True)
        if await synth_single(out, full, "en-GB-RyanNeural", "-15%"):
            print(f"ok   {out.name} ({out.stat().st_size} B)", flush=True)
            return True
        if attempt < 3:
            time.sleep(5)
    print(f"FAIL {out.name}", flush=True)
    return False


async def build_support_call() -> bool:
    out = AUDIO / "s08-support-call.mp3"
    if out.exists() and out.stat().st_size > 2048:
        print(f"ok   skip {out.name} (exists, {out.stat().st_size} B)", flush=True)
        return True
    tmp_dir = AUDIO / "_tmp_support"
    tmp_dir.mkdir(exist_ok=True)
    turn_files = []
    for i, (role, line) in enumerate(SUPPORT_CALL_TURNS):
        voice = AGENT_VOICE if role == "agent" else CUSTOMER_VOICE
        tmp_path = tmp_dir / f"turn-{i:02d}-{role}.mp3"
        ok = False
        for attempt in range(1, 4):
            print(f"gen  turn {i} ({role}) attempt {attempt}/3 ({voice})", flush=True)
            if await synth_single(tmp_path, line, voice, "+0%"):
                ok = True
                break
            if attempt < 3:
                time.sleep(5)
        if not ok:
            print(f"FAIL turn {i}", flush=True)
            return False
        turn_files.append(tmp_path)
    # Concatenate MP3 frames — edge-tts produces constant-bitrate MP3, safe to byte-concat
    with open(out, "wb") as dst:
        for f in turn_files:
            dst.write(f.read_bytes())
    # Clean tmp
    for f in turn_files:
        f.unlink(missing_ok=True)
    try:
        tmp_dir.rmdir()
    except OSError:
        pass
    print(f"ok   {out.name} ({out.stat().st_size} B · {len(turn_files)} turns)", flush=True)
    return True


async def build() -> int:
    bad = 0
    if not await build_dictation():
        bad += 1
    if not await build_support_call():
        bad += 1
    return bad


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    rc = asyncio.run(build())
    sys.exit(rc)
