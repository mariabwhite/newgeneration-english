from contextlib import closing
from datetime import datetime, timezone
from functools import partial
from http.cookies import SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import os
import secrets
import sqlite3
from urllib.parse import parse_qs, urlencode, urlsplit

ROOT = Path(__file__).resolve().parent
SITE = ROOT.parent
DB = Path.home() / '.nge-local-lessons.sqlite3'
if os.environ.get("NGE_PREVIEW_DB"):
    DB = Path(os.environ["NGE_PREVIEW_DB"]).resolve(strict=True)
    if DB.is_relative_to(SITE) or not DB.is_file():
        raise ValueError("Preview database must be a file outside the served directory")
TEACHER = '/cabinet/teacher-lab.html'
LESSON = '/lingua-boost-lab/b1/space-explorers-english.html'
STUDENT = {
    'id': 'test-student',
    'name': 'Тестовый ученик',
    'level': 'B1',
    'lessons': [],
    'materials': {'external_links': [{'url': LESSON + '?role=student', 'label': 'Space Explorers · B1'}]},
}
CABINET_DATA = {'teacher': {'name': 'Тестовый преподаватель'}, 'students': [STUDENT]}
PREMIUM_PATHS = {
    urlsplit(item['url']).path.removesuffix('index.html').rstrip('/')
    for item in json.loads((SITE / 'lingua-boost-lab/premium-lessons.json').read_text(encoding='utf-8'))
}


# This local preview keeps large PNGs in Git instead of duplicating them on disk.
preview_images = {}
if os.environ.get("NGE_PREVIEW_DB"):
    import subprocess
    from threading import Lock

    git = ["git", "--no-lazy-fetch", "-C", str(SITE)]
    tree = subprocess.check_output([*git, "ls-tree", "-rz", "HEAD"])
    for entry in tree.split(b"\0"):
        if not entry.lower().endswith(b".png"):
            continue
        header, name = entry.split(b"\t", 1)
        mode, kind, oid = header.split()
        if mode in (b"100644", b"100755") and kind == b"blob":
            preview_images[name.decode("utf8").casefold()] = oid
    image_lock = Lock()
    reader = None

    def read_image(oid):
        global reader
        with image_lock:
            if reader is None or reader.poll() is not None:
                reader = subprocess.Popen([*git, "cat-file", "--batch"], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
            reader.stdin.write(oid + b"\n")
            reader.stdin.flush()
            info = reader.stdout.readline().split()
            if len(info) != 3 or info[:2] != [oid, b"blob"]:
                return None
            data = reader.stdout.read(int(info[2]))
            if reader.stdout.read(1) != b"\n":
                return None
            return data

ThreadingHTTPServer.request_queue_size = 128

class LocalHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Content-Security-Policy',
                         "connect-src 'self'; frame-src 'self'; form-action 'self'; object-src 'none'")
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def respond(self, body, content_type='application/json', status=200, token=None, cookie='local_lab'):
        data = json.dumps(body).encode() if content_type == 'application/json' else body
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(data)))
        if token is not None:
            suffix = '; Max-Age=0' if not token else ''
            self.send_header('Set-Cookie', f'{cookie}={token}; Path=/; HttpOnly; SameSite=Strict{suffix}')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(data)

    def redirect(self, target):
        self.send_response(303)
        self.send_header('Location', target)
        self.end_headers()

    def role(self, db, cookie='local_lab'):
        cookies = SimpleCookie(self.headers.get('Cookie', ''))
        token = cookies.get(cookie)
        row = token and db.execute('SELECT role FROM sessions WHERE token = ?', (token.value,)).fetchone()
        return row[0] if row else None

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        target = Path(self.translate_path(self.path)).resolve()
        if not target.is_relative_to(SITE) or any(part.startswith('.') or part.lower() == 'scripts' for part in target.relative_to(SITE).parts):
            return self.send_error(404)
        if target.suffix.lower() == '.png' and not target.exists():
            oid = preview_images.get(target.relative_to(SITE).as_posix().casefold())
            if oid:
                image = read_image(oid)
                if image is not None:
                    return self.respond(image, 'image/png')
            return self.send_error(404)
        url = urlsplit(self.path)
        params = parse_qs(url.query)
        path = url.path
        if path.startswith('/cabinet/') and (SITE / (path.lstrip('/') + '.html')).is_file():
            path += '.html'
        with closing(sqlite3.connect(DB)) as db:
            role = self.role(db)
            if path == '/__test/client.js':
                self.respond((ROOT / 'local-lesson-client.js').read_bytes(), 'text/javascript')
                return
            if path.startswith('/__test/'):
                if not role:
                    return self.respond(None, status=403)
                if path == '/__test/cabinet':
                    return self.respond(CABINET_DATA)
                if path == '/__test/state':
                    room = params.get('room_id', [''])[0]
                    lesson = params.get('lesson_path', [''])[0]
                    rows = db.execute(
                        'SELECT body FROM lesson_state WHERE (? = ? OR room = ?) AND (? = ? OR lesson = ?) '
                        'ORDER BY updated_at DESC LIMIT ?',
                        (room, '', room, lesson, '', lesson, min(200, int(params.get('limit', ['200'])[0]))),
                    ).fetchall()
                    return self.respond([json.loads(body) for (body,) in rows])
                if path == '/__test/events':
                    topic = params['topic'][0]
                    if 'after' not in params:
                        last = db.execute('SELECT coalesce(max(id), 0) FROM events').fetchone()[0]
                        return self.respond({'last': last, 'events': []})
                    rows = db.execute(
                        'SELECT id, body FROM events WHERE topic = ? AND id > ? ORDER BY id LIMIT 200',
                        (topic, params['after'][0]),
                    ).fetchall()
                    return self.respond({'events': [[row_id, json.loads(body)] for row_id, body in rows]})
                if path == '/__test/submissions' and role == 'teacher':
                    room = params.get('room', [''])[0]
                    rows = db.execute(
                        'SELECT body FROM submissions WHERE room = ? OR ? = ? ORDER BY id DESC LIMIT ?',
                        (room, room, '', min(100, int(params.get('limit', ['50'])[0]))),
                    )
                    return self.respond([json.loads(body) for (body,) in rows])
                return self.respond(None, status=403)

            if path.removesuffix('index.html').rstrip('/') in PREMIUM_PATHS and self.role(db, 'local_premium') != 'premium':
                return self.redirect('/lingua-boost-lab/login.html?' + urlencode({'next': self.path}))

        protected_role = 'teacher' if path in {TEACHER, '/cabinet/teacher.html', '/cabinet/teacher-live.html'} else None
        if path.startswith('/lingua-boost-lab/') and 'sync' in params:
            protected_role = 'teacher' if params.get('role') == ['teacher'] else 'student'
        if protected_role and role != protected_role:
            return self.redirect('/cabinet/?' + urlencode({'next': self.path}))

        file = Path(self.translate_path(path))
        if file.is_dir():
            file /= 'index.html'
        if file.suffix == '.html' and file.is_file():
            body = file.read_bytes().replace(b'https://newgeneration-english.ru/', b'http://127.0.0.1:8000/')
            body = body.replace(
                b'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js',
                b'/cabinet/assets/vendor/supabase.js',
            )
            body = body.replace(b'</head>', b'<script src="/__test/client.js"></script></head>', 1)
            return self.respond(body, 'text/html; charset=utf-8')
        super().do_GET()

    def do_POST(self):
        path = urlsplit(self.path).path
        size = int(self.headers.get('Content-Length', 0))
        if not 0 < size <= 65536:
            return self.respond(None, status=400)
        raw = self.rfile.read(size)
        with closing(sqlite3.connect(DB)) as db, db:
            if path == '/__test/login':
                password = json.loads(raw).get('password', '')
                match = db.execute('SELECT role FROM accounts WHERE password = ?', (password,)).fetchone()
                if not match:
                    return self.respond(None)
                role = match[0]
                token = secrets.token_urlsafe(32)
                db.execute('INSERT INTO sessions VALUES (?, ?)', (token, role))
                db.commit()
                session = {'role': 'teacher', 'name': CABINET_DATA['teacher']['name']} if role == 'teacher' else {
                    'role': 'family', 'studentId': STUDENT['id'], 'name': STUDENT['name'],
                }
                return self.respond({'session': session, 'data': CABINET_DATA}, token=token)
            if path == '/__test/premium':
                password = json.loads(raw).get('password', '')
                if not db.execute('SELECT 1 FROM accounts WHERE password = ?', (password,)).fetchone():
                    return self.respond(False)
                token = secrets.token_urlsafe(32)
                db.execute("INSERT INTO sessions VALUES (?, 'premium')", (token,))
                db.commit()
                return self.respond(True, token=token, cookie='local_premium')

            role = self.role(db)
            if path in {'/__test/logout', '/__test/premium-logout'}:
                cookie = 'local_lab' if path == '/__test/logout' else 'local_premium'
                cookies = SimpleCookie(self.headers.get('Cookie', ''))
                if cookie in cookies:
                    db.execute('DELETE FROM sessions WHERE token = ?', (cookies[cookie].value,))
                    db.commit()
                return self.respond(None, token='', cookie=cookie)
            if not role:
                return self.respond(None, status=403)
            body = json.loads(raw)
            if path == '/__test/events':
                db.execute('INSERT INTO events (topic, body) VALUES (?, ?)', (body['topic'], json.dumps(body)))
            elif path == '/__test/submissions':
                body['student_role'] = role
                body['created_at'] = datetime.now(timezone.utc).isoformat()
                db.execute('INSERT INTO submissions (room, body) VALUES (?, ?)', (body['room_id'], json.dumps(body)))
            elif path == '/__test/state':
                if role == 'student':
                    body['updated_at'] = datetime.now(timezone.utc).isoformat()
                    db.execute(
                        'INSERT INTO lesson_state VALUES (?, ?, ?, ?) ON CONFLICT(room, lesson) '
                        'DO UPDATE SET updated_at = excluded.updated_at, body = excluded.body',
                        (body['room_id'], body['lesson_path'], body['updated_at'], json.dumps(body)),
                    )
            elif path == '/__test/state-reset':
                if role == 'student':
                    db.execute('DELETE FROM lesson_state WHERE room = ? AND lesson = ?',
                               (body['room_id'], body['lesson_path']))
            else:
                return self.respond(None, status=404)
        self.respond(None)


if __name__ == '__main__':
    with closing(sqlite3.connect(DB)) as db, db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS accounts (role TEXT PRIMARY KEY, password TEXT NOT NULL);
            INSERT OR IGNORE INTO accounts VALUES ('teacher', '1111'), ('student', '2222');
            CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, role TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, topic TEXT NOT NULL, body TEXT NOT NULL);
            CREATE INDEX IF NOT EXISTS events_topic_id ON events(topic, id);
            CREATE TABLE IF NOT EXISTS submissions (id INTEGER PRIMARY KEY, room TEXT NOT NULL, body TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS lesson_state (
                room TEXT NOT NULL, lesson TEXT NOT NULL, updated_at TEXT NOT NULL, body TEXT NOT NULL,
                PRIMARY KEY (room, lesson)
            );
        """)
    handler = partial(LocalHandler, directory=str(SITE))
    with ThreadingHTTPServer(('127.0.0.1', 8000), handler) as server:
        server.serve_forever()
