// Read-only. Optional JSON file maps subscription IDs to notice dates in Unix seconds.
import fs from 'node:fs';
import Stripe from 'stripe';
import { PRICES } from '../server/billing.js';
import { renewalProposal } from '../server/renewals.js';
const stripe=new Stripe(process.env.STRIPE_SECRET_KEY);
const notices=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):{};
const target=await stripe.prices.retrieve(PRICES.monthly);
if(!target.active || target.currency!=='brl' || target.unit_amount!==599 ||
   target.recurring?.interval!=='month'||target.recurring.interval_count!==1 ||
   target.recurring.usage_type!=='licensed'||target.billing_scheme!=='per_unit')throw Error('Invalid price');
for(const price of new Set([PRICES.base,PRICES.pro])){
 for await(const sub of stripe.subscriptions.list({price,limit:100})){
  const proposal=renewalProposal(sub,PRICES,notices[sub.id]);
  if(proposal) console.log(JSON.stringify(proposal));
 }
}
