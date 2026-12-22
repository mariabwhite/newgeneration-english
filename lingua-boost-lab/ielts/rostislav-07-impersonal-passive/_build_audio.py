"""Build audio tracks for Rostislav L7 v2 (methodological rebuild).

TOEFL Speaking connected scenario:
- 7 Listen & Repeat (university library)
- 4 Take an Interview (Technology and learning)
+ 1 IELTS Part 2 cue card (a place in your town/city that has changed)

Uses edge-tts CLI. Retries on 403, skips existing >10 KB.
"""
from __future__ import annotations
import subprocess, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
AUDIO = HERE / "audio"
AUDIO.mkdir(exist_ok=True)

TRACKS = [
    # ─── TOEFL Listen & Repeat ×7 · university library scenario ───
    {"file": "s10-lr1-opens.mp3",        "voice": "en-US-AriaNeural", "rate": "-5%",
     "text": "The library opens at eight."},
    {"file": "s10-lr2-computers.mp3",    "voice": "en-US-AriaNeural", "rate": "-5%",
     "text": "There are several computers on this floor."},
    {"file": "s10-lr3-returned.mp3",     "voice": "en-US-AriaNeural", "rate": "-5%",
     "text": "All borrowed books must be returned on time."},
    {"file": "s10-lr4-reserved.mp3",     "voice": "en-US-AriaNeural", "rate": "-5%",
     "text": "The study rooms can be reserved online in advance."},
    {"file": "s10-lr5-belongings.mp3",   "voice": "en-US-AriaNeural", "rate": "-5%",
     "text": "Students are advised to keep their personal belongings with them."},
    {"file": "s10-lr6-technician.mp3",   "voice": "en-US-AriaNeural", "rate": "-5%",
     "text": "The equipment in the recording studio is checked regularly by a technician."},
    {"file": "s10-lr7-resources.mp3",    "voice": "en-US-AriaNeural", "rate": "-5%",
     "text": "If any of the electronic resources cannot be accessed, visitors should contact the information desk."},

    # ─── TOEFL Take an Interview ×4 · Technology and learning ───
    {"file": "s10-int1-last-time.mp3",         "voice": "en-US-GuyNeural", "rate": "-4%",
     "text": "Think about the last time you used technology to learn something new. What were you learning, and how did the technology help you?"},
    {"file": "s10-int2-classroom-online.mp3",  "voice": "en-US-GuyNeural", "rate": "-4%",
     "text": "Some people study more effectively in traditional classrooms, while others prefer online learning. Which environment works better for you, and why?"},
    {"file": "s10-int3-ai-tools.mp3",          "voice": "en-US-GuyNeural", "rate": "-4%",
     "text": "Many universities now provide AI-powered tools to their students. Do you think these tools help students become more independent learners, or can they make students too dependent on technology? Explain your opinion."},
    {"file": "s10-int4-future-human.mp3",      "voice": "en-US-GuyNeural", "rate": "-4%",
     "text": "In the future, some aspects of university education may be automated. What responsibilities should continue to be performed by human teachers? Give reasons for your answer."},

    # ─── IELTS Part 2 cue card (module s14) ───
    {"file": "s14-cuecard.mp3", "voice": "en-US-AriaNeural", "rate": "-5%",
     "text": ("Describe a piece of technology that you use regularly and that has made your daily life easier. "
              "You should say: what it is; how often you use it; what you use it for; "
              "and explain why it has become so important to you. "
              "You will have one minute to prepare and up to two minutes to speak.")},
]


def synth(track):
    out = AUDIO / track["file"]
    if out.exists() and out.stat().st_size > 10_000:
        print(f"SKIP {track['file']} ({out.stat().st_size} B)")
        return True
    if out.exists() and out.stat().st_size <= 10_000:
        out.unlink()
    cmd = [
        "edge-tts",
        "--voice", track["voice"],
        f"--rate={track['rate']}",
        "--text", track["text"],
        "--write-media", str(out),
    ]
    for attempt in range(4):
        print(f"SYNTH {track['file']} voice={track['voice']} attempt={attempt+1}")
        r = subprocess.run(cmd, capture_output=True, text=True)
        if out.exists() and out.stat().st_size > 10_000:
            print(f"  OK {out.stat().st_size} B")
            return True
        print(f"  FAIL rc={r.returncode} stderr={(r.stderr or '')[-200:]}")
        if out.exists():
            out.unlink()
        time.sleep(5)
    return False


def main():
    failures = [t["file"] for t in TRACKS if not synth(t)]
    if failures:
        print("\nFAILED:", failures)
        sys.exit(1)
    print("\nALL DONE")


if __name__ == "__main__":
    main()
