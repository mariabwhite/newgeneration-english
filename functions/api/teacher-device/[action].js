import postgres from '../../../scripts/teacher-device/driver.mjs'
import {backend,database} from '../../../scripts/teacher-device/backend.mjs'
export async function onRequest({request,env}){
 const deny=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}})
 if(env.NGE_DEVICE_ENABLED!=='staging'||new URL(request.url).origin!==env.NGE_DEVICE_ORIGIN)return deny(404)
 if(request.method!=='POST'||request.headers.get('origin')!==env.NGE_DEVICE_ORIGIN||request.headers.get('x-nge-device')!=='1')return deny(403)
 if(!env.NGE_DEVICE_TEACHER_ID||!env.NGE_DEVICE_DB||!env.NGE_DEVICE_PEPPER||!env.NGE_DEVICE_ANON||!env.NGE_DEVICE_URL)return deny(503)
 const bytes=await request.arrayBuffer()
 if(bytes.byteLength>(new URL(request.url).pathname.endsWith('/lab')?9*1024*1024:1024))return deny(413)
 const sql=postgres(env.NGE_DEVICE_DB.connectionString,{max:1,prepare:false,fetch_types:false})
 try {
   return await backend({teacherPassword:env.NGE_DEVICE_TEACHER_PASSWORD,teacherId:env.NGE_DEVICE_TEACHER_ID,origin:env.NGE_DEVICE_ORIGIN,url:env.NGE_DEVICE_URL,key:env.NGE_DEVICE_ANON,
    pepper:Buffer.from(env.NGE_DEVICE_PEPPER,'base64'),transaction:database(sql)})(new Request(request.url,{method:'POST',headers:request.headers,body:bytes}))
 }catch{return deny(503)}finally{await sql.end({timeout:1})}
}
