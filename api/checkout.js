import Stripe from 'stripe';
import { CATALOG, TAX_CODE } from '../lib/catalog.js';
import { userFromToken, db } from '../lib/supa.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

// Find the Stripe price for a sku, creating the product and price the first time.
async function priceFor(sku) {
  const item = CATALOG[sku];
  const found = await stripe.prices.list({ lookup_keys: [sku], active: true, limit: 1 });
  const p = found.data[0];
  if (p && p.unit_amount === item.cents) return p.id;
  const product = await stripe.products.create({ name: item.name, tax_code: TAX_CODE, metadata: { sku } });
  const price = await stripe.prices.create({
    product: product.id, unit_amount: item.cents, currency: 'usd',
    lookup_key: sku, transfer_lookup_key: true,
  });
  return price.id;
}

export async function POST(request) {
  try {
    const { sku } = await request.json().catch(() => ({}));
    if (!CATALOG[sku] || CATALOG[sku].retired) return json({ error: 'Unknown item' }, 400);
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
      managed_payments: { enabled: true },
      allow_promotion_codes: true,
      client_reference_id: user.id,
      customer_email: user.email || undefined,
      metadata: { sku, user_id: user.id },
      success_url: `${origin}/?paid={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?canceled=1`,
    });
    return json({ url: session.url });
  } catch (e) {
    console.error(e);
    return json({ error: 'Checkout could not start. Try again in a moment.' }, 500);
  }
}
