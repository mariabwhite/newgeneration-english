const {chromium,base,login}=require('./review-lib.cjs'),assert=require('node:assert/strict'),fs=require('fs');
assert.ok([18796,18797,18799].some(port=>base==='http://127.0.0.1:'+port));fs.mkdirSync('review-ui',{recursive:true});
const path='/lingua-boost-lab/a1/around-the-city/';
(async()=>{
 const b=await chromium.launch();
 try{
 const t=await login(b,true),s=await login(b),o=await login(b,false,true);
 for(const c of [t,s])await c.addInitScript(()=>{if(window===top)localStorage.setItem('nge-lab-unlocked','yes')});
 const p=await t.newPage(),q=await s.newPage();
 const shot=async(page,name)=>page.screenshot({path:'review-ui/'+name+'.png'});
 for(const page of [p,q]){page.setDefaultTimeout(8000);await page.setViewportSize({width:1320,height:970});}
 await p.goto(path+'?role=teacher&sync='+crypto.randomUUID()+'&localStudent=test-student');
 const section=p.locator('section.section').filter({hasText:'Right now the receptionist'}).first();
 const assign=section.locator('button.local-assign-part');
 const part=await assign.getAttribute('data-part');
 await assign.evaluate(b=>b.click());
 await section.getByText('Section assigned.',{exact:true}).waitFor({state:'attached'});
 const item=(await(await t.request.get('/__test/reviews')).json()).items.filter(x=>x.module===part&&x.path===path).at(-1);
 const id=item.id,review='/cabinet/homework-review.html?id='+id;
 await q.goto('/cabinet/student.html');
 const card=q.locator('#localLessonMaterials li').filter({hasText:item.title}).first();
 await card.locator('a').first().click();
 const question=q.locator('.mcq-row').filter({hasText:'Right now the receptionist'}).first();
 await question.locator('[data-v=a]').click();
 await q.locator('.lesson-homework-fixed button').click();await q.getByText('Submitted',{exact:true}).waitFor();
 await p.goto('/cabinet/teacher.html');await p.locator('.inbox-panel summary').click();
 await p.locator('.filters select').nth(1).selectOption('submitted');
 await p.locator('.queue .primary').first().waitFor();
 await shot(p,'teacher-inbox');
 await p.locator('.queue a[href="'+review+'"]').click();
 const row=p.locator('article').filter({hasText:'Right now the receptionist'}).first();
 assert.equal(await row.locator('.answer').innerText(),'checks');assert.equal(await row.getAttribute('data-grade'),'error');
 assert.equal(await p.locator('section:not(#general)').count(),1);
 await p.locator('section details summary').first().click();
 const frame=p.frameLocator('iframe').first();
 await frame.getByText('Student: checks',{exact:true}).first().waitFor({state:'attached'});
 await p.locator('section details summary').first().click();
 await row.locator('select').selectOption('revise');
 await row.locator('textarea').first().fill('is checking');
 await row.getByText('+ Comment').click();await row.locator('textarea').last().fill('Look at “right now”. Use the present continuous for an action in progress.');
 await p.locator('#general button').first().click();await p.locator('#general textarea').fill('Please revisit question 1 and try it once more.');
 await p.locator('#saving').filter({hasText:/^Saved$/}).waitFor();
 await row.evaluate(el=>el.scrollIntoView({block:'center'}));await shot(p,'teacher-review');
 await p.reload();assert.equal(await row.locator('textarea').first().inputValue(),'is checking');
 const read=async c=>(await c.request.get('/__test/reviews?id='+id)).json();
 const action=async(c,action,rev=0)=>c.request.post('/__test/reviews',{data:{assignment:id,action,version:1,revision:rev,notes:{}}});
 assert.equal((await action(s,'accepted')).status(),403);
 assert.equal((await action(t,'save')).status(),409);
 assert.equal((await o.request.get('/__test/reviews?id='+id)).status(),404);
 const student=await read(s);assert.deepEqual(student.versions[0].notes,{});
 assert.equal((await s.request.post('/__test/events',{data:{kind:'withdraw',topic:'local-student-materials:test-student',assignment:id}})).status(),403);
 p.once('dialog',d=>d.accept());await p.getByText('Return for revision',{exact:true}).click();await p.locator('main > .revision').waitFor();
 await q.goto('/cabinet/student.html');
 await q.locator('#alerts a[href*="id='+id+'&v=1"]').first().click();
 const response=q.locator('article').filter({hasText:'Right now the receptionist'}).first();
 assert.equal(await response.locator('.answer').innerText(),'checks');
 assert.equal(await response.locator('.correction').innerText(),'is checking');
 await response.evaluate(el=>el.scrollIntoView({block:'center'}));await shot(q,'student-feedback');
 for(const width of [375,768,1320]){
 await q.setViewportSize({width,height:850});
 assert.ok(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 if(width===375){await response.evaluate(el=>el.scrollIntoView({block:'center'}));await shot(q,'student-mobile')}
 }
 await q.getByText('Revise and resubmit',{exact:false}).click();
 await q.locator('[data-review-note]').first().waitFor({state:'attached'});
 await question.locator('[data-v=b]').click();await q.getByText('Resubmit',{exact:true}).click();await q.locator('.lesson-homework-fixed strong').filter({hasText:'Resubmitted'}).waitFor();
 await p.goto(review);assert.equal(await row.locator('.answer').innerText(),'is checking');
 assert.equal(await row.getAttribute('data-grade'),'correct');
 p.once('dialog',d=>d.accept());await p.getByText('Accept homework',{exact:true}).click();
 await p.locator('main > .accepted').waitFor();
 const again=await login(b);
 const final=await read(again);assert.equal(final.versions.length,2);assert.equal(final.versions[1].decision,'accepted');
 assert.equal((await action(t,'save')).status(),409);
 await q.goto(review);await q.locator('main > .accepted').waitFor();await shot(q,'student-accepted');
 await p.getByText('Light / dark').click();await shot(p,'teacher-dark');
 console.log('OK',id);
 }finally{await b.close()}
})()
