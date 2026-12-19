// Vercel sets the geolocation header. Never use the client language or submitted amount as the price selector.
const latinAmerica = new Set('AR BO BR CL CO CR CU DO EC SV GT HT HN MX NI PA PY PE UY VE PR GF GP MQ BL MF'.split(' '));
export function regionalOffer(country) {
  const code = typeof country === 'string' ? country.trim().toUpperCase() : '';
  if (!/^[A-Z]{2}$/.test(code) || ['XX','ZZ','UN'].includes(code)) return null;
  return latinAmerica.has(code) ? {key:'monthly', cents:599} : {key:'international', cents:1199};
}
export function matchesOffer(price,offer) {
  return !!offer && price.active && price.currency === 'brl' && price.unit_amount === offer.cents &&
    price.recurring?.interval === 'month' && price.recurring.interval_count === 1 &&
    price.recurring.usage_type === 'licensed' && price.billing_scheme === 'per_unit';
}
