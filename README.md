# Long or Short

Chart-calling game at https://longorshort.win

- `index.html`, `data.json`, `three.min.js`, `supabase.js`: the game (static)
- `api/`: Vercel functions (`checkout`, `stripe-webhook`, `config`)
- `lib/`: price catalog and Supabase helpers
- `supabase/schema.sql`, then `supabase/02_multiplayer.sql`: run once each in the Supabase SQL editor (`supabase/events.sql` adds the usage events table for the growth tracker)
- Multiplayer runs over Supabase Realtime (no extra server): players queue on a presence channel, lobbies wait 10s (duels) or 15s (Battle Royale, Trivia Party) for live players, then bots fill the rest. Profit Race (`RACE` in `index.html` holds the starting cash, goal, bet sizes and length) waits 10s for up to 6. One player hosts each match and the next live player takes over if they leave. Ratings are saved by `report_result` in `02_multiplayer.sql`.
- Emotes and quick chat: art, names, prices and phrases are in `emotes.js`. The shop, chests and Daily Deals pick up new emotes from its `SHOP` list. In a match only an id is sent, as an `emo` broadcast on the match channel.
- Music: tracks are listed in `music.js` (price 0 means free for everyone, anything else is a shop item) and written by `scripts/build-tracks.py <track>`.
- Dances: names, prices and moves are in `dances.js` (key poses, one per beat); `avatar3d.js` plays them. Same shop, pack and `emo` broadcast path as emotes. A dancer shows over the chart once that player's call is in, and on the result screen.
- Outfits: `fits.js` holds the outfit sets (`SETS`: bonus percent, pieces), the savings goal, and the full-body figure on Home, match intros and result screens. A worn set adds its percent to t-bits from finished games, and owning every piece earns its name as a title.
- Settings: `settings.js` (gear in the top bar). `LOS_SET` holds the time zone, clock, colors, motion and countdown choices under `los_set`; sound, music and graphics stay in their own files. To add a setting, give it a default in `DEF` and a row in the menu.
- Sign-in: `signInDlg` and `acctDlg` in `index.html`. Google and Discord buttons appear by themselves once those providers are on in Supabase. The emails are pasted into Supabase by hand: `supabase/emails/sign-in.html` in "Magic link or OTP" and `supabase/emails/welcome.html` in "Confirm sign up". `MAILCODE` in `index.html` makes the window ask for the code.
- Usernames and friends: `friends.js`, tables and functions in `supabase/06_friends.sql` (run once). Usernames are unique, ignoring capitals and punctuation; accounts without one are asked for it after signing in. `LOS_FR.slot(playerId)` gives an Add friend button for any live player, and `LOS_FR.invite(id, 'lobby' | 'table', code, modeName)` calls a friend to a lobby or Compete table. Until the SQL is run the game behaves as before.
- Weekly Cup: `api/cup.js` + `lib/cup.js`, tables in `supabase/03_cup.sql` (run once). The server deals 10 charts a day without their answers, scores each call and adds up each player's best 3 days, Monday to Sunday UTC. The first visit after a week ends pays the top 10 through `purchases` (`grant:N`, id `cup_<week>_<place>_<player>`). Prizes are `PRIZES` in `lib/cup.js`. `longorshort.win/#cup` opens it.
- `terms.html`, `privacy.html`: legal pages
- SEO pages: `stock-market-game.html`, `guess-the-chart.html`, `trading-game.html`, `candlestick-game.html`, `moments.html` and `moments/*.html` (one per famous moment), plus `sitemap.xml`, `robots.txt` and the preview images in `og/`. They are generated: edit `scripts/seo-copy.mjs` (page copy) or MOMENTS in `index.html`, then run `node scripts/build-seo.mjs` (needs Playwright for the images) and commit the output.
- Learn section (`/learn`, `/updates`) and the stories on the moment pages come from the same build. Copy: `scripts/learn-copy.mjs` (articles and the updates list) and `scripts/moment-stories.mjs`. The counts in the studies are worked out from `data.json` by `scripts/studies.mjs`. Every moment needs a story, or the build stops. `--new-images` draws only the missing preview images.
- Challenge links: `/c/<mode>/<seed>?s=..&n=..` (`api/challenge.js`) gives link previews a score card from `/api/og` and opens the same charts in the game. Game links: `/#play?m=<mode>&cat=<category>&mo=<moment-slug>`.

Vercel environment variables:
`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SITE_URL`
