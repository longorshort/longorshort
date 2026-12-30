// Everything sold for real money. Prices are in US cents and are the source of truth:
// the browser only sends the sku, never a price.
export const CATALOG = {
  bits10k:  { name: '10,000 t-bits',           cents: 299 },
  bits25k:  { name: '25,000 t-bits',           cents: 599 },
  bits50k:  { name: '50,000 t-bits',           cents: 999 },
  bits100k: { name: '100,000 t-bits',          cents: 1799 },
  // Retired Dec 2026 (smallest pack is now 10,000). Kept so older purchases still deliver.
  bits5k:   { name: '5,000 t-bits',            cents: 799,  retired: true },
  starter:  { name: 'Starter Pack',            cents: 199,  once: true },
  games10:  { name: '10 game bundle',          cents: 499 },
  // Retired Dec 2026 (replaced by games10). Kept so older purchases still deliver.
  adfree10: { name: '10 ad-free games',        cents: 499, retired: true },
  lifetime: { name: 'Lifetime membership',     cents: 1999, once: true },
  pass_s1:  { name: 'Premium Battle Pass: Season 1', cents: 999, once: true },
};
// Everyone plays as many games as they like. While this is true the game has no limit, no paywall and no
// Lifetime sale banner, and checkout refuses the items that only sell more games. Past purchases still deliver.
// Set it to false to bring back 3 free games every 24 hours along with those offers.
export const FREE_UNLIMITED = true;
const GAME_SKUS = ['games10', 'lifetime'];
export const forSale = sku => !!CATALOG[sku] && !CATALOG[sku].retired && !(FREE_UNLIMITED && GAME_SKUS.includes(sku));

// Video games, streamed, non-subscription. Eligible for Stripe Managed Payments.
export const TAX_CODE = 'txcd_10201003';

// Running sales: sku -> sale price in cents. Checkout charges this instead of `cents`,
// and the game shows it with the regular price crossed out. No end date on purpose:
// the sale runs until this line is removed.
export const SALES = {
  lifetime: 999, // Launch sale, started Dec 2026: Lifetime $19.99 -> $9.99
};
export const priceCents = sku => SALES[sku] ?? CATALOG[sku].cents;
