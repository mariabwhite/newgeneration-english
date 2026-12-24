from pathlib import Path
import sqlite3
import json
from homework_reviews import reviews, publish, PREFIX

class Handler:
    def respond(self, data, status=200):
        return status, data

site = Path(__file__).resolve().parents[1]
cabinet = dict(students=[dict(id='a',name='Student')], teacher=dict(name='Teacher'))
db = sqlite3.connect(':memory:')
db.execute("CREATE TABLE events (id INTEGER PRIMARY KEY, topic TEXT, body TEXT)")
path='/lingua-boost-lab/a1/around-the-city/'
db.execute('INSERT INTO events(topic,body) VALUES (?,?)',(PREFIX+'a',json.dumps(dict(kind='homework',title='Recap',url=path+'?labModule=0&labHomework=1'))))
publish(db,PREFIX+'a',1,'submitted')
db.commit()
def call(role='teacher', **kwargs):
    result=reviews(Handler(),db,role,cabinet,site,dict(id=['1']),dict(assignment=1,**kwargs) if kwargs else None)
    db.commit()
    return result

section=dict(index=0,title='Recap',context='Recap',rows=[])
assert call()[1]['item']['legacy']=={}
assert call('student',action='recover',sections=[section])[0]==403
assert call(action='recover',sections=[section])[0]==200
assert call(action='recover',sections=[section])[0]==409
assert call()[1]['item']['recovered']
assert call(action='save',version=1,revision=0,notes=dict(general=dict(comments=['First'])))[0]==200
assert call('student')[1]['versions'][0]['notes']=={}
date=call()[1]['versions'][0]['notes']['general']['dates'][0]
assert call(action='revision',version=1,revision=1,notes=dict(general=dict(comments=['First','Second'])))[0]==200
student=call('student')[1]
assert student['item']['status']=='revision'
assert student['versions'][0]['notes']['general']['dates'][0]==date
print('Legacy recovery, draft privacy, timestamps and revision OK')
