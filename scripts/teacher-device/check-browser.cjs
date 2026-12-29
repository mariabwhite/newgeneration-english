const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const origin='https://newgeneration-english.ru',root=process.argv[2];
(async()=>{
 const b=await chromium.launch();
 try{
  const p=await b.newPage({viewport:{width:390,height:844}});
  p.setDefaultTimeout(5500);
  let paired=false,active=false,known,errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async r=>{
   const req=r.request(),u=new URL(req.url());
   if(u.pathname==='/functions/v1/teacher-device'){
    const {key,message,signature}=req.postDataJSON(),{action,body}=JSON.parse(message);
    const publicKey=await crypto.subtle.importKey('raw',Buffer.from(key,'base64'),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    assert(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},publicKey,Buffer.from(signature,'base64'),Buffer.from(message)));
    if(action==='exchange')known=key;
    assert.equal(key,known);
    if(action==='enroll')paired=true;
    if(action==='unlock')active=paired&&body.pin==='0123';
    if(action==='lock')active=false;
    if(['data','lab','calendar'].includes(action))assert(active);
    const data=action==='data'?{students:[{id:'test',name:'Demo',lessons:[],schedule:''}],teacher:{name:'Test'},lessons:[],contracts:[],reports:[]}:
     action==='lab'?{items:[],events:[]}: {paired,enroll:!paired,authorized:active};
    return r.fulfill({json:data,headers:{'Access-Control-Allow-Origin':origin}});
   }
   if(u.origin===origin&&u.pathname.startsWith('/cabinet/')){
    const file=path.join(root,u.pathname);
    if(fs.existsSync(file)&&fs.statSync(file).isFile())return r.fulfill({path:file});
   }
   return r.abort();
  });
  await p.goto(origin+'/cabinet/login.html?bust=1');
  await p.locator('#deviceOption').waitFor();
  await p.evaluate(()=>ngeDeviceFetch('/api/teacher-device/exchange',{headers:{Authorization:'Bearer fixture'}}).then(r=>r.ok));
  await p.reload();
  const inputs=p.locator('#teacherDevice input');
  await inputs.first().fill('0123');await inputs.last().fill('0123');
  await p.locator('#teacherDevice button').click();
  await p.waitForURL('**/login.html');
  await inputs.fill('0123');await p.locator('#teacherDevice button').click();
  await p.waitForURL('**/teacher.html');
  await p.locator('#calendar').waitFor();
  await p.locator('[data-start-lesson]').first().click();
  await p.locator('#teacherLessonTitle').waitFor();
  assert(!await p.evaluate(()=>JSON.stringify([localStorage,sessionStorage]).includes('0123')));
  await p.locator('.lesson-action--close').first().click();
  await p.locator('#teacherDevice button').first().click();
  await p.waitForURL('**/login.html');
  assert(!active);assert.deepEqual(errors,[]);
  console.log('Signed browser enrollment, unlock, roster, calendar, lesson dialog and lock OK');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
