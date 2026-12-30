import { SALES, FREE_UNLIMITED } from '../lib/catalog.js';
import { cryptoOn } from '../lib/crypto.js';

// Public settings the game reads at startup. Only public values belong here.
export async function GET() {
  const body = `window.LOS_CFG=${JSON.stringify({
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseKey: process.env.SUPABASE_PUBLISHABLE_KEY || '',
    live: !!(process.env.STRIPE_SECRET_KEY && process.env.SUPABASE_URL),
    sales: SALES,
    freeUnlimited: FREE_UNLIMITED,
    crypto: await cryptoOn(),
  })};`;
  return new Response(body, { headers: { 'Content-Type': 'application/javascript', 'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=86400' } });
}
