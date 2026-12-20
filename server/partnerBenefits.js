export function partnerTrial(member,subscriptions,now=new Date()){
 if(subscriptions.some(s=>s.metadata?.partner_benefit==='yes'&&s.status!=='incomplete_expired'))return null
 const end=new Date(now)
 end.setUTCFullYear(end.getUTCFullYear()+1)
 if(end.getUTCMonth()!==now.getUTCMonth())end.setUTCDate(0)
 const metadata={user_id:member,partner_benefit:'yes'}
 return {metadata,payment_method_collection:'if_required',
   subscription_data:{metadata,trial_end:Math.floor(end.getTime()/1000),
    trial_settings:{end_behavior:{missing_payment_method:'cancel'}}}}
}
export async function verifyReceipt(stripe,row){
 const payments=await stripe.invoicePayments.list({invoice:row.invoice,status:'paid',limit:2})
 if(payments.has_more||payments.data.length!==1)return 'review'
 const paid=payments.data[0]
 if(paid.amount_paid!==row.cents||paid.currency!=='brl')return 'review'
 let id=paid.payment.charge
 if(paid.payment.payment_intent)id=(await stripe.paymentIntents.retrieve(paid.payment.payment_intent)).latest_charge
 if(!id)return 'review'
 const charge=await stripe.charges.retrieve(id)
 if(charge.amount!==row.cents||charge.amount_captured!==row.cents||charge.currency!=='brl'||!charge.paid)return 'review'
 if(charge.refunded&&charge.amount_refunded===row.cents)return 'refunded'
 if(charge.disputed!==false||charge.amount_refunded!==0||charge.refunded!==false||charge.captured!==true||charge.status!=='succeeded')return 'review'
 return 'clear'
}
