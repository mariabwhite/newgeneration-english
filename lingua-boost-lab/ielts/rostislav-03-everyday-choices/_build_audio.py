"""Generate audio for s07 monologue and s13 tutor-student dialog."""
import asyncio, os, sys
import edge_tts

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "audio")
os.makedirs(OUT, exist_ok=True)

S07_MONOLOGUE = (
    "Last week, I needed to buy a new pair of headphones. "
    "I visited three websites and compared more than twenty different models. "
    "Some were cheaper, while others offered better sound quality. "
    "After an hour, I felt overwhelmed and decided not to buy anything. "
    "This experience illustrates a common psychological problem. "
    "When people have too many options, they sometimes find it harder to make a decision. "
    "One way to reduce this pressure is to set clear limits. "
    "For example, you can decide how much money you want to spend and which features are essential. "
    "This makes it easier to compare a smaller number of alternatives."
)

S13_TUTOR = "What are you planning to investigate for your project?"
S13_STUDENT_1 = "I'd like to find out whether having more choices makes people happier."
S13_TUTOR_2 = "That's an interesting topic. I suggest choosing two groups of participants."
S13_STUDENT_2 = "Should both groups have the same number of options?"
S13_TUTOR_3 = "No. Give the first group three options and the second group ten. Then ask them how satisfied they are with their decisions."
S13_STUDENT_3 = "Would you recommend using an online questionnaire?"
S13_TUTOR_4 = "Yes. It will make it easier to collect the information. Try to keep the questions short and clear."

TUTOR_VOICE = "en-GB-RyanNeural"      # male British
STUDENT_VOICE = "en-GB-SoniaNeural"    # female British


async def tts(text: str, voice: str, out: str, rate: str = "-5%"):
    if os.path.exists(out) and os.path.getsize(out) > 0:
        print(f"skip existing: {out}")
        return
    print(f"-> {out}  ({voice}, {len(text)} chars)")
    communicate = edge_tts.Communicate(text, voice, rate=rate)
    await communicate.save(out)


async def concat_dialog_segments():
    # Build per-turn files, then use ffmpeg to concat.
    tmp = os.path.join(OUT, "_tmp_s13")
    os.makedirs(tmp, exist_ok=True)
    turns = [
        (S13_TUTOR,    TUTOR_VOICE,   "01_tutor.mp3"),
        (S13_STUDENT_1,STUDENT_VOICE, "02_student.mp3"),
        (S13_TUTOR_2,  TUTOR_VOICE,   "03_tutor.mp3"),
        (S13_STUDENT_2,STUDENT_VOICE, "04_student.mp3"),
        (S13_TUTOR_3,  TUTOR_VOICE,   "05_tutor.mp3"),
        (S13_STUDENT_3,STUDENT_VOICE, "06_student.mp3"),
        (S13_TUTOR_4,  TUTOR_VOICE,   "07_tutor.mp3"),
    ]
    for text, voice, name in turns:
        await tts(text, voice, os.path.join(tmp, name))
    listfile = os.path.join(tmp, "list.txt")
    with open(listfile, "w", encoding="utf-8") as f:
        for _, _, name in turns:
            f.write(f"file '{os.path.join(tmp, name).replace(chr(92), '/')}'\n")
    print("concat with ffmpeg")
    cmd = f'ffmpeg -y -f concat -safe 0 -i "{listfile}" -c copy "{os.path.join(OUT, "s13-uni-research.mp3")}"'
    rc = os.system(cmd)
    if rc != 0:
        print("!!! ffmpeg concat failed; leaving segment files for manual join")
    else:
        for _, _, name in turns:
            try: os.remove(os.path.join(tmp, name))
            except OSError: pass
        try: os.remove(listfile)
        except OSError: pass
        try: os.rmdir(tmp)
        except OSError: pass


async def main():
    await tts(S07_MONOLOGUE, STUDENT_VOICE, os.path.join(OUT, "s07-pressure-to-choose.mp3"))
    await concat_dialog_segments()


if __name__ == "__main__":
    asyncio.run(main())
