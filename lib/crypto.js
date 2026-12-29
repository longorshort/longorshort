import Stripe from 'stripe';

// Is "Stablecoins and Crypto" switched on in the Stripe dashboard? The game shows the crypto
// button only when it is, so approving it in Stripe is the only step needed to turn it on.
let memo = null;
export async function cryptoOn() {
  if (!process.env.STRIPE_SECRET_KEY) return false;
  if (memo && Date.now() - memo.t < 300_000) return memo.on;
  let on = false;
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { timeout: 2500, maxNetworkRetries: 0 });
    const list = await stripe.paymentMethodConfigurations.list({ limit: 20 });
    on = list.data.some(c => c.active !== false && c.crypto?.available && c.crypto.display_preference?.value === 'on');
  } catch (e) { console.error('crypto check', e.message); }
  memo = { t: Date.now(), on };
  return on;
}
