import {deviceService} from './service.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
test('session, device, expiry, revocation and lockout',async()=>{
 let t=1000000
 const rows=new Map(),origin='https://example.test'
 const store={transaction:(k,fn)=>fn({read:()=>rows.get(k),write:v=>rows.set(k,v),remove:()=>rows.delete(k)})}
 const handle=deviceService({origin,pepper:randomBytes(32),store,now:()=>t})
 const session={role:'teacher',active:true,id:'s',user:'u',fullAt:t,expires:t+10*86400000}
 const req={session,method:'POST',requestOrigin:origin,header:'1'}
 const call=(action,extra)=>handle({...req,action,...extra})
 const expect=async(action,status,extra)=>assert.equal((await call(action,extra)).status,status)
 const token=r=>r.cookies[0].split(';')[0].split('=')[1]
 const pin='0123'
 await expect('enroll',403,{pin,requestOrigin:'https://other.test'})
 await expect('enroll',401,{pin,session:{...session,role:'student'}})
 req.device=token(await call('enroll',{pin}))
 await expect('unlock',401,{pin,device:'other'})
 await expect('unlock',401,{pin,session:{...session,id:'other'}})
 await expect('unlock',401,{pin,session:{...session,expires:t}})
 await expect('unlock',401,{pin,session:{...session,active:false}})
 await expect('unlock',403,{pin:'1234'})
 await expect('authorize',403,{pin})
 req.grant=token(await call('unlock',{pin}))
 await expect('authorize',200)
 await expect('lock',200)
 await expect('authorize',403)
 req.grant=token(await call('unlock',{pin}))
 t+=900000
 await expect('authorize',403)
 await expect('revoke',200)
 await expect('unlock',401,{pin})
 await expect('enroll',403,{pin})
 session.fullAt=++t
 req.device=token(await call('enroll',{pin}))
 for(let i=1;i<=5;i++) await expect('unlock',i===5?429:403,{pin:'9999'})
 await expect('unlock',401,{pin})
 await expect('enroll',403,{pin})
 session.fullAt=++t
 req.device=token(await call('enroll',{pin}))
 t+=7*86400000
 await expect('unlock',401,{pin})
})
import {teacherHandler} from './adapter.mjs'
test('HTTP adapter requires session and both cookies for data',async()=>{
 const origin='https://school.test',fullAt=Date.now()
 let row,active=true,reads=0
 const handle=deviceService({origin,pepper:randomBytes(32),store:{transaction:(_,fn)=>fn({read:()=>row,write:v=>row=v})}})
 const serve=teacherHandler({handle,resolveActiveTeacher:()=>({active,fullAt,id:'a',user:'t',role:'teacher',expires:fullAt+600000}),
  endSession:()=>active=false,readTeacherData:()=>({reads:++reads})})
 const send=(a,cookie='')=>serve(new Request(origin+'/api/teacher-device/'+a,{method:'POST',
   headers:{origin,cookie,'x-nge-device':'1','content-type':'application/json'},body:JSON.stringify({pin:'0123'})}))
 const cookie=r=>r.headers.get('set-cookie').split(';')[0]
 const device=cookie(await send('enroll'))
 assert.equal((await send('data',device)).status,403)
 const grant=cookie(await send('unlock',device))
 assert.equal((await send('data',grant)).status,401)
 assert.equal((await send('data',device+'; '+grant)).status,200)
 assert.equal((await send('logout',device)).status,200)
 assert.equal((await send('data',device+'; '+grant)).status,401)
 assert.equal(reads,1)
})
