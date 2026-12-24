"""Account-scoped progress for the local SQLite test server."""

import json
from datetime import datetime, timezone
from urllib.parse import parse_qs, urlsplit
from homework_reviews import submit


def lesson_progress(handler, db, role, student_id, lesson, command=None):
    if role != "student" and not (role == "teacher" and command is None):
        return handler.respond(None, status=403)
    if not isinstance(lesson, str) or len(lesson) > 512 or not lesson.startswith("/lingua-boost-lab/"):
        return handler.respond(None, status=400)
    url = urlsplit(lesson)
    if url.path != lesson or ".." in url.path.split("/"):
        return handler.respond(None, status=400)
    lesson = lesson.removesuffix("/index.html").rstrip("/")
    db.execute("""CREATE TABLE IF NOT EXISTS local_student_lesson_progress (
        student_id TEXT NOT NULL, lesson TEXT NOT NULL, generation INTEGER NOT NULL,
        answers TEXT NOT NULL, PRIMARY KEY (student_id, lesson)
    )""")
    if command is not None:
        db.execute("BEGIN IMMEDIATE")
    row = db.execute(
        "SELECT generation, answers FROM local_student_lesson_progress WHERE student_id=? AND lesson=?",
        (student_id, lesson),
    ).fetchone()
    generation, answers = (row[0], json.loads(row[1])) if row else (0, {})
    if command is not None:
        if command.get("generation") != generation:
            return handler.respond({"generation": generation, "state": answers}, status=409)
        if command.get("reset") is True:
            generation += 1
            answers = {}
        else:
            changes, removed = command.get("changes"), command.get("removed")
            if not isinstance(changes, dict) or not isinstance(removed, list) or any(
                not isinstance(key, str) for key in removed
            ):
                return handler.respond(None, status=400)
            for key in removed:
                answers.pop(key, None)
            answers.update(changes)
        db.execute(
            "INSERT OR REPLACE INTO local_student_lesson_progress VALUES (?, ?, ?, ?)",
            (student_id, lesson, generation, json.dumps(answers)),
        )
        db.commit()
    return handler.respond({"generation": generation, "state": answers})


def homework_status(handler, db, role, student_id, command):
    if role != "student":
        return handler.respond(None, status=403)
    assignment_id = command.get("assignment")
    status = command.get("status")
    if type(assignment_id) is not int or not 0 < assignment_id < 2**63 or status not in ("started", "submitted"):
        return handler.respond(None, status=400)
    topic = "local-student-materials:" + student_id
    db.execute("BEGIN IMMEDIATE")
    row = db.execute("SELECT body FROM events WHERE id=? AND topic=?", (assignment_id, topic)).fetchone()
    assignment = json.loads(row[0]) if row else {}
    if db.execute("""SELECT 1 FROM events WHERE topic=? AND json_extract(body,'$.kind')='withdraw'
                     AND json_extract(body,'$.assignment')=?""", (topic, assignment_id)).fetchone():
        return handler.respond(None, status=410)
    if assignment.get("kind") != "homework" or not isinstance(assignment.get("url"), str):
        return handler.respond(None, status=404)
    url = urlsplit(assignment["url"])
    if url.path != command.get("lesson") or parse_qs(url.query).get("labModule") != [command.get("module")]:
        return handler.respond(None, status=400)
    previous = db.execute(
        """SELECT body FROM events WHERE topic=? AND json_extract(body, '$.kind')='homework-status'
           AND json_extract(body, '$.assignment')=? ORDER BY id DESC LIMIT 1""",
        (topic, assignment_id),
    ).fetchone()
    if not previous and status == "submitted":
        return handler.respond(None, status=409)
    if previous:
        latest = json.loads(previous[0])
        if status == "started":
            return handler.respond(latest)
        return submit(handler, db, topic, command, latest)
    event = {
        "kind": "homework-status", "assignment": assignment_id, "status": status,
        "at": datetime.now(timezone.utc).isoformat(),
    }
    db.execute("INSERT INTO events (topic, body) VALUES (?, ?)", (topic, json.dumps(event)))
    db.commit()
    return handler.respond(event)
