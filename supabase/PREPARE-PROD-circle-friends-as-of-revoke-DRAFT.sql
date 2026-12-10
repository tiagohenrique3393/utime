-- UTime | PREPARE C — circle_are_friends_as_of least privilege
-- STATUS PROD 2026-12-10: APPLIED + VALIDATED (não re-aplicar salvo regressão VERIFY).
-- NÃO EXECUTAR automaticamente. Só com autorização explícita do owner.
--
-- Problema (evidência repo): ambos os overloads são SECURITY DEFINER, sem auth.uid()
-- e com GRANT EXECUTE a authenticated → RPC direta permite oráculo de amizade entre
-- UUIDs arbitrários de terceiros (S08 WARN no VERIFY complementar).
--
-- Callers legítimos (código):
--   * circle_board / circle_rank_as_of / circle_trajectory / circle_search (DEFINER)
--     → chamam o helper internamente; NÃO precisam de GRANT no papel authenticated
--   * src/: nenhum rpc('circle_are_friends_as_of') direto
--
-- Mudança mínima:
--   REVOKE EXECUTE de public/anon/authenticated nos dois overloads.
--   Corpo da função intacto (sem alteração de regra de negócio / ranking).
-- Pré-APPLY: VERIFY-BEFORE-circle-friends-as-of-revoke-READ-ONLY.sql
-- Rollback: ROLLBACK-PREPARE-circle-friends-as-of-revoke-DRAFT.sql
-- Pós-APPLY: VERIFY-POST-APPLY-circle-friends-as-of-revoke-READ-ONLY.sql
-- Ordem owner: B → C → D.

revoke all on function public.circle_are_friends_as_of(uuid, uuid, timestamptz)
  from public, anon, authenticated;

revoke all on function public.circle_are_friends_as_of(uuid, uuid, date)
  from public, anon, authenticated;

-- Pós-APPLY: S08 deve tender a INFO/PASS (auth_exec_overloads=0);
-- smoke board Premium escopo amigos + search ainda OK via DEFINER.
