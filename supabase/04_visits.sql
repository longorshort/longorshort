-- Long or Short: let the events table record visits, the 18+ question and game starts.
-- Run once in Supabase -> SQL Editor. Existing rows are kept.
alter table public.events drop constraint if exists events_kind_check;
alter table public.events add constraint events_kind_check check (kind in ('visit','age','start','game','paywall','import'));
