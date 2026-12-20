import {useState} from 'react'
import {Copy, Check, Download, Mail, Share2} from 'lucide-react'
import './partners.css'
const money=cents=>(cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const date=value=>new Date(value).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})
export default function PartnerHome({partner,data,refresh}){
 const [copied,setCopied]=useState('')
 const [filter,setFilter]=useState('')
 const [query,search]=useState('')
 const {subscribers:list,summary:s,kit}=data
 const code=partner.code.toUpperCase()
 const link=location.origin+'/?ref='+code
 const pitch='Quer organizar suas letras e repertórios? Conheça o CantaPro. Você pode testar de graça e, se assinar o Pro pela minha indicação, recebo comissão. Meu código é '+code+'. '+link
 const active=list.filter(m=>m.status==='Ativa').length
 const converted=list.filter(m=>m.months).length
 const forecast=list.reduce((acc,m)=>acc+m.estimate,0)
 const rows=list.filter(m=>(!filter||m.status===filter)&&m.alias.includes(query.toUpperCase().trim()))
 async function copy(value){
   try{await navigator.clipboard.writeText(value);setCopied(value)}catch{window.prompt('Copie o texto abaixo',value)}
 }
 const button=(value,label)=><button type="button" onClick={()=>copy(value)}>{copied===value?<Check size={15}/>:<Copy size={15}/>}{copied===value?'Copiado':label}</button>
 return <div className="partner-home">
 <section className="cp-invite">
 <small>CONTA APROVADA · {partner.legal_name}</small>
 <h2>Seu código de indicação</h2>
 <strong>{code}</strong>
 <p>{link}</p>
 <div>{button(code,'Copiar código')}{button(link,'Copiar link')}
 {navigator.share&&<button onClick={()=>navigator.share({title:'CantaPro',url:link}).catch(()=>{})}><Share2 size={15}/>Compartilhar</button>}</div>
 <p>Quem abre o link já leva seu código. Também dá para digitá-lo no cadastro ou antes de assinar, nos primeiros 30 dias da conta. A indicação não altera o preço.</p>
 </section>
 <header><h2>Suas comissões</h2><button onClick={refresh}>Atualizar</button></header>
 <div className="cp-numbers">
 {[[money(s.available),'Liberado para conferência'],[money(s.pending),'Aguardando 30 dias'],[money(s.paid),'Recebido por Pix'],[money(forecast),'Projeção · 30 dias']].map(([v,k])=><article key={k}><small>{k}</small><b>{v}</b></article>)}
 </div>
 <section><h3>Próximo pagamento</h3>
 {s.next?<p>{money(s.nextAmount)} · {date(s.next)} (prazo do Pix)</p>:<p>Ainda não há pagamentos previstos.</p>}
 <p>Cada mensalidade paga aguarda 30 dias. Após conferência, o Pix sai até o dia 10 do mês seguinte à liberação. Não há mínimo.</p>
 <details><summary>Como calculamos a projeção?</summary>Estimamos somente a segunda comissão de assinaturas ativas com renovação prevista nos próximos 30 dias, pelo valor da primeira mensalidade. Não inclui o saldo já gerado. Descontos, cancelamentos e estornos podem alterar o resultado.</details>
 </section>
 <header><h2>Indicações</h2><small>{list.length} cadastros</small></header>
 <p>{active} ativas · {converted} com pagamento · {list.length?Math.round(converted*100/list.length):0}% de conversão</p>
 <section>
 <div className="cp-controls"><input aria-label="Buscar identificação" placeholder="Buscar por ID" value={query} onChange={e=>search(e.target.value)}/>
 <select aria-label="Filtrar situação" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Todos os status</option>{[...new Set(list.map(m=>m.status))].map(k=><option key={k}>{k}</option>)}</select></div>
 {!rows.length&&<p>{list.length?'Nenhum resultado.':'Sua primeira indicação aparecerá aqui assim que o cadastro for vinculado.'}</p>}
 {rows.map(m=><article key={m.alias}><div><b>#{m.alias}</b><small>Desde {date(m.since)}</small></div><div>{m.status}<small>{m.months}/2 mensalidades</small></div><b>{money(m.earned)}</b></article>)}
 <p>Os IDs preservam a privacidade de quem se cadastrou. O valor por pessoa inclui comissões já pagas e pendentes.</p>
 </section>
 <details><summary>Extrato de comissões ({data.ledger.length})</summary>
 {data.ledger.map((r,i)=><article key={i}><div>{money(r.cents)}<small>Venda em {date(r.paid_at)}</small></div><div>{r.voided_at?'Anulada':r.settled_at?'Pix em '+date(r.settled_at):'Libera em '+date(r.due_at)}{!r.settled_at&&!r.voided_at&&<small>Pix até {date(r.payout)}</small>}</div></article>)}</details>
 <section><h2>Como divulgar</h2>
 <p>1. Mostre uma situação real de ensaio ou show. Monte um repertório e abra uma letra no teleprompter.</p>
 <p>2. Convide a pessoa a testar o Free. Ele tem limites. Evite prometer descontos ou acesso Pro gratuito para o público.</p>
 <p>3. Informe a parceria remunerada no começo. Use o link ou o código e conte sua experiência com suas palavras.</p>
 <blockquote>{pitch}</blockquote>
 {button(pitch,'Copiar sugestão')}
 <a href={kit} target="_blank" rel="noopener noreferrer"><Download size={17}/>Abrir kit de mídia no Drive ↗</a>
 <p>Textos, logos e vídeos serão adicionados à pasta. Selecione os materiais no Drive e escolha Fazer download.</p>
 <a href="mailto:app@canta.pro?subject=Parcerias%20CantaPro"><Mail size={17}/>Atendimento · app@canta.pro</a>
 </section></div>
}
