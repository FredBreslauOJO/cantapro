import {createHash,randomInt} from 'node:crypto'
const alphabet='abcdefghjkmnpqrstuvwxyz23456789'
export function newCode(){
 return 'cp'+Array.from({length:8},()=>alphabet[randomInt(alphabet.length)]).join('')
}
export function cleanCode(value){
 const code=typeof value==='string'?value.toLowerCase().replace(/[ -]/g,''):''
 return /^([a-z][a-z0-9]{3,19}|[a-f0-9]{32})$/.test(code)?code:null
}
export function payoutDay(when){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',month:'numeric',year:'numeric'}).formatToParts(new Date(when))
 const part=k=>Number(parts.find(p=>p.type===k).value)
 return new Date(Date.UTC(part('year'),part('month'),10,15)).toISOString()
}
export function report(referrals,subscriptions,receipts,now=Date.now()){
 const byId=new Map(subscriptions.map(s=>[s.user_id,s]))
 const groups=new Map()
 for(const r of receipts){
   if(!groups.has(r.member))groups.set(r.member,[])
   groups.get(r.member).push(r)
 }
 return referrals.map(f=>{
   const sub=byId.get(f.member)
   const rows=(groups.get(f.member)||[]).sort((a,b)=>Date.parse(a.paid_at)-Date.parse(b.paid_at)||a.invoice.localeCompare(b.invoice)).slice(0,2)
   const status=({active:'Ativa',trialing:'Em teste',canceled:'Cancelada',incomplete_expired:'Expirada',past_due:'Em atraso',unpaid:'Não paga',paused:'Pausada',incomplete:'Pendente'})[sub?.status]||'Grátis'
   const renewal=Date.parse(sub?.current_period_end)
   const estimate=rows.length===1&&!rows[0].voided_at&&status==='Ativa'&&renewal>now&&renewal<=now+30*86400000?rows[0].cents:0
   return {alias:createHash('sha256').update(f.partner+':'+f.member).digest('hex').slice(0,10).toUpperCase(),since:f.linked_at,status,estimate,months:rows.length,earned:rows.reduce((s,r)=>s+(r.voided_at?0:r.cents),0)}
 })
}
export function totals(rows,now=Date.now()){
 const result={available:0,pending:0,paid:0,next:null,nextAmount:0}
 for(const r of rows){
   if(r.voided_at)continue
   if(r.settled_at){result.paid+=r.cents;continue}
   result[Date.parse(r.due_at)<=now?'available':'pending']+=r.cents
   const day=payoutDay(r.due_at)
   if(!result.next||day<result.next){result.next=day;result.nextAmount=0}
   if(day===result.next)result.nextAmount+=r.cents
 }
 return result
}
export async function allRows(query){
 const rows=[]
 for(let i=0;;i+=500){
   const {data,error}=await query.range(i,i+499)
   if(error)throw error
   rows.push(...data)
   if(data.length<500)return rows
 }
}
export async function members(db,partner){
 const refs=await allRows(db.from('cp_referrals').select('partner,member,linked_at').eq('partner',partner).order('linked_at',{ascending:false}).order('member'))
 const subs=[],receipts=[]
 for(let i=0;i<refs.length;i+=50){
   const ids=refs.slice(i,i+50).map(f=>f.member)
   const [s,r]=await Promise.all([
    allRows(db.from('user_subscriptions').select('user_id,status,current_period_end').in('user_id',ids).order('user_id')),
    allRows(db.from('cp_receipts').select('member,invoice,paid_at,cents,voided_at').in('member',ids).order('invoice'))
   ])
   subs.push(...s);receipts.push(...r)
 }
 return report(refs,subs,receipts)
}
