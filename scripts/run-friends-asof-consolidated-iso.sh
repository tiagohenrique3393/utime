#!/usr/bin/env bash
# Isolated local validation: post-bloco1 (prod-like) → CONSOLIDATED APPLY → VERIFY PASS
# + friendship remove/re-add math. Does NOT touch production.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DB="friends_asof_consolidated_iso_$$"
EVIDENCE="${1:-/tmp/friends-asof-consolidated-iso-evidence.txt}"
PSQL=(sudo -u postgres psql -v ON_ERROR_STOP=1)

{
  echo "=== friends-as-of CONSOLIDATED iso $(date -u +%Y-%m-%dT%H:%M:%SZ) ==="
  echo "DB=$DB"
  echo "ROOT=$ROOT"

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
  echo "=== 3) VERIFY pré-CONSOLIDATED (esperado FAIL: rank_as_of sem helper) ==="
  "${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/VERIFY-PROD-circle-friends-as-of-READ-ONLY.sql" \
    | tee /tmp/friends-asof-verify-pre.txt
  if grep -q "FAIL: rank_as_of sem helper" /tmp/friends-asof-verify-pre.txt; then
    echo "PRE-VERIFY OK: FAIL: rank_as_of sem helper (matches prod)"
  else
    echo "PRE-VERIFY unexpected:"; cat /tmp/friends-asof-verify-pre.txt; exit 1
  fi

  echo
  echo "=== 4) CONSOLIDATED APPLY (1 TX) ==="
  "${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/APPLY-PROD-circle-friends-as-of-CONSOLIDATED.sql"

  echo
  echo "=== 5) VERIFY pós-CONSOLIDATED (esperado PASS) ==="
  "${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/VERIFY-PROD-circle-friends-as-of-READ-ONLY.sql" \
    | tee /tmp/friends-asof-verify-post.txt
  if grep -q "| PASS" /tmp/friends-asof-verify-post.txt || grep -Eq "PASS[[:space:]]*$" /tmp/friends-asof-verify-post.txt; then
    # psql aligned output: last column verdict
    if grep -E "FRIENDS_AS_OF_VERIFY" /tmp/friends-asof-verify-post.txt | grep -q "PASS"; then
      echo "POST-VERIFY OK: PASS"
    else
      # fallback: look for verdict column value
      VERDICT=$("${PSQL[@]}" -d "$DB" -Atc "
        with cols as (
          select
            exists (select 1 from information_schema.columns where table_schema='public' and table_name='circle_friends' and column_name='revoked_at') as has_revoked_at,
            exists (select 1 from information_schema.columns where table_schema='public' and table_name='circle_friends' and column_name='edge_id') as has_edge_id
        ),
        helper_ts as (
          select to_regprocedure('public.circle_are_friends_as_of(uuid,uuid,timestamptz)') is not null as ok
        ),
        helper_day as (
          select to_regprocedure('public.circle_are_friends_as_of(uuid,uuid,date)') is not null as ok
        )
        select case
          when not (select has_revoked_at from cols) then 'FAIL'
          when not (select has_edge_id from cols) then 'FAIL'
          when not (select ok from helper_ts) or not (select ok from helper_day) then 'FAIL'
          when pg_get_functiondef('public.circle_rank_as_of(text,date,date,text)'::regprocedure) not ilike '%circle_are_friends_as_of%' then 'FAIL'
          when pg_get_functiondef('public.circle_board(text,date,text)'::regprocedure) not ilike '%circle_are_friends_as_of%' then 'FAIL'
          when pg_get_functiondef('public.circle_trajectory(text,date,text)'::regprocedure) not ilike '%circle_are_friends_as_of%' then 'FAIL'
          else 'PASS'
        end;
      ")
      echo "POST-VERIFY compact=$VERDICT"
      [[ "$VERDICT" == "PASS" ]] || { cat /tmp/friends-asof-verify-post.txt; exit 1; }
    fi
  else
    echo "POST-VERIFY missing PASS"; cat /tmp/friends-asof-verify-post.txt; exit 1
  fi

  echo
  echo "=== 6) Friendship remove/re-add math ==="
  "${PSQL[@]}" -d "$DB" -v ON_ERROR_STOP=1 <<'SQL'
do $$
declare
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  c uuid := '33333333-3333-3333-3333-333333333333';
  t0 timestamptz := now() - interval '30 days';
  t_rev timestamptz := now() - interval '10 days';
  t_new timestamptz := now() - interval '5 days';
  -- gap must be AFTER revoke and BEFORE re-friend
  gap timestamptz := now() - interval '7 days';
  active_before int;
  active_after int;
  hist_count int;
begin
  insert into auth.users (id, email) values (c, 'c@example.com')
  on conflict do nothing;

  -- Clear seed edges; rebuild controlled intervals A↔B
  delete from public.circle_friends;

  insert into public.circle_friends (owner_id, friend_id, created_at, revoked_at) values
    (a, b, t0, t_rev),
    (b, a, t0, t_rev),
    (a, b, t_new, null),
    (b, a, t_new, null);

  if not public.circle_are_friends_as_of(a, b, t0 + interval '1 day') then
    raise exception 'MATH FAIL: A-B amigos no intervalo antigo';
  end if;
  if public.circle_are_friends_as_of(a, b, gap) then
    raise exception 'MATH FAIL: A-B NÃO amigos no gap após revoke';
  end if;
  if not public.circle_are_friends_as_of(a, b, t_new + interval '1 day') then
    raise exception 'MATH FAIL: A-B amigos após re-friend';
  end if;
  if not public.circle_are_friends_as_of(a, b, (t_new + interval '1 day')::date) then
    raise exception 'MATH FAIL: overload date A-B';
  end if;

  -- Soft-remove via SQL (same effect as circle_remove_friend)
  update public.circle_friends
  set revoked_at = now()
  where revoked_at is null
    and ((owner_id = a and friend_id = b) or (owner_id = b and friend_id = a));

  if public.circle_are_friends_as_of(a, b, now()) then
    raise exception 'MATH FAIL: após soft-remove não devem ser amigos agora';
  end if;
  if not public.circle_are_friends_as_of(a, b, t_new + interval '1 day') then
    raise exception 'MATH FAIL: soft-remove não apaga passado';
  end if;

  select count(*) into hist_count from public.circle_friends
  where (owner_id = a and friend_id = b) or (owner_id = b and friend_id = a);
  if hist_count < 4 then
    raise exception 'MATH FAIL: histórico multi-edge perdido (count=%)', hist_count;
  end if;

  -- Re-add sem duplicar se já houver ativa: insert only when no active
  select count(*) into active_before from public.circle_friends
  where owner_id = a and friend_id = b and revoked_at is null;

  insert into public.circle_friends (owner_id, friend_id)
  select a, b
  where not exists (
    select 1 from public.circle_friends active
    where active.owner_id = a and active.friend_id = b and active.revoked_at is null
  );
  insert into public.circle_friends (owner_id, friend_id)
  select b, a
  where not exists (
    select 1 from public.circle_friends active
    where active.owner_id = b and active.friend_id = a and active.revoked_at is null
  );

  select count(*) into active_after from public.circle_friends
  where owner_id = a and friend_id = b and revoked_at is null;
  if active_after <> 1 then
    raise exception 'MATH FAIL: deve haver exatamente 1 aresta ativa A→B (=% )', active_after;
  end if;

  -- Second accept-like insert must NOT duplicate active
  insert into public.circle_friends (owner_id, friend_id)
  select a, b
  where not exists (
    select 1 from public.circle_friends active
    where active.owner_id = a and active.friend_id = b and active.revoked_at is null
  );
  select count(*) into active_after from public.circle_friends
  where owner_id = a and friend_id = b and revoked_at is null;
  if active_after <> 1 then
    raise exception 'MATH FAIL: accept duplicou aresta ativa';
  end if;

  if not public.circle_are_friends_as_of(a, b, now()) then
    raise exception 'MATH FAIL: re-friend deve estar ativo agora';
  end if;

  raise notice 'FRIENDSHIP MATH PASS (remove/re-add + as_of + no duplicate active)';
end;
$$;
SQL

  echo
  echo "=== 7) Idempotency: re-run CONSOLIDATED ==="
  "${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/APPLY-PROD-circle-friends-as-of-CONSOLIDATED.sql"
  "${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/VERIFY-PROD-circle-friends-as-of-READ-ONLY.sql" \
    | tee /tmp/friends-asof-verify-idem.txt
  if ! grep -E "FRIENDS_AS_OF_VERIFY" /tmp/friends-asof-verify-idem.txt | grep -q "PASS"; then
    echo "IDEMPOTENT VERIFY FAIL"; cat /tmp/friends-asof-verify-idem.txt; exit 1
  fi
  echo "IDEMPOTENT RE-APPLY OK"

  echo
  echo "=== CLEANUP ==="
  "${PSQL[@]}" -c "DROP DATABASE IF EXISTS ${DB};"
  echo "ALL PASS: consolidated iso"
} 2>&1 | tee "$EVIDENCE"

echo "Evidence written to $EVIDENCE"
