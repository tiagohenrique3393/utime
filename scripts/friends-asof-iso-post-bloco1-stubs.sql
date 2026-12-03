-- Stubs that mimic PRODUCTION after BLOCO 1 only:
-- schema temporal OK, but rank/board/trajectory still use LIVE friendship graph
-- (no circle_are_friends_as_of). NOT for production.

\set ON_ERROR_STOP on

-- Premium wrapper first (board/traj stubs call it)
create or replace function public.utime_require_premium()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.challenge_is_premium(auth.uid()) then
    raise exception 'O UTime Circle é uma função Premium.';
  end if;
end;
$$;

-- Live-graph rank stub (sem helper as_of) — espelha sintoma VERIFY FAIL em prod
create or replace function public.circle_rank_as_of(
  period_kind text,
  period_start date,
  as_of date,
  scope text default 'todos'
)
returns table (
  rank_position integer,
  score numeric
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'auth required';
  end if;
  -- stub: living friends (sem as_of) — propositalmente ERRADO pós friends-as-of
  return query
  select 1::integer, 0::numeric
  where scope = 'todos'
     or exists (
       select 1 from public.circle_friends f
       where f.owner_id = uid and f.friend_id = uid -- never; keeps def without helper name
     );
end;
$$;

drop function if exists public.circle_board(text, date, text);
create or replace function public.circle_board(
  period_kind text,
  period_start date default null,
  scope text default 'todos'
)
returns table (
  user_id uuid,
  display_name text,
  handle text,
  score numeric,
  rank_position integer,
  podium_count integer,
  first_count integer,
  second_count integer,
  third_count integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'auth required';
  end if;
  perform public.utime_require_premium();
  perform set_config('utime.close_limit', '2', true);
  perform public.circle_close_elapsed();
  -- stub live graph: references circle_friends rows (helper ausente de proposito)
  return query
  select
    m.user_id,
    'Sem nome'::text,
    ''::text,
    0::numeric,
    1::integer,
    0::integer,
    0::integer,
    0::integer,
    0::integer
  from public.circle_memberships m
  where m.left_at is null
    and (
      scope = 'todos'
      or m.user_id = uid
      or exists (
        select 1 from public.circle_friends friend
        where friend.owner_id = uid and friend.friend_id = m.user_id
      )
    )
  limit 200;
end;
$$;

create or replace function public.circle_trajectory(
  period_kind text,
  period_start date,
  scope text default 'todos'
)
returns table (
  bucket_key text,
  bucket_label text,
  as_of date,
  rank_position integer,
  score numeric
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'auth required';
  end if;
  perform public.utime_require_premium();
  perform set_config('utime.close_limit', '2', true);
  perform public.circle_close_elapsed();
  -- stub live graph (sem single-pass diario / sem helper temporal)
  return query
  select
    period_start::text,
    'SEG'::text,
    period_start,
    1::integer,
    0::numeric
  where exists (
    select 1 from public.circle_friends friend
    where friend.owner_id = uid
  ) or scope = 'todos';
end;
$$;

do $$
begin
  -- Assert post-bloco1 shape: schema OK, helper missing, live RPCs present
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'circle_friends' and column_name = 'revoked_at'
  ) then
    raise exception 'post-bloco1 stubs require revoked_at (rode bloco 1 antes)';
  end if;
  if to_regprocedure('public.circle_are_friends_as_of(uuid,uuid,date)') is not null then
    raise exception 'post-bloco1 stubs invalid: helper already present';
  end if;
  if to_regprocedure('public.circle_rank_as_of(text,date,date,text)') is null then
    raise exception 'post-bloco1 stubs failed to create circle_rank_as_of';
  end if;
  raise notice 'POST-BLOCO1 stubs OK (schema temporal + live RPCs, sem helper)';
end;
$$;
