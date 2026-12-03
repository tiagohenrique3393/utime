#!/usr/bin/env bash
# Isolated validation: post-bloco1 FAIL → PART A/B/C → VERIFY PASS
# Also: mid-part rollback, idempotent re-apply, friendship math.
# Does NOT touch production.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DB="friends_asof_parts_iso_$$"
EVIDENCE="${1:-/tmp/friends-asof-final-parts-iso-evidence.txt}"
PSQL=(sudo -u postgres psql -v ON_ERROR_STOP=1)
PART_A="$ROOT/supabase/APPLY-PROD-circle-friends-as-of-FINAL-PART-A.sql"
PART_B="$ROOT/supabase/APPLY-PROD-circle-friends-as-of-FINAL-PART-B.sql"
PART_C="$ROOT/supabase/APPLY-PROD-circle-friends-as-of-FINAL-PART-C.sql"
VERIFY="$ROOT/supabase/VERIFY-PROD-circle-friends-as-of-READ-ONLY.sql"

verify_flags() {
  local db="$1"
  "${PSQL[@]}" -d "$db" -Atc "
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
    rank_d as (select def from fn where proname = 'circle_rank_as_of' limit 1),
    board_d as (select def from fn where proname = 'circle_board' limit 1),
    traj_d as (select def from fn where proname = 'circle_trajectory' limit 1)
    select
      coalesce((select oid is not null from helper_ts)::text, 'NULL') || '|' ||
      coalesce((select oid is not null from helper_day)::text, 'NULL') || '|' ||
      coalesce((select def from rank_d) ilike '%circle_are_friends_as_of%', false)::text || '|' ||
      coalesce((select def from board_d) ilike '%circle_are_friends_as_of%', false)::text || '|' ||
      coalesce((select def from traj_d) ilike '%circle_are_friends_as_of%', false)::text;
  "
}

{
  echo "=== friends-as-of FINAL PARTS iso $(date -u +%Y-%m-%dT%H:%M:%SZ) ==="
  echo "DB=$DB"
  echo "ROOT=$ROOT"
  echo "PART_A=$(sha256sum "$PART_A") bytes=$(wc -c < "$PART_A") lines=$(wc -l < "$PART_A")"
  echo "PART_B=$(sha256sum "$PART_B") bytes=$(wc -c < "$PART_B") lines=$(wc -l < "$PART_B")"
  echo "PART_C=$(sha256sum "$PART_C") bytes=$(wc -c < "$PART_C") lines=$(wc -l < "$PART_C")"
  echo "VERIFY=$(sha256sum "$VERIFY")"
  echo "FIX_MONOLITH_BYTES=$(wc -c < "$ROOT/supabase/APPLY-PROD-circle-friends-as-of-FIX.sql") (exceeds mobile ~20-25KB)"

  for f in "$PART_A" "$PART_B" "$PART_C"; do
    sz=$(wc -c < "$f")
    if [[ "$sz" -ge 12288 ]]; then
      echo "SIZE FAIL: $f is $sz bytes (>=12KB)"; exit 1
    fi
  done
  echo "SIZE OK: all parts <12KB"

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
  echo "=== 3) VERIFY pré-PARTS (esperado FAIL + helpers NULL) ==="
  "${PSQL[@]}" -d "$DB" -f "$VERIFY" | tee /tmp/friends-asof-parts-verify-pre.txt
  PRE_FLAGS=$(verify_flags "$DB")
  echo "PRE_FLAGS helpers_ts|day|rank|board|traj = $PRE_FLAGS"
  if [[ "$PRE_FLAGS" != "NULL|NULL|false|false|false" ]]; then
    echo "PRE flags unexpected want NULL|NULL|false|false|false got $PRE_FLAGS"; exit 1
  fi
  if ! grep -E "FRIENDS_AS_OF_VERIFY" /tmp/friends-asof-parts-verify-pre.txt | grep -q "FAIL: rank_as_of sem helper"; then
    echo "PRE-VERIFY unexpected"; cat /tmp/friends-asof-parts-verify-pre.txt; exit 1
  fi
  echo "PRE-VERIFY OK: matches prod FAIL"

  echo
  echo "=== 3b) Mid-failure rollback on PART A (syntax bomb after helpers) ==="
  # Copy PART A but inject fail before commit → TX rolls back → still no helpers
  BAD=/tmp/friends-asof-part-a-bomb.sql
  # Strip final commit/select; inject exception inside open TX
  python3 - <<'PY'
from pathlib import Path
src = Path("/agent/repos/utime/supabase/APPLY-PROD-circle-friends-as-of-FINAL-PART-A.sql").read_text()
# Remove trailing commit + select success
if "commit;" not in src.lower():
    raise SystemExit("PART A missing commit")
# Replace final commit with bomb then rollback path via exception
idx = src.rfind("commit;")
head = src[:idx]
Path("/tmp/friends-asof-part-a-bomb.sql").write_text(
    head + "do $bomb$ begin raise exception 'SIMULATED MID-FAILURE PART A'; end; $bomb$;\ncommit;\n"
)
PY
  set +e
  "${PSQL[@]}" -d "$DB" -f "$BAD" > /tmp/friends-asof-part-a-bomb.out 2>&1
  bomb_rc=$?
  set -e
  echo "bomb psql rc=$bomb_rc (expect non-zero)"
  if [[ "$bomb_rc" -eq 0 ]]; then
    echo "BOMB unexpectedly succeeded"; cat /tmp/friends-asof-part-a-bomb.out; exit 1
  fi
  BOMB_FLAGS=$(verify_flags "$DB")
  echo "AFTER_BOMB_FLAGS = $BOMB_FLAGS"
  if [[ "$BOMB_FLAGS" != "NULL|NULL|false|false|false" ]]; then
    echo "ROLLBACK FAIL: mid-failure left partial state: $BOMB_FLAGS"; exit 1
  fi
  echo "MID-FAILURE ROLLBACK OK: PART A TX aborted, DB unchanged"

  echo
  echo "=== 4) PART A APPLY ==="
  "${PSQL[@]}" -d "$DB" -f "$PART_A"
  A_FLAGS=$(verify_flags "$DB")
  echo "AFTER_A helpers_ts|day|rank|board|traj = $A_FLAGS"
  if [[ "$A_FLAGS" != "true|true|false|false|false" ]]; then
    echo "PART A expected true|true|false|false|false got $A_FLAGS"; exit 1
  fi
  echo "PART A OK: helpers true; rank/board/traj still unwired (consistent)"

  echo
  echo "=== 5) PART B APPLY ==="
  "${PSQL[@]}" -d "$DB" -f "$PART_B"
  B_FLAGS=$(verify_flags "$DB")
  echo "AFTER_B helpers_ts|day|rank|board|traj = $B_FLAGS"
  if [[ "$B_FLAGS" != "true|true|true|false|false" ]]; then
    echo "PART B expected true|true|true|false|false got $B_FLAGS"; exit 1
  fi
  echo "PART B OK: rank_uses_as_of true"

  echo
  echo "=== 5b) Mid-failure rollback on PART C ==="
  python3 - <<'PY'
from pathlib import Path
src = Path("/agent/repos/utime/supabase/APPLY-PROD-circle-friends-as-of-FINAL-PART-C.sql").read_text()
idx = src.rfind("commit;")
head = src[:idx]
Path("/tmp/friends-asof-part-c-bomb.sql").write_text(
    head + "do $bomb$ begin raise exception 'SIMULATED MID-FAILURE PART C'; end; $bomb$;\ncommit;\n"
)
PY
  set +e
  "${PSQL[@]}" -d "$DB" -f /tmp/friends-asof-part-c-bomb.sql > /tmp/friends-asof-part-c-bomb.out 2>&1
  bomb_rc=$?
  set -e
  echo "partC bomb rc=$bomb_rc"
  C_BOMB_FLAGS=$(verify_flags "$DB")
  echo "AFTER_C_BOMB = $C_BOMB_FLAGS"
  if [[ "$C_BOMB_FLAGS" != "true|true|true|false|false" ]]; then
    echo "PART C rollback altered prior parts: $C_BOMB_FLAGS"; exit 1
  fi
  echo "MID-FAILURE PART C ROLLBACK OK: A+B preserved, board/traj still false"

  echo
  echo "=== 6) PART C APPLY ==="
  "${PSQL[@]}" -d "$DB" -f "$PART_C"
  C_FLAGS=$(verify_flags "$DB")
  echo "AFTER_C helpers_ts|day|rank|board|traj = $C_FLAGS"
  if [[ "$C_FLAGS" != "true|true|true|true|true" ]]; then
    echo "PART C expected all true got $C_FLAGS"; exit 1
  fi

  echo
  echo "=== 7) Helper identity args dump ==="
  "${PSQL[@]}" -d "$DB" -c "
    select p.proname, pg_get_function_identity_arguments(p.oid) as identity_args,
      pg_get_function_identity_arguments(p.oid) = 'viewer uuid, peer uuid, as_of timestamp with time zone' as match_ts,
      pg_get_function_identity_arguments(p.oid) = 'viewer uuid, peer uuid, as_of_day date' as match_day
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname='public' and p.proname='circle_are_friends_as_of'
    order by 2;
  "

  echo
  echo "=== 8) VERIFY pós-PARTS (esperado PASS) ==="
  "${PSQL[@]}" -d "$DB" -f "$VERIFY" | tee /tmp/friends-asof-parts-verify-post.txt
  if ! grep -E "FRIENDS_AS_OF_VERIFY" /tmp/friends-asof-parts-verify-post.txt | grep -q $'\tPASS\| PASS\|PASS$'; then
    # portable: look for verdict PASS in the verify row
    if ! grep -E "FRIENDS_AS_OF_VERIFY" /tmp/friends-asof-parts-verify-post.txt | grep -q "PASS"; then
      echo "POST-VERIFY missing PASS"; cat /tmp/friends-asof-parts-verify-post.txt; exit 1
    fi
  fi
  # ensure not a FAIL line mistaken — require PASS as last field-ish
  if grep -E "FRIENDS_AS_OF_VERIFY" /tmp/friends-asof-parts-verify-post.txt | grep -q "FAIL"; then
    echo "POST-VERIFY still FAIL"; exit 1
  fi
  echo "POST-VERIFY OK: PASS"

  echo
  echo "=== 9) Friendship remove/re-add math ==="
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
  echo "=== 10) Idempotent re-apply A+B+C ==="
  "${PSQL[@]}" -d "$DB" -f "$PART_A"
  "${PSQL[@]}" -d "$DB" -f "$PART_B"
  "${PSQL[@]}" -d "$DB" -f "$PART_C"
  "${PSQL[@]}" -d "$DB" -f "$VERIFY" | tee /tmp/friends-asof-parts-verify-idem.txt
  if ! grep -E "FRIENDS_AS_OF_VERIFY" /tmp/friends-asof-parts-verify-idem.txt | grep -q "PASS"; then
    echo "IDEMPOTENT VERIFY FAIL"; exit 1
  fi
  if grep -E "FRIENDS_AS_OF_VERIFY" /tmp/friends-asof-parts-verify-idem.txt | grep -q "FAIL"; then
    echo "IDEMPOTENT still FAIL"; exit 1
  fi
  echo "IDEMPOTENT RE-APPLY OK"

  echo
  echo "=== CLEANUP ==="
  "${PSQL[@]}" -c "DROP DATABASE IF EXISTS ${DB};"
  echo "ALL PASS: final parts iso"
} 2>&1 | tee "$EVIDENCE"

echo "Evidence written to $EVIDENCE"
