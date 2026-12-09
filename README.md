# Long or Short

Chart-calling game at https://longorshort.win

- `index.html`, `data.json`, `three.min.js`, `supabase.js`: the game (static)
- `api/`: Vercel functions (`checkout`, `stripe-webhook`, `config`)
- `lib/`: price catalog and Supabase helpers
- `supabase/schema.sql`, then `supabase/02_multiplayer.sql`: run once each in the Supabase SQL editor (`supabase/events.sql` adds the usage events table for the growth tracker)
- Multiplayer runs over Supabase Realtime (no extra server): players queue on a presence channel, lobbies wait 10s (duels) or 15s (Battle Royale, Trivia Party) for live players, then bots fill the rest. One player hosts each match and the next live player takes over if they leave. Ratings are saved by `report_result` in `02_multiplayer.sql`.
- `terms.html`, `privacy.html`: legal pages

Vercel environment variables:
`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SITE_URL`
