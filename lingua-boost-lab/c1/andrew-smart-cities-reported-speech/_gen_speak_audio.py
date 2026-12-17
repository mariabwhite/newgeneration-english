"""Generate 4 TOEFL Speaking MP3s for Smart Cities lesson new ladders.

- speak-01-lr.mp3 · Listen & Repeat (NEW 01 Statements)
- speak-03-iv.mp3 · Take an Interview (NEW 03 Yes/No Qs)
- speak-05-lr.mp3 · Listen & Repeat (NEW 05 Requests)
- speak-07-iv.mp3 · Take an Interview (NEW 07 Pass the Message)
"""
import asyncio, os, sys
import edge_tts

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

OUT = os.path.join(os.path.dirname(__file__), "audio")
os.makedirs(OUT, exist_ok=True)

CLIPS = [
    ("speak-01-lr.mp3", "en-US-JennyNeural", "-2%",
     "The mayor said that the new sensors monitored traffic in real time."),
    ("speak-03-iv.mp3", "en-US-GuyNeural", "-4%",
     "Question. Think of a question you have recently asked about a city service. What did you ask, and what was the response?"),
    ("speak-05-lr.mp3", "en-US-JennyNeural", "-2%",
     "The city council asked us not to share our passwords with anyone."),
    ("speak-07-iv.mp3", "en-US-GuyNeural", "-4%",
     "Question. Some people prefer to receive important city information by text message, others prefer an app or email. Which do you prefer, and why?"),
]

async def gen_one(fname, voice, rate, text):
    out = os.path.join(OUT, fname)
    if os.path.exists(out) and os.path.getsize(out) > 500:
        return (fname, f"SKIP {os.path.getsize(out)//1024}KB")
    com = edge_tts.Communicate(text, voice, rate=rate)
    try:
        await com.save(out)
        sz = os.path.getsize(out)
        if sz < 500:
            os.remove(out); return (fname, f"RETRY (tiny {sz}B)")
        return (fname, f"OK {sz//1024}KB")
    except Exception as e:
        return (fname, f"ERR {type(e).__name__}: {str(e)[:80]}")

async def main():
    for c in CLIPS:
        for attempt in range(4):
            r = await gen_one(*c)
            if r[1].startswith("OK") or r[1].startswith("SKIP"):
                print(f"  {r[0]:20s} {r[1]}", flush=True); break
            print(f"  {r[0]:20s} {r[1]} (attempt {attempt+1})", flush=True)
            stub = os.path.join(OUT, c[0])
            if os.path.exists(stub) and os.path.getsize(stub) < 500:
                try: os.remove(stub)
                except OSError: pass
            await asyncio.sleep(5)

if __name__ == "__main__":
    asyncio.run(main())
