#!/usr/bin/env python3
"""Regenerate every TTS prompt on L2 (Science Systems C1 TOEFL) as a real
MP3 via edge-tts. Replaces all Web-Speech-API fallbacks with proper
en-GB-SoniaNeural audio (no "ugly voice" per protocol).

Idempotent: skip if mp3 already exists and >1 KB. Parallel 5 workers.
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

VOICE_F = 'en-GB-SoniaNeural'   # neutral BrE female
VOICE_M = 'en-GB-RyanNeural'    # neutral BrE male (for 2-voice dialogues · single-voice here)
RATE = '-8%'

SCRIPTS: dict[str, tuple[str, str]] = {
    # (voice, text)

    # §s04 · TOEFL Choose-a-Response · 6 Speaker-A prompts
    's04-cr-01-microscopy.mp3': (VOICE_F, "I heard the microscopy lab is closed for calibration until Thursday. Do you know if we can still submit our samples somewhere?"),
    's04-cr-02-hypothesis.mp3': (VOICE_F, "Professor Chen wants us to submit the revised hypothesis section by Friday, but I still haven't finished my literature review."),
    's04-cr-03-dataset.mp3': (VOICE_F, "The new dataset for the AI course is enormous — my laptop keeps crashing when I try to run the model."),
    's04-cr-04-major.mp3': (VOICE_F, "I'm thinking about switching my major from chemistry to neuroscience next semester. Do you think that's a bad idea?"),
    's04-cr-05-library.mp3': (VOICE_F, "The department library shortened its opening hours again — and I was really hoping to work there tonight until midnight. Exam week starts on Monday and I'm nowhere near ready."),
    's04-cr-06-poster.mp3': (VOICE_F, "Would you be able to co-author the poster with me for the undergraduate research symposium in November?"),

    # §s05 · TOEFL Conversations · 2 dialogues
    's05-conv-01-epidemiology.mp3': (VOICE_F, (
        "Student: Professor Alvarez, do you have a minute? I've been reviewing the epidemiology data you sent, and I'm not sure I understand the anomaly in the March cluster. "
        "Professor: Sure, sit down. Which anomaly do you mean — the spike, or the drop that follows it? "
        "Student: The drop, mainly. The infection rate falls almost forty percent in two weeks, and I can't find any policy change that would explain it. "
        "Professor: Good catch. That drop isn't behavioural — it's an artefact of how the reporting agency reclassified the sample definition mid-month. Once you correct for that, the curve becomes smooth again. It's an important lesson in how methodology can create phantom findings."
    )),
    's05-conv-02-microscope.mp3': (VOICE_F, (
        "Student: Hi, I'm trying to book the electron microscope for Wednesday afternoon, but the system keeps saying no slots are available. "
        "Technician: That's because the electron microscope is down for maintenance until next Tuesday. If your samples aren't time-sensitive, I'd wait. "
        "Student: Actually, they are — I need the data for the group meeting on Thursday. "
        "Technician: In that case, the confocal microscope in the biology building can handle most of what you'd normally do with the electron. It's not as high-resolution, but for a group meeting it should be more than enough. I can put in a referral for you now."
    )),

    # §s06 · TOEFL Announcements · 2
    's06-ann-01-crispr.mp3': (VOICE_F, (
        "Attention, biology majors. This is a reminder that Doctor Kim's guest lecture on CRISPR delivery mechanisms, originally scheduled for Friday at three, has been moved to Monday at four in Lecture Theatre B. "
        "Doctor Kim will also hold an informal question-and-answer session immediately afterwards for any student considering CRISPR work in their capstone project. Bring your questions and any recent papers you'd like her to discuss. That's Monday, four p.m., Lecture Theatre B."
    )),
    's06-ann-02-elevators.mp3': (VOICE_F, (
        "Good morning, everyone. Please note that both elevators in the chemistry building will be out of service from Wednesday through Sunday for scheduled inspection. "
        "If you have samples that must remain temperature-stable, the freight elevator in the neighbouring physics building has been made available for emergency transfers between eight a.m. and six p.m. Please contact the facilities office in advance to arrange access. Thank you for your patience."
    )),

    # §s06b · Listen and Repeat
    's06b-sentence-01-sleep.mp3': (VOICE_F, "Recent evidence suggests that the correlation between sleep quality and long-term cognitive performance is far stronger than researchers initially expected, particularly in adults over forty."),
    's06b-minilecture-01-drug-trials.mp3': (VOICE_F, (
        "When a new drug candidate is proposed, it first has to pass in-vitro testing on isolated cell cultures. If those results are promising, animal trials follow to establish basic safety. "
        "Only then can the sponsor apply for phase-one human trials, which typically involve a small group of healthy volunteers. Finally, if all three earlier stages succeed, the drug moves into large-scale phase-three trials on the target patient population."
    )),

    # §s06b · Three C1 speakers (vary voices to mark A/B/C)
    's06b-speaker-a-firm.mp3': (VOICE_F, "The data quite clearly shows a substantial and repeatable effect — there is no plausible alternative explanation at this stage."),
    's06b-speaker-b-cautious.mp3': (VOICE_M, "The result may perhaps hint at some kind of effect, but the sample size is too small to draw firm conclusions."),
    's06b-speaker-c-hedged.mp3': (VOICE_F, "Arguably, this outcome could — to some extent — support the hypothesis, though I would treat that conclusion with a certain amount of caution."),

    # §s06b · 2nd announcement (stats pre-registration)
    's06b-ann-stats.mp3': (VOICE_F, (
        "Attention, senior researchers. Starting next month, all funding applications above two hundred thousand euros will require pre-registration of the statistical analysis plan. This applies to both experimental and observational studies. "
        "Applications submitted without a pre-registration reference number will be returned without review. The office will run two training sessions on the new format — Tuesday at ten, and Thursday at three."
    )),

    # §s11b · AI discussion · 4 interview questions
    's11b-ai-01-fit.mp3':    (VOICE_F, "How do AI tools actually fit into your normal study day?"),
    's11b-ai-02-easier.mp3': (VOICE_F, "What's one specific task an AI has genuinely made easier for you this term?"),
    's11b-ai-03-skills.mp3': (VOICE_F, "Do you think students who rely heavily on AI might lose some skills over time?"),
    's11b-ai-04-rule.mp3':   (VOICE_F, "If you had to give one rule to first-year students about AI in their studies, what would it be — and why?"),

    # §s10b · Rapid-fire C1 speaking · 5 prompts
    's10b-rapid-01-field.mp3':   (VOICE_F, "Name one scientific field that has changed the most in the last twenty years and give one reason."),
    's10b-rapid-02-skill.mp3':   (VOICE_F, "What is one skill every serious researcher should master today, and why?"),
    's10b-rapid-03-consensus.mp3': (VOICE_F, "Give one specific example of when scientific consensus turned out to be wrong."),
    's10b-rapid-04-danger.mp3':  (VOICE_F, "Which is more dangerous in research — bad data or bad interpretation? Choose one and defend it."),
    's10b-rapid-05-funding.mp3': (VOICE_F, "If you had unlimited funding for one experiment, what would you run and what question would it answer?"),

    # §s09b · Mic-drill models · 7 target sentences for Listen → shadow → record
    's09b-model-01-peer-review.mp3':   (VOICE_F, "Peer review protects scientific integrity."),
    's09b-model-02-neural-networks.mp3': (VOICE_F, "Neural networks now match radiologists in image analysis."),
    's09b-model-03-breakthroughs.mp3': (VOICE_F, "Many scientific breakthroughs depend on patient, careful observation over decades."),
    's09b-model-04-datasets.mp3': (VOICE_F, "Researchers analyse enormous datasets to identify patterns that classical statistics would miss."),
    's09b-model-05-confirmation-bias.mp3': (VOICE_F, "Confirmation bias distorts even expert judgement when the evidence contradicts prior belief."),
    's09b-model-06-ethics.mp3': (VOICE_F, "From a long-term perspective, ethical considerations must guide every new technology that reshapes daily life."),
    's09b-model-07-encryption.mp3': (VOICE_F, "Until quantum-resistant encryption becomes the industry standard, sensitive institutional data will remain exposed to long-term risk."),
}


def tts(name: str, voice: str, text: str) -> tuple[str, str]:
    out = OUT / name
    if out.exists() and out.stat().st_size > 1024:
        return (name, f'skip ({out.stat().st_size // 1024} KB)')
    proc = subprocess.run(
        ['edge-tts', '-v', voice, f'--rate={RATE}', '--write-media', str(out), '--text', text],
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
        futures = {pool.submit(tts, n, v, t): n for n, (v, t) in SCRIPTS.items()}
        for fut in concurrent.futures.as_completed(futures):
            name, status = fut.result()
            print(f'  {name:<40}  {status}')
    bad = sum(1 for n in SCRIPTS if not (OUT / n).exists() or (OUT / n).stat().st_size < 1024)
    print(f'Done. Missing / tiny: {bad}')
    return 1 if bad else 0


if __name__ == '__main__':
    raise SystemExit(main())
