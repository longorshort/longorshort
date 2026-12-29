-- Long or Short: Weekly Cup. Run once in Supabase -> SQL Editor -> New query -> Run.
-- Safe to run again. Only the server (api/cup.js, service key) touches these; players never read or write them directly.

-- One row per player per day: the day's 10 charts
create table if not exists public.cup_runs (
  day date not null,
  user_id uuid not null references auth.users on delete cascade,
  week integer not null,
  name text not null,
  look jsonb,
  n integer not null default 0,              -- charts called so far
  score integer not null default 0,
  correct integer not null default 0,
  calls jsonb not null default '[]',         -- [[right 0/1, seconds], ...]
  started_at timestamptz not null default now(),
  last_at timestamptz not null default now(), -- when the open chart was dealt
  primary key (day, user_id)
);
create index if not exists cup_runs_week on public.cup_runs (week);
alter table public.cup_runs enable row level security;

-- One row per finished week, written after its prizes go out
create table if not exists public.cup_weeks (
  week integer primary key,
  players integer not null default 0,
  winners jsonb not null default '[]',
  settled_at timestamptz not null default now()
);
alter table public.cup_weeks enable row level security;

-- Standings: each player's best 3 days of the week added up.
-- Ties go to more right calls, then to whoever got there first.
create or replace view public.cup_standings with (security_invoker = true) as
with runs as (
  select *, row_number() over (partition by week, user_id order by score desc, correct desc, day) as rn
  from public.cup_runs
), totals as (
  select week, user_id,
         sum(score) filter (where rn <= 3)::integer as score,
         sum(correct) filter (where rn <= 3)::integer as correct,
         count(*)::integer as days,
         max(last_at) filter (where rn <= 3) as last_at,
         (array_agg(name order by day desc))[1] as name,
         (array_agg(look order by day desc))[1] as look
  from runs group by week, user_id
)
select *, row_number() over (partition by week order by score desc, correct desc, last_at, user_id)::integer as place,
       count(*) over (partition by week)::integer as players
from totals where score > 0;

revoke all on public.cup_runs, public.cup_weeks, public.cup_standings from anon, authenticated;
grant select, insert, update, delete on public.cup_runs, public.cup_weeks to service_role;
grant select on public.cup_standings to service_role;
