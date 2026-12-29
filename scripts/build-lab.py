from pathlib import Path
import re,sys,json
from local_access import inventory
root=Path(sys.argv[1]).resolve()
assert root.name=='_site'
cab=root/'cabinet'
catalog=inventory(root)
(cab/'lesson-catalog.json').write_text(json.dumps(catalog),encoding='utf8')
key=re.search(r'const SB_ANON = "([^"]+)"',(cab/'data.js').read_text('utf8'))[1]
client=cab/'lab-client.js'
client.write_text(client.read_text('utf8').replace('__LAB_PUBLIC_KEY__',key),encoding='utf8')
def inject(file,lesson=False):
 html=file.read_text('utf8')
 head='<script src="/cabinet/device-access.js?v=1"></script><script src="/cabinet/lab-client.js?v=1"></script><link id="lesson-dialog-styles" rel="stylesheet" href="/cabinet/lesson-dialogs.css?v=3">'
 html=re.sub(r'<head\b[^>]*>',lambda m:m[0]+head,html,count=1,flags=re.I)
 extra='<script type="module" src="/cabinet/local-lesson-invite.js?v=7"></script>'
 if lesson and 'lab-persist.js' not in html:extra+='<script defer src="/lingua-boost-lab/assets/lab-persist.js?v=28"></script>'
 html=re.sub(r'</body>',lambda m:extra+m[0],html,count=1,flags=re.I)
 html=re.sub(r'((?:lab-[\w-]+|cabinet|data|teacher-device|teacher-lesson-start|homework-inbox|teacher-calendar)\.m?js)(?:\?v=[\w.-]+)?(?=["\'])',r'\1?v=2026122901',html)
 file.write_text(html,encoding='utf8')
for name in ['teacher','student','parent','homework-review']:inject(cab/(name+'.html'))
for item in catalog:
 file=root/'lingua-boost-lab'/item['path']
 inject(file/'index.html' if file.is_dir() else file,True)
print('Lesson catalog',len(catalog))

for name in ['index','login','auth-callback']:
 file=cab/(name+'.html')
 html=file.read_text('utf8')
 html=re.sub(r'<head\b[^>]*>',lambda m:m[0]+'<script src="/cabinet/device-access.js?v=1"></script>',html,count=1,flags=re.I)
 html=re.sub(r'(teacher-device|cabinet|data)\.js\?v=[\w.-]+',r'\1.js?v=2026122901',html)
 file.write_text(html,encoding='utf8')
