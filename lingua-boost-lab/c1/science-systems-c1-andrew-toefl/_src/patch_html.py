#!/usr/bin/env python3
"""Inject data-src="assets/audio/XX.mp3" into every <button class="mic-listen">
based on its data-say text, and swap the mic-listen handler to play MP3 only
(no Web Speech fallback).

Idempotent: safe to re-run; buttons that already carry the data-src are left
alone.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')

HERE = Path(__file__).resolve().parents[1]
HTML = HERE / 'index.html'

# Text → MP3 basename (order & text must match _src/build_audio.py SCRIPTS)
MAP = {
    "I heard the microscopy lab is closed for calibration until Thursday. Do you know if we can still submit our samples somewhere?": "s04-cr-01-microscopy.mp3",
    "Professor Chen wants us to submit the revised hypothesis section by Friday, but I still haven't finished my literature review.": "s04-cr-02-hypothesis.mp3",
    "The new dataset for the AI course is enormous — my laptop keeps crashing when I try to run the model.": "s04-cr-03-dataset.mp3",
    "I'm thinking about switching my major from chemistry to neuroscience next semester. Do you think that's a bad idea?": "s04-cr-04-major.mp3",
    "The department library shortened its opening hours again — and I was really hoping to work there tonight until midnight. Exam week starts on Monday and I'm nowhere near ready.": "s04-cr-05-library.mp3",
    "Would you be able to co-author the poster with me for the undergraduate research symposium in November?": "s04-cr-06-poster.mp3",
    "Student: Professor Alvarez, do you have a minute? I've been reviewing the epidemiology data you sent, and I'm not sure I understand the anomaly in the March cluster. Professor: Sure, sit down. Which anomaly do you mean — the spike, or the drop that follows it? Student: The drop, mainly. The infection rate falls almost forty percent in two weeks, and I can't find any policy change that would explain it. Professor: Good catch. That drop isn't behavioural — it's an artefact of how the reporting agency reclassified the sample definition mid-month. Once you correct for that, the curve becomes smooth again. It's an important lesson in how methodology can create phantom findings.": "s05-conv-01-epidemiology.mp3",
    "Student: Hi, I'm trying to book the electron microscope for Wednesday afternoon, but the system keeps saying no slots are available. Technician: That's because the electron microscope is down for maintenance until next Tuesday. If your samples aren't time-sensitive, I'd wait. Student: Actually, they are — I need the data for the group meeting on Thursday. Technician: In that case, the confocal microscope in the biology building can handle most of what you'd normally do with the electron. It's not as high-resolution, but for a group meeting it should be more than enough. I can put in a referral for you now.": "s05-conv-02-microscope.mp3",
    "Attention, biology majors. This is a reminder that Doctor Kim's guest lecture on CRISPR delivery mechanisms, originally scheduled for Friday at three, has been moved to Monday at four in Lecture Theatre B. Doctor Kim will also hold an informal question-and-answer session immediately afterwards for any student considering CRISPR work in their capstone project. Bring your questions and any recent papers you'd like her to discuss. That's Monday, four p.m., Lecture Theatre B.": "s06-ann-01-crispr.mp3",
    "Good morning, everyone. Please note that both elevators in the chemistry building will be out of service from Wednesday through Sunday for scheduled inspection. If you have samples that must remain temperature-stable, the freight elevator in the neighbouring physics building has been made available for emergency transfers between eight a.m. and six p.m. Please contact the facilities office in advance to arrange access. Thank you for your patience.": "s06-ann-02-elevators.mp3",
    "Recent evidence suggests that the correlation between sleep quality and long-term cognitive performance is far stronger than researchers initially expected, particularly in adults over forty.": "s06b-sentence-01-sleep.mp3",
    "When a new drug candidate is proposed, it first has to pass in-vitro testing on isolated cell cultures. If those results are promising, animal trials follow to establish basic safety. Only then can the sponsor apply for phase-one human trials, which typically involve a small group of healthy volunteers. Finally, if all three earlier stages succeed, the drug moves into large-scale phase-three trials on the target patient population.": "s06b-minilecture-01-drug-trials.mp3",
    "The data quite clearly shows a substantial and repeatable effect — there is no plausible alternative explanation at this stage.": "s06b-speaker-a-firm.mp3",
    "The result may perhaps hint at some kind of effect, but the sample size is too small to draw firm conclusions.": "s06b-speaker-b-cautious.mp3",
    "Arguably, this outcome could — to some extent — support the hypothesis, though I would treat that conclusion with a certain amount of caution.": "s06b-speaker-c-hedged.mp3",
    "Attention, senior researchers. Starting next month, all funding applications above two hundred thousand euros will require pre-registration of the statistical analysis plan. This applies to both experimental and observational studies. Applications submitted without a pre-registration reference number will be returned without review. The office will run two training sessions on the new format — Tuesday at ten, and Thursday at three.": "s06b-ann-stats.mp3",
    "How do AI tools actually fit into your normal study day?": "s11b-ai-01-fit.mp3",
    "What's one specific task an AI has genuinely made easier for you this term?": "s11b-ai-02-easier.mp3",
    "Do you think students who rely heavily on AI might lose some skills over time?": "s11b-ai-03-skills.mp3",
    "If you had to give one rule to first-year students about AI in their studies, what would it be — and why?": "s11b-ai-04-rule.mp3",
    "Name one scientific field that has changed the most in the last twenty years and give one reason.": "s10b-rapid-01-field.mp3",
    "What is one skill every serious researcher should master today, and why?": "s10b-rapid-02-skill.mp3",
    "Give one specific example of when scientific consensus turned out to be wrong.": "s10b-rapid-03-consensus.mp3",
    "Which is more dangerous in research — bad data or bad interpretation? Choose one and defend it.": "s10b-rapid-04-danger.mp3",
    "If you had unlimited funding for one experiment, what would you run and what question would it answer?": "s10b-rapid-05-funding.mp3",
}


def html_encode(s: str) -> str:
    """Match how the HTML writes quoted attributes: ' kept as &#39; only when
    the source is actually HTML-encoded. Our source uses ' directly for the
    curly apostrophe inside data-say="…", so we just substitute literally."""
    return s


def main() -> int:
    txt = HTML.read_text(encoding='utf-8')
    before = txt
    touched = 0
    missed = []
    for text, mp3 in MAP.items():
        needle = f'data-say="{text}"'
        if needle in txt:
            if f'data-src="assets/audio/{mp3}"' in txt:
                continue
            repl = f'data-src="assets/audio/{mp3}" {needle}'
            txt = txt.replace(needle, repl, 1)
            touched += 1
        else:
            missed.append((text[:60] + '...', mp3))

    # Rewrite the mic-listen handler block to play MP3 only (no Web Speech)
    old_handler = """(function(){
  if (!('speechSynthesis' in window)) return;
  document.querySelectorAll('.mic-listen').forEach(function(btn){
    btn.addEventListener('click', function(){
      var row = btn.closest('.mic-row');
      var text = btn.dataset.say || (row && row.dataset.target) || '';
      if (!text) return;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.rate = 0.92; u.lang = 'en-US'; u.pitch = 1.0;
      var voices = window.speechSynthesis.getVoices().filter(function(v){return /^en/i.test(v.lang)});
      if (voices.length) u.voice = voices[0];
      window.speechSynthesis.speak(u);
    });
  });
})();"""
    new_handler = """(function(){
  // Play MP3 recorded with edge-tts en-GB-SoniaNeural. No Web-Speech fallback.
  // If a .mic-listen has no data-src, we warn silently and do nothing.
  var current = null;
  function stop(){ if (current){ try { current.pause(); current.currentTime = 0; } catch(e){} current = null; } }
  document.querySelectorAll('.mic-listen').forEach(function(btn){
    btn.addEventListener('click', function(){
      var src = btn.dataset.src || '';
      if (!src){
        console.warn('[mic-listen] no data-src on', btn);
        return;
      }
      stop();
      // Reset other mic-listen buttons to idle state
      document.querySelectorAll('.mic-listen.playing').forEach(function(b){ b.classList.remove('playing'); });
      var audio = new Audio(src);
      current = audio;
      btn.classList.add('playing');
      audio.addEventListener('ended', function(){ btn.classList.remove('playing'); if (current === audio) current = null; });
      audio.addEventListener('error', function(){ btn.classList.remove('playing'); console.warn('[mic-listen] failed to load', src); });
      audio.play().catch(function(e){ btn.classList.remove('playing'); console.warn('[mic-listen] play blocked', e); });
    });
  });
})();"""
    if old_handler in txt:
        txt = txt.replace(old_handler, new_handler, 1)
        print('mic-listen handler: rewritten')
    elif new_handler in txt:
        print('mic-listen handler: already new')
    else:
        print('mic-listen handler: WARNING — old handler block not found verbatim; manual check needed')

    if txt != before:
        HTML.write_text(txt, encoding='utf-8')
        print(f'wrote {HTML.name} · attached data-src to {touched} buttons')
    else:
        print(f'no changes · {touched} already in sync')

    if missed:
        print('MISSED buttons (data-say text not found verbatim):')
        for t, m in missed:
            print(f'  {m}: {t}')
        return 2
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
