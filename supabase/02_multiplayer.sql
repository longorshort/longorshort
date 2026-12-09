-- Long or Short: live multiplayer ratings. Run once in Supabase -> SQL Editor -> New query -> Run.
-- Safe to run again. Matches themselves run over Supabase Realtime and need no tables.

-- One rating per player per category (versus, royale, trivia). Everyone can read it (leaderboard).
create table if not exists public.ratings (
  user_id uuid not null references auth.users on delete cascade,
  cat text not null check (cat in ('versus','royale','trivia')),
  rating integer not null default 1200,
  games integer not null default 0,
  name text,
  look jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, cat)
);
create index if not exists ratings_board on public.ratings (cat, rating desc);
alter table public.ratings enable row level security;
drop policy if exists "ratings are public" on public.ratings;
create policy "ratings are public" on public.ratings for select using (true);

-- Every rated game, one row per player per match
create table if not exists public.rated_games (
  user_id uuid not null references auth.users on delete cascade,
  mid text not null,
  cat text not null,
  score real not null,
  opp integer not null,
  humans integer not null default 1,
  before integer not null,
  after integer not null,
  created_at timestamptz not null default now(),
  primary key (user_id, mid)
);
create index if not exists rated_games_recent on public.rated_games (user_id, cat, created_at desc);
alter table public.rated_games enable row level security;
drop policy if exists "own rated games" on public.rated_games;
create policy "own rated games" on public.rated_games for select using (auth.uid() = user_id);

-- The game calls this when a rated match ends. Elo is worked out here, chess.com style:
-- start 1200, K 40 for the first 20 games then 24, floor 100.
create or replace function public.report_result(
  p_mid text, p_cat text, p_score real, p_opp integer,
  p_humans integer default 1, p_from integer default 1200, p_name text default null, p_look jsonb default null)
returns table (rating integer, games integer, delta integer)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  r integer; g integer; o integer; e double precision; k integer; d integer; s real;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if p_cat not in ('versus','royale','trivia') then raise exception 'bad category'; end if;
  if p_mid is null or length(p_mid) < 6 or length(p_mid) > 40 then raise exception 'bad match id'; end if;
  s := greatest(0, least(1, coalesce(p_score, 0)));

  insert into ratings (user_id, cat, rating, games)
    values (uid, p_cat, greatest(100, least(2000, coalesce(p_from, 1200))), 0)
    on conflict (user_id, cat) do nothing;
  select x.rating, x.games into r, g from ratings x where x.user_id = uid and x.cat = p_cat for update;

  -- one result per match, and no more than one rated game every 15 seconds per category
  if exists (select 1 from rated_games where user_id = uid and mid = p_mid)
     or exists (select 1 from rated_games where user_id = uid and cat = p_cat and created_at > now() - interval '15 seconds') then
    return query select r, g, 0;
    return;
  end if;

  o := greatest(r - 400, least(r + 400, coalesce(p_opp, r)));
  e := 1 / (1 + power(10, (o - r) / 400.0));
  k := case when g < 20 then 40 else 24 end;
  d := round(k * (s - e));
  update ratings x set rating = greatest(100, r + d), games = g + 1,
         name = coalesce(left(p_name, 24), x.name), look = coalesce(p_look, x.look), updated_at = now()
   where x.user_id = uid and x.cat = p_cat;
  insert into rated_games (user_id, mid, cat, score, opp, humans, before, after)
    values (uid, p_mid, p_cat, s, o, greatest(1, least(100, coalesce(p_humans, 1))), r, greatest(100, r + d));
  return query select greatest(100, r + d), g + 1, d;
end;
$$;
revoke all on function public.report_result(text, text, real, integer, integer, integer, text, jsonb) from public;
grant execute on function public.report_result(text, text, real, integer, integer, integer, text, jsonb) to authenticated;

grant select on public.ratings to anon, authenticated;
grant select on public.rated_games to authenticated;
grant select, insert, update, delete on public.ratings to service_role;
grant select, insert, update, delete on public.rated_games to service_role;
