"""Append-only submissions. Teacher drafts are private until a final decision."""
from datetime import datetime, timezone
import json
import re
from html import unescape
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from local_access import inventory

PREFIX = 'local-student-materials:'
MARKS = {'', 'correct', 'error', 'revise', 'partial', 'missing'}


def now():
    return datetime.now(timezone.utc).isoformat()


def schema(db):
    db.execute("""CREATE TABLE IF NOT EXISTS homework_versions (
        assignment INTEGER NOT NULL, version INTEGER NOT NULL, submitted TEXT NOT NULL,
        snapshot TEXT NOT NULL, review TEXT NOT NULL DEFAULT '{}',
        revision INTEGER NOT NULL DEFAULT 0, decision TEXT, published TEXT,
        PRIMARY KEY(assignment,version))""")


def publish(db, topic, aid, status, **details):
    event = dict(kind='homework-status', assignment=aid, status=status, at=now(), **details)
    db.execute('INSERT INTO events(topic,body) VALUES (?,?)', (topic,json.dumps(event)))
    return event


def lesson_keys(path):
    """Only use a declared key when the corresponding lesson handler is present."""
    site = Path(__file__).resolve().parents[1]
    if path.removesuffix('index.html') not in {'/lingua-boost-lab/'+x['path'] for x in inventory(site)}:
        raise ValueError()
    file = site / path.lstrip('/')
    if file.is_dir():
        file /= 'index.html'
    source = file.read_text(encoding='utf-8-sig', errors='replace')
    keys = {}
    def text(fragment):
        return ' '.join(unescape(re.sub('<[^>]*>', '', fragment)).split())
    if 'row.dataset.ans' in source and 'btn.dataset.v' in source and '.mcq-opts' in source:
        pattern = (r'<div class="mcq-row" data-ans="([^"]+)"[^>]*>\s*'
                   r'<p class="mcq-q">(.*?)</p>\s*<div class="mcq-opts">(.*?)</div>')
        for answer, prompt, group in re.findall(pattern,source,re.S):
            choices = re.findall(r'<button data-v="([^"]+)"[^>]*>(.*?)</button>',group,re.S)
            correct = [text(label) for k,label in choices if k.lower()==answer.lower()]
            if len(correct)==1:
                keys[text(prompt),tuple(text(label) for _,label in choices)] = correct[0]
    if '.cloze-in' in source and 'inp.dataset.ans' in source:
        for paragraph in re.findall(r'<p\b[^>]*>(.*?)</p>', source,re.S):
            fields = re.findall(r'<input\b[^>]*>',paragraph)
            if len(fields)!=1 or 'cloze-in' not in fields[0]:
                continue
            key = re.search(r'data-ans="([^"/|—]+)"',fields[0])
            if key:
                keys[text(paragraph.replace(fields[0],' ___ ')),()] = unescape(key[1])
    return keys


def clean_snapshot(groups, module, path):
    if not isinstance(groups,list) or not groups or len(groups)>1000:
        raise ValueError()
    keys = lesson_keys(path)
    output = []
    seen = set()
    for section in groups:
        index = section['index']
        if type(index) is not int or index < 0 or index in seen or (module!='all' and str(index)!=module):
            raise ValueError()
        seen.add(index)
        rows = []
        for item in section['rows']:
            if set(item) != {'type','answer','prompt','options'} or not isinstance(item['options'],list):
                raise ValueError()
            if not all(isinstance(x,str) for x in [item['type'],item['prompt'],item['answer'],*item['options']]):
                raise ValueError()
            correct = keys.get((item['prompt'],tuple(item['options'])))
            answer = item['answer'].strip()
            result = None
            if correct and answer:
                result = 'correct' if correct.strip().lower()==answer.lower() else 'error'
            rows.append(dict(item, automatic={'key':correct,'result':result}))
        output.append(dict(index=index, rows=rows, title=str(section['title'])[:200], context=str(section['context'])[:30000]))
    return output


def submit(handler, db, topic, command, latest):
    aid = command['assignment']
    schema(db)
    last = db.execute('SELECT coalesce(max(version),0) FROM homework_versions WHERE assignment=?',(aid,)).fetchone()[0]
    if latest['status'] not in ('started','revision') or command.get('version',0)!=last:
        return handler.respond(None,status=409)
    try:
        snapshot = clean_snapshot(command.get('sections'),command['module'],command['lesson'])
    except (TypeError,KeyError,ValueError):
        return handler.respond(None,status=400)
    version = last+1
    event = publish(db, topic, aid, 'submitted' if version==1 else 'resubmitted', version=version,
                    recorded=sum(len(s['rows']) for s in snapshot),
                    answered=sum(bool(r['answer'].strip()) for s in snapshot for r in s['rows']))
    db.execute('INSERT INTO homework_versions(assignment,version,submitted,snapshot) VALUES (?,?,?,?)',
               (aid,version,event['at'],json.dumps(snapshot,ensure_ascii=False)))
    db.commit()
    return handler.respond(event)


def notes(raw, old, snapshot, author):
    valid = {'general'}
    for s in snapshot:
        key = str(s['index'])
        valid.add(key)
        valid.update(f'{key}.{i}' for i in range(len(s['rows'])))
    if not isinstance(raw,dict) or not set(raw)<=valid:
        raise ValueError()
    result = {}
    for key,note in raw.items():
        if not isinstance(note,dict) or note.get('mark','') not in MARKS:
            raise ValueError()
        comments = note.get('comments',[])
        correction = note.get('correction','')
        if not isinstance(comments,list) or not all(isinstance(x,str) for x in [correction,*comments]):
            raise ValueError()
        value = dict(mark=note.get('mark',''),comments=[x for x in comments if x.strip()],correction=correction)
        if any(value.values()):
            prev = old.get(key,{})
            if all(prev.get(k)==v for k,v in value.items()):
                result[key] = prev
                continue
            stamp = now()
            remaining = list(zip(prev.get('comments',[]),prev.get('dates',[prev.get('at')]*len(prev.get('comments',[])))))
            dates = []
            for comment in value['comments']:
                match = next((entry for entry in remaining if entry[0]==comment),None)
                dates.append(match[1] if match else stamp)
                if match:
                    remaining.remove(match)
            result[key] = dict(value,author=author,at=stamp,dates=dates)
    return result


def reviews(handler, db, role, cabinet, site, params, command=None):
    if role not in ('student','teacher') or (command is not None and role!='teacher'):
        return handler.respond(None,status=403)
    teacher = role=='teacher'
    try:
        aid = int(command['assignment'] if command is not None else params.get('id',['0'])[0])
        if not 0<=aid<2**63 or (command is not None and not aid): raise ValueError()
    except (KeyError,TypeError,ValueError):
        return handler.respond(None,status=400)
    schema(db)
    db.execute('BEGIN IMMEDIATE' if command is not None else 'BEGIN')
    students = {PREFIX+s['id']:s for s in cabinet['students']}
    titles = {'/lingua-boost-lab/'+x['path']:x['title'] for x in inventory(site)}
    assignments = {}
    for topic,person in students.items():
        for eid,raw in db.execute("""SELECT id,body FROM events WHERE topic=? AND
                json_extract(body,'$.kind') IN ('homework','withdraw','homework-status')
                AND (?=0 OR id=? OR json_extract(body,'$.assignment')=?) ORDER BY id""",(topic,aid,aid,aid)):
            event = json.loads(raw)
            if event['kind']=='homework':
                url = urlsplit(event.get('url',''))
                path = url.path.removesuffix('index.html')
                module = parse_qs(url.query).get('labModule',[''])[0]
                if path not in titles or (module!='all' and not module.isdecimal()): continue
                assignments[eid] = dict(id=eid,student=person['id'],name=person['name'],level=person.get('level',''),
                    lesson=titles[path],path=url.path,query=url.query,module=module,title=event['title'],
                    assigned=event.get('at'),status='assigned',history=[],version=0)
            elif type(event.get('assignment')) is int and event['assignment'] in assignments:
                obj = assignments[event['assignment']]
                if event['kind']=='withdraw':
                    obj['withdrawn']=True
                else:
                    obj['history'].append(event)
                    obj.update(status=event['status'],at=event.get('at'))
                    if event.get('recovered'):
                        obj.update(recovered=event['at'],version=1)
                    if event['status'] in ('submitted','resubmitted'):
                        obj.update(submitted=event['at'],version=event.get('version',0),
                                   recorded=event.get('recorded'),answered=event.get('answered'))
                    if event['status'] in ('accepted','revision'):
                        obj.update(feedback=event.get('feedback'),reviewed=event['at'])
    if not aid:
        return handler.respond(dict(teacher=teacher,items=[a for a in assignments.values() if not a.get('withdrawn')]))
    obj = assignments.get(aid)
    if not obj or (obj.get('withdrawn') and not teacher):
        return handler.respond(None,status=404)
    versions = []
    for v,at,snapshot,review,rev,decision,published in db.execute(
            'SELECT version,submitted,snapshot,review,revision,decision,published FROM homework_versions WHERE assignment=? ORDER BY version',(aid,)):
        versions.append(dict(version=v,submitted=at,sections=json.loads(snapshot),decision=decision,published=published,
                             notes=json.loads(review) if teacher or decision else {},revision=rev if teacher else None))
    if command is None:
        if not versions and obj.get('submitted'):
            exists=db.execute("SELECT 1 FROM sqlite_master WHERE name='local_student_lesson_progress'").fetchone()
            row=exists and db.execute('SELECT answers FROM local_student_lesson_progress WHERE student_id=? AND lesson=?',
                (obj['student'],obj['path'].removesuffix('/index.html').rstrip('/'))).fetchone()
            obj['legacy']=json.loads(row[0]) if row else {}
        return handler.respond(dict(teacher=teacher,item=obj,versions=versions))
    action = command.get('action')
    if action=='recover' and not versions and not obj.get('withdrawn') and obj['status']=='submitted':
        try:
            snapshot = clean_snapshot(command.get('sections'),obj['module'],obj['path'])
        except (TypeError,KeyError,ValueError):
            return handler.respond(None,status=400)
        db.execute('INSERT INTO homework_versions(assignment,version,submitted,snapshot) VALUES (?,1,?,?)',
                   (aid,obj['submitted'],json.dumps(snapshot,ensure_ascii=False)))
        publish(db,PREFIX+obj['student'],aid,'reviewing',version=1,recovered=True)
        db.commit()
        return handler.respond(dict(version=1))
    if not versions or obj.get('withdrawn') or action not in ('start','save','revision','accepted'):
        return handler.respond(None,status=409)
    current=versions[-1]
    if current['decision'] or current['version']!=command.get('version') or current['revision']!=command.get('revision'):
        return handler.respond(None,status=409)
    topic=PREFIX+obj['student']
    if obj['status'] in ('submitted','resubmitted'):
        publish(db,topic,aid,'reviewing',version=current['version'])
    if action!='start':
        try:
            updated=notes(command.get('notes'),current['notes'],current['sections'],cabinet['teacher']['name'])
        except (TypeError,ValueError):
            return handler.respond(None,status=400)
        decision=action if action!='save' else None
        current.update(revision=current['revision']+1,notes=updated,decision=decision,published=now() if decision else None)
        db.execute('UPDATE homework_versions SET review=?,revision=?,decision=?,published=? WHERE assignment=? AND version=?',
            (json.dumps(updated,ensure_ascii=False),current['revision'],decision,current['published'],aid,current['version']))
        if decision:
            publish(db,topic,aid,decision,version=current['version'],feedback=bool(updated))
    db.commit()
    return handler.respond(dict(revision=current['revision'],notes=current['notes']))
