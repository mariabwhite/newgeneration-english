#!/usr/bin/env bash
# Build all audio files for taisiya-06-bermuda-triangle
# voice: en-GB-SoniaNeural (warm British female, Bella-adjacent)
set -e
BASE="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$BASE/assets/audio"
mkdir -p "$OUT"
V="en-GB-SoniaNeural"
RATE="-10%"

say(){ local file="$1"; shift; local text="$*"; if [[ -s "$OUT/$file" ]]; then echo "skip $file"; return; fi; edge-tts -v "$V" --rate="$RATE" --text "$text" --write-media "$OUT/$file" >/dev/null && echo "ok   $file"; }

# ---- place names (5 single utterances) ----
say pron-pl-01-bermuda-triangle.mp3 "Bermuda Triangle."
say pron-pl-02-atlantic-ocean.mp3 "Atlantic Ocean."
say pron-pl-03-florida.mp3 "Florida."
say pron-pl-04-bermuda.mp3 "Bermuda."
say pron-pl-05-puerto-rico.mp3 "Puerto Rico."

# ---- 8 target vocab words ----
say vocab-01-remote.mp3 "remote."
say vocab-02-magnetic.mp3 "magnetic."
say vocab-03-bizarre.mp3 "bizarre."
say vocab-04-cause.mp3 "cause."
say vocab-05-vanish.mp3 "vanish."
say vocab-06-kidnap.mp3 "kidnap."
say vocab-07-human.mp3 "human."
say vocab-08-crash.mp3 "crash."

# ---- fill-gap narration (~1:10) ----
say fill-gap.mp3 "Listen to the eight collocations. One. A remote island. Two. Cause many problems. Three. Bizarre disappearances. Four. Vanish into thin air. Five. Magnetic field. Six. Plane crashes. Seven. Kidnap humans. Eight. Human error."

# ---- four theories reading (~2:10) ----
say theories-reading.mp3 "Four theories about the Bermuda Triangle. Theory one, the scientific explanation. Scientists have tried to explain why ships and planes vanished into thin air in the Bermuda Triangle. They believe that gas bubbles can come out of the sea in this area. They may cause problems to the ships and planes. Another explanation is that a strong magnetic field makes navigation instruments stop working. Still, these theories don't make it clear why the crews abandoned their vehicles and disappeared. Theory two, weather and mistakes. One research librarian called Lawrence Kusche devoted many years to studying the bizarre disappearances in the Bermuda Triangle. After he had analysed all the cases, he came to the conclusion that bad weather, human error and poor equipment caused plane crashes and ships disappearing. Not all people agree with the researcher and tend to believe in more mysterious explanations. Theory three, the underwater city. In 1974 an American writer Charles Berlitz published his book about the Bermuda Triangle. In the book he gave his own explanation of the mystery. The writer thought that Atlantis pulled the ships and planes into the ocean. Atlantis is the name of a legendary lost city. It is believed that this city was located on an island that sank in the ocean long ago. Theory four, monsters and aliens. People have come up with many interesting explanations of the mystery of the Bermuda Triangle. Some think that strange creatures from space appear in the Bermuda Triangle and kidnap humans for their experiments. Others believe that we must look for the creatures not in space, but underwater. Sea monsters could be living in the deep waters in the Triangle and cause problems to the people sailing and flying through it."

# ---- podcast ~2:17 ----
say podcast-bermuda.mp3 "Welcome to today's episode of Bermuda Explained. Many people think the Bermuda Triangle is one of the most dangerous places in the sea. But is that actually true? Let's take a closer look. First, the Bermuda Triangle is a very busy area. Hundreds of ships sail through it every day, and many planes fly over it. So when something happens, people talk about it. But the number of bizarre disappearances here is not higher than in other busy areas of the ocean. In fact, world statistics show that the Triangle is not more dangerous than any other place. Second, yes, the magnetic field here is unusual. It is one of the few places on Earth where a compass doesn't always point to magnetic north. But that doesn't mean planes just vanish into thin air. Modern ships and planes don't depend only on compasses. Third, the Atlantic Ocean is full of tropical storms, and some of them pass through the Triangle. That's a real danger for sailors, but not a mystery. Also, the deepest place in the Atlantic Ocean is located right in the Triangle. Sometimes, when a ship sinks there, we simply can't find it, because the water is just too deep. So, is Bermuda dangerous for tourists? The answer is a clear no. Visit the pink beaches. Ride a scooter around the island. Enjoy the quiet capital, Hamilton. And when you come home, tell your friends what the Triangle really is: a beautiful corner of the ocean, not a monster from a horror story. Don't be afraid. Bermuda is waiting."

# ---- homework 4 teens ~2:58 ----
say homework-places.mp3 "We asked four teenagers from our Lab to describe one famous mystery place in the world. Guess which place each teen is talking about. First, Mike. Hi, I'm Mike. The place I want to tell you about is very old. It's a big circle of stones in England. Nobody really knows who built it or why. Scientists think the stones are more than four thousand years old. Some people say it was used for ceremonies, others think it was an ancient calendar. It's one of the most famous old monuments in Europe. Next, Juliana. Hello, I'm Juliana. My place is very strange. It's a group of enormous pictures in a desert in Peru. You can only see them from a plane, because they are huge. The locals drew birds, monkeys, and long straight lines in the dry ground. Nobody knows what they are for. Some say they were messages for aliens, but that's probably a joke. Then Leo. Hey, I'm Leo. I want to tell you about a small forest in Poland. The trees in it grow in a very weird way: they are all bent at the bottom, as if someone pushed them when they were young. There are about four hundred bent trees. Some scientists say gravity could be the cause, but others think humans did it on purpose. And finally, Aiko. Hi, I'm Aiko. My favourite place is a remote island in the ocean, thousands of kilometres from any country. It is famous for about seven hundred huge stone statues that stand all over the island. They have very big heads and serious faces. The island is called Easter Island, and even today scientists ask: how did people build those statues so long ago?"

echo
echo "== audio built =="
ls -la "$OUT"
