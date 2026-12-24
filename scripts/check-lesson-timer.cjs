const {chromium,login,base}=require('./review-lib.cjs'),assert=require('node:assert/strict');
assert.equal(base,'http://127.0.0.1:18796');
(async()=>{
 const b=await chromium.launch();
 try{
 const t=await login(b,true),s=await login(b),room=crypto.randomUUID();
 const path='/lingua-boost-lab/a1/around-the-city/?sync='+room;
 const url=base+path+'&role=student';
 assert.ok((await t.request.post('/__test/events',{data:{topic:'local-cabinet-lesson:test-student',url}})).ok());
 const p=await t.newPage(),q=await s.newPage();
 for(const page of [p,q]){
 page.setDefaultTimeout(4000);
 await page.addInitScript(()=>localStorage.setItem('nge-lab-unlocked','yes'));
 page.on('pageerror',e=>console.error(e.message));
 }
 await Promise.all([p.goto(path+'&role=teacher&localStudent=test-student'),q.goto(url)]);
 const timer=page=>page.locator('.lesson-timer');
 const running=(page,on)=>page.locator('.lesson-timer[data-running='+on+']').waitFor();
 await timer(p).click();
 await p.getByLabel('Minutes',{exact:true}).fill('0');
 await p.getByLabel('Seconds',{exact:true}).fill('45');
 await p.getByText('Start timer',{exact:true}).click();
 await running(q,true);
 assert.ok(await timer(q).isDisabled());
 assert.equal((await s.request.post('/__test/events',{data:{topic:'lab-sync:'+room,event:'lesson-timer',payload:{role:'student',end:0}}})).status(),403);
 await q.reload();await running(q,true);
 console.log(await timer(p).innerText(),await timer(q).innerText());
 for(const width of [1366,375,768,320]){
 for(const page of [p,q]){
 await page.setViewportSize({width,height:width===768?390:768});
 const conflicts=await page.evaluate(()=>{
 const a=document.querySelector('.lesson-timer').getBoundingClientRect();
 return [...document.querySelectorAll('#lesson-tools-bar button:not(.lesson-timer),.lesson-teacher-actions button,.lesson-tabs button')].filter(x=>{
 const r=x.getBoundingClientRect();return r.width&&r.height&&r.left<a.right&&r.right>a.left&&r.top<a.bottom&&r.bottom>a.top
 }).map(x=>x.innerText)
 });
 assert.deepEqual(conflicts,[]);
 }}
 await timer(p).click();await p.getByText('Stop timer',{exact:true}).click();
 await running(q,false);await running(p,false);
 await timer(p).click();await p.getByLabel('Seconds',{exact:true}).fill('2');
 await p.getByText('Start timer',{exact:true}).click();await running(q,true);
 await q.locator('.lesson-timer').filter({hasText:'Time’s up'}).waitFor();
 await timer(p).click();
 await p.getByText('Stopwatch',{exact:true}).click();
 await p.getByText('Start stopwatch',{exact:true}).click();
 await running(q,true);
 await timer(q).filter({hasText:'00:01'}).waitFor();
 await q.reload();
 await running(q,true);
 await timer(q).filter({hasText:/00:0[2-9]/}).waitFor();
 assert.ok(await timer(q).isDisabled());
 await timer(p).click();
 await p.getByText('Stop stopwatch',{exact:true}).click();
 await running(q,false);
 const result=await timer(q).textContent();
 await q.waitForTimeout(1100);
 assert.equal(await timer(q).textContent(),result);
 assert.equal(await timer(p).textContent(),result);
 await timer(p).click();
 await p.locator('.timer-dialog').getByText('Reset',{exact:true}).click();
 await timer(q).filter({hasText:'Timer'}).waitFor();
 console.log('Stopwatch',result);
 console.log('OK');
 }finally{await b.close()}
})()
