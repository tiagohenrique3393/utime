-- UTime | PACOTE ÚNICO OWNER — 2026-12-14
-- Escopo: welcome_emails (VERIFY → APPLY → VERIFY) + AUDIT Google/Francine + lifetime RO
-- NÃO destrutivo. NÃO desliga Google. NÃO rotaciona secrets. NÃO altera Auth templates.
-- Projeto: svsxqpejzqejcvlshost
--
-- Ordem no SQL Editor (Dashboard → SQL):
--   1) Bloco A (VERIFY BEFORE welcome) — se W00=EXISTS e W01/W02=PASS, pular Bloco B
--   2) Bloco B (APPLY welcome) — só se W00=MISSING
--   3) Bloco C (VERIFY AFTER welcome)
--   4) Bloco D (AUDIT-POST Google / Francine has_password) — READ-ONLY
--   5) Bloco E (Lifetime Tiago/Francine) — READ-ONLY
-- Depois (fora do SQL): deploy Edge Function send-welcome-email (passos no relatório)

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOCO A — VERIFY BEFORE welcome_emails (READ-ONLY)
-- Esperado hoje (REST PGRST205): W00=MISSING / PENDING_APPLY
-- ═══════════════════════════════════════════════════════════════════════════
select * from (
  select
    'W00_table'::text as row_id,
    case when to_regclass('public.welcome_emails') is null then 'MISSING' else 'EXISTS' end::text as detail,
    case when to_regclass('public.welcome_emails') is null then 'PENDING_APPLY' else 'PASS' end::text as verdict
  union all
  select
    'W01_rls',
    coalesce(
      (
        select case when c.relrowsecurity then 'RLS_ON' else 'RLS_OFF' end
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relname = 'welcome_emails'
      ),
      'MISSING'
    ),
    case
      when to_regclass('public.welcome_emails') is null then 'PENDING_APPLY'
      when exists (
        select 1 from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relname = 'welcome_emails' and c.relrowsecurity
      ) then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'W02_client_policies',
    (select count(*)::text from pg_policies where schemaname = 'public' and tablename = 'welcome_emails'),
    case
      when to_regclass('public.welcome_emails') is null then 'PENDING_APPLY'
      when (select count(*) from pg_policies where schemaname = 'public' and tablename = 'welcome_emails') = 0 then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'W03_row_count',
    case
      when to_regclass('public.welcome_emails') is null then 'n/a'
      else (select count(*)::text from public.welcome_emails)
    end,
    'INFO'
  union all
  select
    'W04_phase_hint',
    case
      when to_regclass('public.welcome_emails') is null then 'BEFORE — rode BLOCO B (APPLY)'
      else 'AFTER — ledger já existe; pular BLOCO B'
    end,
    'INFO'
) q
order by row_id;

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOCO B — APPLY welcome_emails (não destrutivo; IF NOT EXISTS)
-- Rodar SÓ se Bloco A W00=MISSING. Idempotente.
-- ═══════════════════════════════════════════════════════════════════════════
/*
create table if not exists public.welcome_emails (
  user_id uuid primary key references auth.users (id) on delete cascade,
  sent_at timestamptz not null default now(),
  provider text not null default 'resend',
  message_id text null
);

comment on table public.welcome_emails is
  'Ledger de e-mail informativo de boas-vindas (não ativação). 1 linha por conta.';

alter table public.welcome_emails enable row level security;

revoke all on table public.welcome_emails from anon, authenticated;
grant select, insert, update, delete on table public.welcome_emails to service_role;

notify pgrst, 'reload schema';
*/

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOCO C — VERIFY AFTER (mesmo SELECT do Bloco A)
-- Esperado: W00=EXISTS PASS, W01=RLS_ON PASS, W02=0 PASS
-- Reexecute o SELECT do BLOCO A após o APPLY.
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOCO D — AUDIT-POST Google / Francine (READ-ONLY)
-- NÃO desliga Google. NÃO imprime hash. Identity email ≠ prova senha.
-- Disable Google só com SIM + Francine checklist PASS + google_only_without_password=0
-- ═══════════════════════════════════════════════════════════════════════════
with identities as (
  select
    i.user_id,
    array_agg(distinct i.provider order by i.provider) as providers
  from auth.identities i
  group by i.user_id
),
classified as (
  select
    u.id as user_id,
    lower(btrim(u.email)) as email,
    u.created_at,
    u.last_sign_in_at,
    coalesce(ident.providers, array[]::text[]) as providers,
    (u.encrypted_password is not null and length(btrim(u.encrypted_password)) > 0) as has_password,
    case
      when 'google' = any(coalesce(ident.providers, array[]::text[]))
        and not ('email' = any(coalesce(ident.providers, array[]::text[])))
        then 'google_only'
      when 'email' = any(coalesce(ident.providers, array[]::text[]))
        and not ('google' = any(coalesce(ident.providers, array[]::text[])))
        then 'email_only'
      when 'google' = any(coalesce(ident.providers, array[]::text[]))
        and 'email' = any(coalesce(ident.providers, array[]::text[]))
        then 'google_and_email'
      else 'other'
    end as class_hint
  from auth.users u
  left join identities ident on ident.user_id = u.id
)
select * from (
  select
    'P00_summary'::text as row_id,
    format(
      'total=%s | google_only=%s | google_only_without_password=%s | email_only=%s | google_and_email=%s | other=%s',
      (select count(*) from classified),
      (select count(*) from classified where class_hint = 'google_only'),
      (select count(*) from classified where class_hint = 'google_only' and not has_password),
      (select count(*) from classified where class_hint = 'email_only'),
      (select count(*) from classified where class_hint = 'google_and_email'),
      (select count(*) from classified where class_hint = 'other')
    )::text as detail,
    case
      when (select count(*) from classified where class_hint = 'google_only' and not has_password) > 0
        then 'ACTION_REQUIRED_GOOGLE_ONLY_WITHOUT_PASSWORD'
      else 'REVIEW_ONLY_DO_NOT_DISABLE_FROM_THIS_QUERY'
    end::text as verdict
  union all
  select
    format('P_%s', c.user_id),
    format(
      'email=%s|class=%s|has_password=%s|providers=%s|created=%s|last_signin=%s',
      coalesce(c.email, '(null)'),
      c.class_hint,
      case when c.has_password then 'true' else 'false' end,
      array_to_string(c.providers, ','),
      c.created_at::date,
      coalesce(c.last_sign_in_at::date::text, 'never')
    ),
    case
      when c.class_hint = 'google_only' and not c.has_password then 'ACTION_REQUIRED_NO_PASSWORD'
      when c.class_hint = 'google_only' and c.has_password then 'REVIEW_PASSWORD_HASH_EXISTS_IDENTITY_STILL_GOOGLE_ONLY'
      when c.class_hint = 'google_and_email' and not c.has_password then 'REVIEW_EMAIL_IDENTITY_WITHOUT_PASSWORD_HASH'
      else 'INFO'
    end
  from classified c
  where c.class_hint in ('google_only', 'google_and_email')
) q
order by row_id;

-- ═══════════════════════════════════════════════════════════════════════════
-- BLOCO E — Lifetime Tiago/Francine (READ-ONLY resumo)
-- Esperado: 2 e-mails lifetime com plan premium (claims prévios R08/R09)
-- Pacote completo: AUDIT-PROD-users-profiles-consent-lifetime-READ-ONLY.sql
-- ═══════════════════════════════════════════════════════════════════════════
select
  lower(btrim(u.email)) as email,
  p.plan,
  (u.encrypted_password is not null and length(btrim(u.encrypted_password)) > 0) as has_password,
  (
    select array_agg(distinct i.provider order by i.provider)
    from auth.identities i
    where i.user_id = u.id
  ) as providers
from auth.users u
left join public.profiles p on p.user_id = u.id
where lower(btrim(u.email)) in (
  'thsouza00793@gmail.com',
  'francinegodinhodossantos@gmail.com'
)
order by email;
