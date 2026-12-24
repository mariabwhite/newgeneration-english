const {chromium,login,base}=require('./review-lib.cjs'),assert=require('node:assert/strict');
assert.equal(base,'http://127.0.0.1:18796');
(async()=>{
 const b=await chromium.launch();
 try{
 const t=await login(b,true),s=await login(b),other=await login(b,false,true);
 for(const c of [t,s,other]){c.setDefaultTimeout(5500);await c.addInitScript(()=>localStorage.setItem('nge-lab-unlocked','yes'))}
 const p=await t.newPage(),q=await s.newPage(),o=await other.newPage();
 const path='/lingua-boost-lab/a2/katya-10-hogsmeade-weekend/';
 await Promise.all([p.goto(path),q.goto('/cabinet/student.html'),o.goto('/cabinet/student.html')]);
 const open=()=>p.locator('.lesson-invite').click(),send=()=>p.getByText('Send invitation',{exact:true}).click();
 for(const width of [375,1366]){
 await p.setViewportSize({width,height:850});
 await p.locator('.lesson-invite').waitFor();
 const a=await p.locator('.lesson-invite').boundingBox(),h=await p.locator('button.lesson-homework-fixed').boundingBox();
 assert.ok(a.x>=0&&h.x+h.width<=width&&(a.x+a.width<=h.x||a.y+a.height<=h.y))}
 await open();await p.selectOption('#lessonInviteStudent','test-student');await send();
 await p.waitForURL(u=>u.searchParams.get('localStudent')==='test-student');
 const room=new URL(p.url()).searchParams.get('sync');assert.ok(room);
 await q.locator('dialog[open] a.lesson-action').click();
 await q.waitForURL(u=>u.pathname===path&&u.searchParams.get('sync')===room&&u.searchParams.get('role')==='student');
 assert.equal(await q.locator('.lesson-invite').count(),0);
 assert.equal(await o.locator('dialog[open] a.lesson-action').count(),0);
 await open();await p.waitForFunction(()=>document.querySelector('#lessonInviteStudent').value==='test-student');
 await send();await p.getByText('Invitation sent to',{exact:false}).waitFor();
 assert.equal(new URL(p.url()).searchParams.get('sync'),room);
 await p.selectOption('#lessonInviteStudent','test-second');await send();
 await p.waitForURL(u=>u.searchParams.get('localStudent')==='test-second');
 const next=new URL(p.url()).searchParams.get('sync');assert.notEqual(next,room);
 await o.locator('dialog[open] a.lesson-action').click();await o.waitForURL(u=>u.pathname===path&&u.searchParams.get('sync')===next);
 await p.locator('button.lesson-homework-fixed').click();await p.getByLabel('Close homework').waitFor();
 console.log('OK');
 }finally{await b.close()}
})()
