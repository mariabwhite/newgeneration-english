"""Generate 6 more TOEFL Speaking MP3s for G-workout + Vocab speaking inserts.

Pattern continues alternation from NEW blocks:
- Vocab · TOEFL Listen & Repeat
- G2    · TOEFL Take an Interview
- G4    · TOEFL Listen & Repeat
- G6    · TOEFL Take an Interview
- G8    · TOEFL Listen & Repeat
- G10   · TOEFL Take an Interview
"""
import asyncio, os, sys
import edge_tts

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

OUT = os.path.join(os.path.dirname(__file__), "audio")
os.makedirs(OUT, exist_ok=True)

CLIPS = [
    ("speak-vocab-lr.mp3", "en-US-JennyNeural", "-2%",
     "The ombudsman urged the council to publish the report by the end of the month."),
    ("speak-g2-iv.mp3",    "en-US-GuyNeural",   "-4%",
     "Question. Describe a situation in which you had to tell someone that they must do something they did not want to do. What exactly did you say, and how did they react?"),
    ("speak-g4-lr.mp3",    "en-US-JennyNeural", "-2%",
     "The journalist asked the mayor whether the new app had been tested in winter conditions."),
    ("speak-g6-iv.mp3",    "en-US-GuyNeural",   "-4%",
     "Question. Think of a time when someone gave you a short instruction at work or at school. What did they tell you to do, and did you follow the instruction exactly?"),
    ("speak-g8-lr.mp3",    "en-US-JennyNeural", "-2%",
     "It is widely believed that smart cities will reshape the way local governments respond to citizens."),
    ("speak-g10-iv.mp3",   "en-US-GuyNeural",   "-4%",
     "Question. Some people believe that most grammar mistakes stop mattering as soon as the message is clear. Others believe that even small mistakes damage your credibility. Which view is closer to yours, and why?"),
]

async def gen_one(fname, voice, rate, text):
    out = os.path.join(OUT, fname)
    if os.path.exists(out) and os.path.getsize(out) > 500:
        return (fname, f"SKIP {os.path.getsize(out)//1024}KB")
    com = edge_tts.Communicate(text, voice, rate=rate)
    try:
        await com.save(out); sz = os.path.getsize(out)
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
                print(f"  {r[0]:22s} {r[1]}", flush=True); break
            print(f"  {r[0]:22s} {r[1]} (attempt {attempt+1})", flush=True)
            stub = os.path.join(OUT, c[0])
            if os.path.exists(stub) and os.path.getsize(stub) < 500:
                try: os.remove(stub)
                except OSError: pass
            await asyncio.sleep(5)

if __name__ == "__main__":
    asyncio.run(main())
