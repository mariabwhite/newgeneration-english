"""Generate phrase01-12.mp3 for L18 §01a Say-it-aloud drill.

Each clip: "[phrase]. [example sentence]." with a 400 ms pause between
the phrase and its sentence. Voice: en-GB Libby (female, warmer than Sonia).
Output: assets/audio/phraseNN.mp3
"""
import asyncio, os, sys
import edge_tts

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

OUT = os.path.join(os.path.dirname(__file__), "audio")
os.makedirs(OUT, exist_ok=True)

VOICE = "en-GB-LibbyNeural"

# (filename, phrase, sentence)
PHRASES = [
    ("phrase01.mp3", "compelling evidence",
     "The fossil record provides compelling evidence that birds descended from small dinosaurs."),
    ("phrase02.mp3", "challenge an assumption",
     "New data from the Yucatán challenged the assumption that volcanism alone killed the dinosaurs."),
    ("phrase03.mp3", "establish a causal link",
     "Matching the impact age to the extinction age helped establish a causal link between the two."),
    ("phrase04.mp3", "rule out an alternative",
     "The iridium signal rules out ordinary meteorites as the only source."),
    ("phrase05.mp3", "account for a phenomenon",
     "A single impact event cannot fully account for the staggered losses seen in the fossil record."),
    ("phrase06.mp3", "lend support to a hypothesis",
     "The shocked quartz found worldwide lends support to the impact hypothesis."),
    ("phrase07.mp3", "draw a conclusion",
     "Before we draw a conclusion, we need to see how the timing holds up under more precise dating."),
    ("phrase08.mp3", "remain inconclusive",
     "The relative weight of the impact and volcanism in the extinction remains inconclusive."),
    ("phrase09.mp3", "be attributed to",
     "The recent decline in some marine species has been attributed to warming surface waters."),
    ("phrase10.mp3", "undermine a theory",
     "The newer evidence does not undermine the impact theory — it refines it."),
    ("phrase11.mp3", "a competing explanation",
     "Deccan Traps volcanism offers a competing explanation that has gained ground since 2015."),
    ("phrase12.mp3", "a growing body of evidence",
     "A growing body of evidence links early-life language exposure to adult vocabulary size."),
]


async def gen_one(fname, phrase, sentence):
    out = os.path.join(OUT, fname)
    if os.path.exists(out) and os.path.getsize(out) > 500:
        return (fname, f"SKIP (exists, {os.path.getsize(out)//1024}KB)")
    # SSML-style via plain text with clear pause between phrase and sentence
    text = f"{phrase}. ... {sentence}"
    com = edge_tts.Communicate(text, VOICE, rate="-6%")
    try:
        await com.save(out)
        sz = os.path.getsize(out)
        if sz < 500:
            os.remove(out)
            return (fname, f"RETRY (tiny {sz}B)")
        return (fname, f"OK {sz//1024}KB")
    except Exception as e:
        return (fname, f"ERR {type(e).__name__}: {str(e)[:80]}")


async def main():
    for p in PHRASES:
        fname, phrase, sentence = p
        for attempt in range(4):
            r = await gen_one(fname, phrase, sentence)
            if r[1].startswith("OK") or r[1].startswith("SKIP"):
                print(f"  {r[0]:16s} {r[1]}", flush=True)
                break
            print(f"  {r[0]:16s} {r[1]} (attempt {attempt+1})", flush=True)
            stub = os.path.join(OUT, fname)
            if os.path.exists(stub) and os.path.getsize(stub) < 500:
                try: os.remove(stub)
                except OSError: pass
            await asyncio.sleep(5)


if __name__ == "__main__":
    asyncio.run(main())
