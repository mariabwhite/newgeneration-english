"""Generate MP3 audio for the opening vocabulary tables in §01b, §01c, §01e.

Each clip is a phrase followed by its example sentence, spoken by en-GB-LibbyNeural
at -6% rate. Output filenames mirror the data-mp3 attributes in index.html.
"""
import asyncio, os, sys
import edge_tts

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

OUT = os.path.join(os.path.dirname(__file__), "audio")
os.makedirs(OUT, exist_ok=True)
VOICE = "en-GB-LibbyNeural"

CLIPS = [
    # §01b · Gulf Stream vocab · 8 expressions (file: vocab-01b-01..08.mp3)
    ("vocab-01b-01.mp3", "a long-term trend",
     "Scientists identified a long-term trend in sea-surface temperature."),
    ("vocab-01b-02.mp3", "to cast doubt on",
     "New findings cast doubt on earlier estimates."),
    ("vocab-01b-03.mp3", "to account for",
     "The researchers failed to account for an external factor."),
    ("vocab-01b-04.mp3", "a measurement error",
     "A measurement error affected part of the data."),
    ("vocab-01b-05.mp3", "to draw conclusions",
     "It is too early to draw conclusions."),
    ("vocab-01b-06.mp3", "inconclusive evidence",
     "The evidence remains inconclusive."),
    ("vocab-01b-07.mp3", "to overstate",
     "The media overstated the findings."),
    ("vocab-01b-08.mp3", "to revise an estimate",
     "Scientists revised their original estimates."),

    # §01c · Emissions vocab · 10 expressions
    ("vocab-01c-01.mp3", "greenhouse gas emissions",
     "Greenhouse gas emissions have increased sharply since 1990."),
    ("vocab-01c-02.mp3", "fossil fuel combustion",
     "Fossil fuel combustion remains the largest source of carbon dioxide."),
    ("vocab-01c-03.mp3", "carbon footprint",
     "Flying twice a year is a large part of my personal carbon footprint."),
    ("vocab-01c-04.mp3", "livestock farming",
     "Livestock farming produces a significant share of global methane."),
    ("vocab-01c-05.mp3", "energy-intensive industries",
     "Energy-intensive industries include steel, cement and chemicals."),
    ("vocab-01c-06.mp3", "to account for",
     "Energy accounts for about 64 percent of global emissions."),
    ("vocab-01c-07.mp3", "to contribute disproportionately to",
     "Beef production contributes disproportionately to methane emissions."),
    ("vocab-01c-08.mp3", "to curb emissions",
     "The government introduced new rules to curb emissions from road vehicles."),
    ("vocab-01c-09.mp3", "to phase out fossil fuels",
     "Several European countries plan to phase out fossil fuels for home heating."),
    ("vocab-01c-10.mp3", "to mitigate climate change",
     "Protecting forests is one way to mitigate climate change."),

    # §01e · Animals vocab · 8 words
    ("vocab-01e-01.mp3", "intelligence",
     "Animal intelligence is a difficult thing to measure."),
    ("vocab-01e-02.mp3", "behaviour",
     "Scientists study the behaviour of wild birds."),
    ("vocab-01e-03.mp3", "to use a tool",
     "Only a few animals know how to use a tool to get food."),
    ("vocab-01e-04.mp3", "to solve a problem",
     "The crow solved the problem in less than a minute."),
    ("vocab-01e-05.mp3", "an experiment",
     "The experiment was repeated with ten different birds."),
    ("vocab-01e-06.mp3", "evidence",
     "There is strong evidence that crows can plan ahead."),
    ("vocab-01e-07.mp3", "to suggest",
     "The findings suggest that crows can learn from each other."),
    ("vocab-01e-08.mp3", "to compare",
     "In this test, young crows were compared with seven-year-old children."),
]


async def gen_one(fname, phrase, sentence):
    out = os.path.join(OUT, fname)
    if os.path.exists(out) and os.path.getsize(out) > 500:
        return (fname, f"SKIP {os.path.getsize(out)//1024}KB")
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
    for p in CLIPS:
        fname, phrase, sentence = p
        for attempt in range(4):
            r = await gen_one(fname, phrase, sentence)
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
