"""Local calendar. UTC timestamps in milliseconds, billing month in the teacher's calendar."""
import json
import re
import sqlite3
import uuid
from datetime import datetime, timezone
from local_access import inventory


def schema(db):
    db.execute("""CREATE TABLE IF NOT EXISTS calendar_lessons(
        id INTEGER PRIMARY KEY, student TEXT, start INTEGER, minutes INTEGER,
        month TEXT, path TEXT, title TEXT, state TEXT DEFAULT 'planned',
        room TEXT UNIQUE, charged INTEGER DEFAULT 0, rev INTEGER DEFAULT 1)""")
    db.execute("""CREATE TABLE IF NOT EXISTS calendar_packages(
        student TEXT, month TEXT, total INTEGER, PRIMARY KEY(student,month))""")
    db.execute("""CREATE TABLE IF NOT EXISTS calendar_changes(
        id INTEGER PRIMARY KEY, student TEXT, lesson INTEGER, action TEXT,
        title TEXT, start INTEGER, previous INTEGER)""")


def check(ok, message='Invalid lesson details.'):
    if not ok:
        raise ValueError(message)


def update(db, people, site, data):
    action=data.get('action')
    if action in ('create','package'):
        student=data['student']
        check(student in people)
    else:
        check(type(data['id']) is int)
        row=db.execute('SELECT * FROM calendar_lessons WHERE id=?',(data['id'],)).fetchone()
        check(row and row['rev']==data['rev'] and row['state'] in ('planned','live'),
              'This lesson changed. Refresh the calendar.')
        student=row['student']
    if action=='package':
        check(re.fullmatch(r'\d{4}-(0[1-9]|1[012])',data['month']))
        check(type(data['total']) is int and 0<=data['total']<=500)
        db.execute('INSERT OR REPLACE INTO calendar_packages VALUES (?,?,?)',(student,data['month'],data['total']))
        return {}
    def notice(key,title,start,previous=None):
        db.execute('INSERT INTO calendar_changes(student,lesson,action,title,start,previous) VALUES(?,?,?,?,?,?)',
                   (student,key,action,title,start,previous))
    if action in ('create','move'):
        if action=='move':
            check(row['state']=='planned')
        material=next((x for x in inventory(site) if x['path']==data['path']),None)
        check(material,'Choose a lesson.')
        minutes=data['minutes']
        check(type(minutes) is int and 5<=minutes<=480)
        slots=data['slots']
        check(isinstance(slots,list) and 1<=len(slots)<=(52 if action=='create' else 1))
        for slot in slots:
            start,offset=slot['start'],slot['offset']
            check(type(start) is int and 0<start<4102444800000 and type(offset) is int and abs(offset)<=840)
            month=datetime.fromtimestamp(start/1000-offset*60,timezone.utc).strftime('%Y-%m')
            key=0 if action=='create' else row['id']
            conflict=db.execute("""SELECT id FROM calendar_lessons WHERE id!=? AND state IN ('planned','live','completed')
                AND start<? AND start+minutes*60000>?""",(key,start+minutes*60000,start)).fetchone()
            check(not conflict,'Time conflict. Choose another time. No changes saved.')
            fields=(start,minutes,month,material['path'],material['title'])
            if key:
                db.execute('UPDATE calendar_lessons SET start=?,minutes=?,month=?,path=?,title=?,rev=rev+1 WHERE id=?',(*fields,key))
            else:
                key=db.execute('INSERT INTO calendar_lessons(start,minutes,month,path,title,student) VALUES(?,?,?,?,?,?)',(*fields,student)).lastrowid
            notice(key,material['title'],start,row['start'] if action=='move' else None)
        return {'id':key}
    def invite(event):
        db.execute('INSERT INTO events(topic,body) VALUES (?,?)',('local-cabinet-lesson:'+student,json.dumps(event)))
    key=row['id']
    if action=='start':
        check(row['state']=='planned')
        check(not db.execute("SELECT 1 FROM calendar_lessons WHERE state='live'").fetchone(),
              'Finish the current live lesson first.')
        room=str(uuid.uuid4())
        db.execute("UPDATE calendar_lessons SET state='live',room=?,rev=rev+1 WHERE id=?",(room,key))
        invite(dict(url='/lingua-boost-lab/'+row['path']+'?sync='+room+'&role=student',title=row['title']))
    else:
        check(action in ('completed','cancelled','student_cancelled','missed'))
        check(action!='completed' or row['state']=='live','Start the lesson before finishing it.')
        charged=action=='completed' or (action in ('missed','student_cancelled') and data.get('charge') is True)
        db.execute('UPDATE calendar_lessons SET state=?,charged=?,rev=rev+1 WHERE id=?',(action,charged,key))
        if row['room']:
            invite(dict(closed=row['room']))
    notice(key,row['title'],row['start'])
    return {'id':key}


def schedule(handler,db,role,cabinet,site,command=None):
    if role not in ('student','teacher') or command is not None and role!='teacher':
        return handler.respond(None,status=403)
    people={s['id']:s['name'] for s in cabinet['students']}
    db.row_factory=sqlite3.Row
    schema(db)
    db.execute('BEGIN IMMEDIATE' if command is not None else 'BEGIN')
    if command is not None:
        try:
            result=update(db,people,site,command)
        except (KeyError,TypeError,ValueError,AttributeError) as exc:
            db.rollback()
            return handler.respond({'error':str(exc) if isinstance(exc,ValueError) else 'Invalid request.'},status=409)
        db.commit()
        return handler.respond(result)
    def rows(table,order):
        return [dict(r) for r in db.execute('SELECT * FROM '+table+' ORDER BY '+order) if r['student'] in people]
    lessons=rows('calendar_lessons','start')
    rooms={r['room']:r for r in lessons if r['room']}
    if rooms:
        for sid in people:
            for eid,raw in db.execute("""SELECT id,body FROM events WHERE topic=? AND
                json_extract(body,'$.kind') IN ('homework','withdraw') ORDER BY id""",('local-student-materials:'+sid,)):
                event=json.loads(raw)
                if event['kind']=='withdraw':
                    for r in rooms.values():
                        if r['student']==sid and event.get('assignment') in r.get('homework',[]):
                            r['homework'].remove(event['assignment'])
                elif event.get('room') in rooms and rooms[event['room']]['student']==sid:
                    rooms[event['room']].setdefault('homework',[]).append(eid)
    return handler.respond(dict(lessons=lessons,packages=rows('calendar_packages','month'),
                                changes=rows('calendar_changes','id DESC')[:100],people=people))
