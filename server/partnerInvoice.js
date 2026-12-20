export async function creditInvoice(db,invoice,member,subscription){
 if(!['subscription_create','subscription_cycle'].includes(invoice.billing_reason)||invoice.currency!=='brl'||invoice.amount_paid<=0||invoice.paid_out_of_band||!invoice.status_transitions?.paid_at)return
 const {data,error}=await db.from('cp_referrals').select('linked_at').eq('member',member).maybeSingle()
 if(error)throw error
 if(!data||Date.parse(data.linked_at)>invoice.created*1000+999)return
 const time=invoice.status_transitions.paid_at*1000
 const saved=await db.from('cp_receipts').insert({invoice:invoice.id,member,subscription,cents:invoice.amount_paid,paid_at:new Date(time).toISOString(),due_at:new Date(time+30*86400000).toISOString()})
 if(saved.error&&saved.error.code!=='23505')throw saved.error
}
