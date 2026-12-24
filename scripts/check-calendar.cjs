const {chromium,login,base}=require('./review-lib.cjs'),assert=require('node:assert/strict');
assert.equal(base,'http://127.0.0.1:18796');
(async()=>{
const b=await chromium.launch();
try{
const t=await b.newContext({baseURL:base}),s=await b.newContext({baseURL:base}),o=await login(b,false,true);
for(const c of [t,s])await c.route('**/*',r=>r.request().url().startsWith(base+'/')&&!['image','media','font'].includes(r.request().resourceType())?r.continue():r.abort());
const api='/__test/calendar',read=async c=>(await c.request.get(api)).json(),post=(c,data)=>c.request.post(api,{data});
const p=await t.newPage(),q=await s.newPage();
for(const page of [p,q]){page.setDefaultTimeout(7000);page.on('pageerror',e=>console.error(e.message))}
for(const page of [p,q]){
 await page.goto('/cabinet/');await page.fill('#loginCode',page===p?'1111':'2222');await page.click('#loginSubmitBtn');
 if(page===q)await page.click('button[data-role=student]');
 await page.waitForURL('**/'+(page===p?'teacher':'student')+'.html*');
}
const cal=p.locator('#calendar'),d=p.locator('.cal-dialog'),student=q.locator('#calendar');
const click=(a,x)=>a.getByText(x,{exact:true}).first().click();
const material='a1/around-the-city/';
const day=new Date();day.setDate(day.getDate()+1);
const date=day.toLocaleDateString('sv-SE');
const add=async()=>{
 await click(cal,'+ New lesson');
 await d.locator('select').nth(1).selectOption(material);
 await d.locator('[type=date]').fill(date);
 await d.locator('[type=number]').last().fill('2');
 await click(d,'Schedule lesson');
};
// The first catalog request scans all lesson files on a cold server.
await cal.locator('button:enabled').filter({hasText:'+ New lesson'}).waitFor({timeout:30000});
await add();await d.waitFor({state:'hidden'});
await student.locator('.cal-next b').filter({hasText:'Around the City'}).waitFor();
assert.equal((await read(o)).lessons.length,0);
const [a,next]=(await read(s)).lessons;
assert.equal(next.start-a.start,7*86400000);
assert.equal((await post(s,{action:'start',id:a.id,rev:a.rev})).status(),403);
await add();await d.getByText(/Time conflict/).waitFor();await click(d,'Close');
await click(cal,'Edit');await d.locator('[type=time]').fill('17:30');await click(d,'Save changes');
await student.locator('.cal-next small').filter({hasText:'17:30'}).waitFor();
assert.equal((await read(s)).lessons.length,2);
await click(cal,'Set package');await d.locator('input').fill('8');await click(d,'Save package');
await click(cal,'Month');assert.equal(await cal.locator('.cal-day').count(),42);
await click(cal,'Week');
for(const page of [p,q]){
 await page.setViewportSize({width:375,height:815});
 assert.ok(await page.locator('#calendar').evaluate(x=>x.scrollWidth<=x.clientWidth+1));
 await page.setViewportSize({width:1280,height:900});
}
console.log('schedule, permissions, conflict, move, package, mobile OK');
await click(cal,'Start lesson');
const [teacherRoom]=await Promise.all([t.waitForEvent('page',{timeout:6000}),click(d,'Confirm')]);
await teacherRoom.waitForURL(u=>u.searchParams.get('role')==='teacher');
await q.locator('dialog[open] a.lesson-action').click();
await q.waitForURL(u=>u.searchParams.get('role')==='student');
assert.equal(new URL(q.url()).searchParams.get('sync'),new URL(teacherRoom.url()).searchParams.get('sync'));
await teacherRoom.locator('button.lesson-homework-fixed').click({timeout:6000});await click(teacherRoom.locator('dialog[open]'),'Assign');
await teacherRoom.getByText('Entire lesson assigned.',{exact:true}).waitFor({timeout:5000});
await click(cal,'Finish lesson');await click(d,'Confirm');await d.waitFor({state:'hidden'});
const record=(await read(s)).lessons[0];
assert.equal(record.state,'completed');assert.equal(record.charged,1);assert.equal(record.homework.length,1);
assert.equal((await post(t,{action:'completed',id:record.id,rev:record.rev})).status(),409);
await q.goto('/cabinet/student.html');await student.getByText('1 used of 8 · 7 left').waitFor();
await click(student,'Lesson history · 1');await student.locator('details[open]').getByText('Homework 1').click();
await q.locator('#assignment-'+record.homework[0]).waitFor();
await click(cal,'Cancel / missed');await d.locator('select').selectOption('missed');await d.locator('input').check();
await click(d,'Confirm');await d.waitFor({state:'hidden'});
assert.equal((await read(s)).lessons[1].charged,1);
console.log('join, homework, history, billing and absence OK');
}finally{await b.close()}
})()
