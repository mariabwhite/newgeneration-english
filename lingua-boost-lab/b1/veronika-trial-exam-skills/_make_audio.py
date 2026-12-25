#!/usr/bin/env python3
"""
Generate edge-tts MP3s for Veronika's trial · EGE 2027 Exam Skills Diagnostic.
Scripts come from the private teacher-only key (Downloads/Claude_Вероника_КЛЮЧ_…).
Only the AUDIO ships to the site; the text scripts stay here as a generator and
are NOT referenced from the student page.
"""
import asyncio, subprocess, sys, pathlib, shutil

HERE = pathlib.Path(__file__).parent

VOICE_A = "en-GB-SoniaNeural"     # young female (Lena / Mia)
VOICE_B = "en-GB-RyanNeural"      # male (Alex / Tom / Grandpa)
VOICE_C = "en-GB-ThomasNeural"    # male (orchestra, tennis)
VOICE_D = "en-GB-LibbyNeural"     # young female (drawer)
VOICE_INT = "en-GB-SoniaNeural"   # interviewer

# ── Task 05 · Listening №2 · chess-club dialogue (Alex + Lena) ──
DIALOG2 = [
    ("d2-01", VOICE_B, "Hi, Lena! I heard you've joined a chess club. How long have you been going?"),
    ("d2-02", VOICE_A, "About a month. We meet every Tuesday after school, in the library."),
    ("d2-03", VOICE_B, "Did you know how to play before?"),
    ("d2-04", VOICE_A, "Not really. On my first day, another student showed me the rules. The teacher was busy organising a tournament, but the student was very patient."),
    ("d2-05", VOICE_B, "Do you practise at home?"),
    ("d2-06", VOICE_A, "Sometimes. My older brother plays, and we have played together twice since I started the club. I've been using his old set, so I haven't needed to buy one."),
    ("d2-07", VOICE_B, "Are you planning to take part in a competition?"),
    ("d2-08", VOICE_A, "I'd love to enter our school competition later this year. I'm still a beginner, but I want to try."),
    ("d2-09", VOICE_B, "Sounds like fun!"),
    ("d2-10", VOICE_A, "It really is."),
]

# ── Task 07 · Speaking №41 · 5 individual interview questions ──
INTERVIEW = [
    ("sp41-q1", VOICE_INT, "Question one. What do you usually do after school?"),
    ("sp41-q2", VOICE_INT, "Question two. What activity did you enjoy last weekend?"),
    ("sp41-q3", VOICE_INT, "Question three. How can learning a new skill help teenagers?"),
    ("sp41-q4", VOICE_INT, "Question four. Would you rather work alone or in a team? Why?"),
    ("sp41-q5", VOICE_INT, "Question five. What new activity would you like to try next year?"),
]

# ── Task 13 (optional) · Listening №1 · 4 speakers ──
SPEAKERS = [
    ("sp13-A", VOICE_D, "After a busy day I like sitting at my desk and drawing. It helps me forget about homework and feel calm."),
    ("sp13-B", VOICE_B, "My grandfather showed me how to repair an old bicycle. I still use the skills he taught me."),
    ("sp13-C", VOICE_C, "I love being in an orchestra. Every person has a different part, but when we practise together we create something wonderful."),
    ("sp13-D", VOICE_A, "I wanted to learn tennis, but I hurt my wrist in my first lesson. I decided to try swimming instead, and now I really enjoy it."),
]

# ── Task 14 (optional) · Listening №3–9 · short interview with Tom ──
TOM = [
    ("t14-01", VOICE_INT, "Tom, how did you begin volunteering at the community centre?"),
    ("t14-02", VOICE_B, "I noticed a poster at school. I wasn't sure at first, but I went along to an introductory meeting."),
    ("t14-03", VOICE_INT, "What surprised you?"),
    ("t14-04", VOICE_B, "I thought everyone would do the same thing. In fact, some volunteers prepared food, others designed posters and others helped visitors. I was surprised at the variety of abilities needed."),
    ("t14-05", VOICE_INT, "What do you hope to do next?"),
    ("t14-06", VOICE_B, "A new younger volunteer will join next month. I'd like to show her how the centre works, because someone helped me when I first arrived."),
]

# ── Task 10 (optional) · Speaking №39 · reading-aloud passage (student will read; no narration needed on site, skipping audio) ──

async def say(key, voice, text):
    out = HERE / "audio" / f"{key}.mp3"
    if out.exists() and out.stat().st_size > 0:
        print(f"skip {key}")
        return
    out.parent.mkdir(exist_ok=True)
    print(f"> {key} · {voice} · {len(text)} chars")
    proc = await asyncio.create_subprocess_exec(
        sys.executable, "-m", "edge_tts",
        "--voice", voice, "--rate=-5%",
        "--text", text, "--write-media", str(out),
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE,
    )
    _, err = await proc.communicate()
    if proc.returncode != 0 or out.stat().st_size == 0:
        print(f"  !! {key} {err.decode(errors='ignore')[:200]}")
        if out.exists() and out.stat().st_size == 0:
            out.unlink()

async def concat(parts, out_name):
    paths = [HERE / "audio" / f"{p}.mp3" for p in parts]
    if not all(p.exists() for p in paths):
        print(f"skip concat {out_name} (missing parts)")
        return
    list_file = HERE / "audio" / f"_list_{out_name}.txt"
    with list_file.open("w", encoding="utf-8") as f:
        for p in paths:
            f.write(f"file '{p.name}'\n")
    out = HERE / "audio" / f"{out_name}.mp3"
    proc = await asyncio.create_subprocess_exec(
        "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(list_file),
        "-c", "copy", str(out),
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE,
    )
    _, err = await proc.communicate()
    if proc.returncode == 0:
        print(f"concat {out_name}.mp3  {out.stat().st_size} bytes")
    else:
        print(f"ffmpeg {out_name} failed: {err.decode(errors='ignore')[:300]}")

async def main():
    sys.stdout.reconfigure(encoding='utf-8') if hasattr(sys.stdout, 'reconfigure') else None
    # Clean legacy audio from previous run (different scripts)
    for p in (HERE / "audio").glob("dialogue*.mp3"):
        p.unlink(missing_ok=True)
    for p in (HERE / "audio").glob("interview-*.mp3"):
        p.unlink(missing_ok=True)
    for p in (HERE / "audio").glob("_list*.txt"):
        p.unlink(missing_ok=True)
    for p in (HERE / "audio").glob("_dialog_list.txt"):
        p.unlink(missing_ok=True)

    for key, voice, text in DIALOG2 + INTERVIEW + SPEAKERS + TOM:
        try:
            await say(key, voice, text)
        except Exception as e:
            print(f"  !! {key} {e}")

    # Concatenate Task 2 dialogue (to be played twice on the page) and Task 14 interview
    await concat([k for k,_,_ in DIALOG2], "task2-dialogue")
    await concat([k for k,_,_ in TOM], "task14-interview")

    # Keep per-speaker clips for Task 13, interview individual clips for Task 41, Task 2 dialogue combined.
    # Remove intermediate per-clip files for Task 2 and Task 14 since we have the combined versions.
    for k,_,_ in DIALOG2:
        (HERE / "audio" / f"{k}.mp3").unlink(missing_ok=True)
    for k,_,_ in TOM:
        (HERE / "audio" / f"{k}.mp3").unlink(missing_ok=True)
    for p in (HERE / "audio").glob("_list_*.txt"):
        p.unlink(missing_ok=True)
    print("done")

asyncio.run(main())
