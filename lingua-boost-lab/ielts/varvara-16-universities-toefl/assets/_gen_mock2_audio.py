"""Generate all TOEFL L16 Full Mock #2 audio clips via edge-tts.

Output: assets/audio/m2-*.mp3 (20 clips total).

Voice map (en-US + en-GB mix for authenticity):
  female-1  en-US-JennyNeural       (bright female)
  female-2  en-US-AriaNeural        (softer female)
  female-3  en-GB-LibbyNeural       (UK female, slightly younger)
  male-1    en-US-GuyNeural         (clear male)
  male-2    en-US-TonyNeural        (warmer male)
  male-3    en-US-ChristopherNeural (lecturer substitute for dead Davis)
"""
import asyncio, os
import edge_tts

OUT = os.path.join(os.path.dirname(__file__), "audio")
os.makedirs(OUT, exist_ok=True)

# (filename, voice, text, rate)
CLIPS = [
    # --- Choose a Response x5 (fresh prompts, not reused from L15) ---
    ("m2-cr1.mp3", "en-US-AriaNeural",
     "Have you figured out what you're writing about for the final seminar paper?", "+0%"),
    ("m2-cr2.mp3", "en-US-GuyNeural",
     "I can't find my library card anywhere.", "+0%"),
    ("m2-cr3.mp3", "en-GB-LibbyNeural",
     "Would you mind swapping shifts at the museum reception desk this Friday?", "+0%"),
    ("m2-cr4.mp3", "en-US-TonyNeural",
     "I'm thinking of dropping the Latin palaeography course.", "+0%"),
    ("m2-cr5.mp3", "en-US-JennyNeural",
     "Did you hear the field school application deadline got pushed back?", "+0%"),

    # --- Announcement (library winter hours) ~55s · LEGACY (M08 now uses m2-ann1-rebuild below) ---
    ("m2-ann1.mp3", "en-US-TonyNeural",
     "Attention, undergraduate and graduate students. This is a reminder from the Humanities Library. Starting Monday, December fifteenth, the library will operate on reduced winter-break hours. The main reading room will be open from ten a.m. to six p.m. on weekdays, and closed on Saturdays and Sundays. The rare-books room will remain closed for the full three weeks of break, as the collection is undergoing scheduled conservation. Students working on long-term research projects may request a special access form from the circulation desk before December twelfth. Interlibrary loan requests placed after December tenth will not be processed until classes resume in January. We thank you for planning ahead.", "-5%"),

    # --- Announcement REBUILD (MA thesis-binding) · THIS is what M08 HTML uses now ---
    ("m2-ann1-rebuild.mp3", "en-US-JennyNeural",
     "Attention M A students in Fine Arts. The Faculty Office has moved the final thesis binding deadline from March fifteenth to March seventh, because the print shop that works with our binder is double booked for a conference week. If you were planning to use the standard March fifteenth slot, please book an earlier binding appointment through the online portal. Three quick points. First, only the binding deadline moves. Your thesis submission to the examiners is still due on the published date of April second. Second, if you have already paid the binding fee, your payment transfers automatically to the earlier slot. You do not need to pay a second time. Third, the Faculty Office will contact every student whose supervisor has not yet signed off on their final draft. Those students will be allowed to keep their original March fifteenth slot as an exception. Thank you, and good luck with your final drafts.", "-5%"),

    # --- Academic Talk (cuneiform, origin of writing) ~110s ---
    ("m2-talk1.mp3", "en-US-ChristopherNeural",
     "In today's lecture I want to walk you through the earliest writing system we know of: cuneiform. It emerged in southern Mesopotamia around thirty-two hundred BCE, in a region we now call Sumer. Before we look at what it recorded, let me stress something that students often miss. Cuneiform was not invented to write literature. It was invented to track accounts. The first clay tablets we have are receipts: so many jars of barley, so many sheep, so many workers paid. The script evolved out of a much older token system where small clay shapes stood for traded goods. When clerks started pressing those shapes onto wet clay, writing was born. Now, the word cuneiform itself comes from the Latin cuneus, meaning wedge, and it describes the wedge-shaped marks that reed styluses made in soft clay. Early signs were little pictures, pictograms of a cow or a sheaf of wheat, but over roughly five hundred years the signs became abstract wedge combinations. Why did this happen? Because clerks wrote faster and faster, and abstraction simply travels faster than pictures. The script was also borrowed by later cultures. Akkadians, Babylonians and Hittites all used cuneiform for completely different languages, in the same way that the Latin alphabet is used today for English, Spanish, Turkish and Vietnamese. Next time we'll look at the great literary texts that appear once the script is mature: the Epic of Gilgamesh, the Enuma Elish, and the royal annals of the Assyrian kings.", "-6%"),

    # --- Listen and Repeat x7 · University first-week orientation (B1 -> B2+ everyday register) ---
    # Rewritten to drop archaeology jargon. Progression: present simple -> imperative -> future
    # -> 1st conditional -> unless-clause -> range phrase -> would-like-to + office hours.
    ("m2-lr1.mp3", "en-US-JennyNeural",
     "Welcome to the university. We are glad you are here.", "-4%"),
    ("m2-lr2.mp3", "en-US-JennyNeural",
     "Please pick up your student card at the main reception desk.", "-4%"),
    ("m2-lr3.mp3", "en-US-JennyNeural",
     "Your email address will be your student number followed by the university domain.", "-4%"),
    ("m2-lr4.mp3", "en-US-JennyNeural",
     "If you have any questions about your timetable, come to the office in Room 12.", "-4%"),
    ("m2-lr5.mp3", "en-US-JennyNeural",
     "Library books are due three weeks after you borrow them, unless someone else has reserved them.", "-4%"),
    ("m2-lr6.mp3", "en-US-JennyNeural",
     "The campus shuttle bus runs every twenty minutes between the main gate and the student halls.", "-4%"),
    ("m2-lr7.mp3", "en-US-JennyNeural",
     "If you would like to change your study plan, please speak to your academic advisor during her office hours.", "-4%"),

    # --- Interview prompts x4 ---
    ("m2-int1.mp3", "en-US-AriaNeural",
     "Describe a museum or exhibition that left a strong impression on you. What was it about, and why did it affect you?", "-2%"),
    ("m2-int2.mp3", "en-US-AriaNeural",
     "Some universities require every student to spend one semester studying abroad. Do you think this is a good policy, or do you think it should remain optional?", "-2%"),
    ("m2-int3.mp3", "en-US-AriaNeural",
     "When you read a difficult academic text in a foreign language, do you prefer to look up every unknown word, or to read first and guess from context? Why?", "-2%"),
    ("m2-int4.mp3", "en-US-AriaNeural",
     "Some people say that studying the past helps us make better decisions in the present. Others say that history is interesting but has limited practical value. What is your view?", "-2%"),
]

# Conversation turns: student + advisor about dropping a seminar (alternating voices)
CONV1_TURNS = [
    ("en-US-AriaNeural",
     "Hi, Professor Alvarez. Thanks for seeing me. I wanted to talk about the Latin palaeography seminar."),
    ("en-US-TonyNeural",
     "Of course, come in. You're thinking of dropping it, aren't you? I've heard from two other students already this week."),
    ("en-US-AriaNeural",
     "Yes. I thought I could handle it on top of my MA writing sample, but the manuscript transcription homework alone is taking me four hours a week."),
    ("en-US-TonyNeural",
     "That sounds about right for the first month. The curve does flatten, though. By December most students need only ninety minutes for the same assignment."),
    ("en-US-AriaNeural",
     "I know. But my supervisor wants a full writing sample by the end of November for the UK applications."),
    ("en-US-TonyNeural",
     "That's a hard deadline you can't move. In that case dropping now rather than withdrawing later makes more sense. A withdrawal in week ten shows up on your transcript."),
    ("en-US-AriaNeural",
     "Could I audit the seminar instead? I don't want to lose the material entirely."),
    ("en-US-TonyNeural",
     "You can audit it, yes, and I'll give you the transcription keys so you can keep up at your own pace. Apply for the audit through the registrar's portal by Friday."),
    ("en-US-AriaNeural",
     "That's perfect. Thank you for understanding."),
    ("en-US-TonyNeural",
     "Not at all. Focus on the writing sample now, and pick the palaeography back up in the spring."),
]


async def gen_one(fname, voice, text, rate):
    if not text.strip():
        return None
    out = os.path.join(OUT, fname)
    if os.path.exists(out) and os.path.getsize(out) > 500:
        return (fname, "SKIP (exists)")
    com = edge_tts.Communicate(text, voice, rate=rate)
    try:
        await com.save(out)
        sz = os.path.getsize(out)
        if sz < 500:
            os.remove(out)
            return (fname, f"RETRY (tiny {sz}B)")
        return (fname, f"OK {sz//1024}KB")
    except Exception as e:
        return (fname, f"ERR {type(e).__name__}: {e}")


async def gen_conv1():
    parts_dir = os.path.join(OUT, "_m2_conv1_parts")
    os.makedirs(parts_dir, exist_ok=True)
    for i, (voice, text) in enumerate(CONV1_TURNS):
        part = os.path.join(parts_dir, f"p{i:02d}.mp3")
        if os.path.exists(part) and os.path.getsize(part) > 500:
            continue
        # Sequential, with retry on 403
        for attempt in range(4):
            try:
                com = edge_tts.Communicate(text, voice, rate="-2%")
                await com.save(part)
                sz = os.path.getsize(part) if os.path.exists(part) else 0
                if sz > 500:
                    break
                if os.path.exists(part):
                    os.remove(part)
            except Exception:
                if os.path.exists(part) and os.path.getsize(part) < 500:
                    try: os.remove(part)
                    except OSError: pass
            await asyncio.sleep(5)
    listf = os.path.join(parts_dir, "list.txt")
    with open(listf, "w", encoding="utf-8") as f:
        for i in range(len(CONV1_TURNS)):
            p = os.path.join(parts_dir, f"p{i:02d}.mp3").replace("\\", "/")
            f.write(f"file '{p}'\n")
    out = os.path.join(OUT, "m2-conv1.mp3")
    import subprocess
    r = subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", listf, "-c", "copy", out],
        capture_output=True, text=True
    )
    if r.returncode != 0:
        return ("m2-conv1.mp3", f"ffmpeg err: {r.stderr[-400:]}")
    sz = os.path.getsize(out)
    return ("m2-conv1.mp3", f"OK {sz//1024}KB")


async def main():
    # Sequential with retry — edge-tts 403s on too many parallel calls.
    for c in CLIPS:
        fname, voice, text, rate = c
        for attempt in range(4):
            r = await gen_one(fname, voice, text, rate)
            if r and (r[1].startswith("OK") or r[1].startswith("SKIP")):
                print(f"  {r[0]:16s} {r[1]}")
                break
            print(f"  {r[0]:16s} {r[1]} (attempt {attempt+1})")
            # Remove any 0-byte stub left by the failure
            stub = os.path.join(OUT, fname)
            if os.path.exists(stub) and os.path.getsize(stub) < 500:
                try: os.remove(stub)
                except OSError: pass
            await asyncio.sleep(5)
    # Conv1 after the single-clip loop to avoid parallel burst
    r = await gen_conv1()
    for attempt in range(3):
        if r and r[1].startswith("OK"):
            break
        print(f"  {r[0]:16s} {r[1]} (retry {attempt+1})")
        await asyncio.sleep(6)
        r = await gen_conv1()
    print(f"  {r[0]:16s} {r[1]}")


if __name__ == "__main__":
    asyncio.run(main())
