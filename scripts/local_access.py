"""Access rules for the single-family local demo."""
import json
import re
from functools import lru_cache
from html import unescape
from urllib.parse import parse_qs, urlsplit


@lru_cache(maxsize=1)
def inventory(site):
    root = site / "lingua-boost-lab"
    result = []
    for file in sorted(root.rglob("*.html")):
        path = file.relative_to(root)
        if len(path.parts) < 2 or path.parts[0] == "assets" or ".homework" in path.parts:
            continue
        if file.name in ("scripts.html", "_ttsmp3_dump.html"):
            continue
        with file.open(encoding="utf-8-sig", errors="replace") as stream:
            title = re.search(r"<title[^>]*>(.*?)</title>", stream.read(32768), re.I | re.S)
        result.append({"path": path.as_posix().removesuffix("index.html"),
                       "title": unescape(title[1].strip()) if title else path.as_posix()})
    return result


def invited(db, student, room):
    if not isinstance(room, str) or not room:
        return False
    rows = db.execute("SELECT body FROM events WHERE topic=? ORDER BY id DESC",
                      ("local-cabinet-lesson:" + student,))
    for (raw,) in rows:
        item = json.loads(raw)
        if item.get("closed") == room:
            return False
        url = item.get("url")
        if isinstance(url, str) and parse_qs(urlsplit(url).query).get("sync") == [room]:
            return True
    return False


def allowed(db, role, student, path, data, write=False):
    if role not in ("teacher", "student") or not isinstance(data, dict):
        return False
    if path in ("/__test/state", "/__test/state-reset", "/__test/submissions"):
        room = data.get("room_id")
        return role == "teacher" or (isinstance(room, str) and
            (room.startswith(("solo-", "student-")) or invited(db, student, room)))
    if path != "/__test/events":
        return True
    topic = data.get("topic")
    if not isinstance(topic, str):
        return False
    if topic == "local-cabinet-lesson:" + student:
        return not write or role == "teacher"
    if topic == "local-student-materials:" + student:
        return (not write or data.get("kind") in ("word", "vocabulary-module") or
                (role == "teacher" and data.get("kind") in ("homework", "withdraw")))
    if topic == "lab-firehose-v1":
        if role == "teacher":
            return True
        if not write:
            return True
        if data.get("event") not in ("lesson-open", "dom-state", "section-submit", "nav-sync"):
            return False
    elif topic.startswith(("lab-sync:", "lesson-board:")):
        if role != "teacher" and not invited(db, student, topic.split(":", 1)[1]):
            return False
        if topic.startswith("lesson-board:"):
            return not write or data.get("event") in ("stroke", "clear", "undo")
        if write and role != "teacher" and data.get("event") not in ("lesson-chat", "dom-state", "section-submit", "scroll-to"):
            return False
    else:
        return False
    if not write:
        return True
    payload = data.get("payload")
    if not isinstance(payload, dict) or payload.get("role", role) not in (role, "solo" if role == "student" else role):
        return False
    if data.get("event") == "lesson-chat":
        message = payload.get("text")
        if not isinstance(message, str) or not 0 < len(message.strip()) <= 1000:
            return False
    payload["role"] = role
    return True
