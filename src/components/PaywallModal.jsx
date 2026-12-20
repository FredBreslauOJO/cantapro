import {partnerRequest,remember} from '../lib/referral'
import {useOffer} from '../lib/useOffer';
import {useState} from 'react';
import {X} from 'lucide-react';
import {openBilling} from '../lib/billing';
import {lang,t} from '../lib/locale.js';

export default function PaywallModal({isOpen,onClose,preview=false}){
 const {price,cents,reload,available}=useOffer(isOpen?"/api/offer":null,lang);
 const [code,setCode]=useState('')
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 async function checkout(){
  if(busy||cents===null)return;
  if(!cents||!available){reload();return;}
  if(preview){onClose();return;}
  setBusy(true);setError('');
  try{
    if(code.trim()||localStorage.cpRef){
      await partnerRequest('link',{code:code.trim()||localStorage.cpRef})
      remember('');setCode('')
    }
    await openBilling('checkout',{plan:'monthly',lang,cents})}
  catch(err){if(err.code==='OFFER_CHANGED')reload();setError(err.message);setBusy(false)}
 }
 if(!isOpen)return null;
 return <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80" onClick={onClose}>
 <section role="dialog" aria-modal="true" aria-labelledby="offer" className="p-7 bg-yellow-400 text-black max-w-md border-4 border-black rounded-3xl shadow-[6px_6px_white] max-h-[90vh] overflow-auto" onClick={e=>e.stopPropagation()}>
 <button className="float-right" aria-label={t('Fechar','Close','Cerrar')} onClick={onClose}><X/></button>
 <h2 id="offer" className="font-black text-3xl tracking-tight">CANTA.PRO</h2>
 <p className="my-4">{t('No Free você tem 5 downloads online por conta, sem renovação, até 10 letras e 1 repertório próprio. Exclua o atual para criar outro. Convites recebidos ficam de fora da conta.','Free includes 5 lifetime online downloads, up to 10 lyrics and one setlist of your own. Delete it to create another. Invites don’t count.','Free incluye 5 descargas en total, hasta 10 letras y un repertorio propio. Elimínalo para crear otro. Las invitaciones no cuentan.')}</p>
 <p className="font-bold">{t('No Pro, baixe quantas letras quiser e monte um repertório para cada show.','With Pro, download unlimited lyrics and build a setlist for every gig.','Con Pro, descarga letras sin límite y crea un repertorio para cada show.')}</p>
 <p className="text-3xl my-4 font-black">{price}{t('/mês','/month','/mes')}</p>
 <p className="text-xs mb-2">{t('Quando disponível, escolha sua moeda no checkout. O valor convertido pode variar com o câmbio.', 'Choose your currency at checkout where available. The converted amount may vary with exchange rates.', 'Elige tu moneda al pagar cuando esté disponible. El importe convertido puede variar con el tipo de cambio.')}</p>
 <p className="text-xs mb-4">{t('Renovação automática. Cancele quando quiser.','Renews automatically. Cancel anytime.','Renovación automática. Cancela cuando quieras.')}</p>
 {cents!==null&&!available&&<p role="status">{t("Assinaturas temporariamente indisponíveis. O Free continua disponível.","Subscriptions are temporarily unavailable. You can still use Free.","Suscripciones temporalmente no disponibles. Puedes seguir usando Free.")}</p>}
 {!preview&&<label className="block mb-3 text-xs font-bold">{t('Código de indicação (opcional, sem desconto)','Referral code (optional, no discount)','Código de invitación (opcional, sin descuento)')}
 <input maxLength={32} className="block w-full p-2 rounded-lg mt-1 uppercase" value={code||localStorage.cpRef||''} onChange={e=>{remember('');setCode(e.target.value)}}/></label>}
 {error&&<p role="alert">{error}</p>}
 <button disabled={busy||cents===null} onClick={checkout} className="p-4 w-full bg-black text-white rounded-xl font-black">{busy||cents===null?'...':!cents||!available?t('Recarregar preço','Reload price','Recargar precio'):preview?t('Entrar para continuar','Sign in to continue','Inicia sesión para continuar'):t('Assinar Pro','Subscribe to Pro','Suscribirme a Pro')}</button>
 </section></div>
}
