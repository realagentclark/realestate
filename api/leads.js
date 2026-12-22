const {sync}=require('../lib/notion')
const {Pool}=require('pg')
const crypto=require('node:crypto')
const env={...process.env,SITE_ORIGIN:process.env.SITE_ORIGIN||'https://www.realagentclark.com'}
let pool, ready
function hash(x){return crypto.createHash('sha256').update(x).digest('hex')}
function reject(code){throw Object.assign(Error(),{http:code})}
function field(v,max,required=true){
 if(v==null&&!required)return ''
 if(typeof v!=='string'||v.length>max||v.includes('\0')||(required&&!v.trim()))reject(400)
 return v.trim()
}
function one(v,options){if(!options.includes(v))reject(400);return v}
function sanitize(p){
 if(!p||p.hp_x7||p.consent!=='on')reject(400)
 const data={type:one(p.type,['buyer','seller','notary']),fullName:field(p.fullName,100),email:field(p.email,200),phone:field(p.phone,40,false),preferredLanguage:one(p.preferredLanguage,['ko','en']),consent:true,alerts:false}
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))reject(400)
 if(data.type==='notary'){
   // Never accept document contents or arbitrary messages for appointment inquiries.
   const services={ack:'서명 확인',oath:'선서·확약',copy:'사본 인증',unsure:'종류 미정'}
   const periods={morning:'오전',afternoon:'오후',flexible:'시간 협의'}
   const service=one(p.service,Object.keys(services)),period=one(p.period,Object.keys(periods))
   const preferredDate=field(p.preferredDate,10,false)
   const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/New_York'})
   if(preferredDate&&(!/^\d{4}-\d\d-\d\d$/.test(preferredDate)||preferredDate<today||
      !Number.isFinite(Date.parse(preferredDate))||new Date(preferredDate).toISOString().slice(0,10)!==preferredDate))reject(400)
   if(data.phone&&(!/^[+()\d. -]+$/.test(data.phone)||!/^(\d){7,15}$/.test(data.phone.replace(/\D/g,''))))reject(400)
   if(/[\r\n]/.test(data.fullName))reject(400)
   return {...data,service,preferredDate,period,source:'Website /notary',
     notes:[services[service],preferredDate||'날짜 협의',periods[period]+' (미 동부 시간)'].join(' · ')}
 }
 Object.assign(data,{notes:field(p.notes,900,false),source:field(p.source,80,false),timing:one(p.timing,['soon','quarter','later','exploring']),kind:one(p.kind,['Detached','Townhome','Condo','Other','Any','Unknown'])})
 if(data.type==='seller'){
 Object.assign(data,{address:field(p.address,180),city:field(p.city,90),zip:field(p.zip,5)})
 if(!/^\d{5}$/.test(data.zip))reject(400)
 }else{
 const sizes=['Any','1+','2+','3+','4+','5+']
 Object.assign(data,{areas:field(p.areas,200),low:field(p.low,9,false),high:field(p.high,9,false),beds:one(p.beds,sizes),baths:one(p.baths,sizes),alerts:p.alerts==='on'})
 if(!/^\d*$/.test(data.low)||!/^\d*$/.test(data.high)||(data.high&&(+data.high<1||+data.high<+data.low)))reject(400)
 }
 return data
}
async function notify(data,id){
 if(!env.RESEND_API_KEY||!env.CONTACT_TO)return 'failed'
 try{
 const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'cl-'+id},body:JSON.stringify({from:env.CONTACT_FROM||'Clark Lee <onboarding@resend.dev>',to:[env.CONTACT_TO],subject:data.type==='notary'?'New Notary Appointment Inquiry':data.type==='buyer'?'New Home Search Request':'New Home Valuation Request',text:'A new inquiry is ready. Sign in to view the details.\n'+env.SITE_ORIGIN+'/adminpage#'+id}),signal:AbortSignal.timeout(7000)})
 return r.ok?'sent':'failed'
 }catch{return 'failed'}
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store')
 const send=(code,x)=>res.status(code).json(x)
 try{
 const origin=env.SITE_ORIGIN
 if(!env.DATABASE_URL||!origin||!/^https:\/\/[^/]+$/.test(origin)||!env.CRM_ADMIN_KEY||env.CRM_ADMIN_KEY.length<32)reject(503)
 if(req.method!=='POST')reject(405)
 if(req.headers.origin!==origin||!/^application\/json\b/i.test(req.headers['content-type']||''))reject(403)
 const b=req.body||{}
 if(Buffer.byteLength(JSON.stringify(b))>16000)reject(413)
 if(!pool){
 const u=new URL(env.DATABASE_URL)
 for(const k of ['sslmode','sslrootcert','sslkey','sslcert','ssl'])u.searchParams.delete(k)
 pool=new Pool({connectionString:u.href,max:3,ssl:{rejectUnauthorized:true},connectionTimeoutMillis:5500,idleTimeoutMillis:9000})
 }
 const q=async(s,a=[])=>(await pool.query(s,a)).rows
 if(!ready) ready=q(`DO $setup$
 BEGIN
 PERFORM pg_advisory_xact_lock(827345911);
 IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_schema='private_crm' AND table_name='cl_leads' AND column_name='notion_attempt') THEN
 CREATE SCHEMA IF NOT EXISTS private_crm;
REVOKE ALL ON SCHEMA private_crm FROM PUBLIC;
CREATE TABLE IF NOT EXISTS private_crm.cl_leads(
 id uuid PRIMARY KEY, created timestamptz NOT NULL DEFAULT now(),
 data jsonb NOT NULL, stage text NOT NULL DEFAULT 'new', follow date,
 log jsonb NOT NULL DEFAULT '[]', alerts text NOT NULL DEFAULT 'none',
 mail text NOT NULL DEFAULT 'pending', rev int NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS private_crm.cl_sessions(token text PRIMARY KEY, expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS private_crm.cl_limits(key text PRIMARY KEY, hits int NOT NULL, expires timestamptz NOT NULL);
REVOKE ALL ON private_crm.cl_leads,private_crm.cl_sessions,private_crm.cl_limits FROM PUBLIC;
ALTER TABLE private_crm.cl_leads ADD COLUMN IF NOT EXISTS notion_id text;
ALTER TABLE private_crm.cl_leads ADD COLUMN IF NOT EXISTS notion_attempt timestamptz;

 END IF;
 END $setup$`).catch(e=>{ready=null;throw e})
 await ready
 const action=b.action
 const token=(req.headers.cookie||'').match(/(?:^|; *)__Host-clark=([a-f0-9]{64})(?:;|$)/)?.[1]||''
 const digest=hash(token+env.CRM_ADMIN_KEY)
 const cookie=(v,t)=>res.setHeader('Set-Cookie','__Host-clark='+v+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+t)
 if(action==='login'||action==='create'){
 const ip=req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||req.socket?.remoteAddress||'na'
 const key=hash(env.CRM_ADMIN_KEY+action+ip+Math.floor(Date.now()/600000))
 await q('DELETE FROM private_crm.cl_limits WHERE expires < now()')
 const [limit]=await q("INSERT INTO private_crm.cl_limits VALUES ($1,1,now()+interval '12 minutes') ON CONFLICT(key) DO UPDATE SET hits=cl_limits.hits+1 RETURNING hits",[key])
 if(limit.hits>12)reject(429)
 }
 if(action==='login'){
 if(!crypto.timingSafeEqual(Buffer.from(hash(field(b.key,256))),Buffer.from(hash(env.CRM_ADMIN_KEY))))reject(401)
 const key=crypto.randomBytes(32).toString('hex')
 await q("DELETE FROM private_crm.cl_sessions WHERE expires < now() OR token=$1",[digest])
 await q("INSERT INTO private_crm.cl_sessions VALUES ($1,now()+interval '8 hours')",[hash(key+env.CRM_ADMIN_KEY)])
 cookie(key,28800);return send(200,{ok:true})
 }
 if(action==='create'){
 const data=sanitize(b.data),id=field(b.id,36)
 if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id))reject(400)
 const r=await q('INSERT INTO private_crm.cl_leads(id,data,alerts) VALUES ($1,$2,$3) ON CONFLICT(id) DO NOTHING RETURNING id',[id,JSON.stringify(data),data.alerts?'requested':'none'])
 if(r.length){
 const [mail]=await Promise.all([notify(data,id),sync(q,id).catch(()=>null)])
 await q('UPDATE private_crm.cl_leads SET mail=$1 WHERE id=$2',[mail,id])
 }else if(!(await q('SELECT id FROM private_crm.cl_leads WHERE id=$1 AND data=$2::jsonb',[id,JSON.stringify(data)])).length)reject(409)
 return send(200,{ok:true})
 }
 if(!token||!(await q('SELECT token FROM private_crm.cl_sessions WHERE token=$1 AND expires>now()',[digest])).length)reject(401)
 if(action==='logout'){await q('DELETE FROM private_crm.cl_sessions WHERE token=$1',[digest]);cookie('',0);return send(200,{ok:true})}
 if(action==='list'){
 return send(200,{items:await q("SELECT id,created,data,stage,follow::text,alerts,mail,rev,notion_id FROM private_crm.cl_leads ORDER BY created DESC")})
 }
 const id=field(b.id,36)
 const [row]=await q('SELECT *,follow::text AS follow FROM private_crm.cl_leads WHERE id=$1',[id])
 if(!row)reject(404)
 if(action==='detail')return send(200,row)
 if(action==='sync'){
 await sync(q,id).catch(()=>null)
 const [v]=await q('SELECT notion_id FROM private_crm.cl_leads WHERE id=$1',[id])
 return send(200,v)
 }
 if(!Number.isInteger(b.rev)||b.rev!==row.rev)reject(409)
 if(action==='retry'&&row.mail!=='sent'){
 const mail=await notify(row.data,id);await q('UPDATE private_crm.cl_leads SET mail=$1 WHERE id=$2',[mail,id]);return send(200,{mail})
 }
 if(action!=='update')reject(400)
 const stage=one(b.stage,['new','contact','working','contract','closed','paused'])
 const note=field(b.note,1800,false),follow=field(b.follow,10,false)||null
 if(follow&&(!/^\d{4}-\d\d-\d\d$/.test(follow)||!Number.isFinite(Date.parse(follow))||new Date(follow).toISOString().slice(0,10)!==follow))reject(400)
 const alerts=one(b.alerts,row.alerts==='none'?['none']:row.alerts==='off'?['off']:['requested','active','off'])
 const log=JSON.stringify([{at:new Date().toISOString(),stage,note,alerts,follow}])
 const r=await q('UPDATE private_crm.cl_leads SET stage=$1,follow=$2,alerts=$3,log=log || $4::jsonb,rev=rev+1 WHERE id=$5 AND rev=$6 RETURNING id',[stage,follow,alerts,log,id,b.rev])
 if(!r.length)reject(409)
 return send(200,{ok:true})
 }catch(e){const status=e.http||500;return send(status,{ok:false,error:status})}
}
