import {portalHeaders,hasSecondFactor,publicSettings} from '../server/partnerAccess.js'
import {allRows,cleanCode,newCode,members,totals,payoutDay} from '../server/partnerReport.js'
import {verifyReceipt} from '../server/partnerBenefits.js'
import {clients} from '../server/billing.js'
import {authenticatedUser,database} from '../server/billing.js'
import {terms,version} from '../src/partnerTerms.js'
async function read(query){
 const {data,error}=await query
 if(error) throw error
 return data
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 portalHeaders(req,res)
 if(req.method==='OPTIONS')return res.status(204).end()
 if(req.method==='GET'){
  const settings=publicSettings(process.env)
  return settings?res.json(settings):res.status(503).end()
 }
 if(process.env.PARTNERS_ENABLED!=='true')return res.status(503).end()
 if(req.method!=='POST')return res.status(405).end()
 if(!req.headers['content-type']?.startsWith('application/json')||req.headers['sec-fetch-site']==='cross-site')return res.status(403).end()
 if(Number(req.headers['content-length'])>4096||Buffer.byteLength(JSON.stringify(req.body??{}))>4096)return res.status(413).end()
 const db=database()
 let user
 try{user=await authenticatedUser(req,db)}catch{return res.status(401).end()}
 const admin=Boolean(user.email_confirmed_at&&user.id===process.env.PARTNER_ADMIN_ID)
 const {action,name,pix,accept,code,id,reference}=req.body||{}
 const now=new Date().toISOString()
 const fail=()=>res.status(400).end()
 try{
 if(action!=='link'&&!hasSecondFactor(req,user))return res.status(403).json({mfa:true})
 if(admin&&['verify','settle','approve'].includes(action)){
   // Only inspect claims after Supabase authenticated this same access token.
   const token=req.headers.authorization.split(' ')[1]
   const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString())
   if(!claims.amr?.some(a=>['password','oauth','otp','totp'].includes(a.method)&&a.timestamp*1000>Date.now()-1800000))return res.status(403).json({reauth:true})
 }
 if(action==='link'){
   const normalized=cleanCode(code)
   if(!normalized||Date.now()-Date.parse(user.created_at)>30*86400000)return fail()
   const partner=await read(db.from('cp_partners').select('id,approved_at').eq('code',normalized).maybeSingle())
   if(!partner?.approved_at||partner.id===user.id||Date.parse(partner.approved_at)>Date.parse(user.created_at))return fail()
   const prior=await read(db.from('cp_referrals').select('partner').eq('member',user.id).maybeSingle())
   if(prior)return prior.partner===partner.id?res.json({ok:true}):fail()
   const billing=await read(db.from('user_subscriptions').select('stripe_customer_id,stripe_subscription_id').eq('user_id',user.id).maybeSingle())
   if(billing?.stripe_customer_id||billing?.stripe_subscription_id)return fail()
   const result=await db.from('cp_referrals').insert({member:user.id,partner:partner.id})
   if(result.error)return fail()
   return res.json({ok:true})
 }
 if(action==='apply'){
   if(typeof pix!=='string'||accept!==version||!user.email_confirmed_at||typeof name!=='string'||!/^.{2,80} .{2,80}$/.test(name.trim())||!/^([a-f0-9]{8}-([a-f0-9]{4}-){3}[a-f0-9]{12})$/i.test(pix))return fail()
   const alias=code===undefined?newCode():cleanCode(code)
   if(!alias||!/^[a-z][a-z0-9]{3,19}$/.test(alias)||/^(admin|cantapro|suporte|stripe|oficial|support|canta|parceiros)$/.test(alias))return res.status(422).end()
   const saved=await db.from('cp_partners').insert({code:alias,id:user.id,email:user.email,legal_name:name.trim(),pix,terms_version:version,terms_text:terms})
   if(saved.error?.code==='23505')return res.status(409).json({code:'UNAVAILABLE'})
   if(saved.error)throw saved.error
 }else if(admin&&action==='approve'){
   await read(db.from('cp_partners').update({approved_by:user.id,approved_at:now}).eq('id',id).is('approved_at',null).select('id').single())
 }else if(admin&&['settle','verify'].includes(action)){
   const row=await read(db.from('cp_ledger').select('*').eq('invoice',id).single())
   if(row.settled_at||row.voided_at)return fail()
   if(action==='verify'||action==='settle'){
     const state=await verifyReceipt(clients().stripe,row)
     if(state==='refunded')await read(db.from('cp_receipts').update({voided_at:now}).eq('invoice',id).is('settled_at',null).is('voided_at',null).select('invoice').single())
     if(action==='verify'){
       const ready=state==='clear'&&Date.parse(row.due_at)<=Date.now()
       const recipient=ready?await read(db.from('cp_partners').select('pix,legal_name').eq('id',row.partner).single()):null
       return res.json({state,recipient})
     }
     if(state!=='clear')return fail()
   }
   if(action==='settle'&&(Date.parse(row.due_at)>Date.now()||typeof reference!=='string'||!/^E[A-Za-z0-9]{31}$/.test(reference)))return fail()
   await read(db.from('cp_receipts').update({settled_at:now,settled_by:user.id,pix_reference:reference}).eq('invoice',id).is('settled_at',null).is('voided_at',null).select('invoice').single())
 }else if(action!=='status')return fail()
 const scoped=(query,key)=>admin?query:query.eq(key,user.id)
 const [partners,raw]=await Promise.all([
 allRows(scoped(db.from('cp_partners').select('id,legal_name,code,accepted_at,terms_version,approved_at'+(admin?',email':'')),'id').order('accepted_at',{ascending:false}).order('id')),
  allRows(scoped(db.from('cp_ledger').select('*'),'partner').order('paid_at',{ascending:false}).order('invoice'))
 ])
 const ledger=raw.map(r=>({...admin?r:{partner:r.partner,cents:r.cents,paid_at:r.paid_at,due_at:r.due_at,settled_at:r.settled_at,voided_at:r.voided_at},payout:payoutDay(r.due_at)}))
 const approved=!admin&&partners[0]?.approved_at
 const subscribers=approved?await members(db,user.id):[]
 const kit=approved?'https://drive.google.com/drive/folders/12ZF2jHVIYipN09JCGu3zyq77dO-dTDFi?usp=sharing':null
 return res.json({partners,ledger,admin,subscribers,summary:totals(raw),kit})
 }catch{return res.status(409).end()}
}
