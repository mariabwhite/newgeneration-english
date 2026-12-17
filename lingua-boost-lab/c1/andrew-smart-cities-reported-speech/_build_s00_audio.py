"""Edge-TTS builder for s00 reported-speech drill (10 varied speaking tasks)."""
import asyncio, pathlib, time
import edge_tts

HERE = pathlib.Path(__file__).parent
AUDIO = HERE / "audio"
AUDIO.mkdir(exist_ok=True)

RATE = "-8%"

CLIPS = [
    {
        "file": "s00-t01-mayor.mp3",
        "voice": "en-GB-RyanNeural",
        "text": (
            "Our city has installed over ten thousand new sensors across every district "
            "this year, and we are already seeing a measurable drop in traffic congestion."
        ),
    },
    {
        "file": "s00-t02-journalist.mp3",
        "voice": "en-US-AriaNeural",
        "text": (
            "Mr Mayor, will the data from these sensors be publicly available, "
            "and will residents have the right to see what has been collected about them?"
        ),
    },
    {
        "file": "s00-t03-resident.mp3",
        "voice": "en-GB-SoniaNeural",
        "text": (
            "Why are you spending so much money on smart cameras when our streetlights "
            "still don't work, and where exactly is this budget coming from?"
        ),
    },
    {
        "file": "s00-t04-consultant.mp3",
        "voice": "en-US-ChristopherNeural",
        "text": (
            "Don't deploy IoT sensors in residential areas without a clear data-protection "
            "framework. And whatever you do, never store raw video footage longer than seventy-two hours."
        ),
    },
    {
        "file": "s00-t05-academic.mp3",
        "voice": "en-US-JennyNeural",
        "text": (
            "Smart cities are not neutral platforms. They systematically redistribute "
            "visibility from ordinary citizens to the operators of the infrastructure, and that "
            "shift carries political consequences we are only beginning to understand."
        ),
    },
    {
        "file": "s00-t06-spokesperson.mp3",
        "voice": "en-US-GuyNeural",
        "text": (
            "The platform has never sold citizen data to any third party. "
            "There has been no breach, and there will be no breach, because our encryption "
            "standards exceed every applicable regulation."
        ),
    },
    {
        "file": "s00-t07-auditor.mp3",
        "voice": "en-GB-LibbyNeural",
        "text": (
            "I recommend that the mayor publish a full list of every data-processing "
            "partner, and I would strongly urge the council to appoint an independent privacy ombudsman "
            "before the next phase of the rollout."
        ),
    },
    {
        "file": "s00-t08-engineer.mp3",
        "voice": "en-US-EricNeural",
        "text": (
            "The new sensor grid will cut water loss by around twenty-five per cent, "
            "but the city must invest in proper cybersecurity, and residents can opt out at any time "
            "if they feel uncomfortable with the data collection."
        ),
    },
    {
        "file": "s00-t09a-resident.mp3",
        "voice": "en-US-MichelleNeural",
        "text": (
            "I'm genuinely worried about surveillance. Every bus stop, every lamppost, "
            "every rubbish bin seems to be watching us now."
        ),
    },
    {
        "file": "s00-t09b-official.mp3",
        "voice": "en-GB-ThomasNeural",
        "text": (
            "Nobody is being watched. Only anonymised movement patterns are collected, "
            "and no individual person can be identified from this data under any circumstances."
        ),
    },
    {
        "file": "s00-t10-reporter.mp3",
        "voice": "en-US-AndrewNeural",
        "text": (
            "At this morning's press conference the mayor conceded that the rollout had "
            "been rushed, urged residents to be patient during the transition period, and insisted that "
            "no personal data whatsoever had been leaked to any third party."
        ),
    },
]

async def synth_one(clip):
    out = AUDIO / clip["file"]
    for attempt in range(1, 5):
        try:
            communicate = edge_tts.Communicate(clip["text"], clip["voice"], rate=RATE)
            await communicate.save(str(out))
            size = out.stat().st_size if out.exists() else 0
            if size < 2000:
                if out.exists():
                    out.unlink()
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
