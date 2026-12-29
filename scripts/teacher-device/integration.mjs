import {PGlite} from '@electric-sql/pglite'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import {randomUUID,randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {backend} from './backend.mjs'
test('SQL migration, restricted role, concurrent failures, revocation, rollback',async()=>{
 const db=new PGlite()
 const uid=randomUUID(),sid=randomUUID(),origin='https://staging.test'
 const script=name=>readFile(new URL(name,import.meta.url),'utf8')
 await db.exec(`create schema auth;
 create table auth.users(id uuid,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
 create table auth.sessions(id uuid,user_id uuid,created_at timestamptz,not_after timestamptz);
 create table public.profiles(id uuid,role text);
 insert into auth.users values ('${uid}',now(),null,null);
 insert into auth.sessions values ('${sid}','${uid}',now(),null);
 insert into public.profiles values ('${uid}','teacher');`)
 await db.exec(await script('up.sql'))
 const transaction=work=>db.transaction(async tx=>{
   await tx.exec('set local role nge_device_api')
   return work(async(q,args)=>(await tx.query(q,args)).rows)
 })
 const now=Math.floor(Date.now()/1000)
 const jwt='test.'+Buffer.from(JSON.stringify({session_id:sid,sub:uid,role:'authenticated',exp:now+3600,amr:[{method:'otp',timestamp:now}]})).toString('base64url')+'.test'
 const serve=backend({origin,teacherId:uid,key:'test',url:'https://test.invalid',pepper:randomBytes(32),transaction,
   teacherPassword:'test-only',
   send:async (url,options)=>{
     if(url.endsWith('/all-data')){
       assert.equal(JSON.parse(options.body).teacher_password,'test-only')
       return Response.json({students:[{id:'fixture'}],reports:[],contracts:[]})
     }
     if(url.endsWith('/nge_teacher_ticket'))return Response.json({ticket:'server-only'})
     if(url.endsWith('/nge_lab_request')){
       assert.equal(JSON.parse(options.body).ticket,'server-only')
       return Response.json({items:[]})
     }
     return Response.json(url.endsWith('/user')?{id:uid}:[{id:'fixture'}])
   }})
 let cookie=''
 const call=(action,pin)=>serve(new Request(origin+'/api/teacher-device/'+action,{method:'POST',headers:{
   origin,cookie,authorization:'Bearer '+jwt,'x-nge-device':'1','content-type':'application/json'},body:JSON.stringify(action==="lab"?{resource:"reviews",ticket:"untrusted"}:{pin})}))
 const take=async(action,pin)=>{
   const r=await call(action,pin)
   assert.equal(r.status,200,action)
   cookie+=(cookie?'; ':'')+r.headers.get('set-cookie').split(';')[0]
 }
 await take('exchange')
 await take('enroll','0123')
 async function enrollOther(){
   const other=randomUUID()
   await db.query('insert into auth.sessions values ($1,$2,now(),null)',[other,uid])
   const auth='test.'+Buffer.from(JSON.stringify({session_id:other,sub:uid,role:'authenticated',exp:now+3600,amr:[{method:'otp',timestamp:now}]})).toString('base64url')+'.test'
   return (await serve(new Request(origin+'/api/teacher-device/enroll',{method:'POST',headers:{
     origin,cookie:'__Host-nge-auth='+auth,'x-nge-device':'1','content-type':'application/json'},body:JSON.stringify({pin:'0123'})}))).status
 }
 assert.equal(await enrollOther(),200)
 assert.equal(await enrollOther(),409)
 assert.equal((await call('data')).status,403)
 assert.equal((await call('lab')).status,403)
 await take('unlock','0123')
 assert.deepEqual(await (await call('lab')).json(),{items:[]})
 assert.deepEqual((await (await call('data')).json()).students,[{id:'fixture'}])
 assert.equal((await call('data')).status,200)
 await db.exec("update public.profiles set role='student'")
 assert.equal((await call('data')).status,401)
 await db.exec("update public.profiles set role='teacher'")
 const failures=await Promise.all(Array.from({length:6},()=>call('unlock','9999')))
 assert.deepEqual(failures.map(r=>r.status).sort(),[401,403,403,403,403,429])
 assert.equal((await call('unlock','0123')).status,401)
 assert.equal((await call('lab')).status,401)
 await db.exec('update nge_device.state set calls=30')
 assert.equal((await call('status')).status,429)
 await db.exec('delete from auth.sessions')
 assert.equal((await call('status')).status,401)
 await db.exec(await script('down.sql'))
 await db.close()
})
