-- UTime | PREFLIGHT consolidado — DEPRECATED (anti-hang)
-- NÃO use este arquivo em produção. O consolidado A–J com count(*) em
-- circle_events hangueou no SQL Editor (sem resultado conclusivo).
--
-- Ordem correta:
--   1) APPLY-PROD-circle-ranking-habits-DIAGNOSE-LOCKS.sql
--   2) PREFLIGHT-01.sql … PREFLIGHT-10.sql (cada um SOZINHO)
--      BLOQUEANTES: 01 (C close_limit) e 02 (E helpers)
--   3) UNIFIED-SAFE → INDEXES → VERIFY
--
-- Este stub só confirma que você leu o aviso (catálogo, timeout curto).

begin;
set local statement_timeout = '5s';
set local lock_timeout = '3s';

select
  'PREFLIGHT_DEPRECATED' as check_id,
  'FAIL_USE_STEPPED' as verdict,
  'Use DIAGNOSE-LOCKS then PREFLIGHT-01..10 (not this consolidated file)' as message;

commit;
