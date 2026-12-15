"""Pack 3 · Summer block TOEFL-format audio.
Generates:
  b1-announcement.mp3            — Announcement (40-85 w) · ETS format
  b1-conversation.mp3            — 2-speaker Conversation ~60s (2 voices)
  b1-cr-01..05.mp3               — Choose a Response short cues (5 clips)
  b1-lr-07.mp3                   — Listen & Repeat 7th sentence
"""
import asyncio, pathlib, sys, time
import edge_tts

sys.stdout.reconfigure(encoding="utf-8")
HERE = pathlib.Path(__file__).parent
AUDIO = HERE / "audio"
AUDIO.mkdir(exist_ok=True)

CLIPS = [
    {
        "file": "b1-announcement.mp3",
        "voice": "en-GB-SoniaNeural",
        "rate": "-5%",
        "text": (
            "Attention, residents of the waterfront district. "
            "During the heatwave expected this weekend, the council has opened two cool centres "
            "near the ferry terminal and the library. Shaded transit routes to the hospital will run every ten minutes "
            "from Friday afternoon until Monday evening. Please check on elderly neighbours and stay hydrated."
        ),
    },
    {
        "file": "b1-conversation.mp3",
        "voice": "en-US-JennyNeural",
        "rate": "-4%",
        "text": (
            "I saw the new canopies on Market Street yesterday. On a scorching afternoon the difference is discernible — "
            "the pavement feels several degrees cooler. "
            "Arguably, though, the real test is not a single afternoon but a full heatwave. "
            "I would want to see excess mortality data from two comparable streets, one with retrofits and one without, "
            "before I called the pilot a success."
        ),
    },
    {
        "file": "b1-cr-01.mp3",
        "voice": "en-US-GuyNeural",
        "rate": "-3%",
        "text": "Did the council publish any numbers?",
    },
    {
        "file": "b1-cr-02.mp3",
        "voice": "en-GB-LibbyNeural",
        "rate": "-3%",
        "text": "Was the second count higher than the first?",
    },
    {
        "file": "b1-cr-03.mp3",
        "voice": "en-US-AriaNeural",
        "rate": "-3%",
        "text": "Why does peer review matter here?",
    },
    {
        "file": "b1-cr-04.mp3",
        "voice": "en-GB-RyanNeural",
        "rate": "-3%",
        "text": "How many days were classed as scorching?",
    },
    {
        "file": "b1-cr-05.mp3",
        "voice": "en-US-ChristopherNeural",
        "rate": "-3%",
        "text": "Can we trust the pilot's conclusion?",
    },
    {
        "file": "b1-lr-07.mp3",
        "voice": "en-US-JennyNeural",
        "rate": "-4%",
        "text": "Experts increasingly argue that building retrofits warrant a far larger share of the adaptation budget.",
    },
]

async def synth_one(clip):
    out = AUDIO / clip["file"]
    for attempt in range(1, 5):
        try:
            communicate = edge_tts.Communicate(clip["text"], clip["voice"], rate=clip.get("rate", "-4%"))
            await communicate.save(str(out))
            size = out.stat().st_size if out.exists() else 0
            if size < 2000:
                if out.exists(): out.unlink()
                raise RuntimeError(f"tiny file {size}B")
            print(f"  ok  {clip['file']}  ({size//1024} KB, {clip['voice']})")
            return True
        except Exception as e:
            print(f"  attempt {attempt} failed for {clip['file']}: {e}")
            time.sleep(5 * attempt)
    print(f"  FAILED {clip['file']}")
    return False

async def main():
    for c in CLIPS:
        out = AUDIO / c["file"]
        if out.exists() and out.stat().st_size > 2000:
            print(f"  skip (exists) {c['file']}")
            continue
        await synth_one(c)

if __name__ == "__main__":
    asyncio.run(main())
