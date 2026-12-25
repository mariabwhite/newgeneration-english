#!/usr/bin/env python3
"""Generate edge-tts MP3s for Wars of the Roses mini-quiz."""
import asyncio, subprocess, sys, pathlib

HERE = pathlib.Path(__file__).parent
VOICE = "en-GB-SoniaNeural"  # warm British woman, suits a history mini-quiz
RATE = "-6%"                 # slightly slower for A2–B1 learners

QUESTIONS = [
    {
        "chapter": "The Rival Families",
        "context": "Two powerful families wanted to rule England.",
        "q": "What were they fighting for?",
        "a": ["The crown", "A ship", "A new city"],
        "ex": "Both families wanted the power to rule England.",
        "v": "crown — a symbol of royal power.",
    },
    {
        "chapter": "A Rival",
        "context": "The two families wanted the same thing, so they were rivals.",
        "q": "What is a rival?",
        "a": ["A close friend", "Someone you compete with", "A person visiting your home"],
        "ex": "A rival competes with you for the same thing.",
        "v": "rival — someone you compete with.",
    },
    {
        "chapter": "A Turning Point",
        "context": "Henry won an important battle.",
        "q": "What happened to Henry after the battle?",
        "a": ["He left England", "He lost his crown", "He became king"],
        "ex": "Henry Tudor became King Henry the Seventh.",
        "v": "battle — a fight between armies.",
    },
    {
        "chapter": "A Royal Wedding",
        "context": "Henry married a woman from the other family.",
        "q": "Why was this marriage important?",
        "a": ["It helped bring the families together", "It started a new war", "It moved the capital to France"],
        "ex": "The marriage helped unite the two rival families.",
        "v": "unite — to bring people or groups together.",
    },
    {
        "chapter": "The Tudor Rose",
        "context": "The Tudor rose brought the two rose symbols together.",
        "q": "What colours are in the Tudor rose?",
        "a": ["Blue and yellow", "Red and white", "Green and purple"],
        "ex": "The red and white rose represents the union of the two families.",
        "v": "union — joining together.",
    },
]

CLIPS = {
    "cover": "The Wars of the Roses. Two houses. One crown. Read a short story, then try five easy questions.",
    "story": (
        "A long time ago in England, two powerful royal families wanted to rule the country. "
        "They were rivals: they both wanted the crown. "
        "Today we remember the two families by the red rose and the white rose. "
        "Henry Tudor won an important battle and became King Henry the Seventh. "
        "He married a woman from the other royal family. Their marriage helped bring the two families together. "
        "The Tudor rose combines a red and a white rose. It is a symbol of their union."
    ),
    "result-high": "A true history detective. Five out of five. You have learned about two rival families, a battle and the Tudor rose. Keep learning English through history.",
    "result-mid":  "Well played. You have learned about two rival families, a battle and the Tudor rose. Keep learning English through history.",
    "result-low":  "Every story starts somewhere. You have learned about two rival families, a battle and the Tudor rose. Keep learning English through history.",
}

for i, q in enumerate(QUESTIONS, 1):
    opts = f"Option A: {q['a'][0]}. Option B: {q['a'][1]}. Option C: {q['a'][2]}."
    CLIPS[f"q{i}-ask"] = f"{q['chapter']}. {q['context']} {q['q']} {opts}"
    CLIPS[f"q{i}-fb"]  = f"{q['ex']} {q['v']}"

async def one(name, text):
    out = HERE / "audio" / f"{name}.mp3"
    if out.exists() and out.stat().st_size > 0:
        print(f"skip {name}")
        return
    out.parent.mkdir(exist_ok=True)
    sys.stdout.reconfigure(encoding='utf-8') if hasattr(sys.stdout, 'reconfigure') else None
    print(f"> {name}  ({len(text)} chars)")
    proc = await asyncio.create_subprocess_exec(
        sys.executable, "-m", "edge_tts",
        "--voice", VOICE, f"--rate={RATE}",
        "--text", text, "--write-media", str(out),
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE,
    )
    _, err = await proc.communicate()
    if proc.returncode != 0 or out.stat().st_size == 0:
        print(f"  !! {name}  {err.decode(errors='ignore')[:200]}")
        if out.exists() and out.stat().st_size == 0:
            out.unlink()

async def main():
    for name, text in CLIPS.items():
        try:
            await one(name, text)
        except Exception as e:
            print(f"  !! {name}  {e}")

asyncio.run(main())
print("done")
