-- UTime | AUDIT READ-ONLY — pós Francine definir senha (ETAPA 3 prep)
-- NÃO altera dados. NÃO unlink. NÃO disable Google.
-- Rodar DEPOIS que Francine completar definir senha + login e-mail/senha.
-- NÃO desliga Google. NÃO imprime encrypted_password (só o booleano has_password).
-- Identity `email` sozinha NÃO prova senha. Senha existente NÃO prova identity email.
-- GO de disable continua PENDING_OWNER, mesmo se google_only = 0.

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
