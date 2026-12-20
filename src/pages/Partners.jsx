import {openBilling} from '../lib/billing'
import {useOffer} from '../lib/useOffer'
import {useState,useEffect} from 'react'
import {supabase} from '../lib/supabase'
import {terms,version} from '../partnerTerms'
import {useAuth} from '../lib/AuthContext'
import {useNavigate} from 'react-router-dom'

async function send(action,fields={}){
 const {data:{session}}=await supabase.auth.getSession()
 const response=await fetch('/api/partners',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({action,...fields})})
 if(action==='link'&&response.status===400)return null
 if(!response.ok)throw Error()
 return response.json()
}
if(Date.now()-Number(localStorage.cpRefTime||0)>86400000) localStorage.removeItem('cpRef')
const ref=new URLSearchParams(location.search).get('ref')
if(/^[a-f0-9]{32}$/.test(ref)&&!localStorage.cpRef){
 localStorage.cpRef=ref
 localStorage.cpRefTime=Date.now()
}
if(location.pathname==='/parceiros')sessionStorage.cpJoin='1'
export function useReferral(){
 const {user,isOnline,isRecovery}=useAuth()
 const navigate=useNavigate()
 useEffect(()=>{
 if(!user||!isOnline||isRecovery)return
 if(sessionStorage.cpJoin){sessionStorage.removeItem('cpJoin');navigate('/parceiros')}
 if(localStorage.cpRef)send('link',{code:localStorage.cpRef}).then(()=>localStorage.removeItem('cpRef')).catch(()=>{})
 },[user,isOnline,isRecovery,navigate])
}
const date=x=>new Date(x).toLocaleDateString('pt-BR')
export default function Partners(){
 const offer=useOffer('/api/offer','pt')
 const [notice,notify]=useState('')
 const [checked,check]=useState('')
 async function verify(id){
   check('');notify('Conferindo pagamento…')
   try{
     const {state}=await send('verify',{id})
     notify(state==='clear'?'Cobrança confirmada. Confira a chave Pix antes de pagar.':state==='refunded'?'Estorno integral. Comissão anulada.':'Revisão manual necessária. Não faça o Pix.')
     if(state==='clear')check(id)
     run('status')
   }catch{notify('Não foi possível conferir. Não faça o Pix.')}
 }
 const [data,set]=useState(null)
 const [error,warn]=useState(false)
 function run(action,fields){warn(false);send(action,fields).then(set).catch(()=>warn(true))}
 useEffect(()=>{send('status').then(set).catch(()=>warn(true))},[])
 return <main className="max-w-2xl mx-auto p-6 pb-36 space-y-5 overflow-auto h-full">
 <h1 className="text-3xl font-bold">Parcerias</h1>
 {notice&&<p role="status">{notice}</p>}
 {!data&&!error&&<p role="status">Carregando parcerias...</p>}
 {data?.admin&&<section className="rounded-xl border p-5 space-y-3">
 <h2 className="text-xl font-bold">Painel administrativo</h2>
 <p>{data.partners.length} parceiros cadastrados • {data.partners.filter(p=>!p.approved_at).length} aguardando aprovação</p>
 {!data.partners.length&&<p>Nenhuma solicitação recebida. Os novos cadastros aparecerão aqui para sua aprovação.</p>}
 <button className="block underline" onClick={()=>send('coupon').then(result=>notify(result.ok?'Cupom de 12 meses validado no Stripe.':'Stripe • '+result.detail)).catch(()=>notify('Falha ao validar cupom no Stripe.'))}>Preparar ou conferir cupom de 12 meses</button>
 <button className="rounded-lg bg-black text-white px-4 py-2" onClick={()=>run('status')}>Atualizar lista</button>
 </section>}
 {error&&<p role="alert">Programa indisponível ou dados inválidos. Verifique antes de tentar novamente.</p>}
 {data&&!data.admin&&!data.partners.length&&<form className="grid gap-4" onSubmit={e=>{e.preventDefault();run('apply',Object.fromEntries(new FormData(e.target)))}}>
 <p className="whitespace-pre-line">{terms}</p>
 <input className="border p-3" name="name" placeholder="Nome completo" required/>
 <input className="border p-3" name="pix" placeholder="Chave Pix aleatória (UUID)" required/>
 <label><input required type="checkbox" name="accept" value={version}/> Tenho 18 anos ou mais, sou titular da chave e aceito os termos acima.</label>
 <button className="bg-black text-white p-3">Solicitar participação</button></form>}
 {data?.partners.map(p=><section key={p.id} className="border rounded-xl p-4 space-y-3 break-words">
 <h2 className="font-bold">{p.legal_name}</h2>
 <p>Aceite v{p.terms_version} em {date(p.accepted_at)}</p>
 {data.admin?<p>{p.email} • Pix {p.pix}</p>:<p>{data.count} cadastros indicados</p>}
 {p.approved_at?<p>{location.origin}/?ref={p.code}</p>:data.admin?<button onClick={()=>run('approve',{id:p.id})}>Aprovar cadastro</button>:<p>Em análise</p>}
 {p.approved_at&&!data.admin&&<div className="space-y-2">
 <p>Pro gratuito por 12 meses para parceiros aprovados sem assinatura ativa. Uma ativação por conta. Depois, renovação automática por {offer.price}/mês no preço atual. Cancele antes da renovação para evitar cobrança.</p>
 <button className="rounded-lg bg-black text-white p-3" disabled={!offer.available} onClick={()=>openBilling('checkout',{plan:'monthly',cents:offer.cents,partnerBenefit:true}).catch(e=>notify(e.message))}>Conferir desconto no Stripe</button>
 </div>}
 {data.ledger.filter(r=>r.partner===p.id).map((r,i)=><div key={i} className="border-t py-2">
 R$ {(r.cents/100).toFixed(2)} • {r.voided_at?'Anulada':r.settled_at?'Pago em '+date(r.settled_at):'Liberação em '+date(r.due_at)}
 {data.admin&&<p>{r.invoice} {r.pix_reference}</p>}
 {data.admin&&!r.settled_at&&!r.voided_at&&<>
 <button onClick={()=>confirm('Anular por estorno confirmado?')&&run('void',{id:r.invoice})}>Anular</button>
 <button className="ml-4 underline" onClick={()=>verify(r.invoice)}>Conferir no Stripe</button>
 {checked===r.invoice&&Date.parse(r.due_at)<=Date.now()&&<button className="ml-4" onClick={()=>{const reference=prompt('Após conferir a fatura no Stripe e pagar via Pix, informe o EndToEndId');if(reference)run('settle',{id:r.invoice,reference})}}>Registrar Pix feito</button>}</>}
 </div>)}
 </section>)}
 </main>
}
