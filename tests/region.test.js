import test from 'node:test';
import assert from 'node:assert/strict';
import {regionalOffer,matchesOffer} from '../server/region.js';
import {subscriptionPlan} from '../server/plans.js';
import handler from '../api/offer.js';
test('Regional pricing ignores client country, amount and language',()=>{
 for(const code of 'BR CL MX AR DO HT PR PE CO UY'.split(' ')) assert.equal(regionalOffer(code).cents,599);
 for(const code of 'US DE ES PT GB CA AU JP'.split(' ')) assert.equal(regionalOffer(code).cents,1199);
 for(const code of [null,'','ZZ','XX','BR,US']) assert.equal(regionalOffer(code),null);
 const res={setHeader(k,v){this[k]=v},status(n){this.n=n;return this},json(body){this.body=body}};
 handler({method:'GET',headers:{'x-vercel-ip-country':'DE'},query:{country:'BR',cents:599,lang:'pt'}},res);
 assert.equal(res.body.cents,1199);
 assert.equal(res['Cache-Control'],'private, no-store');
 handler({method:'GET',headers:{}},res);
 assert.equal(res.n,503);
});
test('Each region only accepts its active BRL monthly amount',()=>{
 const price={active:true,currency:'brl',billing_scheme:'per_unit',unit_amount:1199,recurring:{interval:'month',interval_count:1,usage_type:'licensed'}};
 assert.ok(matchesOffer(price,regionalOffer('US')));
 assert.ok(!matchesOffer(price,regionalOffer('BR')));
 assert.ok(!matchesOffer({...price,currency:'usd'},regionalOffer('US')));
 assert.ok(matchesOffer({...price,unit_amount:599},regionalOffer('BR')));
 assert.equal(subscriptionPlan({status:'active',latest_invoice:{status:'paid'},items:{data:[{price:{id:'intl'}}]}},{international:'intl'}),'pro');
});

test('Only matching prices and an enabled event destination pass readiness',async()=>{
 const {verifyBilling}=await import('../server/readiness.js');
 const prev=process.env.STRIPE_WEBHOOK_SECRET;
 process.env.STRIPE_WEBHOOK_SECRET='fixture';
 try{
   const w={status:'disabled',url:'https://example.com/api/webhook',enabled_events:['*']};
   const stripe={prices:{retrieve:async n=>({product:'same',currency:'brl',unit_amount:n,active:true,billing_scheme:'per_unit',recurring:{interval:'month',interval_count:1,usage_type:'licensed'}})},webhookEndpoints:{list:async()=>({data:[w]})}};
   const check=()=>verifyBilling(stripe,{monthly:599,international:1199},'https://example.com');
   await assert.rejects(check(),/Inactive/);
   w.status='enabled';
   await check();
 }finally{if(prev===undefined)delete process.env.STRIPE_WEBHOOK_SECRET;else process.env.STRIPE_WEBHOOK_SECRET=prev}
});
