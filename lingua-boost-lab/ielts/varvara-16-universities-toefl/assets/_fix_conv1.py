"""Fix m2-conv1: retry the 5 missing Tony-voiced turns (swap to Guy), then re-concat."""
import asyncio, os, subprocess
import edge_tts

HERE = os.path.dirname(__file__)
PARTS = os.path.join(HERE, "audio", "_m2_conv1_parts")
OUT   = os.path.join(HERE, "audio", "m2-conv1.mp3")

# 10 alternating turns — rebuild with Guy instead of Tony for professor lines.
TURNS = [
    ("en-US-AriaNeural",
     "Hi, Professor Alvarez. Thanks for seeing me. I wanted to talk about the Latin palaeography seminar."),
    ("en-US-GuyNeural",
     "Of course, come in. You're thinking of dropping it, aren't you? I've heard from two other students already this week."),
    ("en-US-AriaNeural",
     "Yes. I thought I could handle it on top of my MA writing sample, but the manuscript transcription homework alone is taking me four hours a week."),
    ("en-US-GuyNeural",
     "That sounds about right for the first month. The curve does flatten, though. By December most students need only ninety minutes for the same assignment."),
    ("en-US-AriaNeural",
     "I know. But my supervisor wants a full writing sample by the end of November for the UK applications."),
    ("en-US-GuyNeural",
     "That's a hard deadline you can't move. In that case dropping now rather than withdrawing later makes more sense. A withdrawal in week ten shows up on your transcript."),
    ("en-US-AriaNeural",
     "Could I audit the seminar instead? I don't want to lose the material entirely."),
    ("en-US-GuyNeural",
     "You can audit it, yes, and I'll give you the transcription keys so you can keep up at your own pace. Apply for the audit through the registrar's portal by Friday."),
    ("en-US-AriaNeural",
     "That's perfect. Thank you for understanding."),
    ("en-US-GuyNeural",
     "Not at all. Focus on the writing sample now, and pick the palaeography back up in the spring."),
]


async def gen_part(i, voice, text):
    part = os.path.join(PARTS, f"p{i:02d}.mp3")
    if os.path.exists(part) and os.path.getsize(part) > 500:
        return (i, "SKIP")
    for attempt in range(5):
        try:
            com = edge_tts.Communicate(text, voice, rate="-2%")
            await com.save(part)
            sz = os.path.getsize(part) if os.path.exists(part) else 0
            if sz > 500:
                return (i, f"OK {sz//1024}KB")
            if os.path.exists(part):
                os.remove(part)
        except Exception as e:
            if os.path.exists(part) and os.path.getsize(part) < 500:
                try: os.remove(part)
                except OSError: pass
            if attempt == 4:
                return (i, f"ERR {type(e).__name__}")
        await asyncio.sleep(5)
    return (i, "FAIL")


async def main():
    # Force-rebuild every Tony turn + ensure Aria ones are still there
    for i, (voice, text) in enumerate(TURNS):
        part = os.path.join(PARTS, f"p{i:02d}.mp3")
        # Rebuild if missing, or if it's a prof turn (odd i) — because old Tony audio may still be 0B
        if not os.path.exists(part) or os.path.getsize(part) < 500 or (i % 2 == 1):
            # Remove stale
            if os.path.exists(part):
                try: os.remove(part)
                except OSError: pass
            r = await gen_part(i, voice, text)
            print(f"  p{i:02d}.mp3 {r[1]}")
        else:
            print(f"  p{i:02d}.mp3 KEEP (exists)")

    # Re-concat
    listf = os.path.join(PARTS, "list.txt")
    with open(listf, "w", encoding="utf-8") as f:
        for i in range(len(TURNS)):
            p = os.path.join(PARTS, f"p{i:02d}.mp3").replace("\\", "/")
            f.write(f"file '{p}'\n")
    if os.path.exists(OUT):
        os.remove(OUT)
    r = subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", listf, "-c", "copy", OUT],
        capture_output=True, text=True
    )
    if r.returncode != 0:
        print("ffmpeg err:", r.stderr[-400:])
    else:
        sz = os.path.getsize(OUT)
        print(f"  m2-conv1.mp3 OK {sz//1024}KB")


if __name__ == "__main__":
    asyncio.run(main())
