"""Insert 20 speaking-club practice blocks into the lesson, interleaved with existing exercises.
Each insertion = `anchor` string in HTML gets replaced with `anchor + practice_html`.
"""
import pathlib, sys
sys.stdout.reconfigure(encoding='utf-8')

p = pathlib.Path(__file__).parent / "index.html"
html = p.read_text(encoding='utf-8')


def pr(n, lvl_class, topic, topic_cls, title, how):
    """Render one practice card."""
    return (
        f'\n    <div class="sc-practice {lvl_class}" data-tag="Speaking practice">\n'
        f'      <div class="sc-head-row"><span class="sc-topic {topic_cls}">{topic}</span>'
        f'<span class="sc-num">№ {n}</span></div>\n'
        f'      <h3>{title}</h3>\n'
        f'      <p class="sc-how">{how}</p>\n'
        f'    </div>\n'
    )


# ─── 20 practice blocks ─────────────────────────────────────────────
P = {}

# A1-A2 · 10 practices
P["01"] = pr("01", "lvl-a", "Coffee", "coffee",
    "Tap &amp; Say",
    "Teacher shows a flashcard — student says one <strong>full sentence</strong> about themselves using the word. Example: card <code>Espresso</code> → <em>“I drink espresso twice a week.”</em>")
P["02"] = pr("02", "lvl-a", "Coffee", "coffee",
    "Sentence starters",
    "Teacher gives half a sentence, student finishes it out loud. Try: <code>My favourite café is…</code> · <code>I usually order…</code> · <code>I never drink…</code> · <code>I take my coffee…</code>")
P["03"] = pr("03", "lvl-a", "Hobbies", "hobby",
    "Two truths and a lie",
    "Three sentences about your hobbies — two true, one false. Teacher guesses the lie. Rule: say all three in a flat tone, don’t give the lie away with your voice.")
P["04"] = pr("04", "lvl-a", "Hobbies", "hobby",
    "Yes-No ban",
    "For 60 seconds the words <code>yes</code> and <code>no</code> are banned. Every answer must be a full phrase: <em>I do</em>, <em>I don’t</em>, <em>not really</em>, <em>sometimes</em>.")
P["05"] = pr("05", "lvl-a", "Mixed", "coffee",
    "Rapid fire · 60 seconds",
    "8 short personal questions in a row (coffee / hobby / travel mixed). No pause longer than 3 seconds. The teacher times you.")
P["06"] = pr("06", "lvl-a", "Travel", "travel",
    "Describe the picture",
    "Open any travel flashcard above (airport / hotel / market…). Give five sentences: what you see, where it is, what you’d do there, how you’d feel, who’d you take with you.")
P["07"] = pr("07", "lvl-a", "Travel", "travel",
    "Guess the scene",
    "Teacher reads one sentence (e.g. <em>“The suitcase won’t close.”</em>). Student unpacks the scene: where, who, what happened, what happens next.")
P["08"] = pr("08", "lvl-a", "Travel", "travel",
    "Chain story",
    "Teacher starts: <em>“Last summer I packed my bag and…”</em> Student adds one sentence. Teacher adds one. Build a 10-line travel story — no repeats, no stops.")
P["09"] = pr("09", "lvl-a", "Mixed", "hobby",
    "Fix-the-lie provocation",
    "Teacher says something wrong about student: <em>“So, you’re a doctor from Saint Petersburg who hates coffee, right?”</em> Student corrects in a full sentence. Template: <code>Actually, no. I’m a ___, and I ___.</code>")
P["10"] = pr("10", "lvl-a", "Mixed", "coffee",
    "Pair compare · A vs B",
    "Pick a pair and give 60 seconds for each side: <em>coffee vs tea</em> · <em>hotel vs apartment</em> · <em>reading vs watching</em>. Must end with <code>I prefer ___ because ___.</code>")

# B1-B2 · 10 practices
P["11"] = pr("11", "lvl-b", "Coffee", "coffee",
    "30-second random-word monologue",
    "Teacher picks one word at random from the Specialty vocab above (<code>acidity</code>, <code>crema</code>, <code>pour-over</code>, <code>extraction</code>…). Student talks about it for 30 seconds — no preparation.")
P["12"] = pr("12", "lvl-b", "Coffee", "coffee",
    "Pair compare · filter vs espresso",
    "Pick one side and defend it for two minutes. Use at least two connectors: <code>although</code>, <code>whereas</code>, <code>on the other hand</code>, <code>in my experience</code>.")
P["13"] = pr("13", "lvl-b", "Coffee", "coffee",
    "Explain to a child",
    "Explain specialty coffee to a 10-year-old. 60 seconds, no jargon, two concrete examples. <em>Why does bean A taste different from bean B?</em>")
P["14"] = pr("14", "lvl-b", "Hobbies", "hobby",
    "Interview swap",
    "Flip roles: student becomes the interviewer, teacher is the guest. Student prepares 10 questions about the teacher’s hobbies and asks them live. Follow-ups required (<em>Why? How long? Any plans?</em>).")
P["15"] = pr("15", "lvl-b", "Hobbies", "hobby",
    "Taboo · describe without the word",
    "Teacher names a hobby (<code>yoga</code>, <code>photography</code>, <code>chess</code>). Student describes it without using the word itself — or three related words the teacher lists. Teacher has to guess inside 30 seconds.")
P["16"] = pr("16", "lvl-b", "Hobbies", "hobby",
    "Elevator pitch",
    "45 seconds: sell your hobby to someone who has never done it. Structure: <strong>hook</strong> (one surprising fact) → <strong>value</strong> (what it gives you) → <strong>CTA</strong> (how they can try it this week).")
P["17"] = pr("17", "lvl-b", "Travel", "travel",
    "Mini-debate · planned vs improvised",
    "Two minutes per side. No neutral answers. Student argues for <em>planned trips</em> first, then flips and argues for <em>improvised</em>. Minimum three concrete examples per side.")
P["18"] = pr("18", "lvl-b", "Travel", "travel",
    "Dubbing · silent scene",
    "Teacher mimes a travel scene for 15-20 seconds (lost luggage / rude waiter / asking for directions). Student voices every character — what they say, in order.")
P["19"] = pr("19", "lvl-b", "Travel", "travel",
    "Hot-seat · 10 random questions",
    "Teacher fires 10 rapid questions mixing coffee, hobby and travel at B-level depth. Student answers each in 2-3 sentences with a reason or example. No one-liners allowed.")
P["20"] = pr("20", "lvl-b", "Mixed", "coffee",
    "Just a minute",
    "Topic from the hat. Talk for exactly 60 seconds with <strong>no pauses, no repetition, no hesitation</strong> (<code>um</code>, <code>uh</code>). Teacher rings a bell on any slip — restart the clock.")


# ─── ANCHORS · where to insert each practice (unique strings in HTML) ────
# Each key is practice id, value is the anchor substring the practice gets appended to.
INSERTS = [
    # ─── A1-A2 ───────────────────────────────────────────
    # §2 Coffee · after gap-fill check-row
    ("01", '<button class="btn-check" data-check="a-s2a">Check</button></div>'),
    # §2 Coffee · after the SECOND builder (a-dr-croissant one) — anchor the builder's closing
    ("02", '<span class="word">I</span></div>\n      <div class="output">—</div>\n      <div class="actions"><button class="clear">Clear</button><button class="primary check">Check</button></div>\n    </div>\n\n    <div class="frame" style="margin-top:14px">'),
    # §3 Hobbies · after match
    ("03", '<button class="match-item" data-pair="p3" data-side="r">yoga</button>\n      </div>\n    </div>'),
    # §3 Hobbies · after gap-fill check
    ("04", '<button class="btn-check" data-check="a-s3b">Check</button></div>'),
    # §3 Hobbies · after last fix-row (I'm play the guitar twice a week)
    ("05", '<div class="answer">✓ I play the guitar twice a week. (habit → Present Simple, not <code>I\'m play</code>)</div>\n    </div>'),
    # §4 Travel · after builder (Last summer I went to Istanbul…)
    ("06", '<span class="word">for</span></div>\n      <div class="output">—</div>\n      <div class="actions"><button class="clear">Clear</button><button class="primary check">Check</button></div>\n    </div>\n\n    <div class="sub-label travel">Exercise B · match the past form</div>'),
    # §4 Travel · after match past form
    ("07", '<button class="match-item" data-pair="p5" data-side="r">flew</button>\n      </div>\n    </div>'),
    # §4 Travel · after gap-fill prepositions check
    ("08", '<button class="btn-check" data-check="a-s4c">Check</button></div>'),
    # §5 Roleplay A · after Role Swap (rs-05 line)
    ("09", 'Customer is paying. &nbsp;→&nbsp; <code>That\'ll be three-twenty. Card or cash?</code></div></div>\n      </div>\n    </div>'),
    # §6 Mini-interview A · after last speak-prompt (iv-10)
    ("10", 'Why do you want to improve your English?</div></div>\n    </div>'),

    # ─── B1-B2 ──────────────────────────────────────────
    # §2 Coffee culture B · after gap-fill check
    ("11", '<button class="btn-check" data-check="b-s2a">Check</button></div>'),
    # §2 Coffee culture B · after match (b-s2-match)
    ("12", '<button class="match-item" data-pair="p3" data-side="r">Colombia</button>\n      </div>\n    </div>'),
    # §2 Coffee culture B · after last fix-row of §2 (crema+foam)
    ("13", '✓ Crema is the espresso\'s own natural foam. "Foam" (milk froth) belongs on a cappuccino, not a plain espresso.</div>\n    </div>'),
    # §3 Hobbies B · after gap-fill check
    ("14", '<button class="btn-check" data-check="b-s3a">Check</button></div>'),
    # §3 Hobbies B · after match (b-s3-match)
    ("15", 'board games · <em>have an ongoing interest</em></button>\n      </div>\n    </div>'),
    # §3 Hobbies B · after last fix-row of §3 (am into cooking since university)
    ("16", '✓ I\'ve been into cooking since university.</div>\n    </div>'),
    # §4 Travel B · after builder (we were walking…)
    ("17", '<span class="word">the</span></div>\n      <div class="output">—</div>\n      <div class="actions"><button class="clear">Clear</button><button class="primary check">Check</button></div>\n    </div>\n\n    <div class="sub-label travel">Exercise B · match the idiom to its meaning</div>'),
    # §4 Travel B · after match (b-s4-match)
    ("18", '<button class="match-item" data-pair="p3" data-side="r">a great place that few people know about</button>\n      </div>\n    </div>'),
    # §4 Travel B · after last fix-row of §4 (Our flight was late yesterday)
    ("19", '✓ Our flight was late yesterday. (<code>yesterday</code> → Past Simple)</div>\n    </div>'),
    # §5 Roleplay B · after Role Swap (rsb-05)
    ("20", 'Recommend a bean that works both ways</code></div></div>\n      </div>\n    </div>'),
]


# ─── apply ──────────────────────────────────────────────────────────
found = []
missed = []
for pid, anchor in INSERTS:
    cnt = html.count(anchor)
    if cnt == 1:
        html = html.replace(anchor, anchor + P[pid], 1)
        found.append(pid)
    elif cnt == 0:
        missed.append((pid, "NOT FOUND"))
    else:
        missed.append((pid, f"AMBIGUOUS ({cnt}×)"))

p.write_text(html, encoding='utf-8')
print(f"Inserted {len(found)} practice blocks: {found}")
if missed:
    print("\nSkipped:")
    for pid, why in missed:
        print(f"  {pid}: {why}")
