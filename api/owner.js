import { CATALOG } from '../lib/catalog.js';
import { userFromToken, db } from '../lib/supa.js';
import { ownerCheck } from '../lib/owner.js';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const userOf = req => userFromToken((req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''));

// Is the signed-in player the owner? The game asks this to show the Owner tools button.
export async function GET(request) {
  const user = await userOf(request);
  return json({ owner: await ownerCheck(user) });
}

// Owner-only grants. They go through the purchases table, the same path a real sale takes,
// so the game adds them to the save and the cloud save updates.
// Body: { bits: 250000 } or { sku: 'lifetime' }
export async function POST(request) {
  try {
    const user = await userOf(request);
    if (!await ownerCheck(user)) return json({ error: 'Not allowed' }, 403);
    const { bits, sku } = await request.json().catch(() => ({}));
    let row;
    if (sku) {
      if (!CATALOG[sku]) return json({ error: 'Unknown item' }, 400);
      row = { sku };
    } else {
      const n = Math.floor(Number(bits));
      if (!(n > 0 && n <= 100_000_000)) return json({ error: 'Pick an amount from 1 to 100,000,000' }, 400);
      row = { sku: `grant:${n}` };
    }
    const id = `owner_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await db('purchases', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ id, user_id: user.id, amount_cents: 0, ...row }),
    });
    return json({ ok: true, id });
  } catch (e) {
    console.error(e);
    return json({ error: 'Could not grant. Try again.' }, 500);
  }
}
