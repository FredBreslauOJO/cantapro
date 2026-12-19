import {matchesOffer,regionalOffer} from './region.js';
let checkedUntil=0, pending;
export async function verifyBilling(stripe, prices, origin) {
 if(Date.now()<checkedUntil) return;
 if(!pending) pending=(async()=>{
   if(!process.env.STRIPE_WEBHOOK_SECRET) throw Error('Webhook configuration');
   if(!prices.monthly || !prices.international) throw Error('Price configuration');
   const [domestic,international,webhooks]=await Promise.all([
     stripe.prices.retrieve(prices.monthly).catch(()=>{throw Error('Domestic price')}),stripe.prices.retrieve(prices.international).catch(()=>{throw Error('International price')}),
     stripe.webhookEndpoints.list({limit:100}).catch(()=>{throw Error('Endpoint lookup')})
   ]);
   if(process.env.VERCEL_ENV==='production' && (!domestic.livemode || !international.livemode)) throw Error('Regional price mismatch');
   if(!matchesOffer(domestic,regionalOffer('BR')) || !matchesOffer(international,regionalOffer('US')) ||
      domestic.product!==international.product) throw Error('Regional price mismatch');
   const required=['invoice.paid','customer.subscription.updated','customer.subscription.deleted'];
   if(!webhooks.data.some(w=>w.status==='enabled' && w.url===origin+'/api/webhook' &&
      (w.enabled_events.includes('*')||required.every(e=>w.enabled_events.includes(e))))) throw Error('Inactive billing webhook');
   checkedUntil=Date.now()+60000;
 })().finally(()=>{pending=null});
 return pending;
}
