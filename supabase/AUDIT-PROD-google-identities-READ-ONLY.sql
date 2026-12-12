-- UTime | AUDIT READ-ONLY — identidades Google vs e-mail/senha
-- NÃO altera dados. NÃO unlink. NÃO delete. Sem DDL/DML de escrita.
-- Rodar no SQL Editor (service) antes de desligar o provider Google no Dashboard.
--
-- Classes:
--   google_only     = só identity google (sem email/password provider)
--   email_only      = só email
--   google_and_email = ambas
--   other           = outros providers / vazio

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
    'G00_summary'::text as row_id,
    format(
      'total=%s | google_only=%s | email_only=%s | google_and_email=%s | other=%s',
      (select count(*) from classified),
      (select count(*) from classified where class_hint = 'google_only'),
      (select count(*) from classified where class_hint = 'email_only'),
      (select count(*) from classified where class_hint = 'google_and_email'),
      (select count(*) from classified where class_hint = 'other')
    )::text as detail,
    case
      when (select count(*) from classified where class_hint = 'google_only') = 0 then 'PASS'
      else 'ACTION_REQUIRED'
    end::text as verdict
  union all
  select
    format('G_%s', c.user_id),
    format(
      'email=%s|class=%s|providers=%s|created=%s|last_signin=%s',
      coalesce(c.email, '(null)'),
      c.class_hint,
      array_to_string(c.providers, ','),
      c.created_at::date,
      coalesce(c.last_sign_in_at::date::text, 'never')
    ),
    case when c.class_hint = 'google_only' then 'ACTION_REQUIRED' else 'INFO' end
  from classified c
  where c.class_hint in ('google_only', 'google_and_email')
) q
order by row_id;
