-- =============================================================================
-- UTime | SIMULAÇÃO — backfill Auth metadata → profiles (espelho legal)
-- =============================================================================
-- STATUS: NÃO EXECUTAR sem autorização explícita do owner.
-- Esta sessão NÃO aplicou este script. Sem aceites fictícios.
--
-- Pré-requisitos:
--   1) Rodar AUDIT-PROD-users-profiles-consent-lifetime-READ-ONLY.sql (R04–R06)
--   2) Confirmar que Auth metadata tem terms_version real (não inventar)
--   3) Backup/lista de user_id afetados + rollback planejado
--   4) Autorização escrita do owner
--
-- Impacto se autorizado: UPDATE só nas 4 colunas legais, só onde mirror NULL
--   e metadata Auth já tem terms_version. Não toca plan / hábitos / desafios.
-- Rollback: UPDATE das mesmas linhas para NULL (guardar lista antes).
-- =============================================================================

-- —— FASE 0: READ-ONLY preview (seguro colar agora) ——
select
  u.id as user_id,
  lower(btrim(u.email)) as email,
  nullif(btrim(u.raw_user_meta_data->>'terms_version'), '') as meta_terms_version,
  nullif(btrim(u.raw_user_meta_data->>'privacy_version'), '') as meta_privacy_version,
  nullif(btrim(u.raw_user_meta_data->>'terms_accepted_at'), '') as meta_terms_accepted_at,
  nullif(btrim(u.raw_user_meta_data->>'privacy_acknowledged_at'), '') as meta_privacy_acknowledged_at,
  p.terms_version as profile_terms_version,
  p.privacy_version as profile_privacy_version
from auth.users u
join public.profiles p on p.user_id = u.id
where nullif(btrim(u.raw_user_meta_data->>'terms_version'), '') is not null
  and p.terms_version is null
order by email;

-- Contagem candidata
select count(*)::int as candidates_meta_to_mirror
from auth.users u
join public.profiles p on p.user_id = u.id
where nullif(btrim(u.raw_user_meta_data->>'terms_version'), '') is not null
  and p.terms_version is null;

-- —— FASE 1: APPLY (COMENTADO — descomentar SÓ com autorização) ——
-- begin;
-- update public.profiles p
-- set
--   terms_version = nullif(btrim(u.raw_user_meta_data->>'terms_version'), ''),
--   privacy_version = nullif(btrim(u.raw_user_meta_data->>'privacy_version'), ''),
--   terms_accepted_at = nullif(btrim(u.raw_user_meta_data->>'terms_accepted_at'), '')::timestamptz,
--   privacy_acknowledged_at = nullif(btrim(u.raw_user_meta_data->>'privacy_acknowledged_at'), '')::timestamptz
-- from auth.users u
-- where p.user_id = u.id
--   and nullif(btrim(u.raw_user_meta_data->>'terms_version'), '') is not null
--   and p.terms_version is null;
-- -- Verificar row count antes de commit; se errado → rollback;
-- commit;
