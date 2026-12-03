-- =============================================================================
-- ROLLBACK · friends-as-of — NÃO executar em produção sem o owner
-- =============================================================================
-- Reverte mutators para hard-delete + remove helper. NÃO reescreve automaticamente
-- circle_board/rank/trajectory para o filtro vivo antigo (use o APPLY ranking
-- EDITOR anterior se precisar regressar as 3 RPCs).
--
-- Dados: arestas soft-revogadas (revoked_at not null) SÃO PRESERVAS — este
-- rollback não as apaga. Para voltar ao modelo PK (owner, friend) é preciso
-- consolidar (manter só ativa ou última) — bloco opcional comentado.
-- =============================================================================

begin;
set local lock_timeout = '8s';
set local statement_timeout = '60s';

-- 1) Remover helper
drop function if exists public.circle_are_friends_as_of(uuid, uuid, date);
drop function if exists public.circle_are_friends_as_of(uuid, uuid, timestamptz);

-- 2) Restaurar remove = hard delete (comportamento pré-as_of)
create or replace function public.circle_remove_friend(friend_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  other uuid := circle_remove_friend.friend_id;
begin
  if uid is null then
    raise exception 'auth required';
  end if;
  if other is null or other = uid then
    raise exception 'invalid friend';
  end if;
  delete from public.circle_friends friend
  where (friend.owner_id = uid and friend.friend_id = other)
     or (friend.owner_id = other and friend.friend_id = uid);
  delete from public.circle_friend_requests request
  where (request.from_id = uid and request.to_id = other)
     or (request.from_id = other and request.to_id = uid);
end;
$$;

revoke all on function public.circle_remove_friend(uuid) from public, anon;
grant execute on function public.circle_remove_friend(uuid) to authenticated;

-- 3) Reabilitar DELETE autenticado (modelo antigo) + policy
grant select, delete on table public.circle_friends to authenticated;
drop policy if exists circle_friends_delete_own on public.circle_friends;
create policy circle_friends_delete_own
on public.circle_friends
for delete
to authenticated
using (owner_id = auth.uid());

commit;

select 'ROLLBACK friends-as-of: helper removido; remove_friend hard-delete; grants DELETE restaurados' as status;
select 'ATENÇÃO: reaplicar APPLY-PROD-circle-ranking-habits-EDITOR.sql (ou habits) para RPCs com filtro vivo, se desejar estado pré-as_of completo' as next_step;

-- ---------------------------------------------------------------------------
-- OPCIONAL (comentado): colapsar multi-edge → PK (owner_id, friend_id)
-- CUIDADO: descarta intervalos históricos revogados.
-- As linhas abaixo citam edge_id/revoked_at de propósito e SÓ devem ser
-- descomentadas DEPOIS de confirmar as colunas no catálogo (pós-APPLY).
-- Nunca cole este bloco em DIAGNOSE / VERIFY pré-migração.
-- ---------------------------------------------------------------------------
-- begin;
-- delete from public.circle_friends a
-- using public.circle_friends b
-- where a.owner_id = b.owner_id and a.friend_id = b.friend_id
--   and a.edge_id <> b.edge_id
--   and (
--     (a.revoked_at is not null and b.revoked_at is null)
--     or (a.revoked_at is not null and b.revoked_at is not null and a.created_at < b.created_at)
--     or (a.revoked_at is null and b.revoked_at is null and a.created_at < b.created_at)
--   );
-- alter table public.circle_friends drop constraint if exists circle_friends_pkey;
-- alter table public.circle_friends drop column if exists edge_id;
-- alter table public.circle_friends drop column if exists revoked_at;
-- alter table public.circle_friends add primary key (owner_id, friend_id);
-- drop index if exists public.circle_friends_active_uq;
-- drop index if exists public.circle_friends_as_of_idx;
-- drop index if exists public.circle_friends_peer_as_of_idx;
-- drop index if exists public.circle_friends_owner_active_idx;
-- commit;
