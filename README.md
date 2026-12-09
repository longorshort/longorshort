# Long or Short

Chart-calling game at https://longorshort.win

- `index.html`, `data.json`, `three.min.js`, `supabase.js`: the game (static)
- `api/`: Vercel functions (`checkout`, `stripe-webhook`, `config`)
- `lib/`: price catalog and Supabase helpers
- `supabase/schema.sql`: run once in the Supabase SQL editor (`supabase/events.sql` adds the usage events table on its own)
- `terms.html`, `privacy.html`: legal pages

Vercel environment variables:
`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SITE_URL`
