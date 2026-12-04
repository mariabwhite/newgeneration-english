"""Retry the 2 clips that failed on Tony voice — swap to Guy."""
import asyncio, os
import edge_tts

OUT = os.path.join(os.path.dirname(__file__), "audio")

CLIPS = [
    ("m2-cr4.mp3", "en-US-GuyNeural",
     "I'm thinking of dropping the Latin palaeography course.", "+0%"),
    ("m2-ann1.mp3", "en-US-GuyNeural",
     "Attention, undergraduate and graduate students. This is a reminder from the Humanities Library. Starting Monday, December fifteenth, the library will operate on reduced winter-break hours. The main reading room will be open from ten a.m. to six p.m. on weekdays, and closed on Saturdays and Sundays. The rare-books room will remain closed for the full three weeks of break, as the collection is undergoing scheduled conservation. Students working on long-term research projects may request a special access form from the circulation desk before December twelfth. Interlibrary loan requests placed after December tenth will not be processed until classes resume in January. We thank you for planning ahead.", "-5%"),
]

async def gen_one(fname, voice, text, rate):
    out = os.path.join(OUT, fname)
    if os.path.exists(out) and os.path.getsize(out) > 500:
        return (fname, "SKIP (exists)")
    com = edge_tts.Communicate(text, voice, rate=rate)
    try:
        await com.save(out)
        sz = os.path.getsize(out)
        if sz < 500:
            if os.path.exists(out): os.remove(out)
            return (fname, f"RETRY (tiny {sz}B)")
        return (fname, f"OK {sz//1024}KB")
    except Exception as e:
        if os.path.exists(out) and os.path.getsize(out) < 500:
            try: os.remove(out)
            except OSError: pass
        return (fname, f"ERR {type(e).__name__}: {e}")

async def main():
    for c in CLIPS:
        fname, voice, text, rate = c
        for attempt in range(5):
            r = await gen_one(fname, voice, text, rate)
            if r[1].startswith("OK") or r[1].startswith("SKIP"):
                print(f"  {r[0]:16s} {r[1]}")
                break
            print(f"  {r[0]:16s} {r[1]} (attempt {attempt+1})")
            await asyncio.sleep(6)

if __name__ == "__main__":
    asyncio.run(main())
