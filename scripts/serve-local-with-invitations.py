"""Enable the global Vue invitation component on the existing local test server."""

import argparse
from local_access import allowed, inventory
from pathlib import Path
from local_lesson_progress import homework_status, lesson_progress
from homework_reviews import reviews, now
from lesson_schedule import schedule

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("server", type=Path, help="Path to the local serve-local.py")
parser.add_argument("--two-students", action="store_true", help="Second synthetic account in the isolated test database")
args = parser.parse_args()
source = args.server.resolve(strict=True)
code = source.read_text(encoding="utf-8-sig")
code = code.replace("size <= 65536", "size <= (8388608 if path in ('/__test/reviews','/__test/homework-status') else 65536)")
if args.two_students:
    if "DB = Path(__file__).parent" not in code:
        raise SystemExit("Use review-server.py for the isolated second account")
    code = code.replace("PREMIUM_PATHS = {", """
CABINET_DATA['students'].append(dict(STUDENT, id='test-second', name='Student 2'))
PREMIUM_PATHS = {""").replace("('student', '2222');", "('student', '2222'), ('student2', '3333');")

# Resolve the student from the server session on every request. The browser can
# select another account only in the authenticated teacher view.
code = code.replace("            role = self.role(db)", """
            identity = self.role(db)
            role = 'student' if identity == 'student2' else identity
            student = CABINET_DATA['students'][int(identity == 'student2')]
            cabinet = CABINET_DATA if role == 'teacher' else dict(CABINET_DATA, students=[student])""")
code = code.replace("return self.respond(CABINET_DATA)", "return self.respond(cabinet)")
code = code.replace("                session = {'role': 'teacher'", """
                student = CABINET_DATA['students'][int(role == 'student2')]
                cabinet = CABINET_DATA if role == 'teacher' else dict(CABINET_DATA, students=[student])
                session = {'role': 'teacher'""").replace("'data': CABINET_DATA", "'data': cabinet")
code = code.replace("'studentId': STUDENT['id'], 'name': STUDENT['name']", "'studentId': student['id'], 'name': student['name']")
marker = "            return self.respond(body, 'text/html; charset=utf-8')"
if code.count(marker) != 1:
    raise SystemExit("Local server HTML response hook not found")

script = b'<script type="module" src="/cabinet/local-lesson-invite.js?v=4"></script>'
cabinet_link = (
    '<link id="lesson-dialog-styles" rel="stylesheet" href="/cabinet/lesson-dialogs.css?v=2">'
    '<a id="lessonCabinetLink" class="lesson-cabinet-link" href="/cabinet/{role}.html">My dashboard</a>'
)
injection = (
    f"            invitation_script = {script!r}\n"
    # Exported previews can set a file:// base. Only qualify our own scripts.
    "            if b'<base href=\"file:' in body.lower():\n"
    "                host = 'localhost' if self.headers.get('Host','').split(':')[0] == 'localhost' else '127.0.0.1'\n"
    "                origin = f'http://{host}:{self.server.server_port}'.encode()\n"
    "                body = body.replace(b'src=\"/__test/client.js\"', b'src=\"' + origin + b'/__test/client.js\"', 1)\n"
    "                invitation_script = invitation_script.replace(b'src=\"/', b'src=\"' + origin + b'/')\n"
    "            lesson_path = path.removeprefix('/lingua-boost-lab/').strip('/')\n"
    "            if path.startswith('/lingua-boost-lab/') and '/' in lesson_path and role in ('teacher', 'student'):\n"
    "                if b'lab-persist.js' not in body:\n"
    "                    invitation_script += b'<script defer src=\"/lingua-boost-lab/assets/lab-persist.js\"></script>'\n"
    "            if path.startswith('/lingua-boost-lab/') and (b'lab-sync.js' in body or b'lab-persist.js' in body):\n"
    "                if b'lab-vocab-builder.js' not in body:\n"
    "                    invitation_script += b'<script defer src=\"/lingua-boost-lab/assets/lab-vocab-builder.js\"></script>'\n"
    "                if b'lab-clean-bottom-dock.js' not in body:\n"
    "                    invitation_script += b'<script defer data-vocabulary-only src=\"/lingua-boost-lab/assets/lab-clean-bottom-dock.js\"></script>'\n"
    "            if path.startswith('/lingua-boost-lab/') and '/' in lesson_path and role in ('teacher', 'student'):\n"
    f"                invitation_script += {cabinet_link!r}.format(role=role).encode('utf-8')\n"
    "            end = body.lower().rfind(b'</body>')\n"
    "            if end < 0: end = len(body)\n"
    "            body = body[:end] + invitation_script + body[end:]\n"
)
get_marker = "            if path == '/__test/client.js':"
post_marker = "\n            if path == '/__test/events':"
if code.count(get_marker) != 1 or code.count(post_marker) != 1:
    raise SystemExit("Local server progress hooks not found")
code = code.replace(get_marker, '''
            if path == '/__test/calendar':
                return schedule(self, db, role, cabinet, SITE)
            if path == '/__test/lessons' and role == 'teacher':
                return self.respond(inventory(SITE))
            if path == '/__test/reviews':
                return reviews(self, db, role, cabinet, SITE, params)
            if role == 'teacher':
                target = params.get('student', [''])[0] or params.get('topic', [''])[0].partition(':')[2]
                student = next((s for s in cabinet['students'] if s['id'] == target), student)
            if path in ('/__test/events', '/__test/state'):
                query = {key: values[0] for key, values in params.items()}
                if not allowed(db, role, student['id'], path, query):
                    return self.respond(None, status=403)
                if role == 'student' and query.get('topic') == 'lab-firehose-v1':
                    return self.respond({'last': 0, 'events': []})
                if role == 'student' and path == '/__test/state' and query['room_id'].startswith(('solo-', 'student-')):
                    params['room_id'] = [student['id'] + ':' + query['room_id']]
                if path == '/__test/events' and query.get('history') == 'chat':
                    rows = db.execute(
                        "SELECT id, body FROM events WHERE topic=? AND id>? AND json_extract(body, '$.event')='lesson-chat' ORDER BY id LIMIT 200",
                        (query['topic'], query.get('after', '0')))
                    return self.respond({'events': [[i, json.loads(raw)] for i, raw in rows]})
            if path == '/__test/lesson-progress':
                return lesson_progress(self, db, role, student['id'], params.get('lesson', [''])[0])
''' + get_marker)
code = code.replace(post_marker, '''
            if role == 'teacher' and isinstance(body, dict):
                target = str(body.get('topic', '')).partition(':')[2]
                student = next((s for s in cabinet['students'] if s['id'] == target), student)
            if not allowed(db, role, student['id'], path, body, write=True):
                return self.respond(None, status=403)
            if path == '/__test/calendar':
                return schedule(self, db, role, cabinet, SITE, body)
            if path == '/__test/reviews':
                return reviews(self, db, role, cabinet, SITE, {}, body)
            if path == '/__test/events' and body.get('kind') in ('homework','withdraw'):
                body['at'] = now()
            if role == 'student' and path in ('/__test/state','/__test/state-reset') and body['room_id'].startswith(('solo-', 'student-')):
                body['room_id'] = student['id'] + ':' + body['room_id']
            if path == '/__test/lesson-progress':
                return lesson_progress(self, db, role, student['id'], body.get('lesson'), body)
            if path == '/__test/homework-status':
                return homework_status(self, db, role, student['id'], body)
''' + post_marker)
exec(compile(code.replace(marker, injection + marker), str(source), "exec"), {
    "__file__": str(source),
    "__name__": "__main__",
    "allowed": allowed,
    "inventory": inventory,
    "lesson_progress": lesson_progress,
    "homework_status": homework_status,
    "reviews": reviews, "now": now,
    "schedule": schedule,
})
