-- Long or Short: Daily Tournament. Run once in Supabase -> SQL Editor -> New query -> Run.
-- Safe to run again. Only the server (api/arena.js, service key) touches these.
create table if not exists public.arena_days (
  day date not null,
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  look jsonb,
  started_at timestamptz not null default now(),
  done_at timestamptz,
  eq numeric,                        -- final account value, worked out by the server from the order list
  trades integer not null default 0,
  primary key (day, user_id)
);
create index if not exists arena_days_rank on public.arena_days (day, eq desc);
alter table public.arena_days enable row level security;
create table if not exists public.arena_paid (
  day date primary key,
  players integer not null default 0,
  winners jsonb not null default '[]',
  settled_at timestamptz not null default now()
);
alter table public.arena_paid enable row level security;
revoke all on public.arena_days, public.arena_paid from anon, authenticated;
grant select, insert, update, delete on public.arena_days, public.arena_paid to service_role;
