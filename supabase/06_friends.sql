-- Long or Short: usernames and friends. Run once in Supabase -> SQL Editor -> New query -> Run.
-- Safe to run again. Players only reach these tables through the functions below.

-- One row per account that has a username. name_key ignores capitals, spaces, dots, dashes and underscores,
-- so "Mac Daddy", "macdaddy" and "Mac_Daddy" are the same name.
create table if not exists public.players (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null,
  name_key text not null unique,
  look jsonb not null default '{}',
  seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists players_key_prefix on public.players (name_key text_pattern_ops);

-- One row per request. st: pending, yes (friends) or no (turned down; the sender keeps seeing "sent")
create table if not exists public.friendships (
  from_id uuid not null references auth.users on delete cascade,
  to_id uuid not null references auth.users on delete cascade,
  st text not null default 'pending' check (st in ('pending','yes','no')),
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
create index if not exists friendships_to on public.friendships (to_id);

-- The latest invite from one friend to another. Shown for three minutes.
create table if not exists public.game_invites (
  from_id uuid not null references auth.users on delete cascade,
  to_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('lobby','table')),
  code text not null check (code ~ '^[A-Z0-9]{5}$'),
  mode text not null default '' check (char_length(mode) <= 24),
  created_at timestamptz not null default now(),
  primary key (from_id, to_id)
);
create index if not exists game_invites_to on public.game_invites (to_id);

alter table public.players enable row level security;
alter table public.friendships enable row level security;
alter table public.game_invites enable row level security;
revoke all on public.players, public.friendships, public.game_invites from anon, authenticated;
grant select, insert, update, delete on public.players, public.friendships, public.game_invites to service_role;

create or replace function public.name_key(n text) returns text language sql immutable
as $$ select lower(regexp_replace(coalesce(n, ''), '[^A-Za-z0-9]', '', 'g')) $$;

create or replace function public.name_ok(n text) returns boolean language sql immutable
as $$ select n ~ '^[A-Za-z0-9_ .-]{3,16}$' and n = btrim(n) and char_length(public.name_key(n)) >= 2
  and public.name_key(n) not in ('you','guest','host','admin','owner','support','moderator','house','longorshort') $$;

-- Take or change your username. Returns ok, bad or taken.
create or replace function public.claim_name(p_name text, p_look jsonb default '{}')
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); n text := btrim(coalesce(p_name, ''));
begin
  if uid is null then raise exception 'sign in first'; end if;
  if not name_ok(n) then return 'bad'; end if;
  insert into players (user_id, name, name_key, look) values (uid, n, name_key(n), coalesce(p_look, '{}'))
    on conflict (user_id) do update set name = excluded.name, name_key = excluded.name_key, look = excluded.look, seen_at = now();
  return 'ok';
exception when unique_violation then return 'taken';
end $$;

-- Ask someone to be friends, by username or by id (the Add friend button in a lobby).
-- st: sent, friend (they had already asked you, or you already are), none, self, noname (pick a username first), full
create or replace function public.friend_request(p_name text default null, p_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t players; k text := name_key(p_name); mine text; theirs text;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if not exists (select 1 from players where user_id = uid) then return jsonb_build_object('st', 'noname'); end if;
  if p_id is not null then select * into t from players where user_id = p_id;
  else select * into t from players where name_key = k; end if;
  if t.user_id is null then
    return jsonb_build_object('st', 'none', 'near', case when char_length(k) >= 3 then
      (select coalesce(jsonb_agg(x.name), '[]') from (select name from players where name_key like left(k, 3) || '%' and user_id <> uid order by seen_at desc limit 3) x)
      else '[]'::jsonb end);
  end if;
  if t.user_id = uid then return jsonb_build_object('st', 'self'); end if;
  -- two people asking each other at the same moment take turns here
  perform pg_advisory_xact_lock(hashtextextended(least(uid, t.user_id)::text || greatest(uid, t.user_id)::text, 0));
  select st into mine from friendships where from_id = uid and to_id = t.user_id;
  select st into theirs from friendships where from_id = t.user_id and to_id = uid;
  if mine = 'yes' or theirs = 'yes' then return jsonb_build_object('st', 'friend', 'id', t.user_id, 'name', t.name, 'was', true); end if;
  if theirs is not null then
    update friendships set st = 'yes' where from_id = t.user_id and to_id = uid;
    delete from friendships where from_id = uid and to_id = t.user_id;
    return jsonb_build_object('st', 'friend', 'id', t.user_id, 'name', t.name);
  end if;
  if mine is null then
    if (select count(*) from friendships where from_id = uid and st <> 'yes') >= 100 then return jsonb_build_object('st', 'full'); end if;
    insert into friendships (from_id, to_id) values (uid, t.user_id);
  end if;
  return jsonb_build_object('st', 'sent', 'id', t.user_id, 'name', t.name);
end $$;

-- Say yes or no to someone who asked you
create or replace function public.friend_answer(p_id uuid, p_yes boolean)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update friendships set st = case when p_yes then 'yes' else 'no' end where from_id = p_id and to_id = auth.uid() and st = 'pending';
  return found;
end $$;

-- Unfriend someone, or take back a request you sent. A request you turned down stays turned down.
create or replace function public.friend_remove(p_id uuid)
returns void language sql security definer set search_path = public as $$
  delete from friendships where (from_id = auth.uid() and to_id = p_id and st <> 'no') or (from_id = p_id and to_id = auth.uid() and st = 'yes');
  delete from game_invites where (from_id = auth.uid() and to_id = p_id) or (from_id = p_id and to_id = auth.uid());
$$;

-- Invite a friend to a private lobby or a Compete table
create or replace function public.game_invite(p_id uuid, p_kind text, p_code text, p_mode text default '')
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if not exists (select 1 from friendships where st = 'yes' and ((from_id = uid and to_id = p_id) or (from_id = p_id and to_id = uid))) then return false; end if;
  insert into game_invites (from_id, to_id, kind, code, mode) values (uid, p_id, p_kind, p_code, coalesce(p_mode, ''))
    on conflict (from_id, to_id) do update set kind = excluded.kind, code = excluded.code, mode = excluded.mode, created_at = now();
  return true;
end $$;

-- Everything the game needs, asked for every few seconds while it is open: your username, friends, requests and invites.
create or replace function public.social_sync(p_look jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); me text;
begin
  if uid is null then raise exception 'sign in first'; end if;
  select name into me from players where user_id = uid;
  if me is null then return jsonb_build_object('name', null, 'friends', '[]'::jsonb, 'invites', '[]'::jsonb); end if;
  update players set seen_at = now(), look = coalesce(p_look, look)
   where user_id = uid and (seen_at < now() - interval '30 seconds' or (p_look is not null and look is distinct from p_look));
  return jsonb_build_object('name', me,
    'friends', (select coalesce(jsonb_agg(jsonb_build_object('id', p.user_id, 'name', p.name, 'look', p.look, 'st', f.s,
        'rating', coalesce(r.rating, 1200), 'on', f.s = 'friend' and p.seen_at > now() - interval '75 seconds') order by p.name_key), '[]')
      from (select to_id as id, case when st = 'yes' then 'friend' else 'out' end as s from friendships where from_id = uid
            union all
            select from_id, case when st = 'yes' then 'friend' else 'in' end from friendships where to_id = uid and st <> 'no') f
      join players p on p.user_id = f.id left join ratings r on r.user_id = f.id and r.cat = 'versus'),
    'invites', (select coalesce(jsonb_agg(jsonb_build_object('id', p.user_id, 'name', p.name, 'look', p.look, 'kind', i.kind, 'code', i.code, 'mode', i.mode, 'at', i.created_at)), '[]')
      from game_invites i join players p on p.user_id = i.from_id where i.to_id = uid and i.created_at > now() - interval '3 minutes'));
end $$;

-- Only signed-in players can call these
revoke all on function public.claim_name(text, jsonb), public.friend_request(text, uuid), public.friend_answer(uuid, boolean),
  public.friend_remove(uuid), public.game_invite(uuid, text, text, text), public.social_sync(jsonb) from public, anon;
grant execute on function public.claim_name(text, jsonb), public.friend_request(text, uuid), public.friend_answer(uuid, boolean),
  public.friend_remove(uuid), public.game_invite(uuid, text, text, text), public.social_sync(jsonb) to authenticated;

-- Accounts that already chose a username keep it, oldest account first. Anyone left out picks one the next time they open the game.
do $$
declare s record; p jsonb; n text; l jsonb;
begin
  for s in select v.user_id, v.data from public.saves v join auth.users u on u.id = v.user_id order by u.created_at loop
    begin
      p := (s.data->>'los_prof')::jsonb; n := btrim(p->>'name'); l := p->'av';
      if public.name_ok(n) then
        insert into public.players (user_id, name, name_key, look, seen_at)
          values (s.user_id, n, public.name_key(n), case when jsonb_typeof(l) = 'object' then l else '{}'::jsonb end, now() - interval '1 day') on conflict do nothing;
      end if;
    exception when others then null; -- a save that can't be read is skipped
    end;
  end loop;
end $$;

-- How many players can be found by username now
select count(*) as players_with_usernames from public.players;
