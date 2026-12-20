import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {processEvent} from '../api/webhook.js'
import {cleanCode} from '../server/partnerReport.js'
import {PRICES} from '../server/billing.js'

test('approved referral through invoice events, repeats, free month and refund',async()=>{
 const pg=new PGlite()
 const a='00000000-0000-4000-8000-000000000001', b='00000000-0000-4000-8000-000000000002'
 const previous=process.env.PARTNERS_ENABLED
 process.env.PARTNERS_ENABLED='true'
 try{
 for(const file of ['./schema.sql','../supabase/migrations/202612190002_partners.sql','../supabase/migrations/202612200001_preserve_history.sql'])await pg.exec(await readFile(new URL(file,import.meta.url),'utf8'))
 await pg.exec(`insert into auth.users(id) values ('${a}'),('${b}');
 set role service_role;
 insert into cp_partners(id,code,legal_name,email,pix,terms_version,terms_text,approved_at) values ('${a}','mhmetal','Example','a@test.invalid','pix','1','test',now());
 insert into cp_referrals(member,partner) select '${b}',id from cp_partners where approved_at is not null and code='${cleanCode('MHMetal')}';`)
 await assert.rejects(pg.exec(`insert into cp_partners(id,code,legal_name,email,pix,terms_version,terms_text) values ('${b}','mhmetal','Duplicate','b@test.invalid','pix','1','test')`),/unique/)
 const db={rpc:async()=>({}),from:table=>({
   select:()=>({eq:(_,key)=>({maybeSingle:async()=>({data:table==='user_subscriptions'?{user_id:b,stripe_subscription_id:'sub'}:(await pg.query('select linked_at from cp_referrals where member=$1',[key])).rows[0]})})}),
   insert:async r=>{try{await pg.query('insert into cp_receipts(invoice,member,subscription,cents,paid_at,due_at) values($1,$2,$3,$4,$5,$6)',[r.invoice,r.member,r.subscription,r.cents,r.paid_at,r.due_at]);return {}}catch(error){return {error}}}
 })}
 const stripe={subscriptions:{retrieve:async()=>({id:'sub',customer:'cus',metadata:{user_id:b},items:{data:[{price:{id:PRICES.pro}}]},status:'active',latest_invoice:{status:'paid'}})}}
 for(const i of [0,2,1,1,3]){
 const time=Math.floor(Date.now()/1000)+60+2592000*i
 await processEvent({type:'invoice.paid',created:time,id:'evt'+i,data:{object:{id:'in'+i,created:time,amount_paid:i?599:0,currency:'brl',billing_reason:'subscription_cycle',status_transitions:{paid_at:time},parent:{subscription_details:{subscription:'sub'}}}}},stripe,db)
 }
 const sum=async()=>Number((await pg.query('select sum(cents) as total from cp_ledger where voided_at is null and partner=$1',[a])).rows[0].total)
 assert.equal(await sum(),1198)
 await pg.exec("update cp_receipts set voided_at=now() where invoice='in1'")
 assert.equal(await sum(),599)
 await assert.rejects(pg.exec("update cp_receipts set voided_at=null where invoice='in1'"),/Final receipt/)
 await assert.rejects(pg.exec("update cp_receipts set settled_at=now() where invoice='in2'"),/eligible/)
 await assert.rejects(pg.exec("update cp_partners set approved_at=null"),/Approval already/)
 await assert.rejects(pg.exec("delete from cp_receipts"),/permission denied/)
 }finally{if(previous===undefined)delete process.env.PARTNERS_ENABLED;else process.env.PARTNERS_ENABLED=previous;await pg.close()}
})
