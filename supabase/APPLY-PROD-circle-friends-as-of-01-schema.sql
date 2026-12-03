-- =============================================================================
-- APPLY · circle friends-as-of (PR #36) — NÃO executar em produção sem o owner
-- =============================================================================
-- Pacote mobile-friendly: 3 arquivos (copie/cole UM bloco por vez, nesta ordem).
--   01 schema  → APPLY-PROD-circle-friends-as-of-01-schema.sql
--   02 helper  → APPLY-PROD-circle-friends-as-of-02-helper-rpc.sql
--   03 board   → APPLY-PROD-circle-friends-as-of-03-board-rpc.sql
-- Monolítico equivalente: APPLY-PROD-circle-friends-as-of.sql
--
-- Pré: DIAGNOSE-PROD-circle-friends-as-of-READ-ONLY.sql
-- Pós: VERIFY-PROD-circle-friends-as-of-READ-ONLY.sql
-- Rollback: ROLLBACK-PROD-circle-friends-as-of.sql
--
-- Anti-hang: lock_timeout + statement_timeout em cada bloco.
-- Idempotente: IF NOT EXISTS / CREATE OR REPLACE / DROP POLICY IF EXISTS.
-- Sem data loss: soft-delete; arestas hard-deleted pré-APPLY irrecuperáveis.
-- =============================================================================

-- >>> BLOCO 1 / 3 — Schema temporal (revoked_at + multi-edge + índices + RLS)
-- Arquivo: APPLY-PROD-circle-friends-as-of-01-schema.sql

-- ############################################################################
-- BLOCO 1 / 3 — Schema temporal
-- ############################################################################
begin;
set local lock_timeout = '8s';
set local statement_timeout = '60s';

do $pre$
begin
  if to_regclass('public.circle_friends') is null then
    raise exception 'FRIENDS_AS_OF BLOCKED: circle_friends ausente';
  end if;
  if to_regprocedure('public.circle_today()') is null then
    raise exception 'FRIENDS_AS_OF BLOCKED: circle_today ausente';
  end if;
end;
$pre$;

-- Soft-delete temporal (coluna antes de qualquer índice/função que a cite)
alter table public.circle_friends
  add column if not exists revoked_at timestamptz null;

-- Multi-edge: permite intervalos sucessivos (unfriend → re-friend)
-- sem perder o intervalo anterior.
alter table public.circle_friends
  add column if not exists edge_id uuid;

-- Backfill + NOT NULL só depois do ADD (catálogo já vê edge_id neste TX)
update public.circle_friends
set edge_id = gen_random_uuid()
where edge_id is null;

alter table public.circle_friends
  alter column edge_id set default gen_random_uuid();

alter table public.circle_friends
  alter column edge_id set not null;

do $pk$
begin
  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.circle_friends'::regclass
      and conname = 'circle_friends_pkey'
      and pg_get_constraintdef(oid) ilike '%owner_id%'
  ) then
    alter table public.circle_friends drop constraint circle_friends_pkey;
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.circle_friends'::regclass
      and conname = 'circle_friends_pkey'
  ) then
    alter table public.circle_friends add constraint circle_friends_pkey primary key (edge_id);
  end if;
end;
$pk$;

-- No máximo UMA aresta ativa por par direcionado
create unique index if not exists circle_friends_active_uq
  on public.circle_friends (owner_id, friend_id)
  where revoked_at is null;

create index if not exists circle_friends_as_of_idx
  on public.circle_friends (owner_id, friend_id, created_at);

create index if not exists circle_friends_peer_as_of_idx
  on public.circle_friends (friend_id, owner_id, created_at);

-- Live list: só arestas ativas
create index if not exists circle_friends_owner_active_idx
  on public.circle_friends (owner_id, friend_id)
  where revoked_at is null;

-- RLS: SELECT próprio (histórico incluso para o dono); sem DELETE/UPDATE direto
drop policy if exists circle_friends_delete_own on public.circle_friends;
drop policy if exists circle_friends_update_own on public.circle_friends;

revoke delete on table public.circle_friends from authenticated;
revoke update on table public.circle_friends from authenticated;
revoke insert on table public.circle_friends from authenticated;
grant select on table public.circle_friends to authenticated;

-- SELECT policy já cobre owner_id = auth.uid(); mantém.

commit;

select 'APPLY-PROD-circle-friends-as-of BLOCO 1/3 OK (se executado)' as status;
