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
