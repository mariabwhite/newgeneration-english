#!/usr/bin/env python3
"""Regenerate all 45 missing MP3 files for Varvara L18 Many Sciences.

Voice: en-GB-SoniaNeural (warm BrE female, same as Taisya canon).
Rate: -12% for exam-style listening (slightly slower than natural).

Scripts match the hidden transcripts / MCQ keys / shadow models in
`index.html`. Do NOT substitute synthetic text; keep every utterance
anchored to what the task expects. Re-run is idempotent: files that
already exist with non-zero size are skipped.
"""
from __future__ import annotations

import concurrent.futures
import os
import subprocess
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'audio'
OUT.mkdir(parents=True, exist_ok=True)

VOICE = 'en-GB-SoniaNeural'
RATE = '-12%'

SCRIPTS: dict[str, str] = {
    # Section 01 · Vocab warm-up (12 single words)
    'vocab01.mp3': 'Tectonic.',
    'vocab02.mp3': 'Thermohaline.',
    'vocab03.mp3': 'Stratigraphy.',
    'vocab04.mp3': 'Bilingualism.',
    'vocab05.mp3': 'Chondrite.',
    'vocab06.mp3': 'Semiconductor.',
    'vocab07.mp3': 'Mycelium.',
    'vocab08.mp3': 'Mycorrhiza.',
    'vocab09.mp3': 'Subduction.',
    'vocab10.mp3': 'Extremophile.',
    'vocab11.mp3': 'Transpiration.',
    'vocab12.mp3': 'Bioluminescence.',

    # Section 09 · Choose-a-Response (6 short prompts)
    'cr1.mp3': 'The psycholinguistics lab is looking for bilingual volunteers for the priming study — are you free Thursday?',
    'cr2.mp3': 'Doctor Pérez has rescheduled the volcano fieldwork briefing to Friday because the weather models updated this morning.',
    'cr3.mp3': 'The clean-room booking system is back online if you need it for the graphene experiments.',
    'cr4.mp3': 'Have you submitted the ethics form for the mushroom-sampling field trip yet?',
    'cr5.mp3': 'The guest speaker on astrobiology will cover extremophiles and Mars analogues — it is optional, but relevant to the biosignature coursework.',
    'cr6.mp3': 'The forest-ecology field station said they have space for two more students in the mycorrhizal-network survey next spring.',

    # Section 10 · Conversations
    'conv1.mp3': (
        "Student: Hi, I'm from Professor Oxley's lab. I'd like to request access to the deep-water sample archive for my thesis on Antarctic sediment cores. "
        "Coordinator: OK — are you on his official list? I don't see your name here. "
        "Student: He hasn't added it yet, but he said I could start pulling samples. "
        "Coordinator: Right. For the archive we don't take verbal approval — you'll need to fill in the sample-request form online, and then I'll push it through our weekly approval cycle. It usually takes about three working days. "
        "Student: No in-person signature or fee, then? "
        "Coordinator: No fee, and no signature needed on paper. Just the online form, and wait for the automatic confirmation email."
    ),
    'conv2.mp3': (
        "Student: Hi — can I ask you something about the K-Pg essay? I've basically written the Alvarez impact section, but I'm not sure whether to also cover volcanism — I mean the Deccan Traps. "
        "TA: What's making you hesitate? "
        "Student: Well, the prompt is 'the K-Pg extinction', and I know the impact is the main story, but I keep reading papers that say the volcanism probably weakened ecosystems first. "
        "TA: It's a fair worry. My advice: don't stick to the impact only, and don't swap to just the Deccan Traps either. Cover both — and in your introduction, signal that you see them as complementary mechanisms rather than competing ones. That's actually the current consensus. "
        "Student: Great, that's really helpful. Thanks."
    ),

    # Section 11 · Announcements
    'ann1.mp3': (
        "Good afternoon, everyone. This is Doctor Marsden, your course coordinator, with a quick reminder: Friday's guest lecture on astrobiology starts at four fifteen in the Lenneberg lecture theatre. "
        "Professor Alice Chen will speak on extremophiles and Mars analogue sites. Attendance is optional but — as I mentioned in the handout — directly relevant to the biosignature essay. See you Friday."
    ),
    'ann2.mp3': (
        "Attention, materials-science students. The nano-fabrication lab will be closed from Monday to Wednesday next week for scheduled maintenance of the electron microscope. This is a routine service — it is not related to any safety incident. "
        "If you had an instrument booking during these days, please reschedule it through the online portal within forty-eight hours. Bookings not rescheduled by then will be reassigned."
    ),

    # Section 00c · MATCHAST Mycology — pre-discussion Academic Talk (transcript in HTML)
    'matchast-myc-talk.mp3': (
        "In a mature forest, the trees you see are only half of the story. Beneath your feet is a second network, made not of roots but of fungi. Thin fungal threads, called hyphae, grow around the fine tips of tree roots and form a partnership that biologists call a mycorrhizal association. The fungus takes sugar from the tree; in return, it passes back minerals and water that the tree alone could not absorb. This part is well established. "
        "What is more controversial is the claim that the network transfers resources between different trees. Studies by Suzanne Simard in Canadian forests used radioactive tracers to show that carbon does move between trees through the fungal network. Critics, however, point out that the carbon may be passing to the fungus first and reaching the second tree only as a side-effect. Movement is not the same as a signal, and a flow is not the same as cooperation. "
        "The scientific consensus today is cautious. We know carbon moves. We do not yet know whether the trees are, in any meaningful sense, 'helping' one another. That is a question for new experiments — not for a headline."
    ),

    # Section 12 · TOEFL Academic Talk — Critical Period Hypothesis (transcript in HTML)
    'talk1.mp3': (
        "Alright, today I want to talk about one of the most enduring — and most contested — ideas in psycholinguistics: the critical-period hypothesis. The claim, in its strongest form, is that there is a biologically determined window early in life during which language can be acquired naturally, and that this window closes sometime around puberty. "
        "The idea goes back to Eric Lenneberg's nineteen sixty-seven book. Lenneberg's evidence was mostly indirect — he noted that children who suffered left-hemisphere brain injury before about age two tended to recover language function on the right side, while adults with similar injuries typically did not. He concluded that the brain was uniquely plastic for language in the first few years. "
        "Now, you'll notice I said 'in its strongest form.' That's because over the decades the hypothesis has been weakened, strengthened, re-formulated, and in some versions nearly abandoned. One major complication: studies of second-language acquisition don't show a sharp cliff at puberty — they show a gradual decline in ultimate attainment that begins well before. That's not what a single critical period would predict. "
        "A separate line of evidence comes from a very different source: infant phoneme discrimination. Patricia Kuhl's work in the nineteen nineties showed that newborns can discriminate speech sounds from any human language — but by around ten months, they've narrowed in on their native inventory and lost sensitivity to contrasts they don't hear. That's remarkable because it suggests that even before children can talk, they are tuning their perceptual system to a specific language. "
        "So — where do we stand today? Most researchers now accept that there are multiple partially overlapping sensitive periods — one for phonology, closing early; one for morphology; one for the lexicon, closing later or perhaps not closing at all. The word 'critical' has been largely replaced by 'sensitive', which signals a softer, more probabilistic constraint. For the exam: don't say 'the critical period' as though it were settled. Say 'the critical- or sensitive-period hypothesis' and acknowledge the debate."
    ),

    # Section 13 · IELTS Listening S1 — Volcano Tour Booking (full transcript in HTML)
    'ielts_s1.mp3': (
        "Good morning, EtnaSafe Tours, how can I help? "
        "Hi, I'd like to book a day trip for Saturday the eighteenth of April. "
        "Great. Can I take a name? "
        "Yes, Novak — Mrs Novak, N-O-V-A-K. "
        "Thank you. How many in the party? "
        "Three adults and two children. "
        "Pick-up from Catania or Taormina? "
        "Catania, please. Our hotel's near the port. "
        "No problem — the van will be outside at six forty-five. Now, we usually include the main cone, but a lot of guests ask about the north flank — would you like us to add a stop at the caldera there? "
        "Yes, that would be perfect. "
        "You'll get a helmet, sturdy boots, and a gas mask with the tour; please bring your own sunscreen, a hat, and a sturdy backpack. Our guide tomorrow is Elena — she speaks English and Italian, and, I think, some Russian too. "
        "Oh, lovely. "
        "The adult rate is ninety-five euros, children fifty. The deposit is a hundred euros per booking, and we need it within forty-eight hours. "
        "That's fine."
    ),

    # Section 14 · IELTS Listening S3 — Bioluminescent fungi tutorial (new transcript, matches MCQ keys)
    'ielts_s3.mp3': (
        "Tutor: Right, Maya — let's look at your proposal for the fungi project. You've narrowed down to Panellus stipticus, the glowing mushroom. What's new in your research question since we last met? "
        "Student: I've actually changed it. Originally I wanted to test whether the glow attracts flying insects that help spore dispersal. But when I went through the literature in more detail, the evidence for attraction turned out to be much weaker than I expected — several of the studies were underpowered. So I switched to the biochemistry side: I want to characterise how the glow varies across the diurnal cycle under controlled humidity. "
        "Tutor: Good. That's a cleaner question. Now, I have two things to flag. First: measurements. Right now you're logging intensity in lumens and that's it. I'd really like you to add the emission wavelength of the glow — a quick spectrometer scan at each time point. It'll give your data a second dimension and let you compare to the Oliveira twenty-fifteen paper directly. "
        "Student: OK, that's doable — we have a bench spectrometer. "
        "Tutor: Second concern. I looked at your design — you have three biological replicates per condition. That's just too small for statistical confidence; reviewers will immediately flag it. Can you push to six, or even nine, before the deadline? "
        "Student: I think so. The cultures grow quickly. "
        "Tutor: Good. Submit the revised proposal to me by end of Friday — so that's four days. If there are issues with the spectrometer booking, email me by Wednesday so I can help sort it out."
    ),

    # Section 15 · Shadow Sentences × 7
    'lr1.mp3': "Pyroclastic flows swept down the volcano's western flank at hundreds of kilometres per hour.",
    'lr2.mp3': "The global conveyor transfers heat from the tropics to the North Atlantic over roughly a thousand years.",
    'lr3.mp3': "A thin clay layer at the K-Pg boundary records the end of three-quarters of all species then alive.",
    'lr4.mp3': "Infant phoneme discrimination narrows sharply by around ten months of age.",
    'lr5.mp3': "Extremophiles recovered from Antarctic rock guide the search for biosignatures on Mars.",
    'lr6.mp3': "Graphene is one atom thick and conducts electricity better than copper at room temperature.",
    'lr7.mp3': "Mycorrhizal networks allow neighbouring trees to share carbon beneath the forest floor.",

    # Section 16 · Shadow Paragraph — Foxfire (~45 s)
    'shadow_para.mp3': (
        "In the damp forests of eastern North America, early settlers reported a pale blue-green glow coming from rotting logs. "
        "The phenomenon was called foxfire, and for a long time no one could say what caused it. "
        "We now know that the light is produced by certain species of fungi — in particular a small mushroom called Panellus stipticus — which carry out a chemical reaction using an enzyme called luciferase. "
        "The purpose of the glow remains contested. Some researchers suspect it attracts night-flying insects that then carry spores away; others argue that it is simply a by-product of metabolism, kept because there is no evolutionary pressure to switch it off."
    ),

    # Section 17 · Pronunciation Drill (~30 s)
    'pron1.mp3': (
        "Listen for the schwa sound in the unstressed syllables. "
        "Thermohaline. Bilingualism. Transpiration. Stratigraphy. Semiconductor. Bioluminescence. "
        "Now say each word three times — first with full vowels as if reading Russian, then with correct schwa, then on tempo with a 'da-DA-da' rhythm."
    ),

    # Section 27 · IELTS Speaking Part 1
    'p1_1.mp3': "Did you enjoy science lessons at school? Why or why not?",
    'p1_2.mp3': "Which science topic interests you most — biology, physics, geology, or something else?",
    'p1_3.mp3': "Do you think science news is well reported in your country?",
    'p1_4.mp3': "How often do you read a science article or watch a documentary?",
    'p1_5.mp3': "Is science more interesting to you now than it was when you were a child?",
    'p1_6.mp3': "Would you consider a career that involves scientific research in the future?",

    # Section 28 · IELTS Speaking Part 2 cue card
    'p2.mp3': (
        "Describe a scientific discovery you find fascinating. You should say: what the discovery is; when you first heard about it; who made it, if you know; and explain why you find it fascinating. "
        "You will have one minute to prepare, and you should speak for between one and two minutes."
    ),

    # Section 29 · IELTS Speaking Part 3
    'p3_1.mp3': "Has the public's trust in science changed over the last twenty years in your country?",
    'p3_2.mp3': "Should governments prioritise basic research — the kind with no immediate application — over applied research?",
    'p3_3.mp3': "In which scientific field do you expect the biggest breakthroughs in the next twenty years?",
    'p3_4.mp3': "If a technology existed that could bring back extinct animals cheaply, how do you think society would react?",
}


def tts(name: str, text: str) -> tuple[str, str]:
    """Run edge-tts once, return (name, status)."""
    out = OUT / name
    if out.exists() and out.stat().st_size > 1024:
        return (name, f'skip ({out.stat().st_size // 1024} KB)')
    proc = subprocess.run(
        ['edge-tts', '-v', VOICE, f'--rate={RATE}', '--write-media', str(out), '--text', text],
        capture_output=True, text=True,
    )
    if proc.returncode != 0:
        return (name, f'FAIL: {proc.stderr.strip()[:200]}')
    size = out.stat().st_size if out.exists() else 0
    return (name, f'ok ({size // 1024} KB)')


def main() -> int:
    print(f'Generating {len(SCRIPTS)} MP3 files into {OUT}')
    workers = int(os.environ.get('WORKERS', '5'))
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        futures = {pool.submit(tts, n, t): n for n, t in SCRIPTS.items()}
        for fut in concurrent.futures.as_completed(futures):
            name, status = fut.result()
            print(f'  {name:<22}  {status}')
    bad = sum(1 for p in SCRIPTS if not (OUT / p).exists() or (OUT / p).stat().st_size < 1024)
    print(f'Done. Missing / tiny: {bad}')
    return 1 if bad else 0


if __name__ == '__main__':
    raise SystemExit(main())
