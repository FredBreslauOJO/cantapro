import {test} from 'node:test'
import assert from 'node:assert/strict'
import {partnerTrial,verifyReceipt} from '../server/partnerBenefits.js'
import {creditInvoice} from '../server/partnerInvoice.js'
test('one year of Pro tied to approved member, even on leap days',()=>{
 const trial=partnerTrial('member',[],new Date('2028-02-29T15:00:00Z'))
 assert.equal(trial.subscription_data.trial_end,Date.parse('2029-02-28T15:00:00Z')/1000)
 assert.equal(trial.subscription_data.trial_settings.end_behavior.missing_payment_method,'cancel')
 assert.equal(trial.subscription_data.metadata.user_id,'member')
 assert.equal(partnerTrial('member',[{status:'canceled',metadata:trial.metadata}]),null)
 assert.ok(partnerTrial('member',[{status:'canceled',metadata:{}}]))
})
test('no commission on free, duplicate or unrelated invoice',async()=>{
 const rows=new Map()
 const db={from:()=>db,select:()=>db,eq:()=>db,maybeSingle:async()=>({data:{linked_at:new Date(0)}}),insert:async r=>rows.has(r.invoice)?{error:{code:'23505'}}:(rows.set(r.invoice,r),{})}
 for(const amount_paid of [0,599,599])await creditInvoice(db,{id:'i'+amount_paid,billing_reason:'subscription_cycle',currency:'brl',amount_paid,created:10,status_transitions:{paid_at:11}},'u','s')
 assert.equal(rows.size,1)
 assert.equal(Date.parse(rows.get('i599').due_at),11000+30*86400000)
})
test('refunds and disputes prevent payout',async()=>{
 const charge={currency:'brl',amount:599,paid:true}
 const stripe={invoicePayments:{list:async()=>({data:[{amount_paid:599,currency:'brl',payment:{charge:'ch'}}]})},charges:{retrieve:async()=>charge}}
 const check=()=>verifyReceipt(stripe,{invoice:'i',cents:599})
 assert.equal(await check(),'clear')
 charge.disputed=true
 assert.equal(await check(),'review')
 charge.refunded=true
 assert.equal(await check(),'refunded')
})
