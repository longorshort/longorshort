import Stripe from 'stripe';
import { CATALOG, TAX_CODE, SALES, priceCents, forSale } from '../lib/catalog.js';
import { userFromToken, db } from '../lib/supa.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

// Find the Stripe price for a sku, creating the product and price the first time.
// Sale prices live under their own lookup key (e.g. lifetime_sale), so switching a
// sale on or off never overwrites the regular price.
async function priceFor(sku) {
  const item = CATALOG[sku], cents = priceCents(sku);
  const key = SALES[sku] != null ? `${sku}_sale` : sku;
  const found = await stripe.prices.list({ lookup_keys: [key], active: true, limit: 1 });
  const p = found.data[0];
  if (p && p.unit_amount === cents) return p.id;
  const product = await stripe.products.create({ name: item.name, tax_code: TAX_CODE, metadata: { sku } });
  const price = await stripe.prices.create({
    product: product.id, unit_amount: cents, currency: 'usd',
    lookup_key: key, transfer_lookup_key: true,
  });
  return price.id;
}

export async function POST(request) {
  try {
    const { sku, pay } = await request.json().catch(() => ({}));
    if (!CATALOG[sku]) return json({ error: 'Unknown item' }, 400);
    if (!forSale(sku)) return json({ error: 'This isn\'t for sale right now' }, 400);
    const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const user = await userFromToken(token);
    if (!user?.id) return json({ error: 'Sign in first' }, 401);

    if (CATALOG[sku].once) {
      const owned = await db(`purchases?select=id&user_id=eq.${user.id}&sku=eq.${sku}&limit=1`);
      if (owned.length) return json({ error: 'You already own this' }, 409);
    }

    const origin = process.env.SITE_URL || new URL(request.url).origin;
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{ price: await priceFor(sku), quantity: 1 }],
      // Crypto (USDC and other dollar stablecoins, settled to the Stripe balance in USD) isn't part of
      // Managed Payments, so it gets its own checkout with that one method.
      ...(pay === 'crypto' ? { payment_method_types: ['crypto'] } : { managed_payments: { enabled: true } }),
      allow_promotion_codes: true,
      client_reference_id: user.id,
      customer_email: user.email || undefined,
      metadata: { sku, user_id: user.id, pay: pay === 'crypto' ? 'crypto' : 'card' },
      success_url: `${origin}/?paid={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?canceled=1`,
    });
    return json({ url: session.url });
  } catch (e) {
    console.error(e);
    return json({ error: 'Checkout could not start. Try again in a moment.' }, 500);
  }
}
