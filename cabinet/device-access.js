(()=>{
 const api='https://iqzlphbvmfgoygnozbya.supabase.co/functions/v1/teacher-device'
 const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)))
 let pending
 function keys(){
  return pending??=new Promise((resolve,reject)=>{
   const req=indexedDB.open('nge-trusted-browser',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('keys')
   req.onerror=()=>reject(req.error)
   req.onsuccess=async()=>{
    const db=req.result
    try{
     const candidate=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify'])
     const tx=db.transaction('keys','readwrite'),store=tx.objectStore('keys')
     const read=store.get('teacher')
     read.onsuccess=()=>{if(!read.result)store.add(candidate,'teacher')}
     tx.oncomplete=()=>{resolve(read.result||candidate);db.close()}
     tx.onabort=()=>{reject(tx.error);db.close()}
    }catch(e){db.close();reject(e)}
   }
  })
 }
 window.ngeDeviceFetch=async(path,options={})=>{
  const action=path.split('/').pop()
  if(action==='status'&&!localStorage.getItem('nge-trusted-paired'))return new Response(null,{status:401})
  const pair=await keys()
  const key=b64(await crypto.subtle.exportKey('raw',pair.publicKey))
  const message=JSON.stringify({key,action,nonce:crypto.randomUUID(),time:Date.now(),body:JSON.parse(options.body||'{}')})
  const signature=b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,new TextEncoder().encode(message)))
  const headers={'Content-Type':'application/json'}
  if(action==='exchange')headers.Authorization=options.headers.Authorization
  const result=await fetch(api,{method:'POST',cache:'no-store',redirect:'error',credentials:'omit',headers,signal:options.signal,
    body:JSON.stringify({key,message,signature})})
  if(result.ok&&action==='exchange')localStorage.setItem('nge-trusted-paired','yes')
  if((result.ok&&action==='revoke')||result.status===401||result.status===429)localStorage.removeItem('nge-trusted-paired')
  return result
 }
})()
