const assert=require('node:assert/strict')
const source=require('node:fs').readFileSync(__dirname+'/edge.ts','utf8')
const handler=require('node:module').stripTypeScriptTypes(source.replace(/^import .*$/m,''))
const origin='https://newgeneration-english.ru'
async function main(){
 let serve,confirmed,called=false
 const fakeFetch=async url=>{
   if(url.endsWith('/auth/v1/user'))return Response.json({id:'teacher',email_confirmed_at:confirmed})
   assert(url.endsWith('/rpc/nge_quick_request'))
   called=true
   return Response.json({})
 }
 new Function('Deno','fetch',handler)({env:{get:()=> 'test'},serve:fn=>serve=fn},fakeFetch)
 const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify'])
 const key=Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('base64')
 async function check(method,age,confirmation,expected){
   called=false
   const time=Date.now()
   confirmed=confirmation===null?null:new Date(time-confirmation).toISOString()
   const message=JSON.stringify({key,action:'exchange',time,nonce:crypto.randomUUID()})
   const signature=Buffer.from(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,Buffer.from(message))).toString('base64')
   const claims={sub:'teacher',session_id:'fixture',amr:[{method,timestamp:Math.floor((time-age)/1000)}]}
   const authorization='Bearer test.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.test'
   const res=await serve(new Request(origin,{method:'POST',headers:{origin,authorization},body:JSON.stringify({key,message,signature})}))
   assert.equal(res.status,expected,method)
   assert.equal(called,expected===200)
 }
 await check('email/signup',0,0,200)
 await check('otp',0,86400000,200)
 await check('email/magiclink',0,86400000,200)
 await check('email/signup',0,86400000,403)
 await check('email/signup',0,null,403)
 await check('otp',400000,0,403)
 await check('password',0,0,403)
 console.log('7 signed exchange checks passed')
}
main().catch(e=>{console.error(e);process.exitCode=1})
