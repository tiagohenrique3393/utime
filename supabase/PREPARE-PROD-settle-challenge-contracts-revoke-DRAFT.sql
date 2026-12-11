-- UTime | PREPARE D — settle_challenge_contracts least privilege
-- STATUS PROD 2026-12-10: APPLIED + VALIDATED (não re-aplicar salvo regressão VERIFY).
-- NÃO EXECUTAR automaticamente. Só com autorização explícita do owner.
--
-- Problema (evidência repo — desafios.sql):
--   GRANT EXECUTE a authenticated + SECURITY DEFINER.
--   Com auth.uid() ≠ null: só contratos do próprio usuário (baixo impacto cross-user).
--   Com auth.uid() null (cron/SQL Editor): settle global (intencional).
--   Cliente NÃO precisa de RPC direta: challenge_state/sign/checkin/contract já
--   chamam perform settle_challenge_contracts() dentro de DEFINER.
--   src/: nenhum rpc('settle_challenge_contracts').
--
-- Escopo de negócio preservado: 7/14/21/28 + legado 30 (settle não altera duração;
-- só conclui/rescinde ativos por obrigações/ends_on).
--
-- Mudança mínima:
--   REVOKE EXECUTE de public/anon/authenticated.
--   Corpo intacto; cron `settle-challenge-contracts` (pg_cron) segue como postgres.
-- Pré-APPLY: VERIFY-BEFORE-settle-challenge-contracts-revoke-READ-ONLY.sql
-- Rollback: ROLLBACK-PREPARE-settle-challenge-contracts-revoke-DRAFT.sql
-- Pós-APPLY: VERIFY-POST-APPLY-settle-challenge-contracts-revoke-READ-ONLY.sql
-- Ordem owner: B → C → D.

revoke all on function public.settle_challenge_contracts(timestamptz)
  from public, anon, authenticated;

-- Pós-APPLY: smoke desafios Premium (state/sign/checkin) ainda OK;
-- RPC direta authenticated deve falhar; cron horário permanece.
