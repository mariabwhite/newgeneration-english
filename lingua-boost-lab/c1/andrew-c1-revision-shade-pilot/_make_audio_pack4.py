"""Pack 4 · TOEFL 2026 Listening + Speaking · Maria's authored neutral scenarios.
Generates:
  b1-l1-new-01..04.mp3  — Listen & Choose a Response (4 short prompts)
  b1-l2-new.mp3         — Conversation (student + employee, study room / AC)
  b1-l3-new.mp3         — Announcement (outdoor event moved to sports hall)
  b1-l4-new.mp3         — Academic Talk (why different materials respond to sunlight)
  b1-s1-new-01..07.mp3  — Listen & Repeat (7 progressively complex sentences)
  b1-s2-new-01..04.mp3  — Take an Interview (4 Q prompts, technology topic)
"""
import asyncio, pathlib, sys, time
import edge_tts

sys.stdout.reconfigure(encoding="utf-8")
HERE = pathlib.Path(__file__).parent
AUDIO = HERE / "audio"
AUDIO.mkdir(exist_ok=True)

GB_F = "en-GB-SoniaNeural"
GB_M = "en-GB-RyanNeural"
US_F = "en-US-JennyNeural"
US_M = "en-US-GuyNeural"

CLIPS = [
    # ===== L1 · Choose a Response · 4 everyday prompts =====
    {"file": "b1-l1-new-01.mp3", "voice": US_F, "rate": "-2%", "text": "Has the shipment arrived yet?"},
    {"file": "b1-l1-new-02.mp3", "voice": GB_M, "rate": "-2%", "text": "Would you mind closing the window?"},
    {"file": "b1-l1-new-03.mp3", "voice": US_M, "rate": "-2%", "text": "Why has the lecture been postponed?"},
    {"file": "b1-l1-new-04.mp3", "voice": GB_F, "rate": "-2%", "text": "Did you manage to contact the supplier?"},

    # ===== L2 · Conversation · study room / air conditioning =====
    {
        "file": "b1-l2-new.mp3",
        "voice": US_F,
        "rate": "-4%",
        "text": (
            "Student. Hi. I reserved a study room for tomorrow afternoon, but I received an email saying it's unavailable. "
            "Employee. That's right. The air conditioning on the second floor has stopped working. We're having it repaired tomorrow. "
            "Student. Is there another room we could use? "
            "Employee. There's one on the third floor, but it's only available after three. "
            "Student. That should be fine. Our group meeting starts at half past three. "
            "Employee. Great. I'll change your reservation and send you a confirmation."
        ),
    },

    # ===== L3 · Announcement · outdoor event moved to sports hall =====
    {
        "file": "b1-l3-new.mp3",
        "voice": GB_F,
        "rate": "-4%",
        "text": (
            "Attention, students. Due to the unusually hot weather, tomorrow's outdoor sports event has been moved to the university sports hall. "
            "The event will begin at ten a.m. as originally planned. Students who have registered do not need to register again. "
            "Please bring a bottle of water and your student ID card."
        ),
    },

    # ===== L4 · Academic Talk · why materials respond differently to sunlight =====
    {
        "file": "b1-l4-new.mp3",
        "voice": GB_M,
        "rate": "-5%",
        "text": (
            "Today, we're going to look at why different materials respond differently to sunlight. "
            "Imagine that we place two similar plastic panels under the same lamp. One panel is white, and the other is black. "
            "After a short period, we may find that the black panel has a higher surface temperature. "
            "One possible explanation is that darker materials tend to absorb more light, while lighter materials tend to reflect more of it. "
            "This principle has practical applications. For example, reflective materials can be used on roofs to reduce the amount of solar energy absorbed by buildings. "
            "However, a lower surface temperature does not necessarily mean that the surrounding air will become cooler to the same extent. "
            "Researchers need to distinguish between these two measurements. "
            "This is why controlled experiments and careful measurements play a pivotal role in scientific research."
        ),
    },

    # ===== S1 · Listen & Repeat · 7 lab-welcome sentences, gradually longer =====
    {"file": "b1-s1-new-01.mp3", "voice": GB_F, "rate": "-5%", "text": "Welcome to our laboratory."},
    {"file": "b1-s1-new-02.mp3", "voice": GB_F, "rate": "-5%", "text": "The computers are on your left."},
    {"file": "b1-s1-new-03.mp3", "voice": GB_F, "rate": "-5%", "text": "All visitors must wear protective glasses."},
    {"file": "b1-s1-new-04.mp3", "voice": GB_F, "rate": "-5%", "text": "The equipment is checked every morning."},
    {"file": "b1-s1-new-05.mp3", "voice": GB_F, "rate": "-5%", "text": "Please make sure that all samples are clearly labelled."},
    {"file": "b1-s1-new-06.mp3", "voice": GB_F, "rate": "-5%", "text": "Researchers use these instruments to measure changes in temperature."},
    {"file": "b1-s1-new-07.mp3", "voice": GB_F, "rate": "-5%", "text": "If you have any questions about the experiment, please speak to the laboratory assistant."},

    # ===== S2 · Take an Interview · 4 question prompts, technology topic =====
    {
        "file": "b1-s2-new-01.mp3", "voice": GB_M, "rate": "-4%",
        "text": "What technology do you use most frequently in your everyday life? How does it help you?",
    },
    {
        "file": "b1-s2-new-02.mp3", "voice": GB_M, "rate": "-4%",
        "text": "Have you ever experienced a problem with a piece of technology? What happened, and how did you solve it?",
    },
    {
        "file": "b1-s2-new-03.mp3", "voice": GB_M, "rate": "-4%",
        "text": (
            "Some people believe that modern technology saves time, "
            "while others think it creates additional problems. What is your opinion?"
        ),
    },
    {
        "file": "b1-s2-new-04.mp3", "voice": GB_M, "rate": "-4%",
        "text": "Do you think artificial intelligence will change the way people work in the future? Explain your opinion.",
    },
]

async def synth_one(clip):
    out = AUDIO / clip["file"]
    for attempt in range(1, 5):
        try:
            communicate = edge_tts.Communicate(clip["text"], clip["voice"], rate=clip.get("rate", "-4%"))
            await communicate.save(str(out))
            size = out.stat().st_size if out.exists() else 0
            if size < 2000:
                if out.exists(): out.unlink()
                raise RuntimeError(f"tiny file {size}B")
            print(f"  ok  {clip['file']}  ({size//1024} KB, {clip['voice']})")
            return True
        except Exception as e:
            print(f"  attempt {attempt} failed for {clip['file']}: {e}")
            time.sleep(5 * attempt)
    print(f"  FAILED {clip['file']}")
    return False

async def main():
    for c in CLIPS:
        out = AUDIO / c["file"]
        if out.exists() and out.stat().st_size > 2000:
            print(f"  skip (exists) {c['file']}")
            continue
        await synth_one(c)

if __name__ == "__main__":
    asyncio.run(main())
