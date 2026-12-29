// Daily Tournament. GET: today's standings (?me=1 with a sign-in adds your own row). POST: start your one entry, then send the orders.
// The server deals the chart from a secret seed and replays the order list itself, so a claimed result is never trusted.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import '../replay-core.js';
import '../arena-core.js';
import { userFromToken, db } from '../lib/supa.js';
import { dayKey, dayEnd, cleanName, cleanLook } from '../lib/cup.js';

const { RULES, DAY_PRIZES, deal, replay } = globalThis.LOS_AC, LEAD = 5000, GRACE = 90e3, RUN = RULES.day.bars * RULES.day.step;
const json = (o, status = 200, cache = 'no-store') => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': cache } });
const userOf = req => userFromToken((req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''));
const seedFor = day => crypto.createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY).update('arena-' + day).digest().readUInt32BE(0);
const read = async n => JSON.parse(await fs.readFile(new URL('../intraday/' + n + '.json', import.meta.url), 'utf8'));
const row = (x, me) => ({ place: x.place, name: x.name, look: x.look || {}, eq: x.eq, trades: x.trades, ...(me && x.user_id === me ? { me: 1 } : {}) });
const ranked = async day => (await db(`arena_days?day=eq.${day}&eq=not.is.null&order=eq.desc,done_at.asc&limit=1000`)).map((x, i) => ({ ...x, place: i + 1 }));

// Pay the days that have closed. Runs when someone loads the page. The purchases id makes a second run harmless.
async function settle(now) {
  const day = dayKey(now - 864e5 - RUN - GRACE - 60e3), done = (await db(`arena_paid?day=eq.${day}`))[0];
  if (done) return done;
  const top = (await ranked(day)).filter(x => x.trades > 0), win = top.slice(0, DAY_PRIZES.length);
  if (win.length) await db('purchases?on_conflict=id', {
    method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify(win.map((x, i) => ({ id: `arena_${day}_${i + 1}_${x.user_id}`, user_id: x.user_id, sku: `grant:${DAY_PRIZES[i]}`, amount_cents: 0 }))),
  });
  const rec = { day, players: top.length, winners: win.map((x, i) => ({ ...row(x), place: i + 1, user_id: x.user_id, prize: DAY_PRIZES[i] })) };
  await db('arena_paid?on_conflict=day', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(rec) });
  return rec;
}

export async function GET(request) {
  try {
    const wantMe = new URL(request.url).searchParams.has('me'), user = wantMe ? await userOf(request) : null, now = Date.now(), day = dayKey(now);
    const last = await settle(now), all = await ranked(day), mine = user && all.find(x => x.user_id === user.id);
    let open = null;
    if (user && !mine) open = (await db(`arena_days?day=eq.${day}&user_id=eq.${user.id}`))[0];
    return json({
      day, now, ends: dayEnd(day), prizes: DAY_PRIZES, players: all.length, board: all.slice(0, 50).map(x => row(x, user?.id)),
      last: last.winners.length ? { day: last.day, players: last.players, winners: last.winners.map(({ user_id, ...x }) => ({ ...x, ...(user && user_id === user.id ? { me: 1 } : {}) })) } : null,
      ...(user ? { me: mine ? row(mine, user.id) : open ? { started: Date.parse(open.started_at) } : null } : {}),
    }, 200, wantMe ? 'no-store' : 'public, max-age=0, s-maxage=20');
  } catch (e) { console.error(e); return json({ error: 'The Daily Tournament is not open right now.' }, 503) }
}

export async function POST(request) {
  try {
    const user = await userOf(request);
    if (!user) return json({ error: 'Sign in to enter the tournament.' }, 401);
    const b = await request.json().catch(() => ({})), now = Date.now();
    if (b.a === 'start') {
      const day = dayKey(now);
      await db('arena_days?on_conflict=day,user_id', {
        method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify({ day, user_id: user.id, name: cleanName(b.name, user.id), look: cleanLook(b.look), started_at: new Date(now).toISOString() }),
      });
      const run = (await db(`arena_days?day=eq.${day}&user_id=eq.${user.id}`))[0], el = now - Date.parse(run.started_at);
      if (run.eq != null || el > LEAD + RUN) return json({ error: 'You already played today. A new chart comes at midnight UTC.' }, 409);
      return json({ day, seed: seedFor(day), wait: LEAD - el });
    }
    if (b.a === 'finish') {
      const day = String(b.day || ''), log = b.log;
      if (!/^\d{4}-\d\d-\d\d$/.test(day) || !Array.isArray(log) || log.length > 4000 || !log.every(x => Array.isArray(x) && x.length <= 8 && Number.isInteger(x[0]))) return json({ error: 'Bad result' }, 400);
      const run = (await db(`arena_days?day=eq.${day}&user_id=eq.${user.id}`))[0];
      if (!run) return json({ error: 'Start an entry first.' }, 409);
      if (run.eq == null) {
        const el = now - Date.parse(run.started_at);
        if (el > LEAD + RUN + GRACE) return json({ error: 'That entry ran out of time.' }, 410);
        const ch = await deal(seedFor(day), RULES.day.bars, await read('index'), read), r = replay(ch.bars, ch.at, log), last = log.length ? log[log.length - 1][0] - ch.at : 0;
        // Orders can't arrive before their candle has been shown, and only a blown account ends early
        if (r.err || el < LEAD + last * RULES.day.step - 4000 || (!r.bust && el < LEAD + RUN - 6000)) return json({ error: 'Out of step' }, 409);
        await db(`arena_days?day=eq.${day}&user_id=eq.${user.id}&eq=is.null`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ eq: Math.round(r.eq * 100) / 100, trades: r.trades, done_at: new Date(now).toISOString() }) });
      }
      const all = await ranked(day), me = all.find(x => x.user_id === user.id);
      return json({ me: row(me, user.id), players: all.length, board: all.slice(0, 50).map(x => row(x, user.id)) });
    }
    return json({ error: 'Bad request' }, 400);
  } catch (e) { console.error(e); return json({ error: 'Could not reach the tournament. Try again.' }, 500) }
}
