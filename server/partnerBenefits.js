export const couponId='CANTAPRO_PARTNER_12M_V1'
export async function prepareCoupon(stripe,priceId){
 const {product}=await stripe.prices.retrieve(priceId)
 let coupon
 try{coupon=await stripe.coupons.retrieve(couponId,{expand:['applies_to']})}
 catch(err){
   if(err.code!=='resource_missing')throw err
   await stripe.coupons.create({id:couponId,name:'CantaPro • Parceiros 12 meses',percent_off:100,duration:'repeating',duration_in_months:12,applies_to:{products:[product]}},{idempotencyKey:couponId})
   coupon=await stripe.coupons.retrieve(couponId,{expand:['applies_to']})
 }
 if(!coupon.valid||coupon.duration!=='repeating'||coupon.duration_in_months!==12||coupon.percent_off!==100||coupon.applies_to?.products?.length!==1||coupon.applies_to.products[0]!==product)throw Error('Invalid partner coupon')
 return coupon.id
}
export async function partnerPromo(stripe,priceId,customer,member){
 const coupon=await prepareCoupon(stripe,priceId)
 const code='CP'+member.replaceAll('-','').toUpperCase()
 const existing=await stripe.promotionCodes.list({code,customer,limit:1})
 const promo=existing.data[0]||await stripe.promotionCodes.create({code,customer,max_redemptions:1,promotion:{type:'coupon',coupon}},{idempotencyKey:'cp-benefit-'+member})
 if(!promo.active||promo.times_redeemed||promo.customer!==customer||promo.promotion.coupon!==coupon||promo.max_redemptions!==1)throw Error('Invalid promotion')
 return promo.id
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
 if(charge.refunded)return 'refunded'
 if(charge.disputed||charge.amount_refunded||!charge.paid||charge.amount!==row.cents||charge.currency!=='brl')return 'review'
 return 'clear'
}
