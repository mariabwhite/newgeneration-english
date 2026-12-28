// Mount only behind verified teacher middleware. Never pass request body
// through as session, action, cookie values or authorization arguments.
export function teacherHandler({handle, resolveActiveTeacher, endSession, readTeacherData}) {
  return async function serve(request) {
    const headers=new Headers({'Cache-Control':'private, no-store','Content-Type':'application/json'})
    const reply=(status,body={})=>new Response(JSON.stringify(body),{status,headers})
    try {
      const match=/^\/api\/teacher-device\/(status|enroll|unlock|revoke|lock|data|logout)$/.exec(new URL(request.url).pathname)
      if(!match) return reply(404)
      const action=match[1]
      const session=await resolveActiveTeacher(request)
      const cookie=name=>(request.headers.get('cookie')||'').split(';').map(s=>s.trim())
        .find(s=>s.startsWith('__Host-nge-'+name+'='))?.split('=')[1]
      let pin
      if(action==='enroll'||action==='unlock'){
        if(request.headers.get('content-type')!=='application/json') return reply(400)
        pin=(await request.json()).pin
      }
      const result=await handle({method:request.method,requestOrigin:request.headers.get('origin'),
        header:request.headers.get('x-nge-device'),session,pin,device:cookie('device'),grant:cookie('grant'),
        action:action==='data'?'authorize':action==='logout'?'revoke':action})
      if(result.status!==200) return reply(result.status)
      for(const value of result.cookies||[]) headers.append('Set-Cookie',value)
      if(action==='logout') await endSession(session)
      if(action==='data') return reply(200,await readTeacherData(session))
      return reply(200,{authorized:result.authorized,paired:result.paired,enroll:result.enroll})
    } catch { return reply(503) }
  }
}
