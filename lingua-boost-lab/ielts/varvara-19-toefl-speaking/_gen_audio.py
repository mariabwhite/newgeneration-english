"""Generate all MP3 audio for L19 TOEFL Speaking Lab via edge-tts.
Idempotent: skips existing files. Retries 403."""
import asyncio, os, sys, json, re
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")

try:
    import edge_tts
except ImportError:
    print("pip install edge-tts first"); sys.exit(1)

ROOT = Path(__file__).parent
AUD = ROOT / "assets" / "audio"
AUD.mkdir(parents=True, exist_ok=True)

D = json.loads((ROOT / "data.json").read_text(encoding="utf-8"))

tasks = []
def t(voice, text, outname):
    out = AUD / outname
    if out.exists() and out.stat().st_size > 0:
        return
    tasks.append((voice, text, out))

# 1. Scenarios · intros + 7 items each
for s in D["scenarios"]:
    for i, txt in enumerate(s["items"], 1):
        t(s["voice"], txt, f"{s['id']}_{i:02d}_{s['voice'].replace('-','').replace('N','N')}.mp3".replace("Neural",""))

# 2. Interviews · 4 questions each
for it in D["interviews"]:
    for i, q in enumerate(it["questions"], 1):
        t(it["voice"], q, f"{it['id']}_q{i:02d}_{it['voice'].replace('-','').replace('N','N')}.mp3".replace("Neural",""))

# 3. FWD pairs
for i, (a, b) in enumerate(D["functionWordPairs"]):
    t("en-US-JennyNeural", a, f"free_fwd_{i}_0_enUSJennyNeural.mp3".replace("Neural",""))
    t("en-US-JennyNeural", b, f"free_fwd_{i}_1_enUSJennyNeural.mp3".replace("Neural",""))

# 4. Chunking: full + segments
for i, c in enumerate(D["chunking"]):
    full = " ".join(c["chunks"])
    t("en-US-JennyNeural", full, f"free_chk_{i}_full_enUSJennyNeural.mp3".replace("Neural",""))
    for j, seg in enumerate(c["chunks"]):
        t("en-US-JennyNeural", seg, f"free_chk_{i}_c{j}_enUSJennyNeural.mp3".replace("Neural",""))

# 5. Memory ladders
for i, L in enumerate(D["memoryLadders"]):
    for j, s in enumerate(L["levels"]):
        t("en-US-JennyNeural", s, f"free_ml_{i}_{j}_enUSJennyNeural.mp3".replace("Neural",""))

# 6. Backward build-ups
for i, bb in enumerate(D["backwardBuildups"]):
    for j, s in enumerate(bb["steps"]):
        t("en-US-JennyNeural", s, f"free_bb_{i}_{j}_enUSJennyNeural.mp3".replace("Neural",""))

# 7. Error correction prompts + fixes
for i, e in enumerate(D["errorCorrection"]):
    t("en-US-JennyNeural", e["prompt"], f"free_ec_{i}_prompt_enUSJennyNeural.mp3".replace("Neural",""))
    t("en-US-JennyNeural", e["fix"],    f"free_ec_{i}_fix_enUSJennyNeural.mp3".replace("Neural",""))

# Fix filename pattern — match app.js file resolver
# app.js uses: voice.replace(/[^\w-]/g, "") — this keeps letters/digits/underscore/hyphen only
# e.g. en-US-JennyNeural → en-US-JennyNeural (no change)
# So we need to use the raw voice name in filename. Rebuild tasks with proper name.
tasks_fixed = []
def rename(outname, voice):
    # Replace our broken stub "enUSJennyNeural" with the actual voice.replace(/[^\w-]/g,"") = voice
    return outname.replace("enUSJennyNeural", voice).replace("enGBLibbyNeural", voice).replace("enUSGuyNeural", voice)

# rebuild task filenames properly — we actually encoded voice earlier, so now just use voice directly
# Simpler approach: regenerate task list with raw voice
tasks = []
def t2(voice, text, outname):
    out = AUD / outname
    if out.exists() and out.stat().st_size > 0:
        return
    tasks.append((voice, text, out))

AUD_names = set()
for s in D["scenarios"]:
    for i, txt in enumerate(s["items"], 1):
        t2(s["voice"], txt, f"{s['id']}_{i:02d}_{s['voice']}.mp3")
for it in D["interviews"]:
    for i, q in enumerate(it["questions"], 1):
        t2(it["voice"], q, f"{it['id']}_q{i:02d}_{it['voice']}.mp3")
for i, (a, b) in enumerate(D["functionWordPairs"]):
    v = "en-US-JennyNeural"
    t2(v, a, f"free_fwd_{i}_0_{v}.mp3")
    t2(v, b, f"free_fwd_{i}_1_{v}.mp3")
for i, c in enumerate(D["chunking"]):
    v = "en-US-JennyNeural"
    t2(v, " ".join(c["chunks"]), f"free_chk_{i}_full_{v}.mp3")
    for j, seg in enumerate(c["chunks"]):
        t2(v, seg, f"free_chk_{i}_c{j}_{v}.mp3")
for i, L in enumerate(D["memoryLadders"]):
    v = "en-US-JennyNeural"
    for j, s in enumerate(L["levels"]):
        t2(v, s, f"free_ml_{i}_{j}_{v}.mp3")
for i, bb in enumerate(D["backwardBuildups"]):
    v = "en-US-JennyNeural"
    for j, s in enumerate(bb["steps"]):
        t2(v, s, f"free_bb_{i}_{j}_{v}.mp3")
for i, e in enumerate(D["errorCorrection"]):
    v = "en-US-JennyNeural"
    t2(v, e["prompt"], f"free_ec_{i}_prompt_{v}.mp3")
    t2(v, e["fix"],    f"free_ec_{i}_fix_{v}.mp3")

# 8. Lead-in · paragraphs, vocab, comprehension questions
L = D["leadIn"]
v = L["voice"]
for i, p in enumerate(L["paragraphs"]):
    t2(v, p, f"free_lead_p{i}_{v}.mp3")
for i, vo in enumerate(L["vocab"]):
    t2(v, vo["term"], f"free_lead_v{i}_{v}.mp3")
for i, q in enumerate(L["comprehension"]):
    t2(v, q["q"], f"free_lead_q{i}_{v}.mp3")

# 9. Pronunciation Lab
PL = D["pronunciationLab"]
vp = PL["voice"]
for b in PL["blocks"]:
    for i, it in enumerate(b["items"]):
        if b["id"] == "weak-forms":
            t2(vp, it["weak"], f"free_pron_{b['id']}_{i}_{vp}.mp3")
        elif b["id"] == "contractions":
            t2(vp, it["contracted"], f"free_pron_{b['id']}_{i}_{vp}.mp3")
        elif b["id"] == "endings":
            t2(vp, it["target"], f"free_pron_{b['id']}_{i}_{vp}.mp3")
        elif b["id"] == "linking":
            t2(vp, it["model"], f"free_pron_{b['id']}_{i}_{vp}.mp3")
        elif b["id"] == "sentence-stress":
            clean = re.sub(r"\*\*([^*]+)\*\*", r"\1", it["marked"])
            t2(vp, clean, f"free_pron_{b['id']}_{i}_{vp}.mp3")
        elif b["id"] == "speech-rate":
            t2(vp, it["text"], f"free_pron_{b['id']}_{i}_{vp}.mp3")
        elif b["id"] == "shadowing":
            t2(vp, it["text"], f"free_pron_{b['id']}_{i}_{vp}.mp3")
        elif b["id"] == "accent-recognition":
            for vi, voice in enumerate(it["voices"]):
                t2(voice, it["text"], f"free_pron_{b['id']}_{i}_{vi}_{voice}.mp3")

# 10. Spot the Difference
for i, s in enumerate(D["spotTheDifference"]):
    t2("en-US-JennyNeural", s["orig"], f"free_spot_{i}_o_en-US-JennyNeural.mp3")
    t2("en-US-JennyNeural", s["bad"],  f"free_spot_{i}_b_en-US-JennyNeural.mp3")

# 11. Forward Build-ups
for i, fb in enumerate(D["forwardBuildUps"]):
    for j, s in enumerate(fb["steps"]):
        t2("en-US-JennyNeural", s, f"free_fb_{i}_{j}_en-US-JennyNeural.mp3")

# 12. Re-diagnostic
for i, r in enumerate(D["rediagItems"]):
    t2(r["voice"], r["text"], f"free_rediag_{i}_{r['voice']}.mp3")

# 13. Memory interviews
for it in D["memoryInterviews"]:
    for i, q in enumerate(it["questions"], 1):
        t2(it["voice"], q, f"{it['id']}_q{i:02d}_{it['voice']}.mp3")

print(f"Pending: {len(tasks)} files")

SEM = asyncio.Semaphore(5)  # 5 concurrent TTS requests

async def synth(voice, text, out, retries=3):
    async with SEM:
        for attempt in range(retries):
            try:
                comm = edge_tts.Communicate(text, voice)
                await comm.save(str(out))
                if out.stat().st_size > 0:
                    print(f"  ✓ {out.name}", flush=True)
                    return
                else:
                    out.unlink(missing_ok=True)
                    raise RuntimeError("0 bytes")
            except Exception as ex:
                if attempt < retries - 1:
                    await asyncio.sleep(5 * (attempt + 1))
                else:
                    print(f"  ✗ {out.name} :: {ex}", flush=True)

async def main():
    await asyncio.gather(*[synth(v, t, o) for v, t, o in tasks])

asyncio.run(main())
print("\n[done]")
