// Deployed with the private roster adapter generated from the current all-data function.
import { roster } from './roster.ts'
const origin='https://newgeneration-english.ru'
const base=Deno.env.get('SUPABASE_URL')!
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const pepper=Deno.env.get('NGE_QUICK_PEPPER')
const enc=new TextEncoder()
const hex=(b:ArrayBuffer)=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('')
const bytes=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS',
 'Access-Control-Allow-Headers':'authorization, apikey, content-type','Cache-Control':'no-store','Content-Type':'application/json'}
const reply=(status:number,value:unknown={})=>Response.json(value,{status,headers})
Deno.serve(async req=>{
 if(req.headers.get('origin')!==origin)return reply(403)
 if(req.method==='OPTIONS')return reply(200)
 if(req.method!=='POST'||!pepper)return reply(403)
 try{
  if(Number(req.headers.get('content-length'))>10000000)return reply(413)
  const {key,message,signature}=await req.json()
  if(typeof key!=='string'||key.length!==88||typeof signature!=='string'||signature.length!==88||typeof message!=='string')return reply(400)
  const raw=bytes(key)
  const publicKey=await crypto.subtle.importKey('raw',raw,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},publicKey,bytes(signature),enc.encode(message)))return reply(403)
  const {key:signedKey,action,nonce,time,body}=JSON.parse(message)
  if(signedKey!==key)return reply(403)
  if(!Number.isSafeInteger(time)||Math.abs(Date.now()-time)>60000||typeof nonce!=='string')return reply(403)
  const device=hex(await crypto.subtle.digest('SHA-256',raw))
  const args:Record<string,unknown>={device_id:device,request_nonce:nonce,action_name:action,payload:{}}
  if(action==='exchange'){
   const authorization=req.headers.get('Authorization')||''
   const auth=await fetch(base+'/auth/v1/user',{headers:{apikey:service,Authorization:authorization}})
   if(!auth.ok)return reply(401)
   const user=await auth.json()
   const claims=JSON.parse(atob(authorization.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))
   // A newly provisioned teacher's first PKCE link confirms their address.
   const cutoff=Date.now()-300000
   const emailProof=claims.amr?.some((m:any)=>m.timestamp*1000>cutoff &&
     (m.method==='otp'||m.method==='email/magiclink'||
      (m.method==='email/signup'&&Date.parse(user.email_confirmed_at)>cutoff)))
   if(!user.id||user.id!==claims.sub||!claims.session_id||!user.email_confirmed_at||!emailProof)return reply(403)
   args.verified_id=user.id
   args.verified_session=claims.session_id
  }else if(action==='unlock'||action==='enroll'){
   if(typeof body.pin!=='string'||!/^\d{4}$/.test(body.pin))return reply(400)
   const h=await crypto.subtle.importKey('raw',enc.encode(pepper),{name:'HMAC',hash:'SHA-256'},false,['sign'])
   args.verification=hex(await crypto.subtle.sign('HMAC',h,enc.encode(device+':'+body.pin)))
  }else if(action==='lab'||action==='calendar')args.payload=body
  else if(!['data','status','revoke','lock','logout'].includes(action))return reply(400)
  const rpc=await fetch(base+'/rest/v1/rpc/nge_quick_request',{method:'POST',headers:{apikey:service,
    Authorization:'Bearer '+service,'Content-Type':'application/json'},body:JSON.stringify(args)})
  const data=await rpc.json()
  if(!rpc.ok)return reply(data?.code==='40001'?409:403)
  if(typeof data?.error==='number')return reply(data.error)
  if(action==='data')return reply(200,{...await roster(),lessons:data.lessons})
  return reply(200,data)
 }catch{return reply(400)}
})
