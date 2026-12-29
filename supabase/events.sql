-- Long or Short: usage events for the growth tracker. Run once in Supabase -> SQL Editor.
-- The game inserts one row per daily visit, 18+ question, started game, finished game and paywall view. Players can write, nobody can read through the API.
create table if not exists public.events (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('visit','age','start','game','paywall','import')),
  mode text check (char_length(mode) <= 24),
  anon_id text check (char_length(anon_id) <= 64),
  user_id uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists events_created_idx on public.events (created_at);
alter table public.events enable row level security;
drop policy if exists "log own events" on public.events;
create policy "log own events" on public.events for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());
grant insert on public.events to anon, authenticated;
grant select, insert, update, delete on public.events to service_role;
