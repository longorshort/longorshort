import Stripe from 'stripe';
import { CATALOG } from '../lib/catalog.js';
import { db } from '../lib/supa.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

async function record(session) {
  const sku = session.metadata?.sku;
  const user = session.client_reference_id || session.metadata?.user_id;
  if (!CATALOG[sku] || !user) return;
  await db('purchases?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify({ id: session.id, user_id: user, sku, amount_cents: session.amount_total }),
  });
}

export async function POST(request) {
  const body = await request.text();
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, request.headers.get('stripe-signature'), process.env.STRIPE_WEBHOOK_SECRET);
  } catch (e) {
    return new Response(`Bad signature: ${e.message}`, { status: 400 });
  }
  try {
    const s = event.data.object;
    // 'no_payment_required' is a $0 order, e.g. a 100%-off promo code
    if (event.type === 'checkout.session.completed' && ['paid', 'no_payment_required'].includes(s.payment_status)) await record(s);
    if (event.type === 'checkout.session.async_payment_succeeded') await record(s);
  } catch (e) {
    console.error(e);
    return new Response('Could not record purchase', { status: 500 });
  }
  return new Response('ok');
}
