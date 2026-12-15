"""Generate MP3 audio for new ETS 2026 Speaking tasks + regenerated Academic Talk.

- listen-repeat-01..07.mp3 : 7 sentences for §24d Listen and Repeat (voice: en-US Jenny)
- interview-01..04.mp3     : 4 questions for §24e Take an Interview (voice: en-US Guy, interviewer)
- talk1.mp3                : regenerated Academic Talk (~226 words) for §12 (voice: en-US Christopher, lecturer)
Total: 12 clips. Takes ~1-2 min sequentially.
"""
import asyncio, os, sys
import edge_tts

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

OUT = os.path.join(os.path.dirname(__file__), "audio")
os.makedirs(OUT, exist_ok=True)

# Listen and Repeat: natural newsreader pace so Varya hears it once at exam speed.
LR_VOICE = "en-US-JennyNeural"
LR_RATE = "-2%"
LR_SENTENCES = [
    ("listen-repeat-01.mp3", "Many scientists today study animal behaviour in the wild rather than in laboratories."),
    ("listen-repeat-02.mp3", "New Caledonian crows are known for their remarkable ability to make and use simple tools."),
    ("listen-repeat-03.mp3", "A recent review suggests that moderate daily exercise can improve memory in older adults."),
    ("listen-repeat-04.mp3", "The ocean plays a key role in regulating the planet's climate and absorbing excess heat."),
    ("listen-repeat-05.mp3", "Researchers compared the results from three independent studies before publishing their conclusions."),
    ("listen-repeat-06.mp3", "The team's experiment produced clear and surprising evidence about how dolphins communicate at night."),
    ("listen-repeat-07.mp3", "International cooperation between universities has become increasingly important for large research projects."),
]

# Take an Interview: calm American male interviewer voice.
IV_VOICE = "en-US-GuyNeural"
IV_RATE = "-4%"
IV_QUESTIONS = [
    ("interview-01.mp3", "Question one. Describe a science class or lesson you remember well from your school years. What was it about, and why does it stand out in your memory?"),
    ("interview-02.mp3", "Question two. Think of a time when you read or watched something about science that surprised you. What did you learn, and how did it change what you thought?"),
    ("interview-03.mp3", "Question three. Some people think that primary schools should teach more science and less history. Do you agree? Explain your view with reasons."),
    ("interview-04.mp3", "Question four. In your opinion, should scientists be more involved in public decisions about things like climate change and public health? Why or why not?"),
]

# Academic Talk (§12) regenerated to match the new ≤250-word transcript (ETS 2026 spec).
TALK_VOICE = "en-US-ChristopherNeural"
TALK_RATE = "-4%"
TALK_TEXT = (
    "Today I want to talk about one of the most enduring ideas in psycholinguistics: "
    "the critical-period hypothesis. The claim, in its strongest form, is that there is a "
    "biologically determined window early in life during which language can be acquired naturally, "
    "and that this window closes sometime around puberty. "
    "The idea goes back to Eric Lenneberg in 1967. Lenneberg noted that children who suffered "
    "left-hemisphere brain injury before about age two tended to recover language on the right side, "
    "while adults with similar injuries typically did not. "
    "Over the decades, however, the hypothesis has been weakened. Studies of second-language "
    "acquisition do not show a sharp cliff at puberty — they show a gradual decline that begins "
    "well before. That is not what a single critical period would predict. "
    "A separate line of evidence comes from infant phoneme perception. Patricia Kuhl's work in "
    "the 1990s showed that newborns can discriminate speech sounds from any human language, but by "
    "around ten months they have narrowed in on their native inventory. "
    "Most researchers now accept that there are multiple partially overlapping sensitive periods: "
    "one for phonology, closing early; one for grammar; one for the lexicon, closing later or "
    "perhaps not closing at all. The word \"critical\" has largely been replaced by \"sensitive,\" "
    "which signals a softer, more probabilistic constraint."
)


async def gen_one(fname, voice, text, rate, force=False):
    out = os.path.join(OUT, fname)
    if (not force) and os.path.exists(out) and os.path.getsize(out) > 500:
        return (fname, f"SKIP {os.path.getsize(out)//1024}KB")
    com = edge_tts.Communicate(text, voice, rate=rate)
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
    jobs = []
    for fname, text in LR_SENTENCES:
        jobs.append((fname, LR_VOICE, text, LR_RATE, False))
    for fname, text in IV_QUESTIONS:
        jobs.append((fname, IV_VOICE, text, IV_RATE, False))
    # talk1.mp3 — FORCE overwrite because old file is for the longer pre-2026 transcript.
    jobs.append(("talk1.mp3", TALK_VOICE, TALK_TEXT, TALK_RATE, True))

    for fname, voice, text, rate, force in jobs:
        for attempt in range(4):
            r = await gen_one(fname, voice, text, rate, force=force)
            if r[1].startswith("OK") or r[1].startswith("SKIP"):
                print(f"  {r[0]:22s} {r[1]}", flush=True)
                break
            print(f"  {r[0]:22s} {r[1]} (attempt {attempt+1})", flush=True)
            stub = os.path.join(OUT, fname)
            if os.path.exists(stub) and os.path.getsize(stub) < 500:
                try: os.remove(stub)
                except OSError: pass
            await asyncio.sleep(5)


if __name__ == "__main__":
    asyncio.run(main())
