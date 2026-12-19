import {t,lang} from '../lib/locale.js';
import { supabase } from './supabase';
export async function openBilling(endpoint, body = {}) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error(t("Faça login novamente.", "Sign in again.", "Vuelve a iniciar sesión."));
  const response = await fetch(`/api/${endpoint}`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({...body,lang}) });
  const result = await response.json();
  if(result.code==='OFFER_CHANGED') throw Object.assign(new Error(t('Confira o preço atualizado antes de continuar.','Review the updated price before continuing.','Revisa el precio actualizado antes de continuar.')),{code:result.code});
  if (!response.ok) throw new Error((lang==="pt" && result.error) || (response.status===409 && t("Verifique sua assinatura.","Check your subscription or pending checkout before retrying. Contact support if needed.","Revisa tu suscripción o pago pendiente antes de reintentar. Contacta con soporte si es necesario.")) || t("Não foi possível abrir a assinatura.", "Could not open subscription.", "No se pudo abrir la suscripción."));
  const target = new URL(result.url);
  if (target.protocol !== 'https:' || !['checkout.stripe.com', 'billing.stripe.com'].includes(target.hostname)) throw new Error(t("Destino de cobrança inválido.", "Invalid billing destination.", "Destino de pago no válido."));
  window.location.assign(target.href);
}
