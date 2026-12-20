import {test} from 'node:test'
import assert from 'node:assert/strict'
import {couponId,partnerPromo,verifyReceipt} from '../server/partnerBenefits.js'
import {creditInvoice} from '../server/partnerInvoice.js'
test('partner discount restricted to one customer, one product and 12 months',async()=>{
 let coupon,promo
 const stripe={prices:{retrieve:async()=>({product:'pro'})},coupons:{retrieve:async()=>{if(!coupon)throw {code:'resource_missing'};return coupon},create:async x=>coupon={...x,valid:true}},promotionCodes:{list:async()=>({data:promo?[promo]:[]}),create:async x=>promo={...x,id:'p',active:true}}}
 assert.equal(await partnerPromo(stripe,'price','customer','uid'),'p')
 assert.equal(promo.promotion.coupon,couponId)
 assert.equal(promo.max_redemptions,1)
 assert.equal(promo.customer,'customer')
 assert.equal(coupon.duration_in_months,12)
 promo.times_redeemed=1
 await assert.rejects(partnerPromo(stripe,'price','customer','uid'))
 coupon.percent_off=90
 await assert.rejects(partnerPromo(stripe,'price','customer','uid'))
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
