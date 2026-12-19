import {useState} from 'react';
import {X} from 'lucide-react';
import {openBilling} from '../lib/billing';
import {lang,t} from '../lib/locale.js';

export default function PaywallModal({isOpen,onClose}){
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 async function checkout(){
  if(busy)return;
  setBusy(true);setError('');
  try{await openBilling('checkout',{plan:'monthly',lang})}
  catch(err){setError(err.message);setBusy(false)}
 }
 if(!isOpen)return null;
 return <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80" onClick={onClose}>
 <section role="dialog" aria-modal="true" aria-labelledby="offer" className="p-7 bg-yellow-400 text-black max-w-md border-4 border-black rounded-3xl shadow-[6px_6px_white] max-h-[90vh] overflow-auto" onClick={e=>e.stopPropagation()}>
 <button className="float-right" aria-label={t('Fechar','Close','Cerrar')} onClick={onClose}><X/></button>
 <h2 id="offer" className="font-black text-3xl tracking-tight">CANTA.PRO</h2>
 <p className="my-4">{t('No Free você tem 5 downloads online por conta, sem renovação, até 10 letras e 1 repertório próprio. Exclua o atual para criar outro. Convites recebidos ficam de fora da conta.','Free includes 5 lifetime online downloads, up to 10 lyrics and one setlist of your own. Delete it to create another. Invites don’t count.','Free incluye 5 descargas en total, hasta 10 letras y un repertorio propio. Elimínalo para crear otro. Las invitaciones no cuentan.')}</p>
 <p className="font-bold">{t('No Pro, baixe quantas letras quiser e monte um repertório para cada show.','With Pro, download unlimited lyrics and build a setlist for every gig.','Con Pro, descarga letras sin límite y crea un repertorio para cada show.')}</p>
 <p className="text-3xl my-4 font-black">R$ 5,99{t('/mês','/month','/mes')}</p>
 <p className="text-xs mb-4">{t('Renovação automática. Cancele quando quiser.','Renews automatically. Cancel anytime.','Renovación automática. Cancela cuando quieras.')}</p>
 {error&&<p role="alert">{error}</p>}
 <button disabled={busy} onClick={checkout} className="p-4 w-full bg-black text-white rounded-xl font-black">{busy?'…':t('Assinar Pro','Subscribe to Pro','Suscribirme a Pro')}</button>
 </section></div>
}
