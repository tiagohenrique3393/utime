-- UTime | AUDITORIA READ-ONLY — classificação heurística dos Auth sem profile
-- NÃO altera dados. NÃO cria profiles. NÃO exclui Auth. Sem DDL/DML de escrita.
-- Cole no SQL Editor se o detalhe R02 estiver cortado/ausente nas imagens.
-- Uma query → tabela row_id | detail | verdict.
--
-- Classes sugeridas (heurística — owner confirma antes de qualquer ação):
--   incompleto      = sem confirmação de e-mail OU nunca fez sign-in
--   teste_provavel  = e-mail com padrão teste/temp/exemplo
--   inconsistencia  = e-mail confirmado + já fez sign-in + ainda sem profile
--                     (trigger handle_new_user falhou / upsertProfile nunca rodou)
--
-- Consequências se owner decidir restaurar (NÃO executar aqui):
--   - só perfil mínimo plan=free para inconsistencia confirmada de usuário real
--   - NÃO criar profile para teste/incompleto sem decisão explícita
--   - NÃO apagar Auth sem backup + autorização
--   - NÃO inventar onboarding/consent

with
orphans as (
  select
    u.id as user_id,
    lower(btrim(u.email)) as email,
    u.created_at as auth_created_at,
    u.last_sign_in_at,
    u.email_confirmed_at is not null as email_confirmed,
    nullif(btrim(u.raw_user_meta_data->>'terms_version'), '') as meta_terms_version,
    nullif(btrim(u.raw_user_meta_data->>'full_name'), '') as meta_full_name,
    case
      when lower(btrim(u.email)) ~* '(test|teste|temp|example|exemplo|noreply|discard|lixo|fake)'
        then 'teste_provavel'
      when (u.email_confirmed_at is not null) and u.last_sign_in_at is not null
        then 'inconsistencia'
      else 'incompleto'
    end as class_hint
  from auth.users u
  where not exists (
    select 1 from public.profiles p where p.user_id = u.id
  )
)
select * from (
  select
    'O00_summary'::text as row_id,
    format(
      'orphan_total=%s | incompleto=%s | teste_provavel=%s | inconsistencia=%s | (sem INSERT/DELETE nesta query)',
      (select count(*) from orphans),
      (select count(*) from orphans where class_hint = 'incompleto'),
      (select count(*) from orphans where class_hint = 'teste_provavel'),
      (select count(*) from orphans where class_hint = 'inconsistencia')
    )::text as detail,
    case
      when (select count(*) from orphans) = 0 then 'PASS'
      else 'INFO'
    end::text as verdict
  union all
  select
    format('O_%s', o.user_id)::text,
    format(
      'email=%s|created=%s|confirmed=%s|last_signin=%s|meta_terms=%s|name=%s|class=%s',
      coalesce(o.email, '(null)'),
      o.auth_created_at::date,
      o.email_confirmed,
      coalesce(o.last_sign_in_at::date::text, 'never'),
      coalesce(o.meta_terms_version, 'null'),
      coalesce(o.meta_full_name, 'null'),
      o.class_hint
    ),
    'INFO'
  from orphans o
) q
order by row_id;
