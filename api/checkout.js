import {portalHeaders,hasSecondFactor} from '../server/partnerAccess.js'
import {partnerTrial} from '../server/partnerBenefits.js';
import {verifyBilling} from '../server/readiness.js';
import {regionalOffer,matchesOffer} from '../server/region.js';
import { clients, authenticatedUser, appUrl, PRICES } from '../server/billing.js';
export default async function handler(req, res) {
  portalHeaders(req,res)
  if(req.method==='OPTIONS')return res.status(204).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });
  try {
    const { stripe, db } = clients();
    let user;
    try { user = await authenticatedUser(req, db); } catch { return res.status(401).json({ error: 'Faça login novamente.' }); }
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (body?.plan !== 'monthly') return res.status(400).json({ error: 'Plano inválido.' });
    const offer=regionalOffer(req.headers['x-vercel-ip-country']);
    if(!offer || body.cents!==offer.cents) return res.status(409).json({code:'OFFER_CHANGED'});
    const benefit=body.partnerBenefit===true
    if(benefit){
      if(!hasSecondFactor(req,user))return res.status(403).json({error:'Confirme o segundo fator no portal.'})
      if(process.env.PARTNERS_ENABLED!=='true')return res.status(403).json({error:'Programa indisponível.'})
      const {data,error}=await db.from('cp_partners').select('approved_at').eq('id',user.id).single()
      if(error||!data?.approved_at)return res.status(403).json({error:'Aprovação necessária.'})
    }
    const priceId=PRICES[offer.key];
    if(!priceId) return res.status(503).json({error:'Checkout indisponível.'});
    await verifyBilling(stripe,PRICES);
    const price=await stripe.prices.retrieve(priceId);
    if(!matchesOffer(price,offer)) throw new Error('Invalid regional price');
    const locale=['es','en'].includes(body.lang)?body.lang:'pt-BR';
    const { data: existing, error } = await db.from('user_subscriptions').select('*').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    let customer = existing?.stripe_customer_id;
    if (!customer && (existing?.stripe_subscription_id || ['base', 'pro'].includes(existing?.plan_type))) {
      return res.status(409).json({ error: 'Sua assinatura anterior precisa ser vinculada à conta. Contate o suporte antes de fazer outra compra.' });
    }
    if (!customer) {
      const created = await stripe.customers.create({ email: user.email, preferred_locales: [locale], metadata: { user_id: user.id } }, { idempotencyKey: `canta-customer-${user.id}` });
      customer = created.id;
      const { error: saveError } = await db.from('user_subscriptions').upsert({ user_id: user.id, stripe_customer_id: customer }, { onConflict: 'user_id' });
      if (saveError) throw saveError;
    }
    const current = await stripe.subscriptions.list({ customer, status: 'all', limit: 100 });
    if (current.has_more || current.data.some(sub => !['canceled', 'incomplete_expired'].includes(sub.status))) {
      return res.status(409).json({ error: 'Você já tem uma assinatura. Use Gerenciar assinatura para alterar o plano.' });
    }
    const trial=benefit?partnerTrial(user.id,current.data):null
    if(benefit&&!trial)return res.status(409).json({error:'Benefício já utilizado nesta conta.'})
    const { data: attempt, error: claimError } = await db.rpc('claim_checkout', { p_user_id: user.id, p_plan: 'pro' });
    if (claimError) return res.status(409).json({ error: 'Já existe uma tentativa de assinatura em andamento. Aguarde até 35 minutos ou conclua o checkout aberto.' });
    if (attempt.session_id) {
      const pending = await stripe.checkout.sessions.retrieve(attempt.session_id, { expand: ['line_items'] });
      if (pending.line_items?.data?.[0]?.price?.id !== priceId) return res.status(409).json({error:'Aguarde o checkout anterior expirar.'});
      if(Boolean(pending.metadata?.partner_benefit)!==benefit)return res.status(409).json({error:'Aguarde o checkout anterior expirar antes de mudar a oferta.'})
      if (pending.locale !== locale) return res.status(409).json({error:'Aguarde o checkout anterior expirar.'});
      if (pending.status === 'open') return res.status(200).json({ url: pending.url });
      return res.status(409).json({ error: 'Este checkout foi concluído ou expirou. Consulte sua assinatura antes de tentar novamente.' });
    }
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription', customer, client_reference_id: user.id,
      line_items: [{ price: priceId, quantity: 1 }],
      ...(benefit?trial:{subscription_data:{metadata:{user_id:user.id}},metadata:{user_id:user.id},allow_promotion_codes:true}),locale,
      expires_at: Math.floor(new Date(attempt.expires_at).getTime() / 1000),
      success_url: `${appUrl()}/sucesso`, cancel_url: `${appUrl()}/`,
    }, { idempotencyKey: `canta-checkout-${attempt.request_id}` });
    const { error: persistError } = await db.from('billing_checkout_attempts').update({ session_id: session.id, session_url: session.url })
      .eq('user_id', user.id).eq('request_id', attempt.request_id);
    if (persistError) throw persistError;
    return res.status(200).json({ url: session.url });
  } catch (error) {
    console.error('Checkout failed', error.message);
    return res.status(500).json({ error: 'Não foi possível iniciar a assinatura. Tente novamente.' });
  }
}
