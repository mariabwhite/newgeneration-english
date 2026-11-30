"""Generate all audio for denis-big-recap-saturday via edge-tts.
Retry on 403, skip existing, slug cap 30.
"""
import asyncio, re
from pathlib import Path
import edge_tts

OUT = Path(__file__).parent.parent / "assets" / "audio"
OUT.mkdir(parents=True, exist_ok=True)

NARRATOR = "en-US-GuyNeural"
TEACHER  = "en-US-AriaNeural"
TOURIST  = "en-GB-RyanNeural"
RATE     = "-10%"  # slower for A1

STORY_P1 = (
    "Part one. Morning at home.\n\n"
    "It is Saturday. Denis is in his bedroom. He opens his window. "
    "The weather is sunny and cold.\n\n"
    "A perfect day for the city! Denis thinks.\n\n"
    "He opens his wardrobe. He has many clothes. He takes a blue sweater, "
    "black jeans, and a warm jacket. He puts his shoes on near the door.\n\n"
    "In the kitchen, his coffee is on the table. A croissant is on a plate. "
    "Butter is in a small white bowl. He eats his breakfast quickly.\n\n"
    "Today I am going to buy food. I will buy bread, apples, and milk.\n\n"
    "He takes his bag, closes the door, and goes out."
)

STORY_P2 = (
    "Part two. In the city.\n\n"
    "Denis lives near the city centre. He walks to the supermarket. "
    "On the street he sees a tourist.\n\n"
    "Excuse me, where is the bookshop?\n\n"
    "Go straight. Turn right at the café. The bookshop is next to the park.\n\n"
    "Thank you very much!\n\n"
    "Denis smiles and walks on. He arrives at the supermarket. He takes a basket.\n\n"
    "I need bread, apples, milk, and cheese.\n\n"
    "He puts a loaf of bread in the basket. He puts six apples in a bag. "
    "He puts a bottle of milk and a small piece of cheese on top.\n\n"
    "At the till, a woman smiles at him.\n\n"
    "How many apples?\n\n"
    "Six, please.\n\n"
    "How much is it?\n\n"
    "That is eleven euros, please.\n\n"
    "Denis pays and leaves the shop."
)

STORY_P3 = (
    "Part three. Evening café.\n\n"
    "At six o'clock, Denis is at his favourite café. It is warm and quiet. "
    "There is a window seat. There is a piano in the corner.\n\n"
    "Can I have a cappuccino, please? And a slice of chocolate cake.\n\n"
    "To stay or to go?\n\n"
    "To stay, please.\n\n"
    "Denis sits at the window. He looks at the street. People are walking "
    "home. The sun is going down.\n\n"
    "Tomorrow I am going to meet my friend Alex. We will go to the cinema. "
    "I will not buy popcorn. Popcorn is too expensive!\n\n"
    "Denis smiles. His Saturday is perfect."
)

VOCAB = [
    ("sweater",    "a blue sweater"),
    ("jeans",      "black jeans"),
    ("jacket",     "a warm jacket"),
    ("shoes",      "my shoes"),
    ("wardrobe",   "open the wardrobe"),
    ("bedroom",    "in my bedroom"),
    ("kitchen",    "in the kitchen"),
    ("window",     "near the window"),
    ("weather",    "the weather is sunny"),
    ("sunny",      "a sunny day"),
    ("cold",       "it is cold"),
    ("breakfast",  "I eat breakfast"),
    ("croissant",  "a croissant"),
    ("butter",     "the butter"),
    ("bowl",       "a small bowl"),
    ("supermarket","go to the supermarket"),
    ("basket",     "take a basket"),
    ("bread",      "a loaf of bread"),
    ("apples",     "six apples"),
    ("milk",       "a bottle of milk"),
    ("cheese",     "a piece of cheese"),
    ("till",       "at the till"),
    ("tourist",    "a tourist"),
    ("bookshop",   "the bookshop"),
    ("park",       "next to the park"),
    ("café",       "at the café"),
    ("cappuccino", "a cappuccino"),
    ("cake",       "chocolate cake"),
    ("piano",      "a piano in the corner"),
    ("corner",     "in the corner"),
    ("cinema",     "go to the cinema"),
    ("popcorn",    "no popcorn"),
    ("expensive",  "too expensive"),
    ("straight",   "go straight"),
    ("right",      "turn right"),
    ("left",       "turn left"),
    ("next to",    "next to the park"),
    ("near",       "near the door"),
    ("friend",     "my friend Alex"),
    ("favourite",  "my favourite café"),
]

ROLEPLAY_SHOP_SELLER = [
    "Hello! What would you like?",
    "How many apples?",
    "Anything else?",
    "Would you like a bag?",
    "That is eleven euros, please.",
    "Thank you. Have a nice day!",
]

ROLEPLAY_DIR_TOURIST = [
    "Excuse me, where is the bookshop?",
    "Go straight — did you say?",
    "Thank you very much!",
]

SPEAK_STARTERS = [
    "My typical Saturday starts with",
    "In my city there is",
    "In my city there are",
    "Next weekend I am going to",
    "I will",
    "If I could buy anything in the shop, I would buy",
    "My favourite café is",
    "My house has",
    "When the weather is cold, I",
    "When the weather is hot, I",
    "I usually eat breakfast at",
    "To get to the supermarket, you",
    "The best shop in my city is",
    "On Sunday I always",
    "Yesterday I bought",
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
    tasks.append(("story-part1.mp3", STORY_P1, NARRATOR))
    tasks.append(("story-part2.mp3", STORY_P2, NARRATOR))
    tasks.append(("story-part3.mp3", STORY_P3, NARRATOR))

    for i, (w, phrase) in enumerate(VOCAB, 1):
        tasks.append((f"vocab-{i:02d}-{slugify(w)}.mp3", f"{w}. {phrase}.", TEACHER))

    for i, line in enumerate(ROLEPLAY_SHOP_SELLER, 1):
        tasks.append((f"shop-seller-{i:02d}.mp3", line, TEACHER))

    for i, line in enumerate(ROLEPLAY_DIR_TOURIST, 1):
        tasks.append((f"dir-tourist-{i:02d}.mp3", line, TOURIST))

    for i, s in enumerate(SPEAK_STARTERS, 1):
        tasks.append((f"speak-start-{i:02d}.mp3", s, TEACHER))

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
