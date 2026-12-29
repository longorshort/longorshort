-- Long or Short: run once in Supabase -> SQL Editor -> New query -> Run

-- Cloud saves: one row per player holding their whole game save
create table if not exists public.saves (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.saves enable row level security;
drop policy if exists "own save read" on public.saves;
drop policy if exists "own save insert" on public.saves;
drop policy if exists "own save update" on public.saves;
create policy "own save read"   on public.saves for select using (auth.uid() = user_id);
create policy "own save insert" on public.saves for insert with check (auth.uid() = user_id);
create policy "own save update" on public.saves for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Purchases: written only by the Stripe webhook (service key), read by the player
create table if not exists public.purchases (
  id text primary key,                 -- Stripe Checkout Session id
  user_id uuid not null references auth.users on delete cascade,
  sku text not null,
  amount_cents integer,
  created_at timestamptz not null default now(),
  claimed_at timestamptz
);
alter table public.purchases enable row level security;
drop policy if exists "own purchases read" on public.purchases;
create policy "own purchases read" on public.purchases for select using (auth.uid() = user_id);

-- The game calls this after it has added a purchase to the player's save
create or replace function public.claim_purchase(pid text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.purchases set claimed_at = now()
   where id = pid and user_id = auth.uid() and claimed_at is null;
  return found;
end;
$$;
revoke all on function public.claim_purchase(text) from public;
grant execute on function public.claim_purchase(text) to authenticated;

-- New Supabase projects don't grant table access to the API roles by default
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on public.saves to service_role;
grant select, insert, update, delete on public.purchases to service_role;
grant select, insert, update on public.saves to authenticated;
grant select on public.purchases to authenticated;

-- Usage events for the growth tracker (same as supabase/events.sql)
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
