"""Generate 2 TOEFL audio clips for Andrew logistics L1 §01g (v2: everyday topics).
Run: python _make_audio_01g_toefl.py
Requires: pip install edge-tts
"""
import asyncio, time, subprocess
from pathlib import Path
import edge_tts

OUT = Path(__file__).parent / "audio"
OUT.mkdir(exist_ok=True)

M1 = "en-GB-RyanNeural"
F1 = "en-GB-SoniaNeural"
F2 = "en-US-JennyNeural"   # academic lecturer

CLIPS = [
    ("audio-01g-toefl-lecture.mp3", [
        (F2, "Many of us have ordered something from a Chinese website and waited five or even six weeks for it to arrive. Why?"),
        (F2, "There are two main reasons. First, the parcel rarely travels alone — it waits at a warehouse in China until there are enough other parcels to fill a container or a truck. This is called consolidation, and it can add seven to ten days."),
        (F2, "Second, when the container finally reaches your country, it goes through customs, where every parcel is scanned and sometimes opened. If the value of your order is above the duty-free limit, you'll be asked to pay import duty — and until you do, your parcel is held up at a customs warehouse."),
        (F2, "The lesson here is simple: a long shipping time is not laziness on the seller's part. It is the natural cost of moving one small parcel through a system designed for large freight."),
    ]),
    ("audio-01g-toefl-conv.mp3", [
        (F1, "Did you see the notice about our pickup point moving?"),
        (M1, "I did. They say the new one on Lenin Street will be much bigger."),
        (F1, "Yes, but have you looked on the map? It's a twenty-minute walk from here. In winter, in the dark, that's rough — especially for Baba Nina on the fourth floor."),
        (M1, "True, but it's one and a half kilometres, so not that far."),
        (F1, "And there's no parking anywhere near the new place. I checked. If I order a bicycle for my son next spring, how am I supposed to bring it home?"),
        (M1, "Fair point. Maybe they could keep the Pushkina shop open for small parcels and use the big Lenin one only for bikes and fridges?"),
        (F1, "That's exactly what I wrote in the feedback form. Let's see if anyone reads it."),
    ]),
]

async def gen_line(voice, text, path):
    com = edge_tts.Communicate(text, voice, rate="-5%")
    await com.save(str(path))

async def main():
    tmp = OUT / "_tmp_01g"
    tmp.mkdir(exist_ok=True)
    for filename, lines in CLIPS:
        out_path = OUT / filename
        if out_path.exists():
            out_path.unlink()
        print(f"-> {filename} ({len(lines)} line(s))")
        parts = []
        for i, (voice, text) in enumerate(lines):
            p = tmp / f"{filename[:-4]}_{i:02}.mp3"
            retries = 0
            while retries < 4:
                try:
                    await gen_line(voice, text, p)
                    if p.stat().st_size > 0:
                        break
                    raise RuntimeError("0 bytes")
                except Exception as e:
                    retries += 1
                    print(f"  ! retry {retries}: {e}")
                    time.sleep(5)
            parts.append(str(p))
        list_file = tmp / f"{filename}.list"
        list_file.write_text("\n".join(f"file '{p.replace(chr(92),'/')}' " for p in parts), encoding="utf-8")
        subprocess.run(
            ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(list_file), "-c", "copy", str(out_path)],
            check=True, capture_output=True,
        )
        print(f"  OK {out_path.name} ({out_path.stat().st_size//1024} KB)")
    for f in tmp.iterdir():
        f.unlink()
    tmp.rmdir()

if __name__ == "__main__":
    asyncio.run(main())
