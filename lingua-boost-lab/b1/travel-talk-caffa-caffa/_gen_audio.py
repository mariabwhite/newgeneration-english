"""Generate all MP3s for Caffa Caffa diagnostic (A1-A2 + B1-B2 in one file).
Windows-safe. Run: python _gen_audio.py
"""
import sys, asyncio, pathlib
sys.stdout.reconfigure(encoding='utf-8')

import edge_tts

VOICE_F = "en-GB-LibbyNeural"    # customer / narrator / interview voice
VOICE_M = "en-GB-RyanNeural"     # barista (male) / male guest

# audio_id -> (text, voice_key)
PHRASES = {
    # ===========================================================
    # CAFÉ JOURNEY · 10 flashcards (front=word, back=question)
    # ===========================================================
    # front
    "jr-01": ("To walk in.", "f"),
    "jr-02": ("The barista.", "f"),
    "jr-03": ("The menu.", "f"),
    "jr-04": ("Small, medium, large.", "f"),
    "jr-05": ("Pastries.", "f"),
    "jr-06": ("To order.", "f"),
    "jr-07": ("Milk and extras.", "f"),
    "jr-08": ("To pay.", "f"),
    "jr-09": ("To pick up. To take away.", "f"),
    "jr-10": ("A window table.", "f"),
    # back · questions
    "jr-01-q": ("When you walk into a new café, what do you notice first?", "f"),
    "jr-02-q": ("Describe a barista you remember. What were they like?", "f"),
    "jr-03-q": ("What's always on the menu you go for — and what do you never order?", "f"),
    "jr-04-q": ("What size do you usually pick — and why?", "f"),
    "jr-05-q": ("Do you eat something with your coffee, or just drink it?", "f"),
    "jr-06-q": ("Order your usual right now — in one full sentence.", "f"),
    "jr-07-q": ("Regular milk, oat milk or no milk — what's your pick?", "f"),
    "jr-08-q": ("Card, cash or contactless — how do you pay most of the time?", "f"),
    "jr-09-q": ("For here or to go — which do you usually choose?", "f"),
    "jr-10-q": ("Window seat, quiet corner or the bar — where do you sit?", "f"),

    # ===========================================================
    # ROLE SWAP A · student is the barista
    # ===========================================================
    "rs-01": ("What can I get you?", "f"),
    "rs-02": ("Americano, cappuccino or latte?", "f"),
    "rs-03": ("What size — small, medium or large?", "f"),
    "rs-04": ("Would you like a croissant with that?", "f"),
    "rs-05": ("That'll be three-twenty. Card or cash?", "f"),

    # ===========================================================
    # ROLE SWAP B · student is the specialty barista
    # ===========================================================
    "rsb-01": ("I'd try one of two things today: our Ethiopian — floral and bright — or our Colombian, which is heavier, more like milk chocolate.", "f"),
    "rsb-02": ("Honestly, if you always drink dark roasts, give the Kenyan a go. It's lighter, but it has real character — blackcurrant, winey.", "f"),
    "rsb-03": ("Cold brew is steeped in cold water for about twelve hours, so it's smoother and lower in acidity. Iced coffee is just hot coffee over ice.", "f"),
    "rsb-04": ("That's probably under-extracted — the water moved through too fast. Let me pull you a fresh one.", "f"),
    "rsb-05": ("I'd go for the Colombian. It has enough body and chocolate notes to stand up to milk — great in a flat white.", "f"),

    # ===========================================================
    # A1-A2
    # ===========================================================

    # 1 · WARM-UP
    "a-wu-01": ("Do you drink coffee or tea in the morning?", "f"),
    "a-wu-02": ("What's your favourite drink at a café?", "f"),
    "a-wu-03": ("How often do you go to a café?", "f"),
    "a-wu-04": ("What do you do in your free time?", "f"),
    "a-wu-05": ("Do you prefer staying at home or going out?", "f"),
    "a-wu-06": ("Do you play any sports?", "f"),
    "a-wu-07": ("Where are you from, and where do you live now?", "f"),
    "a-wu-08": ("Do you like travelling?", "f"),
    "a-wu-09": ("What was the last city you visited?", "f"),

    # 2 · COFFEE · word (front)
    "a-dr-espresso":   ("Espresso.", "f"),
    "a-dr-americano":  ("Americano.", "f"),
    "a-dr-cappuccino": ("Cappuccino.", "f"),
    "a-dr-latte":      ("Latte.", "f"),
    "a-dr-flat":       ("Flat white.", "f"),
    "a-dr-oat":        ("Oat milk.", "f"),
    "a-dr-tea":        ("Tea.", "f"),
    "a-dr-croissant":  ("Croissant.", "f"),
    "a-dr-cake":       ("A slice of cake.", "f"),
    "a-dr-iced":       ("Iced coffee.", "f"),

    # 2 · COFFEE · question (back)
    "a-dr-espresso-q":   ("Do you ever drink espresso? When?", "f"),
    "a-dr-americano-q":  ("Americano or latte — which do you usually order?", "f"),
    "a-dr-cappuccino-q": ("When was the last time you had a cappuccino?", "f"),
    "a-dr-latte-q":      ("Do you take your latte with sugar or without?", "f"),
    "a-dr-flat-q":       ("Have you ever tried a flat white? Did you like it?", "f"),
    "a-dr-oat-q":        ("Regular milk, oat milk or no milk — your pick?", "f"),
    "a-dr-tea-q":        ("Are you more of a tea person or a coffee person?", "f"),
    "a-dr-croissant-q":  ("What do you usually eat with your coffee?", "f"),
    "a-dr-cake-q":       ("What's your favourite type of cake?", "f"),
    "a-dr-iced-q":       ("Hot coffee or iced coffee — and in which season?", "f"),

    # 3 · HOBBIES · word (front)
    "a-hb-read":     ("Reading.", "f"),
    "a-hb-run":      ("Running.", "f"),
    "a-hb-cook":     ("Cooking.", "f"),
    "a-hb-music":    ("Listening to music.", "f"),
    "a-hb-football": ("Football.", "f"),
    "a-hb-yoga":     ("Yoga.", "f"),
    "a-hb-photo":    ("Photography.", "f"),
    "a-hb-films":    ("Watching films.", "f"),
    "a-hb-games":    ("Playing games.", "f"),
    "a-hb-draw":     ("Drawing and painting.", "f"),

    # 3 · HOBBIES · question (back)
    "a-hb-read-q":     ("What was the last book you really enjoyed?", "f"),
    "a-hb-run-q":      ("Do you go running? If yes, where and when?", "f"),
    "a-hb-cook-q":     ("What's a dish you cook really well?", "f"),
    "a-hb-music-q":    ("What music do you listen to when you work?", "f"),
    "a-hb-football-q": ("Do you play any sports? Which one?", "f"),
    "a-hb-yoga-q":     ("Have you ever done yoga? How often?", "f"),
    "a-hb-photo-q":    ("Do you take photos on your phone a lot?", "f"),
    "a-hb-films-q":    ("What was the last film you watched?", "f"),
    "a-hb-games-q":    ("Do you play any games — board, video or mobile?", "f"),
    "a-hb-draw-q":     ("Did you ever draw as a child? Do you draw now?", "f"),

    # 4 · TRAVEL · word (front)
    "a-tr-airport":   ("Airport.", "f"),
    "a-tr-hotel":     ("Hotel.", "f"),
    "a-tr-passport":  ("Passport.", "f"),
    "a-tr-map":       ("Map.", "f"),
    "a-tr-suitcase":  ("Suitcase.", "f"),
    "a-tr-holiday":   ("Holiday.", "f"),
    "a-tr-city":      ("City.", "f"),
    "a-tr-station":   ("Train station.", "f"),
    "a-tr-backpack":  ("Backpack.", "f"),
    "a-tr-trip":      ("Trip.", "f"),

    # 4 · TRAVEL · question (back)
    "a-tr-airport-q":   ("How do you usually get to the airport?", "f"),
    "a-tr-hotel-q":     ("Do you prefer hotels or apartments when you travel?", "f"),
    "a-tr-passport-q":  ("Where was the last place your passport got stamped?", "f"),
    "a-tr-map-q":       ("Paper map or phone map — which do you use abroad?", "f"),
    "a-tr-suitcase-q":  ("Big suitcase or small backpack — what's your style?", "f"),
    "a-tr-holiday-q":   ("Where did you go on your last holiday?", "f"),
    "a-tr-city-q":      ("What's your favourite city — and why?", "f"),
    "a-tr-station-q":   ("Have you ever travelled by train between two cities?", "f"),
    "a-tr-backpack-q":  ("What do you always put in your backpack for a trip?", "f"),
    "a-tr-trip-q":      ("When was your last trip, and who was it with?", "f"),

    # 5 · ROLEPLAY A · 10 lines
    "a-r-01g": ("Hi — is this seat free?", "m"),
    "a-r-01y": ("Yes, please. Have a seat.", "f"),
    "a-r-02g": ("Thanks. Great place, right? Are you a regular here?", "m"),
    "a-r-02y": ("I come here every Saturday. The flat white is excellent.", "f"),
    "a-r-03g": ("Nice! I'm just visiting — a short trip. Where are you from?", "m"),
    "a-r-03y": ("I'm from Russia. I live in Moscow. And you?", "f"),
    "a-r-04g": ("I'm from Italy — Milan. I'm here for the weekend. What do you do on Saturdays?", "m"),
    "a-r-04y": ("I like reading, and I go running in the park. What about you?", "f"),
    "a-r-05g": ("I take photos — mostly on trips. Could you recommend a place to visit near here?", "m"),
    "a-r-05y": ("Sure. There's a small park by the river. It's beautiful in the morning.", "f"),

    # 6 · MINI-INTERVIEW A · 10
    "a-iv-01": ("What do you do for work?", "f"),
    "a-iv-02": ("How do you usually spend your weekends?", "f"),
    "a-iv-03": ("Where did you go on your last holiday?", "f"),
    "a-iv-04": ("How often do you drink coffee?", "f"),
    "a-iv-05": ("Do you prefer travelling alone or with friends?", "f"),
    "a-iv-06": ("What's one hobby you'd like to try one day?", "f"),
    "a-iv-07": ("Describe your favourite café in a few sentences.", "f"),
    "a-iv-08": ("What city would you love to visit next?", "f"),
    "a-iv-09": ("Does your family share any of your hobbies?", "f"),
    "a-iv-10": ("Why do you want to improve your English?", "f"),

    # ===========================================================
    # B1-B2
    # ===========================================================

    # 1 · WARM-UP B
    "b-wu-01": ("Would you pay more for specialty coffee, or is supermarket coffee enough?", "f"),
    "b-wu-02": ("Has your taste in coffee changed in the last five years?", "f"),
    "b-wu-03": ("What makes a café worth going back to?", "f"),
    "b-wu-04": ("Is a hobby something you do for pleasure or to improve a skill?", "f"),
    "b-wu-05": ("Have you picked up any new hobbies recently?", "f"),
    "b-wu-06": ("Is it better to be great at one thing or okay at many things?", "f"),
    "b-wu-07": ("What kind of traveller are you — planner or improviser?", "f"),
    "b-wu-08": ("What's the most surprising place you've ever been?", "f"),
    "b-wu-09": ("Would you live abroad for a year, if the job were right?", "f"),

    # 2 · COFFEE B · word (front)
    "b-v-origin":     ("Single origin.", "f"),
    "b-v-roast":      ("Roast.", "f"),
    "b-v-acidity":    ("Acidity.", "f"),
    "b-v-body":       ("Body.", "f"),
    "b-v-notes":      ("Tasting notes.", "f"),
    "b-v-crema":      ("Crema.", "f"),
    "b-v-pourover":   ("Pour-over.", "f"),
    "b-v-cold":       ("Cold brew.", "f"),
    "b-v-extraction": ("Extraction.", "f"),
    "b-v-finish":     ("Finish. Aftertaste.", "f"),

    # 2 · COFFEE B · question (back)
    "b-v-origin-q":     ("Would you pay more for a single-origin coffee? Why?", "f"),
    "b-v-roast-q":      ("Do you prefer a light, medium or dark roast — and why?", "f"),
    "b-v-acidity-q":    ("Do you enjoy bright, fruity coffees, or do you avoid acidity?", "f"),
    "b-v-body-q":       ("Heavy, syrupy body or light and clean — your preference?", "f"),
    "b-v-notes-q":      ("Do you actually read the tasting notes on a bag of coffee?", "f"),
    "b-v-crema-q":      ("Does a good crema matter to you, or do you not notice?", "f"),
    "b-v-pourover-q":   ("Have you ever had a pour-over? What was it like?", "f"),
    "b-v-cold-q":       ("Cold brew or iced americano in summer — and why?", "f"),
    "b-v-extraction-q": ("Have you ever had a sour or bitter shot? What happened?", "f"),
    "b-v-finish-q":     ("Describe the finish of your favourite coffee.", "f"),

    # 2 · COFFEE B · collocations
    "b-c-01": ("Bright acidity.", "f"),
    "b-c-02": ("Heavy, syrupy body.", "f"),
    "b-c-03": ("Pull a shot of espresso.", "f"),
    "b-c-04": ("Floral, fruity, nutty notes.", "f"),
    "b-c-05": ("Clean, long finish.", "f"),
    "b-c-06": ("A single-origin from Ethiopia.", "f"),

    # 3 · HOBBIES B · phrase (front)
    "b-hb-reader":   ("An avid reader.", "f"),
    "b-hb-takeup":   ("To take up running.", "f"),
    "b-hb-keepfit":  ("To keep fit.", "f"),
    "b-hb-getinto":  ("To get into cooking.", "f"),
    "b-hb-pickup":   ("To pick up the guitar.", "f"),
    "b-hb-shoot":    ("To shoot on a camera.", "f"),
    "b-hb-casual":   ("A casual player.", "f"),
    "b-hb-drop":     ("To drop a hobby.", "f"),
    "b-hb-unwind":   ("To unwind. To switch off.", "f"),
    "b-hb-flow":     ("To get into the flow.", "f"),

    # 3 · HOBBIES B · question (back)
    "b-hb-reader-q":  ("Would you call yourself an avid reader? Of what?", "f"),
    "b-hb-takeup-q":  ("What's the last hobby you took up — and did you stick with it?", "f"),
    "b-hb-keepfit-q": ("How do you keep fit — or do you?", "f"),
    "b-hb-getinto-q": ("Is there anything you've really got into in the past year?", "f"),
    "b-hb-pickup-q":  ("Is there an instrument you've picked up or wanted to?", "f"),
    "b-hb-shoot-q":   ("Phone or dedicated camera — what do you shoot on?", "f"),
    "b-hb-casual-q":  ("Is there anything you do casually but would never compete in?", "f"),
    "b-hb-drop-q":    ("Have you ever dropped a hobby? Why?", "f"),
    "b-hb-unwind-q":  ("What's the single best way for you to switch off after work?", "f"),
    "b-hb-flow-q":    ("When was the last time you really got into the flow doing something?", "f"),

    # 4 · TRAVEL B · phrase (front)
    "b-tr-off":          ("Off the beaten track.", "f"),
    "b-tr-trap":         ("A tourist trap.", "f"),
    "b-tr-gem":          ("A hidden gem.", "f"),
    "b-tr-layover":      ("Layover.", "f"),
    "b-tr-jet":          ("Jet lag.", "f"),
    "b-tr-pack":         ("To pack light.", "f"),
    "b-tr-local":        ("To go local.", "f"),
    "b-tr-vibe":         ("The vibe of a place.", "f"),
    "b-tr-mishap":       ("A travel mishap.", "f"),
    "b-tr-lifetime":     ("A trip of a lifetime.", "f"),

    # 4 · TRAVEL B · question (back)
    "b-tr-off-q":      ("Where's the most off-the-beaten-track place you've been?", "f"),
    "b-tr-trap-q":     ("What's the worst tourist trap you've fallen into?", "f"),
    "b-tr-gem-q":      ("Tell me about a hidden gem — a place, a café or a bookshop.", "f"),
    "b-tr-layover-q":  ("Have you ever had a long layover? Where, and what did you do?", "f"),
    "b-tr-jet-q":      ("How do you deal with jet lag — any tricks?", "f"),
    "b-tr-pack-q":     ("Do you pack light — or always overpack?", "f"),
    "b-tr-local-q":    ("When you travel, do you prefer to go local or stay safe?", "f"),
    "b-tr-vibe-q":     ("Describe the vibe of a place that stayed with you.", "f"),
    "b-tr-mishap-q":   ("Any travel mishap you can laugh about now?", "f"),
    "b-tr-lifetime-q": ("What would be your trip of a lifetime — if money were no object?", "f"),

    # 5 · ROLEPLAY B · 12 lines
    "b-r-01b": ("Morning. For filter today we've got an Ethiopian Yirgacheffe and a Colombian — any preference?", "m"),
    "b-r-01y": ("What are the notes on each?", "f"),
    "b-r-02b": ("Ethiopian is floral and bright — jasmine, peach. Colombian is heavier — milk chocolate, hazelnut.", "m"),
    "b-r-02y": ("I'll go for the Ethiopian, pour-over. I haven't had a floral coffee in a while.", "f"),
    "b-r-03b": ("Nice choice. Five minutes. First time here?", "m"),
    "b-r-03y": ("Second time, actually. I came in last weekend after a long run — the flat white saved me.", "f"),
    "b-r-04b": ("Ha — a runner. Any big races coming up?", "m"),
    "b-r-04y": ("A half-marathon in Istanbul next month. I've been training since spring. Have you been?", "f"),
    "b-r-05b": ("Once — loved the vibe. Any plans besides the race?", "m"),
    "b-r-05y": ("I want to get off the beaten track — skip the tourist traps, just wander. Any tips?", "f"),
    "b-r-06b": ("Kadıköy, east side of the Bosphorus. Local, cheap, amazing coffee.", "m"),

    # 6 · MINI-INTERVIEW B · 10
    "b-iv-01": ("Have you ever paid more than you'd expected for a coffee? Was it worth it?", "f"),
    "b-iv-02": ("Describe a café or a city that had a strong vibe — what made it work?", "f"),
    "b-iv-03": ("Avid traveller or avid reader — pick one and defend it.", "f"),
    "b-iv-04": ("Tell me about a hobby you used to do and why you stopped.", "f"),
    "b-iv-05": ("What's the worst tourist trap you've ever fallen into?", "f"),
    "b-iv-06": ("Planned trip or improvised — and what have you learnt from the opposite style?", "f"),
    "b-iv-07": ("One drink for the rest of your life — espresso, filter or cold brew. Which and why?", "f"),
    "b-iv-08": ("One hobby you'd love to take up but haven't — what's stopping you?", "f"),
    "b-iv-09": ("How has travel changed for you in the last five years?", "f"),
    "b-iv-10": ("Why English, why now?", "f"),
}

async def gen_one(aid, text, vkey, out_dir):
    voice = VOICE_F if vkey == "f" else VOICE_M
    dest = out_dir / f"{aid}.mp3"
    if dest.exists() and dest.stat().st_size > 500:
        print(f"  skip  {aid}")
        return
    try:
        tts = edge_tts.Communicate(text=text, voice=voice, rate="-8%")
        await tts.save(str(dest))
        print(f"  ok    {aid}  {voice}  \"{text[:60]}{'…' if len(text)>60 else ''}\"")
    except Exception as e:
        # cleanup 0-byte file
        try:
            if dest.exists() and dest.stat().st_size < 500:
                dest.unlink()
        except Exception:
            pass
        raise

async def main():
    out_dir = pathlib.Path(__file__).parent / "assets" / "audio"
    out_dir.mkdir(parents=True, exist_ok=True)
    print(f"→ {out_dir}")
    print(f"→ {len(PHRASES)} phrases")
    errors = 0
    for aid, (text, vkey) in PHRASES.items():
        for attempt in range(3):
            try:
                await gen_one(aid, text, vkey, out_dir)
                break
            except Exception as e:
                print(f"  retry {aid}  ({e.__class__.__name__}: {e})")
                await asyncio.sleep(2)
        else:
            errors += 1
            print(f"  ERR   {aid}  (gave up after 3 attempts)")
    if errors:
        print(f"\nDone with {errors} error(s).")
    else:
        print("\nDone.")

if __name__ == "__main__":
    asyncio.run(main())
