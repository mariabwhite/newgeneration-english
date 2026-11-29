"""Generate all audio for taisiya-01-titanic lesson via edge-tts.
Retry loop on 403 (Microsoft token rotation), skip existing files, slug cap 30.
"""
import asyncio, os, time, re
from pathlib import Path
import edge_tts

OUT = Path(__file__).parent.parent / "assets" / "audio"
OUT.mkdir(parents=True, exist_ok=True)

NARRATOR = "en-US-GuyNeural"
TEACHER  = "en-US-AriaNeural"
LOOKOUT  = "en-GB-RyanNeural"
RATE     = "-10%"

STORY_HIST = (
    "On the fifteenth of April, nineteen twelve, the Titanic — the world's "
    "largest ocean liner — sank in the North Atlantic. Some fifteen hundred "
    "people died. The ship struck a huge iceberg and went down in less than "
    "three hours. Lloyd's of London had said the chance of such a disaster "
    "was one in a million. This is the historical fact. But every number "
    "hides a human story."
)

STORY_P1 = (
    "Part one. The strange morning.\n\n"
    "Eleanor was a young woman. She was travelling on the Titanic — the "
    "biggest ship in the world. Her cabin was full of fresh flowers. Her "
    "bed was white silk. On the wall was a small painting of a garden in "
    "Paris. Her maid, Agnès, brought her hot chocolate every morning.\n\n"
    "But Eleanor did not feel happy. Something felt wrong.\n\n"
    "She looked out through the small round window. The sea was flat and "
    "grey. Too flat. Too quiet. Not a single wave.\n\n"
    "Agnès, what is the weather today?\n\n"
    "Clear and very cold, madame. The captain says the sea is calmer than "
    "he has ever seen it.\n\n"
    "Too calm, Eleanor whispered.\n\n"
    "At eleven o'clock she went up to the deck. The wind was sharp and "
    "cold. Few passengers were outside — most were still at breakfast. "
    "Far away on the water, she saw something white. Then another white "
    "shape. Then another. They were pale blue and grey, moving slowly, "
    "like sleeping giants.\n\n"
    "A young officer came to her.\n\n"
    "Excuse me, madame. Are you all right?\n\n"
    "What are those white things in the water?\n\n"
    "Small icebergs, madame. Our lookouts have been seeing them all "
    "morning. Nineteen of them.\n\n"
    "Nineteen, Eleanor said quietly. Her hands were cold inside her fur coat.\n\n"
    "Do not worry, the officer smiled. Lloyd's of London says the chance of "
    "disaster is one in a million. The Titanic is the safest ship ever built, "
    "madame. Really — do not worry.\n\n"
    "But Eleanor could not smile back. She felt cold all day.\n\n"
    "At dinner she said to her husband:\n\n"
    "Henry, I think we should turn back.\n\n"
    "Henry laughed. My silly wife. Everything is fine. The sea is like glass. "
    "The orchestra is playing. The captain is the best in the world. On "
    "Wednesday we will be in New York.\n\n"
    "Eleanor said nothing. She just looked at the dark window. The wine in "
    "her glass trembled. Only she noticed it."
)

STORY_P2 = (
    "Part two. The sound in the night.\n\n"
    "She was already in bed when it happened.\n\n"
    "A deep, scraping, ominous sound. The silver mirror on the wall shook. "
    "Her hairbrush fell to the floor. A glass of water spilled on the small "
    "table. Then — silence. The engines had stopped.\n\n"
    "Henry sat up. What was that?\n\n"
    "A knock at the door. Agnès, in her nightdress, white as paper. Her "
    "hands were shaking.\n\n"
    "Madame — the officers say we must come to the top deck. They say it is "
    "a drill. But also — put on your warmest coats.\n\n"
    "A drill. At midnight.\n\n"
    "Eleanor stood up. She was not surprised. She had been waiting for this "
    "since morning.\n\n"
    "Agnès, bring me the silver dress. Not the warm one. The silver one. "
    "I want to see the ice.\n\n"
    "Henry got dressed quickly, not saying a word.\n\n"
    "On the top deck, the stars were huge and cold. The air did not move. "
    "It was so quiet that Eleanor could hear her own heart. Next to the "
    "ship, moving slowly past, was a wall of ice — higher than the Titanic "
    "itself. White and blue in the starlight. Silent.\n\n"
    "My God, Henry whispered. He had never said that in his life."
)

STORY_P3 = (
    "Part three. One seat.\n\n"
    "Women and children to the lifeboats, shouted the officer. The sound "
    "of his whistle was loud and sharp in the cold air.\n\n"
    "At the last lifeboat, Eleanor saw a young mother. The mother had no "
    "coat. She was holding a small baby. The baby's eyes were huge and dark. "
    "The mother's thin shawl was wet from the sea.\n\n"
    "Madame Durand! There is one seat left! the officer called.\n\n"
    "Eleanor took off her fur coat and put it around the mother and the baby.\n\n"
    "Take her, she said. Take her, not me.\n\n"
    "Madame, I must insist —\n\n"
    "Take her.\n\n"
    "The young mother could not speak. But her eyes said everything. They "
    "were full of tears and silent words — thank you, thank you, thank you.\n\n"
    "The officer helped the mother into the boat. The ropes were cut. The "
    "lifeboat dropped slowly toward the black water.\n\n"
    "Six days later, a newspaper in Brooklyn printed her letter:\n\n"
    "A rich lady gave me her seat. She was all in silver. She said she had "
    "been feeling strange since morning. She saved my son. I named him Henry "
    "— because I heard her call to a man with that name as our boat went down. "
    "I do not know her name. But I will teach my son her story. Always."
)

VOCAB = [
    ("liner",      "ocean liner"),
    ("iceberg",    "a huge iceberg"),
    ("vessel",     "a large vessel"),
    ("strike",     "to strike an iceberg"),
    ("struck",     "the ship struck ice"),
    ("sink",       "ships can sink"),
    ("sank",       "the Titanic sank"),
    ("depths",     "the icy depths"),
    ("casualties", "many casualties"),
    ("disaster",   "a marine disaster"),
    ("luxurious",  "the most luxurious liner"),
    ("lookout",    "the lookout on the bridge"),
    ("ominous",    "an ominous shape"),
    ("ahead",      "dead ahead"),
    ("insure",     "to insure a ship"),
    ("probability","the probability of such an event"),
    ("recover",    "to recover artifacts"),
    ("wreck",      "the sunken wreck"),
    ("submersible","a deep-sea submersible"),
    ("artifact",   "a priceless artifact"),
    ("peacetime",  "in peacetime"),
    ("bridge",     "the captain is on the bridge"),
]

PRON_WORDS = [
    "Ti-TA-nic", "lu-XU-ri-ous", "A-TLAN-tic", "CA-sual-ties",
    "PRO-ba-bi-li-ty", "dis-AS-ter", "ICE-berg", "LOOK-out",
    "O-mi-nous", "VES-sel", "in-SURED", "dis-ap-PEARED",
    "LUX-u-ry", "ma-RINE", "PEACE-time", "re-COV-ered",
    "re-SEARCH-ers", "sub-MER-si-ble", "sur-VI-vors", "ca-TAS-tro-phe",
]

PRON_PAIRS = [
    "ice, miss", "nine, nick", "title, ticket", "shine, shin", "hide, hid", "rise, risk",
    "three, free", "thin, fin", "thought, taught", "North, nor", "depth, debt", "month, mum",
    "the, this, that, those, there, bathe",
    "sank, sunk", "bag, bug", "man, mum", "cat, cut", "ran, run", "had, hud",
    "ship, chip", "shop, chop", "wash, watch", "sure, treasure", "ocean, motion", "luxurious",
]

PRON_PHRASES = [
    "sank in less than",
    "struck a huge iceberg",
    "the icy depths of the ocean",
    "At eleven-forty p.m.",
    "had insured the Titanic",
    "one in a million",
    "the probability of such an event",
    "Ice! Dead ahead!",
    "in the history of peacetime",
    "strike an iceberg",
]

SPEAK_STARTERS = [
    "In nineteen twelve, the Titanic",
    "Right now, I am",
    "Ice! I see ice!",
    "Lower the lifeboats!",
    "Breaking news — the Titanic has struck an iceberg.",
    "Our team has recovered",
    "I would like to save",
    "Yes, I have seen the movie. In one scene",
    "People have been reading about it because",
    "I think we should raise the wreck because",
    "I disagree because",
    "Today's ships are",
    "Have you ever seen the ocean?",
    "The word luxurious means",
    "Today I have learned",
]

DICT_SENTENCES = [
    "On 15 April 1912, the Titanic disappeared into the icy depths.",
    "After striking a huge iceberg, the vessel sank in less than three hours.",
    "Some 1,500 people died in the disaster.",
    "The lookout saw an ominous shape ahead and shouted a warning.",
    "Lloyd's of London had insured the Titanic.",
]

DIALOGUE_LINES = [
    ("Ice! Dead ahead!",           LOOKOUT),
    ("Hard a-starboard!",          NARRATOR),
    ("What have we struck?",       NARRATOR),
    ("An iceberg, sir.",           NARRATOR),
    ("How long have we got?",      NARRATOR),
    ("Less than three hours, sir.", NARRATOR),
    ("Launch the lifeboats. Now.", NARRATOR),
]


def slugify(s, cap=30):
    s = re.sub(r"[^a-zA-Z0-9]+", "-", s).strip("-").lower()
    return s[:cap] or "x"


async def tts(text, out_path, voice=NARRATOR, rate=RATE):
    if out_path.exists() and out_path.stat().st_size > 0:
        return "skip"
    for attempt in range(1, 5):
        try:
            com = edge_tts.Communicate(text, voice=voice, rate=rate)
            await com.save(str(out_path))
            if out_path.exists() and out_path.stat().st_size > 0:
                return "ok"
        except Exception as e:
            print(f"  attempt {attempt} fail: {e}")
            if out_path.exists():
                out_path.unlink()
            await asyncio.sleep(5)
    return "fail"


async def main():
    tasks = []
    # 1. Story — historical note + 2 parts
    tasks.append(("story-hist.mp3", STORY_HIST, NARRATOR))
    tasks.append(("story-part1.mp3", STORY_P1, NARRATOR))
    tasks.append(("story-part2.mp3", STORY_P2, NARRATOR))
    tasks.append(("story-part3.mp3", STORY_P3, NARRATOR))

    # 2. Vocab 22 words
    for i, (w, phrase) in enumerate(VOCAB, 1):
        tasks.append((f"vocab-{i:02d}-{slugify(w)}.mp3", f"{w}. {phrase}.", TEACHER))

    # 3. Pronunciation — word stress
    for i, w in enumerate(PRON_WORDS, 1):
        clean = w.replace("-", "")
        tasks.append((f"pron-ws-{i:02d}-{slugify(clean)}.mp3", clean, TEACHER))

    # 4. Pron pairs (minimal)
    for i, p in enumerate(PRON_PAIRS, 1):
        tasks.append((f"pron-pair-{i:02d}.mp3", p, TEACHER))

    # 5. Connected speech phrases
    for i, ph in enumerate(PRON_PHRASES, 1):
        tasks.append((f"pron-phrase-{i:02d}.mp3", ph, NARRATOR))

    # 6. Speaking starters
    for i, s in enumerate(SPEAK_STARTERS, 1):
        tasks.append((f"speak-start-{i:02d}.mp3", s, TEACHER))

    # 7. Dictation sentences
    for i, s in enumerate(DICT_SENTENCES, 1):
        tasks.append((f"dict-{i:02d}.mp3", s, NARRATOR))

    # 8. Dialogue lines
    for i, (line, v) in enumerate(DIALOGUE_LINES, 1):
        tasks.append((f"dialog-{i:02d}.mp3", line, v))

    # 9. Numbers drill
    NUMS = [
        ("1912",     "nineteen twelve"),
        ("15 April 1912", "the fifteenth of April, nineteen twelve"),
        ("1,500",    "fifteen hundred"),
        ("46,500 tons", "forty-six thousand five hundred tons"),
        ("11:40 pm", "eleven forty p.m."),
        ("1 in a million", "one in a million"),
        ("2:20 am",  "twenty past two in the morning"),
        ("2,224",    "two thousand two hundred and twenty-four"),
    ]
    for i, (_, spoken) in enumerate(NUMS, 1):
        tasks.append((f"num-{i:02d}.mp3", spoken, TEACHER))

    print(f"Total clips to generate: {len(tasks)}")
    ok = skip = fail = 0
    for fname, text, voice in tasks:
        out = OUT / fname
        res = await tts(text, out, voice=voice)
        if res == "ok":     ok += 1;    print(f"  ok   {fname}")
        elif res == "skip": skip += 1
        else:               fail += 1;  print(f"  FAIL {fname}")
    print(f"\nDone. ok={ok} skip={skip} fail={fail}")


if __name__ == "__main__":
    asyncio.run(main())
