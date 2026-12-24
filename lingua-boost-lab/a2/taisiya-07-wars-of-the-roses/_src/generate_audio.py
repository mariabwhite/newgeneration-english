"""Generate edge-tts audio for Taisiya L7 · Knights & Wars of the Roses."""
import asyncio, os, sys
sys.stdout.reconfigure(encoding='utf-8')
import edge_tts

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'audio')
os.makedirs(OUT, exist_ok=True)

VOICE_F = 'en-GB-LibbyNeural'   # female narrator
VOICE_M = 'en-GB-RyanNeural'    # male voice for variety (podcast, herald)

# --- 8 target vocab words (slow + crisp) ---
VOCAB = [
    ('vocab-01-knight',  'knight. knight. A brave knight fought at Bosworth.',               VOICE_F),
    ('vocab-02-armour',  'armour. armour. His heavy armour weighed 25 kilograms.',           VOICE_F),
    ('vocab-03-helmet',  'helmet. helmet. An iron helmet protected the face.',               VOICE_F),
    ('vocab-04-shield',  'shield. shield. A rose was painted on the shield.',                VOICE_F),
    ('vocab-05-sword',   'sword. sword. He drew his sword and charged.',                     VOICE_F),
    ('vocab-06-dagger',  'dagger. dagger. A sharp dagger hung from his belt.',               VOICE_F),
    ('vocab-07-lance',   'lance. lance. A long lance was used in jousting.',                 VOICE_F),
    ('vocab-08-battle',  'battle. battle. The battle was fought at Bosworth.',               VOICE_F),
]

# --- 5 place names ---
PLACES = [
    ('pron-pl-01-england',   'England. England. The kingdom of England.',          VOICE_F),
    ('pron-pl-02-lancaster', 'Lancaster. Lancaster. The House of Lancaster — the red rose.',  VOICE_F),
    ('pron-pl-03-york',      'York. York. The House of York — the white rose.',    VOICE_F),
    ('pron-pl-04-bosworth',  'Bosworth Field. Bosworth Field. The last battle in 1485.', VOICE_F),
    ('pron-pl-05-jerusalem', 'Jerusalem. Jerusalem. The goal of the Crusades.',    VOICE_F),
]

# --- Pronunciation sub-drills ---
PRON = [
    # 3B · silent letters & long /ɑː/
    ('pron-sounds',
     "Silent k. knight — night. knight. knee — nee. know — no. "
     "Silent w. sword — sord. sword. answer — ansa. two — too. "
     "Long ah sound. armour. lance. father. fast. armour.",
     VOICE_F),
    # 3C · connected speech
    ('pron-cs',
     "Say each phrase as one piece. "
     "knight-in-armour. knight in armour. "
     "sword-and-shield. sword and shield. "
     "helmet-of-iron. helmet of iron.",
     VOICE_F),
    # 3D · weak forms
    ('pron-wf',
     "Listen to how the little words shrink. "
     "The knight wuz dubbed. The knight was dubbed. "
     "The weapons wer forged. The weapons were forged. "
     "Killed by a lance. A shield uhv wood. A shield of wood.",
     VOICE_F),
    # 3E · intonation
    ('pron-int',
     "Yes-no question, voice goes up. Was Richard the last Yorkist king? "
     "Wh-question, voice goes down. Why did knights wear heavy armour? "
     "Statement, voice goes down. Henry Tudor was crowned at Bosworth in 1485.",
     VOICE_F),
    # 3F · 8 collocations (gap-fill)
    ('fill-gap',
     "Listen to the eight collocations. Each one has two words. "
     "One. A brave knight. "
     "Two. Heavy armour. "
     "Three. An iron helmet. "
     "Four. A wooden shield. "
     "Five. Draw a sword. "
     "Six. A sharp dagger. "
     "Seven. A long lance. "
     "Eight. A bloody battle.",
     VOICE_F),
]

# --- 7A · four reasons for the Crusades (reading audio) ---
THEORIES = ('theories-reading',
    "Text one. In 1095, Pope Urban the Second stood in front of a huge crowd in France and told every Christian knight: "
    "your soul will be clean and all your sins will be forgiven if you take a cross and go to free Jerusalem. "
    "The Church promised the knights not just a good life, but a place in heaven. "
    "For a man who had hurt people with his sword all his life, this was the biggest reward of all. "
    "Text two. Most knights had older brothers who inherited the family castle. "
    "The younger sons had a name, a horse and a sword, but no land of their own. "
    "The Crusades promised something their fathers could not give them — new land in the East, warm cities, and the chance to come home rich. "
    "Many knights sold their last farm to pay for the journey, hoping to buy a bigger one in the Holy Land. "
    "Text three. A knight lived for the stories told about him in the hall after dinner. "
    "Fighting at home against another English lord gave you money, but fighting in Jerusalem gave you a name people would remember for a hundred years. "
    "The songs of the troubadours and the romances of King Arthur were full of crusaders. Every young knight with a lance in his hand wanted a chapter of his own. "
    "Text four. For three hundred years, Christian pilgrims had travelled east and come home with stories of attacks on the road to Jerusalem. "
    "By 1095, many Christian cities in the East had been lost. "
    "The First Crusade was not only a religious war; for the knights, it was a very long and very loud answer — an act of revenge after centuries of fear and insult. "
    "They wanted to take back the Holy Land and show that the East was not stronger than the West.",
    VOICE_M)

# --- 8 · Podcast about the Tudor Rose ---
PODCAST = ('podcast-roses',
    "Hello and welcome to the Tudor Rose Today. "
    "Did you know that nobody in 1485 actually called the war 'the Wars of the Roses'? "
    "That name came much later — around the year 1829, from the Scottish writer Sir Walter Scott. "
    "People at the time just called it 'the civil war' or 'the trouble'. "
    "So what are the roses then? The Tudor rose is a beautiful double flower — red petals on the outside, white petals on the inside. "
    "You can see it everywhere in modern England if you know where to look. "
    "Open your passport — there's a small Tudor rose next to the lion and the unicorn. "
    "Look at a British pound coin — there's often a rose on one of the sides. "
    "Walk through Westminster Palace in London — the ceilings are full of carved Tudor roses, in wood and in gold. "
    "Turn on a rugby match: the English national rugby team has a red rose on the chest of every player. "
    "So the rose isn't just history — it is still the national flower of England. "
    "And here's the most important part: for us today, the Tudor rose is not a symbol of war. "
    "It's a symbol of peace between two royal families who used to hate each other. "
    "A reminder that even the longest war can end in a marriage, and even a bloody battlefield can grow flowers again.",
    VOICE_F)

# --- Homework 1.2 · 4 teens describing 4 places ---
HOMEWORK = ('homework-places',
    "Four teenagers will describe four famous medieval places. Listen twice. Nobody will name their place — you will have to guess. "
    "Mike. My favourite place in London is on the river Thames. It's a castle, but also a prison. "
    "In the Middle Ages, very important prisoners were kept there — kings, queens, and even animals in a royal zoo! "
    "Today, millions of people come every year to see the Crown Jewels, which are kept behind thick glass. "
    "The ravens still live there, and the Yeomen Warders — people in red and gold uniforms — give the best tours. "
    "Juliana. My place is the largest castle in the world where someone actually lives. "
    "It was built almost a thousand years ago by a very famous French-Norman king who became king of England. "
    "The royal family still spends every weekend there. In the Round Tower you can see the royal flag flying when the king is at home. "
    "Leo. My place is a huge Gothic church in the middle of London. "
    "Every British king and queen since William the Conqueror has been crowned there. "
    "You can also see the tombs of many famous kings — and of Isaac Newton, and even the grave of the Unknown Warrior. "
    "The bells ring for royal weddings and sad days. "
    "Aiko. My place is in the south of England, in an old Roman city. "
    "Inside, you can see a huge round wooden table on the wall, with the names of King Arthur and his knights painted around it. "
    "Of course, the table is from the 13th century, not from Arthur's time — but the hall itself was built in the 1220s, and it's the only room left from a very old royal castle.",
    VOICE_M)


async def gen(name, text, voice):
    out_path = os.path.join(OUT, name + '.mp3')
    print(f'→ {name}  voice={voice}')
    try:
        comm = edge_tts.Communicate(text, voice, rate='-10%')
        await comm.save(out_path)
        size = os.path.getsize(out_path)
        print(f'  ok · {size // 1024} KB')
    except Exception as e:
        print(f'  FAIL: {e}')


async def main():
    jobs = []
    for name, text, voice in VOCAB + PLACES + PRON:
        jobs.append(gen(name, text, voice))
    jobs.append(gen(*THEORIES))
    jobs.append(gen(*PODCAST))
    jobs.append(gen(*HOMEWORK))
    # run sequentially to avoid rate limits; edge-tts is fast enough
    for j in jobs:
        await j
        await asyncio.sleep(0.3)


if __name__ == '__main__':
    asyncio.run(main())
