import {prepareCoupon,verifyReceipt} from '../server/partnerBenefits.js'
import {clients,PRICES} from '../server/billing.js'
import {authenticatedUser,database} from '../server/billing.js'
import {terms,version} from '../src/partnerTerms.js'
async function read(query){
 const {data,error}=await query
 if(error) throw error
 return data
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 if(process.env.PARTNERS_ENABLED!=='true')return res.status(503).end()
 if(req.method!=='POST')return res.status(405).end()
 const db=database()
 let user
 try{user=await authenticatedUser(req,db)}catch{return res.status(401).end()}
 const admin=user.id===process.env.PARTNER_ADMIN_ID
 const {action,name,pix,accept,code,id,reference}=req.body||{}
 const now=new Date().toISOString()
 const fail=()=>res.status(400).end()
 try{
 if(admin&&action==='coupon'){
   try{await prepareCoupon(clients().stripe,PRICES.monthly)}catch(error){
     const status=Number(error.statusCode)||0
     const reason=String(error.code||error.type||'configuration').replace(/[^a-zA-Z_]/g,'')
     const param=String(error.param||'').replace(/[^a-zA-Z_]/g,'')
     return res.json({ok:false,detail:[status,reason,param].join(' ')})
   }
   return res.json({ok:true})
 }
 if(action==='link'){
   if(!/^[a-f0-9]{32}$/.test(code)||Date.now()-Date.parse(user.created_at)>86400000)return fail()
   const partner=await read(db.from('cp_partners').select('id,approved_at').eq('code',code).maybeSingle())
   if(!partner?.approved_at||partner.id===user.id||Date.parse(partner.approved_at)>Date.parse(user.created_at))return fail()
   const billing=await read(db.from('user_subscriptions').select('stripe_customer_id,stripe_subscription_id').eq('user_id',user.id).maybeSingle())
   if(billing?.stripe_customer_id||billing?.stripe_subscription_id)return fail()
   const result=await db.from('cp_referrals').insert({member:user.id,partner:partner.id})
   if(result.error&&result.error.code!=='23505')throw result.error
   return res.json({ok:true})
 }
 if(action==='apply'){
   if(accept!==version||!user.email_confirmed_at||typeof name!=='string'||!/^.{2,80} .{2,80}$/.test(name.trim())||!/^([a-f0-9]{8}-([a-f0-9]{4}-){3}[a-f0-9]{12})$/i.test(pix))return fail()
   await read(db.from('cp_partners').insert({id:user.id,email:user.email,legal_name:name.trim(),pix,terms_version:version,terms_text:terms}))
 }else if(admin&&action==='approve'){
   await read(db.from('cp_partners').update({approved_by:user.id,approved_at:now}).eq('id',id).is('approved_at',null).select('id').single())
 }else if(admin&&['settle','void','verify'].includes(action)){
   const row=await read(db.from('cp_ledger').select('*').eq('invoice',id).single())
   if(row.settled_at||row.voided_at)return fail()
   if(action==='verify'||action==='settle'){
     const state=await verifyReceipt(clients().stripe,row)
     if(state==='refunded')await read(db.from('cp_receipts').update({voided_at:now}).eq('invoice',id).is('settled_at',null).is('voided_at',null).select('invoice').single())
     if(action==='verify')return res.json({state})
     if(state!=='clear')return fail()
   }
   if(action==='settle'&&(Date.parse(row.due_at)>Date.now()||!/^E[A-Za-z0-9]{31}$/.test(reference)))return fail()
   await read(db.from('cp_receipts').update(action==='void'?{voided_at:now}:{settled_at:now,settled_by:user.id,pix_reference:reference}).eq('invoice',id).is('settled_at',null).is('voided_at',null).select('invoice').single())
 }else if(action!=='status')return fail()
 const scoped=(query,key)=>admin?query:query.eq(key,user.id)
 const partners=await read(scoped(db.from('cp_partners').select('id,legal_name,code,accepted_at,terms_version,approved_at'+(admin?',email,pix':'')),'id'))
 const ledger=await read(scoped(db.from('cp_ledger').select(admin?'*':'partner,cents,due_at,settled_at,voided_at'),'partner'))
 const count=await db.from('cp_referrals').select('*',{count:'exact',head:true}).eq('partner',user.id)
 return res.json({partners,ledger,admin,count:count.count})
 }catch{return res.status(409).end()}
}
