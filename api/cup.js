// Weekly Cup. GET: standings (add ?me=1 with a sign-in for your own row). POST: play today's charts.
import { userFromToken, db } from '../lib/supa.js';
import { ROUNDS, LIMIT, GRACE, PRIZES, CLOSE_LAG, dayKey, weekOf, weekEnd, dayEnd, judge, chartsFor, blank, cleanName, cleanLook } from '../lib/cup.js';

const json = (o, status = 200, cache = 'no-store') => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': cache } });
const userOf = req => userFromToken((req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''));
const row = (x, me) => ({ place: x.place, name: x.name, look: x.look || {}, score: x.score, days: x.days, ...(me && x.user_id === me ? { me: 1 } : {}) });

// Pay out any finished week that hasn't been paid. Runs when someone loads the standings, so no scheduled job is needed.
// Prizes go through the purchases table like owner grants; the row id makes a second run harmless.
async function settle(now) {
  const last = weekOf(now - CLOSE_LAG - 60e3) - 1, from = last - 3;
  const done = await db(`cup_weeks?week=gte.${from}&week=lte.${last}&order=week.desc`);
  for (let w = from; w <= last; w++) {
    if (done.some(x => x.week === w)) continue;
    const top = await db(`cup_standings?week=eq.${w}&place=lte.${PRIZES.length}&order=place`);
    if (top.length) await db('purchases?on_conflict=id', {
      method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify(top.map(x => ({ id: `cup_${w}_${x.place}_${x.user_id}`, user_id: x.user_id, sku: `grant:${PRIZES[x.place - 1]}`, amount_cents: 0 }))),
    });
    const rec = { week: w, players: top[0]?.players || 0, winners: top.map(x => ({ ...row(x), user_id: x.user_id, prize: PRIZES[x.place - 1] })) };
    await db('cup_weeks?on_conflict=week', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(rec) });
    done.push(rec);
  }
  return done.find(x => x.week === last);
}

const standing = async (week, id) => (await db(`cup_standings?week=eq.${week}&user_id=eq.${id}`))[0];

export async function GET(request) {
  try {
    const wantMe = new URL(request.url).searchParams.has('me'), user = wantMe ? await userOf(request) : null;
    const now = Date.now(), week = weekOf(now), day = dayKey(now), last = await settle(now);
    const board = await db(`cup_standings?week=eq.${week}&order=place&limit=50`);
    const champ = last?.winners[0]?.user_id;   // last week's 1st place wears the crown this week
    const out = {
      week, day, now, ends: weekEnd(week), dayEnds: dayEnd(day), prizes: PRIZES, players: board[0]?.players || 0,
      board: board.map(x => ({ ...row(x, user?.id), ...(champ && x.user_id === champ ? { champ: 1 } : {}) })),
      last: last && last.winners.length ? { players: last.players, winners: last.winners.map(({ user_id, ...x }) => ({ ...x, ...(user && user_id === user.id ? { me: 1 } : {}) })) } : null,
    };
    if (user) {
      const [mine, runs] = await Promise.all([standing(week, user.id), db(`cup_runs?week=eq.${week}&user_id=eq.${user.id}&select=day,score,correct,n,calls&order=day`)]);
      out.me = { place: mine?.place || 0, score: mine?.score || 0, runs };
    }
    return json(out, 200, wantMe ? 'no-store' : 'public, max-age=0, s-maxage=30');
  } catch (e) {
    console.error(e);
    return json({ error: 'The Weekly Cup is not available right now.' }, 503);
  }
}

const getRun = async (day, id) => (await db(`cup_runs?day=eq.${day}&user_id=eq.${id}`))[0];
const summary = r => ({ day: r.day, n: r.n, score: r.score, correct: r.correct, calls: r.calls });

// Score one chart. The update only lands if nobody has scored this chart yet, so an answer can't be changed.
async function record(run, res, now) {
  const rows = await db(`cup_runs?day=eq.${run.day}&user_id=eq.${run.user_id}&n=eq.${run.n}`, {
    method: 'PATCH', headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ n: run.n + 1, score: run.score + res.pts, correct: run.correct + (res.ok ? 1 : 0), calls: [...run.calls, [res.ok ? 1 : 0, res.dt]], last_at: new Date(now).toISOString() }),
  });
  return rows[0];
}

export async function POST(request) {
  try {
    const user = await userOf(request);
    if (!user) return json({ error: 'Sign in to play the Weekly Cup.' }, 401);
    const b = await request.json().catch(() => ({})), now = Date.now();

    if (b.a === 'start') {
      const day = dayKey(now), charts = await chartsFor(day);
      await db('cup_runs?on_conflict=day,user_id', {
        method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify({ day, user_id: user.id, week: weekOf(now), name: cleanName(b.name, user.id), look: cleanLook(b.look), last_at: new Date(now).toISOString() }),
      });
      let run = await getRun(day, user.id);
      // Coming back mid-run: a chart left open past its clock is a miss
      if (run.n < ROUNDS && (now - Date.parse(run.last_at)) / 1000 > LIMIT + GRACE) run = await record(run, { ok: false, dt: LIMIT, pts: 0 }, now) || await getRun(day, user.id);
      return json({ ...summary(run), chart: run.n < ROUNDS ? blank(charts[run.n]) : null });
    }

    if (b.a === 'call') {
      const day = String(b.day || ''), n = b.n;
      if (!/^\d{4}-\d\d-\d\d$/.test(day) || !Number.isInteger(n) || n < 0 || n >= ROUNDS) return json({ error: 'Bad call' }, 400);
      if (now > dayEnd(day) + CLOSE_LAG) return json({ error: "That day's charts are closed." }, 410);
      let run = await getRun(day, user.id);
      if (!run) return json({ error: 'Start a run first.' }, 409);
      const charts = await chartsFor(day), ch = charts[n];
      if (run.n === n) run = await record(run, judge(ch.ans, b.dir, b.dt, (now - Date.parse(run.last_at)) / 1000), now) || await getRun(day, user.id);
      // Already scored (a retry after a dropped connection): send back the recorded result
      if (run.n !== n + 1) return json({ error: 'Out of step', ...summary(run) }, 409);
      const [ok, dt] = run.calls[n], over = run.n >= ROUNDS, out = { ...summary(run), ok: !!ok, dt, reveal: ch, next: over ? null : blank(charts[n + 1]) };
      if (over) { const s = await standing(weekOf(Date.parse(day)), user.id); out.standing = s ? { place: s.place, players: s.players, score: s.score } : null }
      return json(out);
    }
    return json({ error: 'Bad request' }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: 'Could not reach the Weekly Cup. Try again.' }, 500);
  }
}
