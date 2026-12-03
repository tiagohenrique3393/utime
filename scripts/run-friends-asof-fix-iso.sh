#!/usr/bin/env bash
# Isolated local validation: post-bloco1 (prod-like VERIFY FAIL) → FIX APPLY → VERIFY PASS
# Does NOT touch production.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DB="friends_asof_fix_iso_$$"
EVIDENCE="${1:-/tmp/friends-asof-fix-iso-evidence.txt}"
PSQL=(sudo -u postgres psql -v ON_ERROR_STOP=1)

{
  echo "=== friends-as-of FIX iso $(date -u +%Y-%m-%dT%H:%M:%SZ) ==="
  echo "DB=$DB"
  echo "ROOT=$ROOT"
  echo "FIX=$(sha256sum "$ROOT/supabase/APPLY-PROD-circle-friends-as-of-FIX.sql")"
  echo "VERIFY=$(sha256sum "$ROOT/supabase/VERIFY-PROD-circle-friends-as-of-READ-ONLY.sql")"

  echo
  echo "=== 0) create DB + PRE-schema ==="
  "${PSQL[@]}" -c "DROP DATABASE IF EXISTS ${DB};"
  "${PSQL[@]}" -c "CREATE DATABASE ${DB};"
  "${PSQL[@]}" -d "$DB" -f "$ROOT/scripts/friends-asof-iso-pre-schema.sql"

  echo
  echo "=== 1) APPLY bloco 1 only (simula prod atual) ==="
  "${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/APPLY-PROD-circle-friends-as-of-01-schema.sql"

  echo
  echo "=== 2) Install live-graph stubs (rank/board/traj sem as_of) ==="
  "${PSQL[@]}" -d "$DB" -f "$ROOT/scripts/friends-asof-iso-post-bloco1-stubs.sql"

  echo
  echo "=== 3) VERIFY pré-FIX (esperado FAIL + helpers NULL) ==="
  "${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/VERIFY-PROD-circle-friends-as-of-READ-ONLY.sql" \
    | tee /tmp/friends-asof-fix-verify-pre.txt

  # Exact owner pattern: empty helper CTE → NULL flags; CASE falls to rank_as_of sem helper
  PRE_FLAGS=$("${PSQL[@]}" -d "$DB" -Atc "
    with fn as (
      select p.proname, p.oid, pg_get_functiondef(p.oid) as def
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and (p.proname in ('circle_rank_as_of','circle_board','circle_trajectory',
                           'circle_accept_friend','circle_remove_friend','circle_add_friend')
             or p.proname = 'circle_are_friends_as_of')
    ),
    helper_ts as (
      select oid from fn
      where proname = 'circle_are_friends_as_of'
        and pg_get_function_identity_arguments(oid) = 'viewer uuid, peer uuid, as_of timestamp with time zone'
      limit 1
    ),
    helper_day as (
      select oid from fn
      where proname = 'circle_are_friends_as_of'
        and pg_get_function_identity_arguments(oid) = 'viewer uuid, peer uuid, as_of_day date'
      limit 1
    ),
    rank_d as (select def from fn where proname = 'circle_rank_as_of' limit 1)
    select
      coalesce((select oid is not null from helper_ts)::text, 'NULL') || '|' ||
      coalesce((select oid is not null from helper_day)::text, 'NULL') || '|' ||
      coalesce((select def from rank_d) ilike '%circle_are_friends_as_of%', false)::text;
  ")
  echo "PRE_FLAGS has_helper_ts|has_helper_day|rank_uses_as_of = $PRE_FLAGS"
  if [[ "$PRE_FLAGS" != "NULL|NULL|false" ]]; then
    echo "PRE-FIX flags unexpected (want NULL|NULL|false): $PRE_FLAGS"
    exit 1
  fi
  if ! grep -E "FRIENDS_AS_OF_VERIFY" /tmp/friends-asof-fix-verify-pre.txt | grep -q "FAIL: rank_as_of sem helper"; then
    echo "PRE-VERIFY unexpected (want FAIL: rank_as_of sem helper):"
    cat /tmp/friends-asof-fix-verify-pre.txt
    exit 1
  fi
  echo "PRE-VERIFY OK: helpers NULL + FAIL: rank_as_of sem helper (matches prod)"

  echo
  echo "=== 3b) Identity args control (tip CREATE param names → VERIFY string) ==="
  "${PSQL[@]}" -d "$DB" -v ON_ERROR_STOP=1 <<'SQL' >/dev/null
create or replace function public._idargs_probe(viewer uuid, peer uuid, as_of timestamptz)
returns boolean language sql as $$ select true; $$;
SQL
  IDARGS=$("${PSQL[@]}" -d "$DB" -Atc "select pg_get_function_identity_arguments('public._idargs_probe(uuid,uuid,timestamptz)'::regprocedure);")
  "${PSQL[@]}" -d "$DB" -c "drop function public._idargs_probe(uuid,uuid,timestamptz);" >/dev/null
  EXPECT='viewer uuid, peer uuid, as_of timestamp with time zone'
  echo "probe identity_args=[$IDARGS]"
  if [[ "$IDARGS" != "$EXPECT" ]]; then
    echo "IDENTITY ARG mismatch: got=[$IDARGS] expect=[$EXPECT]"; exit 1
  fi
  echo "IDENTITY ARGS CONTROL OK: tip CREATE param names → VERIFY exact string"

  echo
  echo "=== 4) FIX APPLY (1 TX: helpers + mutators + board RPCs) ==="
  "${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/APPLY-PROD-circle-friends-as-of-FIX.sql"

  echo
  echo "=== 5) Dump actual helper identity args after FIX ==="
  "${PSQL[@]}" -d "$DB" -c "
    select p.proname, pg_get_function_identity_arguments(p.oid) as identity_args,
      pg_get_function_identity_arguments(p.oid) = 'viewer uuid, peer uuid, as_of timestamp with time zone' as match_ts,
      pg_get_function_identity_arguments(p.oid) = 'viewer uuid, peer uuid, as_of_day date' as match_day
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname='public' and p.proname='circle_are_friends_as_of'
    order by 2;
  "

  echo
  echo "=== 6) VERIFY pós-FIX (esperado PASS + helpers TRUE) ==="
  "${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/VERIFY-PROD-circle-friends-as-of-READ-ONLY.sql" \
    | tee /tmp/friends-asof-fix-verify-post.txt

  POST_FLAGS=$("${PSQL[@]}" -d "$DB" -Atc "
    with fn as (
      select p.proname, p.oid, pg_get_functiondef(p.oid) as def
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and (p.proname in ('circle_rank_as_of','circle_board','circle_trajectory',
                           'circle_accept_friend','circle_remove_friend')
             or p.proname = 'circle_are_friends_as_of')
    ),
    helper_ts as (
      select oid from fn
      where proname = 'circle_are_friends_as_of'
        and pg_get_function_identity_arguments(oid) = 'viewer uuid, peer uuid, as_of timestamp with time zone'
      limit 1
    ),
    helper_day as (
      select oid from fn
      where proname = 'circle_are_friends_as_of'
        and pg_get_function_identity_arguments(oid) = 'viewer uuid, peer uuid, as_of_day date'
      limit 1
    )
    select
      (select oid is not null from helper_ts)::text || '|' ||
      (select oid is not null from helper_day)::text;
  ")
  echo "POST_FLAGS has_helper_ts|has_helper_day = $POST_FLAGS"
  if [[ "$POST_FLAGS" != "true|true" ]]; then
    echo "POST helpers not true|true"; exit 1
  fi
  if ! grep -E "FRIENDS_AS_OF_VERIFY" /tmp/friends-asof-fix-verify-post.txt | grep -q "PASS"; then
    echo "POST-VERIFY missing PASS"; cat /tmp/friends-asof-fix-verify-post.txt; exit 1
  fi
  echo "POST-VERIFY OK: PASS (helpers true, not null)"

  echo
  echo "=== 7) Friendship remove/re-add math ==="
  "${PSQL[@]}" -d "$DB" -v ON_ERROR_STOP=1 <<'SQL'
do $$
declare
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  t0 timestamptz := now() - interval '30 days';
  t_rev timestamptz := now() - interval '10 days';
  t_new timestamptz := now() - interval '5 days';
  gap timestamptz := now() - interval '7 days';
  hist_count int;
  active_after int;
begin
  delete from public.circle_friends;
  insert into public.circle_friends (owner_id, friend_id, created_at, revoked_at) values
    (a, b, t0, t_rev), (b, a, t0, t_rev),
    (a, b, t_new, null), (b, a, t_new, null);

  if not public.circle_are_friends_as_of(a, b, t0 + interval '1 day') then
    raise exception 'MATH FAIL: amigos no intervalo antigo';
  end if;
  if public.circle_are_friends_as_of(a, b, gap) then
    raise exception 'MATH FAIL: amigos no gap';
  end if;
  if not public.circle_are_friends_as_of(a, b, t_new + interval '1 day') then
    raise exception 'MATH FAIL: amigos após re-friend';
  end if;
  if not public.circle_are_friends_as_of(a, b, (t_new + interval '1 day')::date) then
    raise exception 'MATH FAIL: overload date';
  end if;

  update public.circle_friends
  set revoked_at = now()
  where revoked_at is null
    and ((owner_id = a and friend_id = b) or (owner_id = b and friend_id = a));

  if public.circle_are_friends_as_of(a, b, now()) then
    raise exception 'MATH FAIL: soft-remove still friends now';
  end if;

  insert into public.circle_friends (owner_id, friend_id)
  select a, b where not exists (
    select 1 from public.circle_friends active
    where active.owner_id = a and active.friend_id = b and active.revoked_at is null
  );
  insert into public.circle_friends (owner_id, friend_id)
  select b, a where not exists (
    select 1 from public.circle_friends active
    where active.owner_id = b and active.friend_id = a and active.revoked_at is null
  );

  select count(*) into active_after from public.circle_friends
  where owner_id = a and friend_id = b and revoked_at is null;
  if active_after <> 1 then
    raise exception 'MATH FAIL: active count=%', active_after;
  end if;

  select count(*) into hist_count from public.circle_friends
  where (owner_id = a and friend_id = b) or (owner_id = b and friend_id = a);
  if hist_count < 4 then
    raise exception 'MATH FAIL: hist lost count=%', hist_count;
  end if;

  raise notice 'FRIENDSHIP MATH PASS';
end;
$$;
SQL

  echo
  echo "=== 8) Idempotency: re-run FIX ==="
  "${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/APPLY-PROD-circle-friends-as-of-FIX.sql"
  "${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/VERIFY-PROD-circle-friends-as-of-READ-ONLY.sql" \
    | tee /tmp/friends-asof-fix-verify-idem.txt
  if ! grep -E "FRIENDS_AS_OF_VERIFY" /tmp/friends-asof-fix-verify-idem.txt | grep -q "PASS"; then
    echo "IDEMPOTENT VERIFY FAIL"; cat /tmp/friends-asof-fix-verify-idem.txt; exit 1
  fi
  echo "IDEMPOTENT RE-APPLY OK"

  echo
  echo "=== CLEANUP ==="
  "${PSQL[@]}" -c "DROP DATABASE IF EXISTS ${DB};"
  echo "ALL PASS: fix iso"
} 2>&1 | tee "$EVIDENCE"

echo "Evidence written to $EVIDENCE"
