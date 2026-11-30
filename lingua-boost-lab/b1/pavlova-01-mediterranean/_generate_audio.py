"""Generate 5 audio files for pavlova-01-mediterranean lesson via edge-tts."""
import asyncio, os, sys, pathlib
import edge_tts

sys.stdout.reconfigure(encoding='utf-8')
HERE = pathlib.Path(__file__).parent
AUDIO = HERE / 'assets' / 'audio'
AUDIO.mkdir(parents=True, exist_ok=True)

SONIA = 'en-GB-SoniaNeural'      # British female
RYAN  = 'en-GB-RyanNeural'       # British male
OLIVIA= 'en-GB-ThomasNeural'     # UK male 2
AVA   = 'en-US-AvaMultilingualNeural'  # US female 2
GUY   = 'en-US-GuyNeural'        # US male 2
EMMA_UK = 'en-GB-LibbyNeural'    # UK female 2

AUDIO_04_SPAIN = """<voice name='{SONIA}'>
<prosody rate='-6%'>
Five things you did not know about Spain.
One. Life in Spain runs on a different clock. Dinner at ten, siesta from two to five, children in the plaza past midnight — especially in the warm south.
Two. Flamenco was born in the Roma community of Andalusia about two hundred and fifty years ago. UNESCO listed it as world heritage in twenty-ten.
Three. Spain is just fourteen kilometres from Africa. Seven centuries of Arab rule shaped the language, the food and the architecture of the south.
Four. Tapas — small shared plates — turn dinner into a social walk from bar to bar.
Five. Spain has fifty UNESCO World Heritage Sites, more than most other European countries.
</prosody>
</voice>"""

AUDIO_05_BARCELONA = """In eighteen eighty-two, a young Catalan architect called Antoni Gaudí took over a half-built church in the growing city of Barcelona. He kept the project for the next forty-three years. His design was unlike anything Europe had ever seen — stone columns that imitated forest trees, towers covered in coloured fruit, windows that bent light into rainbows on the marble floor.
Gaudí refused to draw final plans. He said the building would be finished, quote, when God wants. When a tram knocked him down in nineteen twenty-six at the age of seventy-three, less than a quarter of the church was complete. His followers continued the work. The current date for completion is twenty twenty-six — one hundred years after the master's death.
Today, Barcelona is a city where Roman walls, Gothic cathedrals, Picasso's early studios, and Gaudí's wild architecture sit next to the beach. In the morning tourists climb to Park Güell for the mosaic dragon; in the afternoon they swim at Barceloneta; in the evening they walk La Rambla, listening to street guitarists until midnight."""

AUDIO_09_GREECE = """Five things you did not know about Greece.
Greece is older than history books — and still very much alive. Here are five facts that often surprise first-time travellers.
One. Democracy was invented here. In the fifth century B C, in the small city of Athens, citizens began to vote directly on their own laws in a public assembly on the Pnyx hill. The word democracy comes from Greek — demos, the people, and kratos, power. About thirty thousand men took part. Women, slaves and foreigners did not.
Two. Greece has nearly six thousand islands. Only around two hundred and thirty are inhabited. The biggest is Crete, home to the four-thousand-year-old Minoan palace of Knossos. In the summer, dozens of ferries leave Athens's Piraeus port every single morning for the Cycladic and Dodecanese islands.
Three. The Olympic Games were born in Olympia in seven seventy-six B C. They were held every four years in honour of Zeus and continued for almost twelve centuries. The modern Games were revived by Pierre de Coubertin in Athens in eighteen ninety-six.
Four. The Greek alphabet is two thousand eight hundred years old. It gave the world the word alphabet itself, from alpha and beta, and most of the letters of the Latin and Cyrillic scripts. When you write capital A, you are writing a Greek letter.
Five. Santorini sits on a volcano. The island is the half-sunk rim of an ancient volcanic crater — the caldera — that exploded around sixteen hundred B C in one of the largest eruptions in human history. The whitewashed houses on the cliff and the deep blue sea below are all part of that crater."""

# 6 speakers with alternating voices
SPEAKERS = [
    ('Speaker A', SONIA, "I came to Santorini only for the pictures. The whitewashed houses against the azure sea at sunset — every photographer dreams of this. My camera has not stopped working since Monday."),
    ('Speaker B', RYAN,  "I study classics at university, and standing in front of the Parthenon was a dream since I was twelve. These stones have been here for two and a half thousand years. Nothing else gives me that feeling."),
    ('Speaker C', AVA,   "My children are seven and ten, and I was worried about taking them to a big city. But in Barcelona every restaurant welcomes families — kids run around, waiters bring them olives, nobody complains. That is why we keep coming back."),
    ('Speaker D', GUY,   "We came to Seville because of flamenco. Every evening we find a different show. The guitar, the singing, the stamping of the heels — it is more than a dance, it is a feeling."),
    ('Speaker E', EMMA_UK, "I write about Mediterranean food for a travel blog. The best discoveries are never in big cities — they are in tiny mountain villages in Crete, where a grandmother still presses her own olive oil."),
    ('Speaker F', OLIVIA, "I retired at sixty-two and moved from Manchester to Spain. The winter here is plus eighteen and sunny. Back home it was grey from November to March. For me, this is the simple reason."),
]

DIALOGUE_SEVILLE = [
    (EMMA_UK, "Hola! Are you Diego? I booked the walking tour of old Seville."),
    (RYAN, "Hola, Emma. Welcome to Seville. Is this your first time in Andalusia?"),
    (EMMA_UK, "Yes, first time. I have only seen Spain in films and on cooking shows."),
    (RYAN, "Perfect. We will walk through three neighbourhoods this afternoon — the Jewish quarter, the Cathedral, and the river."),
    (EMMA_UK, "Could you tell me what makes Seville different from Barcelona?"),
    (RYAN, "Barcelona is Catalan, modern, by the sea, and a little proud. Seville is Andalusian, older, slower, hotter — and crazy about flamenco. Both are Spain, but they are two different Spains."),
    (EMMA_UK, "I have read about the flamenco tablaos. Would you rather watch flamenco in a big theatre or in a tiny tablao bar?"),
    (RYAN, "Always the small tablao. Thirty people, one guitar, one singer, one dancer, two metres from your face. In a big theatre you only see the show; in a tablao you feel it."),
    (EMMA_UK, "What about dinner — should I eat at seven like at home?"),
    (RYAN, "Please do not. At seven the restaurants are empty. Spaniards eat at ten. Try a few tapas at eight, then dinner at ten, and your night is just starting. That is how we live here."),
]


async def tts(text: str, voice: str, out: pathlib.Path, rate='-4%'):
    out.parent.mkdir(parents=True, exist_ok=True)
    if out.exists() and out.stat().st_size > 2000:
        print(f'[skip] {out.name} ({out.stat().st_size} bytes)')
        return
    com = edge_tts.Communicate(text, voice, rate=rate)
    await com.save(str(out))
    print(f'[ok]   {out.name} ({out.stat().st_size} bytes)')


async def tts_concat(segments, out: pathlib.Path, pause_ms=600):
    """Each segment = (voice, text). Generate each as temp mp3 then ffmpeg-concat."""
    import subprocess
    if out.exists() and out.stat().st_size > 2000:
        print(f'[skip] {out.name}')
        return
    tmp_dir = out.parent / '_tmp'
    tmp_dir.mkdir(parents=True, exist_ok=True)
    files = []
    silence = tmp_dir / 'silence.mp3'
    if not silence.exists():
        subprocess.run(['ffmpeg', '-f', 'lavfi', '-i', f'anullsrc=r=24000:cl=mono', '-t', str(pause_ms/1000), '-q:a', '9', '-acodec', 'libmp3lame', str(silence), '-y'], check=True, capture_output=True)
    for i, (voice, text) in enumerate(segments):
        f = tmp_dir / f'seg_{i:02d}.mp3'
        com = edge_tts.Communicate(text, voice, rate='-4%')
        await com.save(str(f))
        files.append(f)
        if i < len(segments) - 1:
            files.append(silence)
    # concat via ffmpeg demuxer
    lst = tmp_dir / 'list.txt'
    lst.write_text('\n'.join(f"file '{p.as_posix()}'" for p in files), encoding='utf-8')
    subprocess.run(['ffmpeg', '-y', '-f', 'concat', '-safe', '0', '-i', str(lst), '-c', 'copy', str(out)], check=True, capture_output=True)
    print(f'[ok]   {out.name} ({out.stat().st_size} bytes, {len(segments)} segments)')


async def main():
    await tts(AUDIO_04_SPAIN.replace("<voice name='{SONIA}'>", '').replace("<prosody rate='-6%'>", '').replace('</prosody>', '').replace('</voice>', '').strip(),
              SONIA, AUDIO / 'audio-04-five-things-spain.mp3')
    await tts(AUDIO_05_BARCELONA, RYAN, AUDIO / 'audio-05-barcelona-bridge.mp3')
    await tts(AUDIO_09_GREECE, SONIA, AUDIO / 'audio-09-five-things-greece.mp3')

    # Speakers concat
    speaker_segs = [(v, f"{name}. {text}") for (name, v, text) in SPEAKERS]
    await tts_concat(speaker_segs, AUDIO / 'audio-07-mediterranean-speakers.mp3', pause_ms=900)

    # Dialogue concat
    await tts_concat(DIALOGUE_SEVILLE, AUDIO / 'audio-10-dialogue-seville.mp3', pause_ms=500)


if __name__ == '__main__':
    asyncio.run(main())
    print('\nAll done.')
