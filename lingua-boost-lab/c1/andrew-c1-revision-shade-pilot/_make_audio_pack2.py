"""Pack 2: additional audio — academic talk + news brief + 2 extra listen-and-repeat drills."""
import asyncio, pathlib, sys, time
import edge_tts

sys.stdout.reconfigure(encoding="utf-8")
HERE = pathlib.Path(__file__).parent
AUDIO = HERE / "audio"
AUDIO.mkdir(exist_ok=True)

CLIPS = [
    {
        "file": "s10-urban-heat-academic-talk.mp3",
        "voice": "en-US-JennyNeural",
        "rate": "-6%",
        "text": (
            "Good afternoon. Today's talk is about something that sounds simple — keeping a city cool — "
            "and the kind of evidence that would actually tell us whether a cooling intervention is working. "
            "The urban heat island effect is well documented. Cities routinely run several degrees hotter than the surrounding countryside "
            "because asphalt, concrete, and dense traffic absorb and re-radiate heat long after sunset. "
            "A scorching afternoon in the suburbs can be comparatively balmy; the same afternoon in the city centre may be sweltering. "
            "In health terms, this matters because excess mortality during heat waves is driven less by peak temperature alone "
            "than by chronic cardiovascular and respiratory conditions interacting with sustained thermal stress. "
            "So what can we do? Broadly, two families of intervention. "
            "First, materials. Light-coloured polymers have, in laboratory conditions, reached a discernibly lower surface temperature "
            "than dark polymers under identical illumination. In some studies, silicon–perovskite tandems have been proposed as dual-purpose "
            "roofing — they generate electricity and reflect heat at once. "
            "Second, urban form. Shaded transit, cool centres, building retrofits — all documented in the literature as "
            "pivotal elements of climate adaptation. "
            "But here is the pivotal question: what do we actually measure? If a council counts passers-by after installing a canopy "
            "and compares the figure to the week before, the count may be inflated by seemingly unrelated events — "
            "a station closure, an unusually crisp morning, a bus timetable change. "
            "To underscore the point: compelling evidence requires a reference, a control, and a specification of what you are measuring. "
            "Peer review catches the overclaim. Replication confirms the signal. "
            "It would appear, arguably, that the trade-off cities face is not between shade and cooling centres, "
            "but between a measurable pilot and a crowd-pleasing one. "
            "I'll pause there for questions."
        ),
    },
    {
        "file": "s11-news-brief-logistics.mp3",
        "voice": "en-GB-RyanNeural",
        "rate": "-4%",
        "text": (
            "A quick update from the operations desk. "
            "The second batch of lightweight polymer canopies dispatched from the manufacturer in Lisbon has now been consigned to the freight forwarder in Hamburg. "
            "The carrier reports that two of the four pallets had been held up at customs "
            "and were only cleared this morning, approximately 48 hours behind schedule. "
            "The customs broker is now chasing up a revised bill of lading from the shipper. "
            "The consignee — the city council's procurement office — has been informed; "
            "the notify party, a local installation contractor, confirms that handover can still take place within the week, "
            "provided the drivers do not run late on the final leg. "
            "The warehouse team has been asked to tie up the paperwork by Friday and to put through any damage claims directly to the forwarder. "
            "Three pallets will be picked up on Thursday, dropped off at the waterfront depot the same afternoon, "
            "and signed over to the installation crew on Friday morning. That's the latest."
        ),
    },
    {
        "file": "s06-repeat-04-hedging.mp3",
        "voice": "en-US-AriaNeural",
        "rate": "-4%",
        "text": "It would appear, on balance, that the evidence falls short of a decisive conclusion.",
    },
    {
        "file": "s06-repeat-05-legal.mp3",
        "voice": "en-GB-ThomasNeural",
        "rate": "-4%",
        "text": "Subject to the facts, and insofar as the clause remains in force, the operator is in breach of a continuing obligation.",
    },
    {
        "file": "s06-repeat-06-paraphrase.mp3",
        "voice": "en-US-GuyNeural",
        "rate": "-4%",
        "text": "Not only does the second count overstate the effect, but it also obscures the question the council originally set out to answer.",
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
