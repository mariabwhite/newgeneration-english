"""Edge-TTS builder for Andrew C1 Revision Test · shade pilot.
Generates:
  s03-consultant-brief.mp3  — ~60-70 s academic brief for Block 3 listening
  s06-repeat-01..03.mp3     — 3 listen-and-repeat sentences for Block 6
"""
import asyncio, pathlib, sys, time
import edge_tts

sys.stdout.reconfigure(encoding="utf-8")

HERE = pathlib.Path(__file__).parent
AUDIO = HERE / "audio"
AUDIO.mkdir(exist_ok=True)

CLIPS = [
    {
        "file": "s03-consultant-brief.mp3",
        "voice": "en-GB-RyanNeural",
        "rate": "-8%",
        "text": (
            "The council's original plan was fairly simple. "
            "It wanted to find out whether adding shade would encourage people to spend more time on the waterfront. "
            "Staff counted the number of people passing the new canopies on three afternoons before installation, "
            "and again on three afternoons afterwards. "
            "The second count was higher, so the project team initially called the pilot a success. "
            "But a consultant pointed out that the station entrance nearest the waterfront had closed for repairs "
            "during the second round of observations. "
            "Passengers were using a different entrance, and the quickest route from there took them straight past the canopies. "
            "The station closure alone could account for much of the increase in foot traffic. "
            "There was another issue. "
            "Staff recorded everyone who crossed an imaginary line in the street. "
            "They didn't record whether anybody actually stopped. "
            "The consultant suggested that the council compare two similar streets and record how long people stopped, "
            "if they stopped at all. "
            "That would give the team a better way to test whether people were choosing to spend time in the shaded area."
        ),
    },
    {
        "file": "s06-repeat-01.mp3",
        "voice": "en-GB-RyanNeural",
        "rate": "-4%",
        "text": "The council moved the signs to the main entrance.",
    },
    {
        "file": "s06-repeat-02.mp3",
        "voice": "en-US-JennyNeural",
        "rate": "-4%",
        "text": "Please keep the shaded route clear throughout the afternoon.",
    },
    {
        "file": "s06-repeat-03.mp3",
        "voice": "en-GB-LibbyNeural",
        "rate": "-4%",
        "text": "The rise in foot traffic may reflect a change in bus services.",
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
