-- UTIME: dois erros do SQL do repositório existem em produção? SOMENTE LEITURA.
-- Uma única consulta. Não mostra dados pessoais nem altera nada.
-- CORRIGIR: execute o arquivo indicado na coluna "arquivo".
-- OK: não faça nada.

with signing as (
  select pg_get_functiondef(to_regprocedure('public.challenge_sign(uuid,integer,jsonb,text,text,jsonb,boolean)')) as body
),
guard as (
  select
    trigger_fn.prosecdef,
    exists (
      select 1
      from pg_proc helper
      where helper.pronamespace = 'public'::regnamespace
        and helper.proname in ('utime_user_has_lifetime', 'utime_user_has_lifetime_email')
        and trigger_fn.prosrc ~ ('public\.' || helper.proname || '\(')
        and not has_function_privilege('authenticated', helper.oid, 'execute')
    ) as calls_closed_function
  from pg_proc trigger_fn
  where trigger_fn.oid = to_regprocedure('public.protect_profile_plan()')
)
select
  'Assinar contrato em Desafios' as item,
  case
    when body is null then 'FUNÇÃO AUSENTE'
    when body ~ 'sign_fn\.(client_key|duration_days|commitments|signature_mode|signature_text|signature_strokes|accepted)' then 'CORRIGIR'
    else 'OK'
  end as resultado,
  'APPLY-PROD-challenge-sign-parametros-EDITOR.sql' as arquivo
from signing
union all
select
  'Salvar nome, modalidade e foto do perfil',
  coalesce((select case when not prosecdef and calls_closed_function then 'CORRIGIR' else 'OK' end from guard), 'FUNÇÃO AUSENTE'),
  'APPLY-PROD-protect-profile-plan-definer-EDITOR.sql'
order by 1;
