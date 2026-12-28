from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import time
base='https://school.test'
sdk=Path(__file__).parent/'node_modules/@supabase/supabase-js/dist/umd/supabase.js'
events=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page()
 p.set_default_timeout(3500)
 def route(r):
  req=r.request
  u=urlsplit(req.url)
  a=u.path.split('/')[-1]
  if u.hostname=='cdn.jsdelivr.net':return r.fulfill(path=sdk,content_type='text/javascript')
  if u.path.startswith('/auth/v1/'):
   headers={'access-control-allow-origin':base,'access-control-allow-headers':'*'}
   if req.method=='OPTIONS':return r.fulfill(headers=headers)
   events.append(a)
   if a=='otp':
    assert req.post_data_json['code_challenge'] and not req.post_data_json['create_user']
    return r.fulfill(json={},headers=headers)
   if a=='token':
    assert req.post_data_json['code_verifier']
    return r.fulfill(json=dict(access_token='fixture.jwt.test',refresh_token='fixture-refresh',expires_in=3600,expires_at=int(time.time())+3600,user={'id':'test'}),headers=headers)
  if u.hostname!='school.test':return r.abort()
  if a=='exchange':
   assert req.headers['authorization']=='Bearer fixture.jwt.test'
   events.append(a)
   return r.fulfill(json={})
  if a=='status':
   return r.fulfill(json={'enroll':True}) if 'exchange' in events else r.fulfill(status=401)
  f=Path(u.path[1:])
  if f.is_file() and f.suffix in ['.html','.js','.css']:return r.fulfill(path=f)
  return r.abort()
 p.route('**/*',route)
 p.goto(base+'/cabinet/login.html')
 p.check('#useDevice')
 p.fill('#emailInput','fixture@example.invalid')
 p.click('#emailForm button[type=submit]')
 p.wait_for_selector('#emailOk')
 p.goto(base+'/cabinet/auth-callback.html?device=1&code=fixture')
 p.wait_for_url('**/login.html')
 p.wait_for_selector('#teacherDevice')
 assert events==['otp','token','exchange']
 assert 'fixture' not in p.evaluate('JSON.stringify([localStorage,sessionStorage])')
 print('PKCE',events)
 b.close()
