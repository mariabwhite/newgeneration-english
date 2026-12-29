import {randomBytes, createHash, createHmac, timingSafeEqual} from 'node:crypto'
const digest = x => createHash('sha256').update(x).digest('hex')
const fresh = () => randomBytes(32).toString('hex')
const minute = 60000
// Internal module only. Adapter must resolve session from a separate HttpOnly
// cookie against the active server session registry on EVERY request.
export function deviceService({origin, pepper, store, now=Date.now}) {
  if (!Buffer.isBuffer(pepper) || pepper.length < 32 || !origin.startsWith('https://')) throw Error('configuration')
  const mac = (id,pin) => createHmac('sha256',pepper).update(id+':'+pin).digest()
  const cookie = (key,value,ttl) => '__Host-nge-'+key+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+ttl
  return async function handle({method,requestOrigin,header,session:s,device,grant,action,pin}) {
    const t=now(), deny={status:403}, reset={status:401}
    if(method!=='POST'||requestOrigin!==origin||header!=='1') return deny
    if(!s?.active||s.role!=='teacher'||!s.id||!s.user||!(s.expires>t)) return reset
    const recent=s.fullAt<=t && s.fullAt>t-5*minute
    const valid=typeof pin==='string' && /^[0-9]{4}$/.test(pin)
    const binding=digest(JSON.stringify([s.user,s.id]))
    // Serialize by session, including enrollment, lockout and revoke.
    return store.transaction(binding, async tx=>{
      const r=await tx.read()
      const canEnroll=recent && (!r || r.blockedAt<s.fullAt)
      const paired=!!(r && r.until>t && device && digest(device)===r.id)
      if(action==='status') return {status:200,paired,enroll:canEnroll&&!paired,authorized:Boolean(paired&&grant&&r.deadline>t&&digest(grant)===r.proof)}
      if(action==='revoke' && (paired)){
        await tx.write({blockedAt:t})
        return {status:200,cookies:[cookie('device','',0),cookie('grant','',0)]}
      }
      if(action==='enroll'){
        if(!canEnroll||!valid) return deny
        if(tx.reserve && !await tx.reserve())return {status:409}
        const secret=fresh(), id=digest(secret), until=Math.min(t+7*86400000,s.expires)
        await tx.write({id,until,failures:0,check:mac(id,pin).toString('hex')})
        return {status:200,cookies:[cookie('device',secret,Math.floor((until-t)/1000))]}
      }
      if(!paired) return reset
      if(action==='lock'){
        await tx.write({...r,proof:null})
        return {status:200,cookies:[cookie('grant','',0)]}
      }
      if(action==='authorize'){
        if(!grant || !(r.deadline>t) || digest(grant)!==r.proof)return deny
        return {status:200,user:s.user,binding,proof:r.proof}
      }
      if(action!=='unlock'||!valid) return deny
      if(!timingSafeEqual(mac(r.id,pin),Buffer.from(r.check,'hex'))){
        r.failures++
        r.proof=null
        if(r.failures>=5){
          await tx.write({blockedAt:t})
          return {status:429}
        }
        await tx.write(r)
        return deny
      }
      const token=fresh(), deadline=Math.min(r.until,t+15*minute,s.expires)
      await tx.write({...r,failures:0,proof:digest(token),deadline})
      return {status:200,cookies:[cookie('grant',token,Math.floor((deadline-t)/1000))]}
    })
  }
}
