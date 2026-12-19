import {subscriptionPlan as resolvePlan} from './plans.js';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
const stripeKey=process.env.STRIPE_SECRET_KEY?.trim();
const useLivePrices=process.env.VERCEL_ENV==='production'||/^(sk|rk)_live_/.test(stripeKey||'');
export const PRICES = {
  international: process.env.STRIPE_INTERNATIONAL_PRICE_ID || (useLivePrices ? 'price_1UoQdYGutIbUzoXGgfdeYPO0' : undefined),
  monthly: process.env.STRIPE_MONTHLY_PRICE_ID || (useLivePrices ? 'price_1UoPqFGutIbUzoXGSt2ZsAGM' : undefined),
  base: process.env.STRIPE_BASE_PRICE_ID || 'price_1TnOE2GutIbUzoXGLcIIC1L4',
  pro: process.env.STRIPE_PRO_PRICE_ID || 'price_1TiJHhGutIbUzoXGiv6xZ4sT',
};
export function clients() {
  if (!process.env.STRIPE_SECRET_KEY || !process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Billing configuration missing');
  return { stripe: new Stripe(process.env.STRIPE_SECRET_KEY.trim()),
    db: database() };
}
export function database() {
  return createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } });
}
export async function authenticatedUser(req, db) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new Error('Faça login novamente.');
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new Error('Faça login novamente.');
  return data.user;
}
export function appUrl() {
  const url = new URL(process.env.APP_URL || 'https://app.canta.pro');
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') throw new Error('Invalid APP_URL');
  return url.origin;
}
export const subscriptionPlan = (subscription,prices=PRICES)=>resolvePlan(subscription,prices);
