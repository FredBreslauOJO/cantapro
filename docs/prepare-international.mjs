// Dry run by default. Only creates a Price, never edits customers or subscriptions.
import Stripe from 'stripe';
import {PRICES} from '../server/billing.js';
import {matchesOffer, regionalOffer} from '../server/region.js';
const stripe=new Stripe(process.env.STRIPE_SECRET_KEY);
const local=await stripe.prices.retrieve(PRICES.monthly);
if(!matchesOffer(local,regionalOffer('BR')))throw Error('Verify domestic monthly price');
const lookup_key='cantapro_intl_brl_1199_monthly';
const [existing]= (await stripe.prices.list({lookup_keys:[lookup_key]})).data;
const spec={lookup_key,product:local.product,currency:'brl',unit_amount:1199,recurring:{interval:'month'},nickname:'Pro International'};
if(!existing&&!process.argv.includes('--create'))console.log('Dry run',spec);
else {
 const price=existing||await stripe.prices.create(spec,{idempotencyKey:lookup_key});
 if(price.product!==local.product||!matchesOffer(price,regionalOffer('US')))throw Error('International price mismatch');
 console.log('STRIPE_INTERNATIONAL_PRICE_ID='+price.id);
}
