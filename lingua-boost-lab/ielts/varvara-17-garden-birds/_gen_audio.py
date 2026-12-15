"""Generate all audio files for L17 Garden Birds via edge-tts.
Voices: en-GB-SoniaNeural (default F), en-GB-RyanNeural (default M), en-GB-LibbyNeural (soft F).
Retry on 403 per feedback_edge_tts_403_retry.
"""
import asyncio, os, time
import edge_tts

OUT = os.path.join(os.path.dirname(__file__), "assets", "audio")
os.makedirs(OUT, exist_ok=True)

SONIA = "en-GB-SoniaNeural"   # default female narrator
RYAN  = "en-GB-RyanNeural"    # male speaker
LIBBY = "en-GB-LibbyNeural"   # softer female

TASKS = [
    # Vocab 12 — slow, clear, Sonia
    ("vocab01.mp3", "Robin. A robin perched on the garden fence, bold and territorial.", SONIA, "-15%"),
    ("vocab02.mp3", "Blue tit. Blue tits are acrobatic — they hang upside down to feed.", SONIA, "-15%"),
    ("vocab03.mp3", "Wren. The wren is tiny but has a surprisingly loud song.", SONIA, "-15%"),
    ("vocab04.mp3", "Perch. A goldfinch perched on the thistle for a few seconds.", SONIA, "-15%"),
    ("vocab05.mp3", "Nest. Blue tits often nest in hollow trees or garden boxes.", SONIA, "-15%"),
    ("vocab06.mp3", "Beak. The wren's slender beak is adapted for picking insects from bark.", SONIA, "-15%"),
    ("vocab07.mp3", "Fledgling. Fledglings often sit on the lawn while parents still feed them.", SONIA, "-15%"),
    ("vocab08.mp3", "Plumage. The male chaffinch has striking pink plumage in spring.", SONIA, "-15%"),
    ("vocab09.mp3", "Migrate. Swallows migrate from Britain to southern Africa each autumn.", SONIA, "-15%"),
    ("vocab10.mp3", "Forage. Blackbirds forage among fallen leaves for worms and insects.", SONIA, "-15%"),
    ("vocab11.mp3", "Hedgerow. Hedgerows provide nesting sites for over sixty bird species.", SONIA, "-15%"),
    ("vocab12.mp3", "Flock. A flock of goldfinches descended on the teasel heads in the meadow.", SONIA, "-15%"),

    # TOEFL Choose a Response × 5
    ("cr1.mp3", "Have you booked a slot for the birdwatching walk this weekend?", SONIA, "+0%"),
    ("cr2.mp3", "What's that bird singing outside my window? It sounds so cheerful.", RYAN, "+0%"),
    ("cr3.mp3", "Do you know what time the reserve closes today?", SONIA, "+0%"),
    ("cr4.mp3", "I'm trying to attract goldfinches to the feeder — what seeds should I use?", RYAN, "+0%"),
    ("cr5.mp3", "I saw a flock of waxwings in the car park this morning.", SONIA, "+0%"),

    # TOEFL Conversation
    ("conv1.mp3",
     "Hello, Fen Reserve Visitor Centre, Olivia speaking. "
     "Hi, I'd like to book a place on your guided bird walk. A friend recommended it. "
     "Lovely. We have a Friday morning slot at seven, a Saturday afternoon at two, and two Sunday options — seven a.m. or ten. "
     "Hmm, Sunday at ten would suit me better, actually. "
     "Right, Sunday the fifteenth at ten. The walk is twelve pounds for adults, eight concessions. "
     "Just one adult, please. "
     "Great. One thing — please bring binoculars and waterproof boots. We cross a damp meadow. "
     "Noted. Where do we meet? "
     "By the wooden gate opposite the main car park — not reception. Olivia will be in a green jacket with the clipboard. "
     "Perfect, thank you.",
     SONIA, "-5%"),

    # TOEFL Announcement
    ("ann1.mp3",
     "Good morning, everyone, this is Daniel from the visitor centre. "
     "A quick note before you set out: the eastern marsh section is closed from this week until the end of June "
     "to avoid disturbing our nesting lapwings — they are extremely sensitive at the moment and we have already had one failed clutch. "
     "If you were planning to walk that route, we recommend the western heath loop instead, "
     "which passes the kingfisher hide and the pond. Thank you for your understanding, and happy birding.",
     RYAN, "-5%"),

    # TOEFL Academic Talk
    ("talk1.mp3",
     "Today we're looking at the European robin — a small bird, but a textbook example of how song and plumage work together as territorial signals. "
     "The famous red breast is not for decoration; it's a trigger. Classic experiments by David Lack in the nineteen-thirties "
     "showed that a male robin will attack a bare tuft of red feathers more fiercely than it attacks a stuffed juvenile robin lacking the red. "
     "So the colour alone is the trigger. Robins sing all year, but peak intensity comes in late winter to early spring, "
     "when territories are being settled before breeding. "
     "And one British peculiarity: our robins are famously tame — they follow gardeners for worms turned up by the spade. "
     "Continental robins, in contrast, are shy forest birds. The difference is almost certainly cultural, "
     "built up over centuries of British gardens providing dependable food.",
     SONIA, "-5%"),

    # IELTS Section 1 Form fill
    ("ielts_s1.mp3",
     "Hello, Fen Reserve, Olivia speaking. "
     "Hi, I'd like to book a place on the guided bird walk on the fifteenth. "
     "Of course. Could I take your name please? "
     "Megan Harper. "
     "Thank you, Megan. And a daytime phone number? "
     "Oh seven eight four five, three two oh, nine one eight. "
     "Lovely. Postcode? "
     "C B three, zero D P. "
     "Right. How many adults and children in the party? "
     "Two adults and one child, so three in total. "
     "Great. That's the fifteenth of December, is that right? "
     "Yes, fifteenth of December. "
     "The walk is about three hours — we aim to be back for lunch. "
     "Perfect. "
     "The total cost will be thirty-two pounds — two adults at twelve, one child at eight. "
     "Lovely. Should I bring anything? "
     "Just binoculars really — we've got spare boots if you need them. "
     "And where do we meet? "
     "By the wooden gate opposite the car park. Not the main reception — the wooden gate.",
     SONIA, "-3%"),

    # IELTS Section 3 — tutor discussion
    ("ielts_s3.mp3",
     "So Sam, let's talk through your bird-survey methodology. I've read your draft. "
     "Thanks. My plan was to set up a transect across the woodland edge and survey once a week for a month. "
     "Right. That's where the first issue is: four visits isn't enough to detect a real population change. You'll want at least ten repeats for the trend to be statistically meaningful. "
     "OK. And the transect length — I was thinking three kilometres. "
     "I'd actually scale that back. One kilometre is plenty. You'll cover it carefully, record more accurately, and you can repeat it more often. "
     "And timing — when's best? "
     "The first two hours after sunrise. That's when most species are singing. Later in the day you'll miss them. "
     "Can I use playback — recordings — to confirm shy species? "
     "You can, but sparingly. Repeated playback distracts breeding birds and raises ethical concerns, so cap it at three bursts per station. "
     "Understood. So the next step? "
     "Rewrite the methodology — ten visits, one-kilometre transect, early-morning timing, capped playback — and email it to me by Friday.",
     LIBBY, "-3%"),

    # Shadowing — Listen & Repeat × 10
    ("lr1.mp3", "A robin landed on the lawn and cocked its head to listen.", SONIA, "-5%"),
    ("lr2.mp3", "Blue tits are hanging upside down at the feeder.", SONIA, "-5%"),
    ("lr3.mp3", "A flock of goldfinches settled among the teasels.", SONIA, "-5%"),
    ("lr4.mp3", "The wren built a tiny nest deep inside the hedge.", SONIA, "-5%"),
    ("lr5.mp3", "A fledgling sat on the fence, still waiting for food.", SONIA, "-5%"),
    ("lr6.mp3", "There was a buzzard circling above the fields near the church.", SONIA, "-5%"),
    ("lr7.mp3", "Hedgerows are vital corridors for wrens and dunnocks in farmland.", SONIA, "-5%"),
    ("lr8.mp3", "A pair of swallows were nesting in the barn beside the old oak.", SONIA, "-5%"),
    ("lr9.mp3", "The sparrowhawk shot between the trees and vanished behind a wall.", SONIA, "-5%"),
    ("lr10.mp3","A young robin sang alone from the hawthorn, loud against the wind.", SONIA, "-5%"),

    # Shadowing paragraph
    ("shadow_para.mp3",
     "Just before sunrise, when the garden is still grey, the first robin opens the chorus. "
     "A blackbird answers from the oak at the end of the lawn; then a wren bursts into song from inside the hawthorn hedge, "
     "far louder than its size would suggest. Within five minutes, a dozen species are singing over each other — "
     "great tits, chaffinches, dunnocks, song thrushes. "
     "The noise reaches its peak about twenty minutes before full daylight, then fades as the birds disperse to feed. "
     "Scientists still argue about why birds concentrate so much singing into this narrow window of the day; "
     "the most likely answer is that sound travels farther through the cool, still air, and the territories are worth defending at their loudest.",
     SONIA, "-5%"),

    # Minimal pairs
    ("mp1.mp3", "Hawk — a hawk circled above. Hark — hark, that's a wren!", RYAN, "-10%"),
    ("mp2.mp3", "Bird — the bird flew. Beard — a long grey beard.", RYAN, "-10%"),
    ("mp3.mp3", "Wren — a wren sang. When — when did it stop?", RYAN, "-10%"),
    ("mp4.mp3", "Nest — a wren's nest. Next — next to the hedge.", RYAN, "-10%"),

    # Weak-form prepositions
    ("wf1.mp3", "A flock of finches. A flock of finches. A flock of finches.", SONIA, "-5%"),
    ("wf2.mp3", "Migrate to Africa. Migrate to Africa. Migrate to Africa.", SONIA, "-5%"),
    ("wf3.mp3", "Looking at the nest. Looking at the nest. Looking at the nest.", SONIA, "-5%"),
    ("wf4.mp3", "Food for the chicks. Food for the chicks. Food for the chicks.", SONIA, "-5%"),

    # TOEFL Interview × 4
    ("int1.mp3", "Do you prefer to spend time in a natural setting, like a park, forest, or garden, or in a built-up city centre? Why?", RYAN, "+0%"),
    ("int2.mp3", "Describe a bird or animal you have noticed near where you live. What does it look like, and when did you notice it?", RYAN, "+0%"),
    ("int3.mp3", "Some people think taking part in citizen-science projects is an excellent use of leisure time. Do you agree? Why or why not?", RYAN, "+0%"),
    ("int4.mp3", "Describe one change in the natural environment near your home over the past five years. Has it been positive or negative, and why?", RYAN, "+0%"),

    # IELTS Part 1 × 6
    ("p1_1.mp3", "Do you enjoy spending time outdoors? Why or why not?", LIBBY, "+0%"),
    ("p1_2.mp3", "When was the last time you saw a wild bird? What kind was it?", LIBBY, "+0%"),
    ("p1_3.mp3", "Do you think people in your country pay enough attention to protecting nature?", LIBBY, "+0%"),
    ("p1_4.mp3", "How often do you visit a park, forest or garden?", LIBBY, "+0%"),
    ("p1_5.mp3", "Did you spend more time outdoors as a child or as an adult?", LIBBY, "+0%"),
    ("p1_6.mp3", "Would you like to learn more about the birds in your area?", LIBBY, "+0%"),

    # IELTS Part 2 cue
    ("p2.mp3",
     "Now I'd like you to describe a bird or small animal that lives near where you live, or where you visit. "
     "You should say: what the bird or animal is; where you usually see it; what it does; "
     "and explain why it interests you. You have one minute to prepare. Then you'll speak for one to two minutes.",
     LIBBY, "+0%"),

    # IELTS Part 3 × 4
    ("p3_1.mp3", "How has people's relationship with nature changed in your country over the last few decades?", LIBBY, "+0%"),
    ("p3_2.mp3", "Do you think modern cities can genuinely support wildlife, or is urban conservation mostly symbolic?", LIBBY, "+0%"),
    ("p3_3.mp3", "What role should governments play in protecting bird populations, compared with the role of ordinary citizens?", LIBBY, "+0%"),
    ("p3_4.mp3", "If a scientist told you that one species in your area is likely to disappear within ten years, how do you think your community would react?", LIBBY, "+0%"),

    # TOEFL Speaking · Listen and Repeat × 7 — everyday B1 → B2+ register, bird-themed
    # Rewritten to drop ornithology jargon (hedgerows, songbirds, nineteen-seventies)
    # Progression: present continuous -> present simple -> past simple -> 1st conditional
    #              -> relative clause + habit -> present perfect reporting -> used-to + but-clause.
    ("tlr1.mp3", "A little bird is sitting on my windowsill.", SONIA, "+0%"),
    ("tlr2.mp3", "My cat spends hours watching the birds in the garden.", SONIA, "+0%"),
    ("tlr3.mp3", "I spent an hour this morning trying to photograph a robin.", SONIA, "+0%"),
    ("tlr4.mp3", "If you put out a few sunflower seeds, you'll see more visitors in the garden.", SONIA, "+0%"),
    ("tlr5.mp3", "My grandmother always says you can tell the weather by how the swallows are flying.", SONIA, "-3%"),
    ("tlr6.mp3", "A friend of mine has been keeping a little notebook of every bird she has seen this year.", SONIA, "-3%"),
    ("tlr7.mp3", "When I was a child we used to put bread out for the birds, but my daughter says that isn't really good for them.", SONIA, "-4%"),
]


async def gen_one(fname, text, voice, rate):
    out = os.path.join(OUT, fname)
    if os.path.exists(out) and os.path.getsize(out) > 2000:
        return (fname, "skip", 0)
    for attempt in range(1, 4):
        try:
            tts = edge_tts.Communicate(text, voice=voice, rate=rate)
            await tts.save(out)
            if os.path.getsize(out) > 2000:
                return (fname, "ok", attempt)
            os.remove(out)
            raise RuntimeError("tiny file")
        except Exception as e:
            print(f"[{attempt}/3] {fname} {voice} rate={rate} -> {type(e).__name__}: {e}")
            if attempt < 3:
                await asyncio.sleep(5)
    return (fname, "FAIL", 3)


async def main():
    t0 = time.time()
    print(f"generating {len(TASKS)} audio files ...")
    results = []
    for task in TASKS:
        r = await gen_one(*task)
        results.append(r)
        print(f"  {r[0]:20s} {r[1]:6s} attempt={r[2]}")
    ok = sum(1 for r in results if r[1] == "ok")
    skip = sum(1 for r in results if r[1] == "skip")
    fail = sum(1 for r in results if r[1] == "FAIL")
    print(f"\nDONE in {time.time()-t0:.1f}s  ok={ok} skip={skip} fail={fail}")
    if fail:
        for r in results:
            if r[1] == "FAIL":
                print(f"  FAILED: {r[0]}")


if __name__ == "__main__":
    asyncio.run(main())
