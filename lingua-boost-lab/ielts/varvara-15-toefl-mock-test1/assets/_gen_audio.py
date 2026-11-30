"""Generate all TOEFL L15 audio clips via edge-tts.

Voice map:
  female-1  en-US-JennyNeural       (bright female)
  female-2  en-US-AriaNeural        (softer female)
  female-3  en-GB-LibbyNeural       (UK female)
  male-1    en-US-GuyNeural         (clear male)
  male-2    en-US-TonyNeural        (warmer male)
  male-3    en-US-DavisNeural       (lecturer male)  [DEAD per memory — avoid]
  male-3    en-US-ChristopherNeural (lecturer substitute)
"""
import asyncio, os, sys
import edge_tts

OUT = os.path.join(os.path.dirname(__file__), "audio")
os.makedirs(OUT, exist_ok=True)

# (filename, voice, text, rate)
CLIPS = [
    # --- Choose a Response ×5 ---
    ("cr1.mp3", "en-US-AriaNeural",
     "Did you get a chance to talk to the professor about the deadline extension?", "+0%"),
    ("cr2.mp3", "en-US-GuyNeural",
     "I just got back from the dentist.", "+0%"),
    ("cr3.mp3", "en-GB-LibbyNeural",
     "Excuse me, is there a coffee shop near the science building?", "+0%"),
    ("cr4.mp3", "en-US-TonyNeural",
     "I left my umbrella at home again, and it looks like it's about to rain.", "+0%"),
    ("cr5.mp3", "en-US-JennyNeural",
     "Didn't we have a study group meeting scheduled for tonight?", "+0%"),

    # --- Conversation (alternating) ---
    ("conv1.mp3", "en-US-JennyNeural",  # placeholder — full conv built below from parts
     "", "+0%"),

    # --- Announcement ---
    ("ann1.mp3", "en-US-GuyNeural",
     "Attention, all residents of Hamilton Hall. Due to scheduled maintenance on the building's heating system, hot water will be unavailable this Saturday from eight a.m. to two p.m. Cold water and electricity will not be affected. Anyone who needs a shower during those hours may use the locker rooms at the Recreation Center, which opens at seven. We apologize for the inconvenience and recommend that residents plan accordingly. If you have any questions, please contact the facilities office at extension four-one-five-zero. Thank you for your patience.", "-4%"),

    # --- Academic Talk — Zeigarnik ---
    ("talk1.mp3", "en-US-ChristopherNeural",
     "Today I want to talk about the Zeigarnik Effect: what it is, where it came from, and why it matters for the way you work. The effect refers to our tendency to remember unfinished tasks more vividly than completed ones. It got its name in the nineteen-twenties. The psychologist Bluma Zeigarnik noticed something about the waiters in a cafe. They could recall unpaid orders with remarkable accuracy, but once a bill was settled, the order seemed to drop out of memory. Her explanation was that an incomplete task creates a mild state of psychological tension, and that tension keeps the task active in memory until closure is achieved. That is only an observation, though, so let's look at the laboratory evidence. In one experiment, participants were interrupted partway through a set of puzzles. Those interrupted remembered the details better than participants who worked straight through to a solution. Their minds appeared to hold the unresolved task open, as if still waiting for completion. Modern researchers connect this to goal-oriented cognition. While a goal remains incomplete, the brain maintains heightened focus on information related to that goal. So the effect explains a lot: replaying an unfinished conversation, feeling pulled back toward work you left half done. It also suggests practical strategies, such as breaking a large project into smaller segments that preserve motivation. Next, let's take a look at some popular apps and inventions that people use today to improve their focus and reduce the impact of the Zeigarnik Effect.", "-6%"),

    # --- Listen and Repeat ×7 ---
    ("lr1.mp3", "en-US-JennyNeural",
     "Welcome to the campus library.", "-4%"),
    ("lr2.mp3", "en-US-JennyNeural",
     "Please keep your phone on silent in the stacks.", "-4%"),
    ("lr3.mp3", "en-US-JennyNeural",
     "Most books can be borrowed for up to three weeks at a time.", "-4%"),
    ("lr4.mp3", "en-US-JennyNeural",
     "Study carrels are located on the quiet upper floor.", "-4%"),
    ("lr5.mp3", "en-US-JennyNeural",
     "The self-checkout machine accepts student cards and guest passes.", "-4%"),
    ("lr6.mp3", "en-US-JennyNeural",
     "If a book you need is already checked out, you can reserve it at the front desk.", "-4%"),
    ("lr7.mp3", "en-US-JennyNeural",
     "Food and drinks are not permitted near the bookshelves, though water bottles may be carried.", "-4%"),

    # --- Interview prompts ×4 ---
    ("int1.mp3", "en-US-AriaNeural",
     "Think about a time you worked on a group project at school or at work. What was the project about, and what was your role in the group?", "-2%"),
    ("int2.mp3", "en-US-AriaNeural",
     "When you work in a group, do you prefer to take the lead or follow directions from others? Why?", "-2%"),
    ("int3.mp3", "en-US-AriaNeural",
     "Some people believe that group projects help students develop important skills for professional life. Do you agree with this idea? Why or why not?", "-2%"),
    ("int4.mp3", "en-US-AriaNeural",
     "Do you think teamwork helps people improve their communication skills, or do you feel it slows down individual progress? Explain your reasoning.", "-2%"),
]

# Conversation turns — alternating voices, concatenated after
CONV1_TURNS = [
    ("en-US-AriaNeural", "I can't believe our trip is two weeks away. Have you booked the rental car yet?"),
    ("en-US-GuyNeural",  "Not yet. I compared prices last night. Some companies offer better weekend rates if you prepay."),
    ("en-US-AriaNeural", "That's good to know. I'll cover the hotel if you handle the car."),
    ("en-US-GuyNeural",  "Deal. I'll finalize it tonight and send you the confirmation."),
    ("en-US-AriaNeural", "Thanks. Get unlimited mileage if you can, we're driving the coast."),
    ("en-US-GuyNeural",  "Will do. And I'll double-check our flight times so we get to the rental place on time."),
    ("en-US-AriaNeural", "Good idea. Our Denver connection is tight."),
    ("en-US-GuyNeural",  "Right. It's all coming together nicely."),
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
    parts_dir = os.path.join(OUT, "_conv1_parts")
    os.makedirs(parts_dir, exist_ok=True)
    tasks = []
    for i, (voice, text) in enumerate(CONV1_TURNS):
        part = os.path.join(parts_dir, f"p{i:02d}.mp3")
        if os.path.exists(part) and os.path.getsize(part) > 500:
            continue
        tasks.append(edge_tts.Communicate(text, voice, rate="-2%").save(part))
    if tasks:
        await asyncio.gather(*tasks)
    # write concat list
    listf = os.path.join(parts_dir, "list.txt")
    with open(listf, "w", encoding="utf-8") as f:
        for i in range(len(CONV1_TURNS)):
            p = os.path.join(parts_dir, f"p{i:02d}.mp3").replace("\\", "/")
            f.write(f"file '{p}'\n")
    out = os.path.join(OUT, "conv1.mp3")
    import subprocess
    r = subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", listf, "-c", "copy", out],
        capture_output=True, text=True
    )
    if r.returncode != 0:
        return ("conv1.mp3", f"ffmpeg err: {r.stderr[-400:]}")
    sz = os.path.getsize(out)
    return ("conv1.mp3", f"OK {sz//1024}KB")

async def main():
    results = []
    # Kick off parallel single-voice clips; retry 403s once
    sem = asyncio.Semaphore(4)
    async def one(c):
        async with sem:
            fname, voice, text, rate = c
            r = await gen_one(fname, voice, text, rate)
            if r and r[1].startswith("ERR"):
                await asyncio.sleep(5)
                r = await gen_one(fname, voice, text, rate)
            return r
    tasks = [one(c) for c in CLIPS if c[0] != "conv1.mp3"]
    tasks.append(gen_conv1())
    results = await asyncio.gather(*tasks)
    for r in results:
        if r:
            print(f"  {r[0]:14s} {r[1]}")

if __name__ == "__main__":
    asyncio.run(main())
