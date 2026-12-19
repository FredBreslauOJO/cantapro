// Build a reviewable proposal only. No Stripe writes or email delivery.
export function renewalProposal(sub,prices,noticeAt,now=Math.floor(Date.now()/1000)){
 const item=sub.items.data[0];
 const old=item?.price;
 if(!old || ![prices.base,prices.pro].includes(old.id))return null;
 const renewal=item.current_period_end ?? sub.current_period_end;
 const decision=reason=>({id:sub.id,renewal,reason});
 if(sub.cancel_at_period_end || sub.cancel_at)return decision('cancelling');
 if(sub.status!=='active'||sub.schedule||sub.pause_collection||sub.pending_update||
    sub.items.data.length!==1||item.quantity!==1||sub.discounts?.length||item.discounts?.length||
    old.currency!=='brl'||old.recurring?.interval!=='month'||old.recurring.interval_count!==1||
    !Number.isInteger(renewal)||renewal<=now)return decision('manual_review');
 if(!Number.isInteger(noticeAt)||noticeAt>now||noticeAt+30*86400>renewal)return decision('notice_required');
 if(!prices.monthly||[prices.base,prices.pro].includes(prices.monthly))throw Error('New Price ID required');
 return {...decision('review_schedule'),from_subscription:sub.id,
   phases:[
    {items:[{price:old.id,quantity:1}],end_date:renewal,proration_behavior:'none'},
    {items:[{price:prices.monthly,quantity:1}],start_date:renewal,proration_behavior:'none'}
   ]};
}
