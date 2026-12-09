-- UTime | AUDITORIA READ-ONLY — users × profiles × aceites × vitalícios
-- Uma única query → uma única tabela de resultados.
-- NÃO altera dados. NÃO muda RLS/funções/triggers. NÃO ativa webhook.
-- Cole no SQL Editor de produção quando o owner precisar confirmar os INFO
-- (9 auth.users vs 6 profiles, metadata de aceite, planos).
--
-- Interpretação rápida:
--   R01–R03 = inventário / órfãos
--   R04–R06 = aceites (Auth = fonte; profiles = espelho)
--   R07–R09 = planos / vitalícios
--   R10     = estrutura legal + RC (pós-RESTORE)

with
auth_base as (
  select
    u.id as user_id,
    lower(btrim(u.email)) as email,
    u.created_at as auth_created_at,
    u.last_sign_in_at,
    u.email_confirmed_at is not null as email_confirmed,
    nullif(btrim(u.raw_user_meta_data->>'terms_version'), '') as meta_terms_version,
    nullif(btrim(u.raw_user_meta_data->>'privacy_version'), '') as meta_privacy_version,
    nullif(btrim(u.raw_user_meta_data->>'terms_accepted_at'), '') as meta_terms_accepted_at,
    nullif(btrim(u.raw_user_meta_data->>'privacy_acknowledged_at'), '') as meta_privacy_acknowledged_at,
    nullif(btrim(u.raw_user_meta_data->>'terms_record_kind'), '') as meta_terms_kind,
    nullif(btrim(u.raw_user_meta_data->>'privacy_record_kind'), '') as meta_privacy_kind
  from auth.users u
),
lifetime_emails as (
  select unnest(array[
    'thsouza00793@gmail.com',
    'francinegodinhodossantos@gmail.com'
  ]::text[]) as email
),
joined as (
  select
    a.user_id,
    a.email,
    a.auth_created_at,
    a.last_sign_in_at,
    a.email_confirmed,
    (p.user_id is not null) as has_profile,
    p.plan as profile_plan,
    nullif(btrim(p.first_name), '') as first_name,
    p.onboarding_completed,
    p.terms_version as profile_terms_version,
    p.privacy_version as profile_privacy_version,
    p.terms_accepted_at as profile_terms_accepted_at,
    p.privacy_acknowledged_at as profile_privacy_acknowledged_at,
    a.meta_terms_version,
    a.meta_privacy_version,
    a.meta_terms_accepted_at,
    a.meta_privacy_acknowledged_at,
    a.meta_terms_kind,
    a.meta_privacy_kind,
    (a.email in (select email from lifetime_emails)) as is_lifetime_email
  from auth_base a
  left join public.profiles p on p.user_id = a.user_id
),
legal_cols as (
  select count(*)::int as n
  from information_schema.columns c
  where c.table_schema = 'public'
    and c.table_name = 'profiles'
    and c.column_name in (
      'terms_version', 'privacy_version',
      'terms_accepted_at', 'privacy_acknowledged_at'
    )
),
rc_exists as (
  select to_regclass('public.revenuecat_webhook_events') is not null as ok
),
rc_rows as (
  select
    case
      when to_regclass('public.revenuecat_webhook_events') is null then null
      else (select count(*)::int from public.revenuecat_webhook_events)
    end as n
),
protect_fn as (
  select to_regprocedure('public.protect_profile_plan()') is not null as ok
)
select * from (
  -- —— Inventário ——
  select
    'R01_counts'::text as row_id,
    format(
      'auth_users=%s profiles=%s orphan_auth_no_profile=%s profiles_without_auth=%s',
      (select count(*) from auth_base),
      (select count(*) from public.profiles),
      (select count(*) from joined where not has_profile),
      (
        select count(*)
        from public.profiles p
        where not exists (select 1 from auth.users u where u.id = p.user_id)
      )
    )::text as detail,
    'INFO'::text as verdict
  union all
  select
    'R02_orphan_auth_users',
    coalesce(
      (
        select string_agg(
          format(
            '%s|created=%s|confirmed=%s|last_signin=%s|meta_terms=%s',
            coalesce(j.email, j.user_id::text),
            j.auth_created_at::date,
            j.email_confirmed,
            coalesce(j.last_sign_in_at::date::text, 'never'),
            coalesce(j.meta_terms_version, 'null')
          ),
          ' || '
          order by j.auth_created_at
        )
        from joined j
        where not j.has_profile
      ),
      '(nenhum)'
    ),
    case
      when (select count(*) from joined where not has_profile) = 0 then 'PASS'
      else 'INFO'
    end
  union all
  select
    'R03_profiles_overview',
    coalesce(
      (
        select string_agg(
          format(
            '%s|plan=%s|onboarding=%s|profile_terms=%s|meta_terms=%s|lifetime=%s',
            coalesce(j.email, j.user_id::text),
            coalesce(j.profile_plan, 'null'),
            coalesce(j.onboarding_completed::text, 'null'),
            coalesce(j.profile_terms_version, 'null'),
            coalesce(j.meta_terms_version, 'null'),
            j.is_lifetime_email
          ),
          ' || '
          order by j.email
        )
        from joined j
        where j.has_profile
      ),
      '(nenhum)'
    ),
    'INFO'
  -- —— Aceites ——
  union all
  select
    'R04_auth_metadata_consent',
    format(
      'users_with_meta_terms=%s / total_auth=%s | users_with_meta_privacy=%s',
      (select count(*) from joined where meta_terms_version is not null),
      (select count(*) from joined),
      (select count(*) from joined where meta_privacy_version is not null)
    ),
    'INFO'
  union all
  select
    'R05_profiles_mirror_consent',
    format(
      'profiles_with_any_legal_mirror=%s / profiles=%s (pós-DROP espera 0 até novos espelhos; NÃO inventar backfill)',
      (
        select count(*)
        from public.profiles p
        where p.terms_version is not null
           or p.privacy_version is not null
           or p.terms_accepted_at is not null
           or p.privacy_acknowledged_at is not null
      ),
      (select count(*) from public.profiles)
    ),
    'INFO'
  union all
  select
    'R06_meta_without_mirror',
    format(
      'auth_has_terms_but_profile_mirror_null=%s (recuperável via metadata→espelho só com autorização; zero fictício)',
      (
        select count(*)
        from joined j
        where j.has_profile
          and j.meta_terms_version is not null
          and j.profile_terms_version is null
      )
    ),
    'INFO'
  -- —— Planos / vitalícios ——
  union all
  select
    'R07_plan_distribution',
    format(
      'premium=%s free=%s null_or_other=%s',
      (select count(*) from public.profiles where plan = 'premium'),
      (select count(*) from public.profiles where plan = 'free'),
      (select count(*) from public.profiles where plan is distinct from 'premium' and plan is distinct from 'free')
    ),
    'INFO'
  union all
  select
    'R08_lifetime_tiago_francine',
    format(
      'lifetime_emails_in_auth=%s | with_profile=%s | premium=%s (esperado 2/2/2 se ambas ativas)',
      (select count(*) from joined where is_lifetime_email),
      (select count(*) from joined where is_lifetime_email and has_profile),
      (select count(*) from joined where is_lifetime_email and profile_plan = 'premium')
    ),
    case
      when (select count(*) from joined where is_lifetime_email) = 0 then 'WARN'
      when (select count(*) from joined where is_lifetime_email and profile_plan = 'premium')
         = (select count(*) from joined where is_lifetime_email)
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'R09_protect_profile_plan',
    format('protect_profile_plan present=%s', (select ok::text from protect_fn)),
    case when (select ok from protect_fn) then 'PASS' else 'FAIL' end
  -- —— Estrutura pós-RESTORE ——
  union all
  select
    'R10_structure_legal_rc',
    format(
      'legal_cols=%s/4 | rc_table=%s | rc_rows=%s | (webhook NÃO avaliado aqui)',
      (select n from legal_cols),
      (select ok::text from rc_exists),
      coalesce((select n::text from rc_rows), 'n/a')
    ),
    case
      when (select n from legal_cols) = 4
       and (select ok from rc_exists)
        then 'PASS'
      else 'FAIL'
    end
) q
order by row_id;
