from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
base='https://school.test'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 for role in ('parent','student','teacher','disabled','enroll'):
  p=b.new_page()
  p.set_default_timeout(3000)
  events=[]
  def route(r):
   u=urlsplit(r.request.url)
   path=u.path
   if path.endswith('/family-data'):
    events.append('family')
    return r.fulfill(json={'students':[{'id':'test','name':'Test'}]},headers={'access-control-allow-origin':'*'})
   if u.hostname!='school.test':return r.abort()
   if path.startswith('/api/teacher-device/'):
    action=path.split('/')[-1]
    events.append(action)
    if role=='disabled':return r.fulfill(status=404)
    if action=='unlock' and r.request.post_data_json['pin']!='0123':return r.fulfill(status=403)
    return r.fulfill(json={'enroll':role=='enroll','paired':role=='teacher','students':[],'lessons':[]})
   if path in ['/cabinet/parent.html','/cabinet/student.html']:return r.fulfill(body='test')
   f=Path(path[1:])
   if f.is_file() and f.suffix in ['.html','.js','.css','.mjs']:return r.fulfill(path=f,content_type='text/javascript') if f.suffix=='.mjs' else r.fulfill(path=f)
   return r.abort()
  p.route('**/*',route)
  p.goto(base+'/cabinet/login.html')
  if role=='enroll':
   p.evaluate("localStorage.setItem('nge_session_v2',JSON.stringify({role:'teacher'}))")
   p.goto(base+'/cabinet/teacher.html')
   fields=p.locator('#teacherDevice input')
   fields.first.fill('0123')
   fields.last.fill('0123')
   p.click('#teacherDevice button')
   p.wait_for_url('**/login.html')
   assert 'enroll' in events
  elif role=='teacher':
   for code in ['9999','0123']:
    p.fill('#teacherDevice input',code)
    p.click('#teacherDevice button')
    if code=='9999':p.wait_for_selector('#teacherDevice input:placeholder-shown')
   p.wait_for_url('**/teacher.html')
   p.wait_for_load_state()
   p.wait_for_selector('#calendar')
   assert 'data' in events and 'family' not in events
   assert '0123' not in p.evaluate('JSON.stringify([localStorage,sessionStorage])')
  elif role!='disabled':
   p.fill('#loginCode','1234')
   p.click('#loginSubmitBtn')
   p.click('[data-role="'+role+'"]')
   p.wait_for_url('**/'+role+'.html')
   assert 'family' in events and 'unlock' not in events
  else:assert not p.locator('#teacherDevice').count()
  print(role,events)
  p.close()
 b.close()
