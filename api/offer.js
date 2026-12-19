import {verifyBilling} from '../server/readiness.js';
import {clients,PRICES,appUrl} from '../server/billing.js';
import {regionalOffer} from '../server/region.js';
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Access-Control-Allow-Origin','*');
  if(req.method!=='GET') return res.status(405).end();
  const offer=regionalOffer(req.headers['x-vercel-ip-country']);
  if(offer && process.env.VERCEL_ENV==='production'){
    try {
      await verifyBilling(clients().stripe,PRICES,appUrl());
    } catch(error) {
      console.error('Billing unavailable',error.message);
      const reasons=['Billing configuration missing','Webhook configuration','Price configuration','Domestic price','International price','Endpoint lookup','Regional price mismatch','Inactive billing webhook'];
      return res.status(503).json({cents:offer.cents,available:false,reference:'CP'+(reasons.indexOf(error.message)+1)});
    }
  }
  return res.status(offer?200:503).json({cents:offer?.cents ?? null,available:!!offer});
}
