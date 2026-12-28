import {deviceService} from './service.mjs'
import {teacherHandler} from './adapter.mjs'
export function database(sql){
  return work=>sql.begin(tx=>work(async(q,args=[])=>tx.unsafe(q,args)))
}
export function persistent(transaction,session){
  return {transaction:(binding,fn)=>transaction(async query=>{
    await query('insert into nge_device.state(binding,expires) values ($1,to_timestamp($2::double precision/1000)) on conflict do nothing',[binding,session.expires])
    const [row]=await query(`update nge_device.state set
      calls=case when starts<=now()-interval '1 minute' then 1 else calls+1 end,
      starts=case when starts<=now()-interval '1 minute' then now() else starts end
      where binding=$1 and expires>clock_timestamp() returning record,calls`,[binding])
    if(!row) return {status:401}
    if(row.calls>30) return {status:429}
    const [live]=await query('select nge_device.active($1,$2) as since',[session.user,session.id])
    if(!live?.since||session.expires<=Date.now()) return {status:401}
    return fn({read:()=>row.record,write:r=>query('update nge_device.state set record=$2::jsonb where binding=$1',[binding,JSON.stringify(r)])})
  })}
}
const clear='; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='
const answer=(status,body={},extra={})=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store',...extra}})
export function backend({origin,url,key,pepper,teacherId,transaction,send=fetch}){
 if(!key||new URL(url).protocol!=='https:'||new URL(origin).origin!==origin||!origin.startsWith('https://')) throw Error('config')
 return async request=>{
  try {
   if(request.method!=='POST'||request.headers.get('origin')!==origin||request.headers.get('x-nge-device')!=='1')return answer(403)
   const action=new URL(request.url).pathname.split('/').pop()
   const exchange=action==='exchange'
   const jwt=exchange?request.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1]:
    request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-nge-auth=([^;]+)/)?.[1]
   if(!jwt||jwt.length>3700)return answer(401)
   const api=async(path,body)=>{
    const res=await send(url+path,{method:body?'POST':'GET',headers:{apikey:key,Authorization:'Bearer '+jwt,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)})
    return res.ok?res.json():null
   }
   const user=await api('/auth/v1/user')
   if(!user?.id||user.id!==teacherId)return answer(401)
   const c=JSON.parse(Buffer.from(jwt.split('.')[1],'base64url'))
   if(c.sub!==user.id||!c.session_id||c.role!=='authenticated'||!Number.isSafeInteger(c.exp)||c.exp*1000<=Date.now())return answer(401)
   const [row]=await transaction(q=>q('select nge_device.active($1,$2) as since',[user.id,c.session_id]))
   if(!row?.since)return answer(401)
   const session={id:c.session_id,user:user.id,role:'teacher',fullAt:Number(row.since),expires:c.exp*1000,active:true}
   if(exchange){
    if(!c.amr?.some(a=>a.method==='otp' && a.timestamp*1000>Date.now()-300000)||session.fullAt<Date.now()-300000)return answer(403)
    return answer(200,{}, {'Set-Cookie':'__Host-nge-auth='+jwt+clear+Math.floor((session.expires-Date.now())/1000)})
   }
   const handle=deviceService({origin,pepper,store:persistent(transaction,session)})
   const calendar=async payload=>api('/rest/v1/rpc/nge_teacher_calendar',payload)
   if(action==='calendar'){
    const result=await handle({action:'authorize',session,requestOrigin:origin,method:'POST',header:'1',
     ...Object.fromEntries(['device','grant'].map(k=>[k,request.headers.get('cookie').split(';').map(v=>v.trim()).find(v=>v.startsWith('__Host-nge-'+k+'='))?.split('=')[1]]))})
    if(result.status!==200)return answer(result.status)
    const {operation,lesson_id,expected_revision,target_date}=await request.json()
    if(!['list','move','completed','missed','cancelled'].includes(operation))return answer(400)
    const data=await calendar({operation,lesson_id,expected_revision,target_date})
    return data===null?answer(409):answer(200,data)
   }
   const response=await teacherHandler({handle,resolveActiveTeacher:()=>session,endSession:async()=>{
     const r=await send(url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+jwt},redirect:'error'})
     if(!r.ok)throw Error()
   },readTeacherData:async()=>{
     const lessons=await calendar({operation:'list'})
     if(!Array.isArray(lessons))throw Error()
     return {students:[],reports:[],teacher:{name:user.email},lessons}
   }})(request)
   if(action==='logout'&&response.ok)response.headers.append('Set-Cookie','__Host-nge-auth='+clear+'0')
   return response
  } catch {return answer(503)}
 }
}
