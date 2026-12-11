-- UTime | SYNC tip ↔ prod — M3 pacotes B/C/D (least privilege)
-- Estado PROD (owner 2026-12-10): B+C+D APPLIED + VERIFY PASS.
-- Este arquivo é a fonte de verdade ADDITIVA para grants; CF/Workers NÃO aplica SQL.
--
-- Já aplicado em prod via PREPARE B/C/D. Re-colar SOMENTE se VERIFY AFTER falhar
-- (ex.: re-APPLY legado de circle.sql / desafios.sql / friends CONSOLIDATED
-- reintroduziu GRANT EXECUTE a authenticated).
-- NÃO recria corpos além do necessário; NÃO DROP; NÃO mexe em dados/lifetime.
--
-- B: close_elapsed — REVOKE cliente (corpo hardenido = PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql
--    / circle.sql tip sincronizado). Cron + board/traj DEFINER preservados.
-- C: circle_are_friends_as_of ×2 — REVOKE cliente; callers DEFINER intactos.
-- D: settle_challenge_contracts — REVOKE cliente; state/sign/checkin + cron intactos.

-- B
revoke all on function public.circle_close_elapsed()
  from public, anon, authenticated;

-- C
revoke all on function public.circle_are_friends_as_of(uuid, uuid, timestamptz)
  from public, anon, authenticated;
revoke all on function public.circle_are_friends_as_of(uuid, uuid, date)
  from public, anon, authenticated;

-- D
revoke all on function public.settle_challenge_contracts(timestamptz)
  from public, anon, authenticated;

-- Pós-SYNC: VERIFY-POST B (C01–C06) + C (F01–F03) + D (T01–T03).
-- Não GRANT EXECUTE a authenticated nestas funções.
