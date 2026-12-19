import {matchesOffer,regionalOffer} from './region.js';
function priceLookupFailure(error, fallback) {
  const reason={401:'Credential unavailable',403:'Catalogue unavailable',404:'Catalogue mismatch'}[error.statusCode];
  throw Error(reason || fallback);
}
let checkedUntil=0, pending;
export async function verifyBilling(stripe, prices) {
 if(Date.now()<checkedUntil) return;
 if(!pending) pending=(async()=>{
   if(!process.env.STRIPE_WEBHOOK_SECRET) throw Error('Webhook configuration');
   if(!prices.monthly || !prices.international) throw Error('Price configuration');
   const [domestic,international]=await Promise.all([
     stripe.prices.retrieve(prices.monthly).catch(e=>priceLookupFailure(e,'Domestic price')),stripe.prices.retrieve(prices.international).catch(e=>priceLookupFailure(e,'International price')),
   ]);
   if(process.env.VERCEL_ENV==='production' && (!domestic.livemode || !international.livemode)) throw Error('Regional price mismatch');
   if(!matchesOffer(domestic,regionalOffer('BR')) || !matchesOffer(international,regionalOffer('US')) ||
      domestic.product!==international.product) throw Error('Regional price mismatch');
   // Endpoint administration is verified in Stripe, separate from the checkout key.
   checkedUntil=Date.now()+60000;
 })().finally(()=>{pending=null});
 return pending;
}
