"""
Generate TTS clips for sonya-07-past-tenses-recap  (B2 level).

Narrator (Sonia UK) for the story; Jenny US for drill sentences.
"""
import asyncio
import os
import time
import edge_tts

STORY = """It was an unusually quiet Sunday. Sofia, who had been looking forward to a lazy morning for weeks, finally had the house to herself. She wandered into the kitchen, made a strong cup of coffee, and curled up with the novel she had been meaning to finish since September.

By the time the clock struck three, she had almost reached the last chapter. The afternoon light was fading when her phone buzzed on the table. It was her sister, calling from Petersburg.

You won't believe what has just happened, her sister began. Sofia set down her book. While her sister had been travelling that morning, she had bumped into an old school friend they had both lost touch with years ago.

Sofia smiled. She had been waiting for news like this for a long time — the kind of small coincidence that quietly reshapes an ordinary day."""

SENTENCES = [
    ("listen-1.mp3", "Yesterday I missed the train because I had left my keys at home."),
    ("listen-2.mp3", "At half past eight she was finally settling down to work when the power cut out."),
    ("listen-3.mp3", "By the end of the week they had already made up their minds."),
    ("listen-4.mp3", "He had been running the department for nearly ten years before he decided to resign."),
    ("listen-5.mp3", "Last summer we stumbled across a tiny café hidden behind the station."),
    ("listen-6.mp3", "While the guests were arriving, the host was still rehearsing his welcome speech."),
]

VOICE_STORY = "en-GB-SoniaNeural"
VOICE_DRILL = "en-US-JennyNeural"

HERE = os.path.dirname(os.path.abspath(__file__))

async def gen(text, voice, out_name, rate="-6%"):
    out_path = os.path.join(HERE, out_name)
    if os.path.exists(out_path) and os.path.getsize(out_path) > 0:
        print(f"  skip (exists): {out_name}")
        return
    for attempt in range(1, 5):
        try:
            comm = edge_tts.Communicate(text, voice, rate=rate)
            await comm.save(out_path)
            size = os.path.getsize(out_path)
            if size > 0:
                print(f"  ok [{attempt}]: {out_name}  {size//1024}KB")
                return
            else:
                os.remove(out_path)
                raise RuntimeError("zero-byte output")
        except Exception as e:
            print(f"  fail [{attempt}]: {out_name}  {e}")
            if os.path.exists(out_path) and os.path.getsize(out_path) == 0:
                os.remove(out_path)
            time.sleep(4)
    print(f"  GIVE UP: {out_name}")

async def main():
    print("== Story ==")
    await gen(STORY, VOICE_STORY, "story.mp3", rate="-8%")
    print("== Drill sentences ==")
    for fname, text in SENTENCES:
        await gen(text, VOICE_DRILL, fname, rate="-4%")

if __name__ == "__main__":
    asyncio.run(main())
