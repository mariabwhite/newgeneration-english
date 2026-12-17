"""Edge-TTS builder for Smart Cities lesson (Andrew)."""
import asyncio, os, pathlib, sys, time
import edge_tts

HERE = pathlib.Path(__file__).parent
AUDIO = HERE / "audio"
AUDIO.mkdir(exist_ok=True)

CLIPS = [
    {
        "file": "s03-reading-a.mp3",
        "voice": "en-US-JennyNeural",
        "rate": "-5%",
        "text": (
            "Smart cities use advanced technology and data-driven systems to improve urban life. "
            "Supporters argue that smart traffic management, digital public services, and energy-efficient "
            "infrastructure make cities more convenient, efficient, and environmentally sustainable. As a "
            "result, residents may save time, reduce energy consumption, and enjoy a higher quality of life. "
            "However, critics believe that smart cities come at a high cost. Developing and maintaining "
            "complex technological systems requires significant financial investment, which may increase the "
            "economic burden on governments and citizens. In addition, the extensive collection of personal "
            "data raises serious concerns about privacy and cybersecurity. Many people fear that sensitive "
            "information could be misused or inadequately protected. In my opinion, smart cities can improve "
            "everyday life if they are developed responsibly. While the benefits are clear, governments must "
            "ensure strong data protection and carefully manage costs. Without clear regulations and "
            "transparency, the risks may outweigh the advantages."
        ),
    },
    {
        "file": "new-06-line-a.mp3",
        "voice": "en-US-MichelleNeural",
        "rate": "-5%",
        "text": "The water is dirty this week.",
    },
    {
        "file": "new-06-line-b.mp3",
        "voice": "en-US-MichelleNeural",
        "rate": "-5%",
        "text": "Why is nobody answering the phone?",
    },
    {
        "file": "s07-lecture.mp3",
        "voice": "en-US-GuyNeural",
        "rate": "-5%",
        "text": (
            "Good morning. Today I want to look at one small corner of the smart city project: automated "
            "water systems. The idea is simple. Thousands of pressure and flow sensors sit along the "
            "distribution network, and a central platform detects leaks and balances flow in real time. "
            "Cities that have deployed these systems report dramatic cuts in water loss, up to a quarter in "
            "the first three years. So the headline is positive. But I want to push back on that for a "
            "moment. Greater interconnection also means a larger attack surface. One compromised relay can "
            "take an entire district offline. And that is a direct challenge to the resilience we claim to "
            "be building. A second concern is public mistrust. Residents often do not know what a sensor "
            "measures, how long the data is stored, or who can see it. When that information is not shared, "
            "trust collapses. My recommendation is therefore not to stop the rollout, the engineering wins "
            "are too important, but to pair every automation layer with a published data rights framework. "
            "Without that, we are optimising pipes while letting legitimacy leak away."
        ),
    },
]

async def synth_one(clip):
    out = AUDIO / clip["file"]
    for attempt in range(1, 5):
        try:
            communicate = edge_tts.Communicate(clip["text"], clip["voice"], rate=clip["rate"])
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
