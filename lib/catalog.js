// Everything sold for real money. Prices are in US cents and are the source of truth:
// the browser only sends the sku, never a price.
export const CATALOG = {
  bits5k:   { name: '5,000 t-bits',            cents: 799 },
  bits10k:  { name: '10,000 t-bits',           cents: 1499 },
  bits25k:  { name: '25,000 t-bits',           cents: 2999 },
  bits100k: { name: '100,000 t-bits',          cents: 10999 },
  starter:  { name: 'Starter Pack',            cents: 199,  once: true },
  games10:  { name: '10 game bundle',          cents: 499 },
  // Retired Dec 2026 (replaced by games10). Kept so older purchases still deliver.
  adfree10: { name: '10 ad-free games',        cents: 499, retired: true },
  lifetime: { name: 'Lifetime membership',     cents: 1999, once: true },
  pass_s1:  { name: 'Premium Battle Pass: Season 1', cents: 999, once: true },
};
// Video games, streamed, non-subscription. Eligible for Stripe Managed Payments.
export const TAX_CODE = 'txcd_10201003';
