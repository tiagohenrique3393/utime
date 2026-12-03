-- Isolated local validation of friends-as-of helper (NO production).
-- psql -v ON_ERROR_STOP=1 -f scripts/circle-friends-as-of-validate.sql
\set ON_ERROR_STOP on

drop schema if exists friends_as_of_bench cascade;
create schema friends_as_of_bench;
set search_path = friends_as_of_bench, public;

create table circle_friends (
  edge_id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  friend_id uuid not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz null,
  constraint circle_friends_not_self check (owner_id <> friend_id)
);

create unique index circle_friends_active_uq
  on circle_friends (owner_id, friend_id)
  where revoked_at is null;

create or replace function circle_are_friends_as_of(
  viewer uuid,
  peer uuid,
  as_of timestamptz
) returns boolean
language sql
stable
as $$
  select
    viewer is not null
    and peer is not null
    and viewer <> peer
    and as_of is not null
    and exists (
      select 1 from circle_friends forward
      where forward.owner_id = viewer
        and forward.friend_id = peer
        and forward.created_at <= as_of
        and (forward.revoked_at is null or forward.revoked_at > as_of)
    )
    and exists (
      select 1 from circle_friends back
      where back.owner_id = peer
        and back.friend_id = viewer
        and back.created_at <= as_of
        and (back.revoked_at is null or back.revoked_at > as_of)
    );
$$;

do $$
declare
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  c uuid := '33333333-3333-3333-3333-333333333333';
  t0 timestamptz := '2026-01-10 12:00:00+00';
  t1 timestamptz := '2026-02-10 12:00:00+00';
  t2 timestamptz := '2026-03-10 12:00:00+00';
  t3 timestamptz := '2026-04-10 12:00:00+00';
  t_gap timestamptz := '2026-03-20 12:00:00+00';
  t_new timestamptz := '2026-05-10 12:00:00+00';
begin
  -- A↔B amigos de t0..t2; depois re-friend em t3
  insert into circle_friends (owner_id, friend_id, created_at, revoked_at) values
    (a, b, t0, t2),
    (b, a, t0, t2),
    (a, b, t3, null),
    (b, a, t3, null);
  -- A↔C só a partir de t3 (não deve aparecer em t1)
  insert into circle_friends (owner_id, friend_id, created_at, revoked_at) values
    (a, c, t3, null),
    (c, a, t3, null);

  if not circle_are_friends_as_of(a, b, t1) then
    raise exception 'FAIL: A-B deveriam ser amigos em t1';
  end if;
  if circle_are_friends_as_of(a, b, t_gap) then
    raise exception 'FAIL: A-B NÃO deveriam ser amigos no gap';
  end if;
  if not circle_are_friends_as_of(a, b, t_new) then
    raise exception 'FAIL: A-B deveriam ser amigos após re-friend';
  end if;
  if circle_are_friends_as_of(a, c, t1) then
    raise exception 'FAIL: A-C novo não entra no passado';
  end if;
  if not circle_are_friends_as_of(a, c, t_new) then
    raise exception 'FAIL: A-C ativos no presente';
  end if;

  -- Soft-remove C
  update circle_friends set revoked_at = t_new
  where revoked_at is null and (
    (owner_id = a and friend_id = c) or (owner_id = c and friend_id = a)
  );
  if circle_are_friends_as_of(a, c, t_new + interval '1 day') then
    raise exception 'FAIL: após soft-remove C some do futuro';
  end if;
  if not circle_are_friends_as_of(a, c, t3 + interval '1 day') then
    raise exception 'FAIL: soft-remove não deve apagar passado';
  end if;

  raise notice 'friends-as-of-validate PASS';
end;
$$;

-- Microbench lookup (estimativa local isolada)
do $$
declare
  i int;
  a uuid := '11111111-1111-1111-1111-111111111111';
  peer uuid;
  t0 timestamptz := clock_timestamp();
  hits int := 0;
begin
  for i in 1..5000 loop
    peer := gen_random_uuid();
    insert into circle_friends (owner_id, friend_id, created_at, revoked_at) values
      (a, peer, now() - (i || ' hours')::interval, case when i % 7 = 0 then now() - (i || ' minutes')::interval else null end),
      (peer, a, now() - (i || ' hours')::interval, case when i % 7 = 0 then now() - (i || ' minutes')::interval else null end);
  end loop;
  for i in 1..2000 loop
    if circle_are_friends_as_of(a, (select friend_id from circle_friends where owner_id = a offset (i % 100) limit 1), now()) then
      hits := hits + 1;
    end if;
  end loop;
  raise notice 'bench_lookups ms=% hits=% kind=comprovado_local_isolado',
    round(extract(epoch from (clock_timestamp() - t0)) * 1000.0, 2), hits;
end;
$$;

drop schema friends_as_of_bench cascade;
