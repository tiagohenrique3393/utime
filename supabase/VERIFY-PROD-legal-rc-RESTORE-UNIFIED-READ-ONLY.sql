-- UTime | VERIFY UNIFICADO READ-ONLY — pós RESTORE Bloco A + Bloco B
-- Uma única query → uma única tabela: check_id | detail | verdict
-- NÃO altera dados. NÃO conecta webhook. Cole no SQL Editor após A→B.
--
-- Esperado: todos os checks estruturais = PASS; INFO/WARN não bloqueiam
-- estrutura, mas owner deve colar o resultado completo para fechamento.

with
legal_cols as (
  select c.column_name, c.data_type, c.is_nullable
  from information_schema.columns c
  where c.table_schema = 'public'
    and c.table_name = 'profiles'
    and c.column_name in (
      'terms_version',
      'privacy_version',
      'terms_accepted_at',
      'privacy_acknowledged_at'
    )
),
legal_col_count as (
  select count(*)::int as n from legal_cols
),
legal_types_ok as (
  select
    count(*) filter (
      where column_name in ('terms_version', 'privacy_version')
        and data_type = 'text'
        and is_nullable = 'YES'
    )::int as text_ok,
    count(*) filter (
      where column_name in ('terms_accepted_at', 'privacy_acknowledged_at')
        and data_type = 'timestamp with time zone'
        and is_nullable = 'YES'
    )::int as ts_ok
  from legal_cols
),
legal_comments as (
  select a.attname as column_name, col_description(a.attrelid, a.attnum) as comment_text
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = 'profiles'
    and a.attname in (
      'terms_version',
      'privacy_version',
      'terms_accepted_at',
      'privacy_acknowledged_at'
    )
    and a.attnum > 0
    and not a.attisdropped
),
profiles_rls as (
  select c.relrowsecurity as rls_on
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'profiles'
),
rc_exists as (
  select to_regclass('public.revenuecat_webhook_events') is not null as ok
),
rc_cols as (
  select c.column_name, c.data_type, c.is_nullable
  from information_schema.columns c
  where c.table_schema = 'public'
    and c.table_name = 'revenuecat_webhook_events'
    and c.column_name in (
      'dedupe_key', 'event_id', 'app_user_id', 'environment',
      'event_type', 'product_id', 'payload', 'processed_at'
    )
),
rc_col_count as (
  select count(*)::int as n from rc_cols
),
rc_pk as (
  select
    coalesce(
      (
        select kcu.column_name
        from information_schema.table_constraints tc
        join information_schema.key_column_usage kcu
          on tc.constraint_name = kcu.constraint_name
         and tc.table_schema = kcu.table_schema
        where tc.table_schema = 'public'
          and tc.table_name = 'revenuecat_webhook_events'
          and tc.constraint_type = 'PRIMARY KEY'
        limit 1
      ),
      ''
    ) as pk_col
),
rc_env_check as (
  select coalesce(
    (
      select string_agg(cc.check_clause, ' | ')
      from information_schema.check_constraints cc
      join information_schema.constraint_column_usage ccu
        on cc.constraint_name = ccu.constraint_name
       and cc.constraint_schema = ccu.constraint_schema
      where ccu.table_schema = 'public'
        and ccu.table_name = 'revenuecat_webhook_events'
        and ccu.column_name = 'environment'
    ),
    ''
  ) as check_clause
),
rc_rls as (
  select coalesce(
    (
      select c.relrowsecurity
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname = 'revenuecat_webhook_events'
    ),
    false
  ) as rls_on
),
rc_bad_grants as (
  select count(*)::int as n
  from information_schema.role_table_grants g
  where g.table_schema = 'public'
    and g.table_name = 'revenuecat_webhook_events'
    and g.grantee in ('anon', 'authenticated', 'PUBLIC')
),
-- Contagens abaixo assumem Bloco A+B já aplicados (senão a query falha = estrutura ausente).
rc_row_count as (
  select count(*)::int as n from public.revenuecat_webhook_events
),
auth_meta as (
  select
    count(*) filter (
      where (u.raw_user_meta_data ? 'terms_version')
        and nullif(btrim(u.raw_user_meta_data->>'terms_version'), '') is not null
    )::int as with_terms,
    count(*)::int as total_users
  from auth.users u
),
profiles_mirror as (
  select count(*)::int as filled
  from public.profiles p
  where p.terms_version is not null
     or p.privacy_version is not null
     or p.terms_accepted_at is not null
     or p.privacy_acknowledged_at is not null
),
lifetime_fns as (
  select
    to_regprocedure('public.protect_profile_plan()') is not null as has_protect,
    to_regprocedure('public.utime_user_has_lifetime(uuid)') is not null as has_uuid,
    to_regprocedure('public.utime_user_has_lifetime_email(uuid)') is not null as has_email,
    to_regprocedure('public.utime_lifetime_emails()') is not null as has_emails
),
lifetime_plans as (
  select
    count(*)::int as lifetime_rows,
    count(*) filter (where p.plan = 'premium')::int as premium_rows
  from public.profiles p
  where exists (
    select 1
    from auth.users u
    where u.id = p.user_id
      and lower(btrim(u.email)) = any (
        array[
          'thsouza00793@gmail.com',
          'francinegodinhodossantos@gmail.com'
        ]::text[]
      )
  )
),
safety as (
  select
    (select count(*)::int from public.profiles) as profiles_n,
    exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = 'plan'
    ) as has_plan
)
select * from (
  -- —— Bloco A: legal ——
  select
    'A01_legal_columns_count'::text as check_id,
    format('present_count=%s (esperado 4)', (select n from legal_col_count))::text as detail,
    case when (select n from legal_col_count) = 4 then 'PASS' else 'FAIL' end::text as verdict
  union all
  select
    'A02_legal_column_types',
    format(
      'text_ok=%s/2 ts_ok=%s/2 nullable=YES',
      (select text_ok from legal_types_ok),
      (select ts_ok from legal_types_ok)
    ),
    case
      when (select text_ok from legal_types_ok) = 2
       and (select ts_ok from legal_types_ok) = 2
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'A03_legal_comments',
    format(
      'comments_present=%s/4',
      (select count(*) from legal_comments where comment_text is not null and length(btrim(comment_text)) > 0)
    ),
    case
      when (select count(*) from legal_comments where comment_text is not null and length(btrim(comment_text)) > 0) = 4
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'A04_profiles_rls',
    format('profiles.relrowsecurity=%s', coalesce((select rls_on::text from profiles_rls), 'missing')),
    case when coalesce((select rls_on from profiles_rls), false) then 'PASS' else 'FAIL' end
  union all
  select
    'A05_auth_metadata_survived',
    format(
      'auth.users com terms_version no metadata=%s / total_users=%s (fonte de verdade; não afetada pelo DROP COLUMN)',
      (select with_terms from auth_meta),
      (select total_users from auth_meta)
    ),
    'INFO'
  union all
  select
    'A06_profiles_mirror_filled',
    format(
      'profiles com espelho legal preenchido=%s (pós-DROP espera-se 0 até novos cadastros/espelhos; auth metadata pode ter sobrevivido — ver A05)',
      (select filled from profiles_mirror)
    ),
    'INFO'
  -- —— Bloco B: RevenueCat ——
  union all
  select
    'B01_rc_table_exists',
    format('to_regclass(public.revenuecat_webhook_events)=%s', (select ok::text from rc_exists)),
    case when (select ok from rc_exists) then 'PASS' else 'FAIL' end
  union all
  select
    'B02_rc_columns_count',
    format('present_count=%s (esperado 8)', (select n from rc_col_count)),
    case when (select n from rc_col_count) = 8 then 'PASS' else 'FAIL' end
  union all
  select
    'B03_rc_primary_key',
    format('pk_column=%s (esperado dedupe_key)', nullif((select pk_col from rc_pk), '')),
    case when (select pk_col from rc_pk) = 'dedupe_key' then 'PASS' else 'FAIL' end
  union all
  select
    'B04_rc_environment_check',
    left(coalesce(nullif((select check_clause from rc_env_check), ''), 'CHECK ausente'), 200),
    case
      when (select check_clause from rc_env_check) ilike '%sandbox%'
       and (select check_clause from rc_env_check) ilike '%production%'
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'B05_rc_rls',
    format('revenuecat_webhook_events.relrowsecurity=%s', (select rls_on::text from rc_rls)),
    case when (select rls_on from rc_rls) then 'PASS' else 'FAIL' end
  union all
  select
    'B06_rc_no_client_grants',
    format('grants_anon_authenticated_public=%s (esperado 0)', (select n from rc_bad_grants)),
    case when (select n from rc_bad_grants) = 0 then 'PASS' else 'FAIL' end
  union all
  select
    'B07_rc_row_count',
    format(
      'rows=%s (webhook nunca conectado ⇒ 0 esperado; perda nula se era vazia no ROLLBACK)',
      (select n from rc_row_count)
    ),
    case when (select n from rc_row_count) = 0 then 'PASS' else 'INFO' end
  -- —— Segurança / vitalícios / não-prejuízo ——
  union all
  select
    'S01_protect_profile_plan',
    format('protect_profile_plan present=%s', (select has_protect::text from lifetime_fns)),
    case when (select has_protect from lifetime_fns) then 'PASS' else 'FAIL' end
  union all
  select
    'S02_lifetime_helpers',
    format(
      'utime_lifetime_emails=%s utime_user_has_lifetime=%s utime_user_has_lifetime_email=%s',
      (select has_emails from lifetime_fns),
      (select has_uuid from lifetime_fns),
      (select has_email from lifetime_fns)
    ),
    case
      when (select has_emails and has_email from lifetime_fns) then 'PASS'
      else 'WARN'
    end
  union all
  select
    'S03_lifetime_tiago_francine',
    format(
      'lifetime_profile_rows=%s premium_among_them=%s (esperado 2/2 se ambas contas existem)',
      (select lifetime_rows from lifetime_plans),
      (select premium_rows from lifetime_plans)
    ),
    case
      when (select lifetime_rows from lifetime_plans) = 0 then 'WARN'
      when (select premium_rows from lifetime_plans) = (select lifetime_rows from lifetime_plans)
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'S04_profiles_plan_intact',
    format(
      'profiles_count=%s has_plan_column=%s (RESTORE não mexe em plan/hábitos/histórico)',
      (select profiles_n from safety),
      (select has_plan from safety)
    ),
    case when (select has_plan from safety) then 'PASS' else 'FAIL' end
  union all
  select
    'S05_webhook_not_activated',
    'RESTORE só estrutura; NÃO ativa webhook RC; NÃO processa eventos; NÃO altera layout/features'::text,
    'INFO'
) q
order by check_id;
