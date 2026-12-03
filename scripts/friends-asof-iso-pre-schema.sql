-- Isolated PRE-migration schema for friends-as-of package validation.
-- Mimics prod BEFORE APPLY: circle_friends WITHOUT revoked_at / edge_id.
-- NOT for production.

\set ON_ERROR_STOP on

create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
end;
$$;

create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text
);

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

create or replace function public.circle_today()
returns date
language sql
stable
as $$
  select (timezone('America/Sao_Paulo', now()))::date;
$$;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  first_name text,
  public_handle text
);

create table if not exists public.circle_memberships (
  user_id uuid primary key references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz null
);

create table if not exists public.circle_friends (
  owner_id uuid not null references auth.users (id) on delete cascade,
  friend_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, friend_id),
  constraint circle_friends_not_self check (owner_id <> friend_id)
);

create table if not exists public.circle_friend_requests (
  from_id uuid not null references auth.users (id) on delete cascade,
  to_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  constraint circle_friend_requests_not_self check (from_id <> to_id)
);

create table if not exists public.circle_lookup_guard (
  user_id uuid primary key references auth.users (id) on delete cascade,
  window_start timestamptz not null default now(),
  attempts integer not null default 0
);

create table if not exists public.circle_results (
  period_kind text not null,
  period_start date not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  score numeric(12, 1) not null,
  rank_position integer not null,
  primary key (period_kind, period_start, user_id)
);

create table if not exists public.circle_events (
  user_id uuid not null,
  occurred_on date not null,
  recorded_at timestamptz not null default now(),
  relevance text not null
);

alter table public.circle_friends enable row level security;
grant select, insert, update, delete on table public.circle_friends to authenticated;

drop policy if exists circle_friends_select_own on public.circle_friends;
create policy circle_friends_select_own
on public.circle_friends for select to authenticated
using (owner_id = auth.uid());

drop policy if exists circle_friends_delete_own on public.circle_friends;
create policy circle_friends_delete_own
on public.circle_friends for delete to authenticated
using (owner_id = auth.uid());

-- Seed edges (pre-migration: no revoked_at)
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.com')
on conflict do nothing;

insert into public.circle_friends (owner_id, friend_id, created_at) values
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', now() - interval '10 days'),
  ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', now() - interval '10 days')
on conflict do nothing;

-- Stubs required by APPLY 02/03 prechecks (bodies minimal; plpgsql not executed here)
create or replace function public.challenge_is_premium(uid uuid)
returns boolean language sql stable as $$ select true; $$;

create or replace function public.circle_period_start(kind text, d date)
returns date language sql stable as $$ select date_trunc('week', d)::date; $$;

create or replace function public.circle_period_end(kind text, d date)
returns date language sql stable as $$ select (date_trunc('week', d) + interval '7 days')::date; $$;

create or replace function public.circle_day_points(a int, b int, c int)
returns numeric language sql stable as $$ select (coalesce(a,0)*3 + coalesce(b,0)*2 + coalesce(c,0))::numeric; $$;

create or replace function public.circle_close_elapsed()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  closed_count int := 0;
  lim int := coalesce(nullif(current_setting('utime.close_limit', true), '')::int, 2);
begin
  closed_count := 0;
  perform lim;
end;
$$;

-- Pre-as_of mutators (hard delete) so DIAGNOSE/ROLLBACK have something to replace
create or replace function public.circle_remove_friend(friend_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.circle_friends friend
  where friend.owner_id = auth.uid() or friend.friend_id = auth.uid();
end;
$$;

create or replace function public.circle_accept_friend(friend_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.circle_friends (owner_id, friend_id)
  values (auth.uid(), friend_id)
  on conflict do nothing;
end;
$$;

grant execute on function public.circle_remove_friend(uuid) to authenticated;
grant execute on function public.circle_accept_friend(uuid) to authenticated;

-- Assert PRE shape
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'circle_friends' and column_name = 'revoked_at'
  ) then
    raise exception 'PRE-schema invalid: revoked_at already present';
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'circle_friends' and column_name = 'edge_id'
  ) then
    raise exception 'PRE-schema invalid: edge_id already present';
  end if;
  raise notice 'PRE-schema OK: circle_friends without revoked_at/edge_id';
end;
$$;
