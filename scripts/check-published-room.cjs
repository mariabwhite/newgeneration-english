const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict'),path=require('path');
async function main(){
const b=await chromium.launch(),events=[],errors=[];
try{
 async function open(role) {
 const p=await b.newPage({viewport:{width:role==='teacher'?1340:390,height:900}});
 p.setDefaultTimeout(6500);
 p.on('pageerror',e=>errors.push(e.message.slice(0,75)));
 await p.addInitScript(role=>{
 localStorage.setItem('nge-lab-unlocked','yes');
 localStorage.setItem('nge_session_v2',JSON.stringify({role,studentId:role==='teacher'?null:'demo'}));
 localStorage.setItem('nge-room-session',JSON.stringify({ticket:role,student:role==='teacher'?null:'demo',expires:new Date(Date.now()+60000)}));
 },role);
 await p.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url());
 if(u.pathname==='/rest/v1/rpc/nge_lab_request'){
 const {cmd,params,resource}=req.postDataJSON();
 if(resource==='people')return route.fulfill({json:{students:[{id:'demo',name:'Demo'}]}});
 if(cmd){events.push([events.length+1,cmd]);return route.fulfill({json:{id:events.length}})}
 return route.fulfill({json:{last:events.length,events:events.filter(([id,m])=>id>Number(params.after)&&m.topic===params.topic&&(!params.history||m.event==='lesson-chat'))}});
 }
 const f=path.join(process.argv[2],u.pathname+(u.pathname.endsWith('/')?'index.html':''));
 if(u.host==='newgeneration-english.ru'&&fs.existsSync(f)&&fs.statSync(f).isFile())return route.fulfill({path:f});
 return route.abort();
 });
 await p.goto('https://newgeneration-english.ru/lingua-boost-lab/b2-plus/voyager-l2-are-we-alone/?sync=demo&role='+role+(role==='teacher'?'&localStudent=demo':''));return p
 }
 const t=await open('teacher'),s=await open('student');
 await t.locator('.lesson-invite').first().waitFor();
 await s.locator('.lesson-timer').waitFor();
 await t.waitForTimeout(800);
 await t.getByRole('button',{name:'Lesson chat'}).click();
 await t.getByPlaceholder('Write a message').fill('hello');
 await t.getByRole('button',{name:'Send',exact:true}).click();
 await s.getByText('Teacher: hello').waitFor();
 for(const p of [t,s])await p.locator('dialog[data-tool=chat]').evaluate(el=>el.close());
 await t.locator('.lesson-timer').click();
 await t.getByText('Start timer',{exact:true}).click();
 await s.locator('.lesson-timer[data-running=true]').waitFor();
 await t.getByRole('button',{name:'Open board'}).click();
 await s.locator('dialog[data-tool=board][open]').waitFor();
 const rect=await t.locator('canvas.lesson-dialog__canvas').boundingBox();
 await t.mouse.move(rect.x+15,rect.y+15);await t.mouse.down();
 await t.mouse.move(rect.x+55,rect.y+55,{steps:4});await t.mouse.up();
 await s.waitForTimeout(950);
 assert(events.some(row=>row[1].event==='stroke'));
 for(const p of [t,s])await p.locator('dialog[data-tool=board]').evaluate(el=>el.close());
 await t.getByRole('button',{name:'Assign homework',exact:true}).click();
 await t.getByRole('button',{name:'Assign',exact:true}).click();
 await t.getByText("Entire lesson assigned.",{exact:true}).waitFor();
 assert.equal(await s.locator('.lesson-invite').count(),0);
 console.log('Voyager room chat+timer OK',errors);
}finally{console.log('events',events.map(x=>x[1].event).slice(-8),errors);await b.close()}
}
main().catch(e=>{console.error(e.message.slice(0,550));process.exitCode=1})
