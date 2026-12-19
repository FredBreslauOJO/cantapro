export function subscriptionPlan(subscription, prices) {
  const items = subscription.items?.data || [];
  if (items.length !== 1) throw new Error('Unexpected subscription products');
  const plan = Object.keys(prices).find(key => prices[key] === items[0].price.id);
  if (!plan || !items[0].price.id) throw new Error('Unknown Stripe Price ID');
  if (subscription.status === 'trialing') return 'pro';
  if (subscription.status !== 'active') return 'free';
  // Active subscriptions can still have an asynchronous first payment in flight.
  return subscription.latest_invoice?.status === 'paid' ? 'pro' : 'free';
}
