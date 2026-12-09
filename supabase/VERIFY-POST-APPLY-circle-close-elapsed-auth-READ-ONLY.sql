-- UTime | VERIFY POST-APPLY READ-ONLY — circle_close_elapsed auth hardening
-- Rodar SOMENTE após APPLY autorizado de PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql
-- NÃO altera dados / funções. Sem GRANT/REVOKE/DROP/ALTER/DELETE.
-- Esperado: authenticated SEM execute; def contém auth.uid + challenge_is_premium +
-- close_limit default; board ainda tem utime_require_premium + close_limit=2

with
close_priv as (
  select
    to_regprocedure('public.circle_close_elapsed()') is not null as present,
    case
      when to_regprocedure('public.circle_close_elapsed()') is null then false
      else has_function_privilege('authenticated', 'public.circle_close_elapsed()', 'EXECUTE')
    end as auth_exec,
    case
      when to_regprocedure('public.circle_close_elapsed()') is null then false
      else has_function_privilege('anon', 'public.circle_close_elapsed()', 'EXECUTE')
    end as anon_exec
),
close_def as (
  select
    case
      when to_regprocedure('public.circle_close_elapsed()') is null then null
      else pg_get_functiondef('public.circle_close_elapsed()'::regprocedure)
    end as def
),
board_def as (
  select
    case
      when to_regprocedure('public.circle_board(text,date,text)') is null then null
      else pg_get_functiondef('public.circle_board(text,date,text)'::regprocedure)
    end as def
)
select * from (
  select
    'C01_present'::text as row_id,
    format('present=%s', (select present from close_priv))::text as detail,
    case when (select present from close_priv) then 'PASS' else 'FAIL' end::text as verdict
  union all
  select
    'C02_no_client_execute',
    format('auth_exec=%s anon_exec=%s', (select auth_exec from close_priv), (select anon_exec from close_priv)),
    case
      when not (select auth_exec from close_priv) and not (select anon_exec from close_priv)
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'C03_auth_premium_gate_in_body',
    format(
      'has_auth_uid=%s has_premium=%s has_default_limit=%s',
      coalesce((select def from close_def) ilike '%auth.uid()%', false),
      coalesce((select def from close_def) ilike '%challenge_is_premium%', false),
      coalesce((select def from close_def) ilike '%limit_periods := 2%', false)
    ),
    case
      when coalesce((select def from close_def) ilike '%auth.uid()%', false)
       and coalesce((select def from close_def) ilike '%challenge_is_premium%', false)
       and coalesce((select def from close_def) ~* 'limit_periods\s*:=\s*2', false)
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'C04_board_still_gates_close',
    format(
      'board_require_premium=%s board_sets_close_limit=%s',
      coalesce((select def from board_def) ilike '%utime_require_premium%', false),
      coalesce((select def from board_def) ilike '%utime.close_limit%', false)
    ),
    case
      when (select def from board_def) is null then 'FAIL'
      when coalesce((select def from board_def) ilike '%utime_require_premium%', false)
       and coalesce((select def from board_def) ilike '%utime.close_limit%', false)
        then 'PASS'
      else 'WARN'
    end
) q
order by row_id;
