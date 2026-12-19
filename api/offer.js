import {regionalOffer} from '../server/region.js';
export default function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Access-Control-Allow-Origin','*');
  if(req.method!=='GET') return res.status(405).end();
  const offer=regionalOffer(req.headers['x-vercel-ip-country']);
  return res.status(offer?200:503).json({cents:offer?.cents ?? null});
}
