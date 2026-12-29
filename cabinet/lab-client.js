(()=>{
 if(window.localLessonClient)return;
 const session=()=>JSON.parse(localStorage.getItem('nge_session_v2')||'null');
 const user=session();
 const lesson=location.pathname.startsWith('/lingua-boost-lab/');
 function placeLink(link){
   link.id='lessonCabinetLink';
   link.className='lesson-cabinet-link';
   document.body.append(link);
   function position(){
     const tabs=document.querySelector('.lesson-tabs');
     if(tabs){
       if(link.parentNode!==tabs)tabs.append(link);
       link.classList.add('ltab');
       link.style.cssText='position:static!important;transform:none!important;flex-shrink:0';
       tabs.style.flexWrap='wrap';
     }else if(document.getElementById('lesson-tools-bar')){
       const bar=document.getElementById('lesson-tools-bar');
       if(link.parentNode!==bar)bar.prepend(link);
       link.style.cssText='position:static!important;pointer-events:auto;text-align:center;order:-1';
     }else{
       link.style.cssText='z-index:2147483647;top:auto;bottom:110px';
     }
   }
   requestAnimationFrame(position);
   window.addEventListener('load',position,{once:true});
 }
 if(!user||!['teacher','student','family','parent'].includes(user.role)){
   if(lesson)document.addEventListener("DOMContentLoaded",()=>{
     const link=document.createElement('a');
     link.className='lesson-cabinet-link';link.href='/cabinet/';link.textContent='Войти в кабинет';
     placeLink(link);
   });
   return;
 }
 const teacher=user.role==='teacher',key='nge-room-session',url='https://iqzlphbvmfgoygnozbya.supabase.co';
 const headers={apikey:'__LAB_PUBLIC_KEY__',Authorization:'Bearer __LAB_PUBLIC_KEY__','Content-Type':'application/json'};
 const post=(path,data,extra={})=>fetch(url+path,{...extra,headers,method:'POST',body:JSON.stringify(data),cache:'no-store'});
 let pending, retryAfter=0;
 const device=teacher && user.deviceUnlock===true;
 const pinSession=teacher && /^ct_[0-9a-f]{64}$/.test(user.teacher_password);
 function current(){
 if(pinSession){
   const active=session();
   return active?.role==='teacher' && active.teacher_password===user.teacher_password ? user.teacher_password : null;
 }
 if(device)return session()?.role==='teacher' && session()?.deviceUnlock===true;
 const saved=JSON.parse(localStorage.getItem(key)||'null');
 return saved&&Date.parse(saved.expires)>Date.now()&&(teacher?!saved.student:saved.student===user.studentId)?saved.ticket:null;
 }
 async function access(){
 if(session()?.role!==user.role||session()?.studentId!==user.studentId)return null;
 if(current())return current();
 if(teacher||!user.pin||Date.now()<retryAfter||session()?.studentId!==user.studentId)return null;
 pending??=post('/functions/v1/family-data',{pin:user.pin,lesson_session:true},{}).then(async r=>{
 if(!r.ok)return null;
 const data=await r.json();
 if(data.ticket&&session()?.studentId===user.studentId&&data.student===user.studentId)localStorage.setItem(key,JSON.stringify(data));
 return current();
 }).finally(()=>{pending=null;retryAfter=Date.now()+30000});
 return pending;
 }
 async function request(route,init={}){
 const u=new URL(route,'https://local.invalid/');
 const resource=u.pathname.slice(1);
 if(resource==='lessons')return fetch('/cabinet/lesson-catalog.json');
 const ticket=await access();
 if(!ticket)return new Response(null,{status:403});
 const payload={resource,params:Object.fromEntries(u.searchParams),cmd:init.body?JSON.parse(init.body):null};
 const options={signal:init.signal,keepalive:init.keepalive};
 const r=device ? await (window.ngeDeviceFetch||fetch)('/api/teacher-device/lab',{...options,method:'POST',mode:'same-origin',redirect:'error',cache:'no-store',
   headers:{'X-NGE-Device':'1','Content-Type':'application/json'},body:JSON.stringify(payload)})
   : await post('/rest/v1/rpc/nge_lab_request',{ticket,...payload},options);
 if(!r.ok){
   const error=await r.clone().json().catch(()=>({}));
   if(error.code==='40001')return new Response(null,{status:409});
   if(pinSession && resource!=='logout' && error.code==='42501' && current() && location.pathname.endsWith('/teacher.html')){
     window.NGE_DATA_INVALIDATE?.();
     window.NGECabinet?.clearSession();
     location.replace('/cabinet/?login=expired#teacher');
   }
 }
 if(resource==='lesson-progress'&&r.ok&&(await r.clone().json()).conflict)return new Response(await r.text(),{status:409});
 return r;
 }
 const sender=crypto.randomUUID();
 function channel(topic){
 let active=false,cursor,failed=false;const handlers=new Map();
 return {on(type,{event},fn){handlers.set(event,fn);return this},subscribe(status){
 active=true;
 if(topic==='lab-firehose-v1'){status?.('SUBSCRIBED');return this}
 async function poll(){
 try{
 const res=await request('events?topic='+encodeURIComponent(topic)+(cursor==null?'':'&after='+cursor));
 if(!res.ok)throw Error();
 const batch=await res.json();
 if(cursor==null||failed){cursor??=batch.last;failed=false;status?.('SUBSCRIBED')}
 for(const [id,msg] of batch.events){cursor=id;if(msg.sender!==sender)handlers.get(msg.event)?.(msg)}
 }catch{failed=true;status?.('CHANNEL_ERROR')}
 if(active)setTimeout(poll,700)
 }poll();return this},unsubscribe(){active=false},send(message){
 if(topic==='lab-firehose-v1')return Promise.resolve();
 return request('events',{body:JSON.stringify({...message,topic,sender})})
 }};
 }
 document.addEventListener('click',e=>{
  if(e.target.closest?.('#signOut')&&current())request('logout',{keepalive:true}).catch(()=>{});
 },true);
 window.ngeLessonRequest=request;
 if(!teacher && location.pathname.includes('/cabinet/student')){
  document.addEventListener('click',async e=>{
    const link=e.target.closest?.('#cabinet-homework a.cab-hw-link');
    if(!link)return;
    const lesson_day=link.closest('.cab-hw-item')?.querySelector('[data-hw-date]')?.dataset.hwDate;
    const url=new URL(link.href);
    if(!lesson_day || url.origin!==location.origin || !url.pathname.startsWith('/lingua-boost-lab/'))return;
    e.preventDefault();
    if(link.dataset.busy)return;
    link.dataset.busy='1';
    const tab=window.open('about:blank','_blank');
    if(tab)tab.opener=null;
    try{
      const ticket=await access();
      if(!ticket)throw Error();
      const res=await post('/rest/v1/rpc/nge_open_program_work',{ticket,lesson_day,material_url:link.getAttribute('href')});
      if(!res.ok)throw Error();
      const work=await res.json();
      if(!Number.isSafeInteger(work?.id))throw Error();
      url.searchParams.set('labModule','all');
      url.searchParams.set('labHomework','1');
      url.searchParams.set('labAssignment',work.id);
      const dest=['submitted','resubmitted','reviewing','accepted'].includes(work.status)
        ? '/cabinet/homework-review.html?id='+work.id : url.href;
      if(tab)tab.location.replace(dest);else location.assign(dest);
    }catch{
      if(tab)tab.close();
      if(confirm('Не удалось подключить сдачу работы. Открыть материал только для просмотра?'))location.assign(link.href);
    }finally{delete link.dataset.busy}
  });
 }
 window.ngeLab={current,pinSession,createClient:()=>({channel}),cabinet:async()=>{const r=await request('people');if(!r.ok)throw Error();return r.json()}};
 if(lesson){
 document.addEventListener('DOMContentLoaded',()=>{
 const link=document.createElement('a');link.id='lessonCabinetLink';link.className='lesson-cabinet-link';
 link.href='/cabinet/'+(teacher?'teacher':user.role==='parent'?'parent':'student')+'.html';link.textContent='My dashboard';placeLink(link);
 if(teacher&&!current()){
  const info=document.createElement('a');info.className='lesson-action';
  info.textContent='Для приглашений и домашки войдите в календарь преподавателя';
  info.href='/cabinet/teacher.html#calendar';info.style.cssText='position:fixed;bottom:calc(var(--lesson-tools-height, 220px) + 78px);left:12px;max-width:85vw;z-index:99999';
  document.body.append(info);
 }
 });
 }
})();
