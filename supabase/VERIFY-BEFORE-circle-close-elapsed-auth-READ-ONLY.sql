-- UTime | VERIFY BEFORE READ-ONLY — Pacote B (circle_close_elapsed)
-- Colar NO SQL Editor ANTES de autorizar APPLY de
--   PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql
-- NÃO altera dados / funções. Sem GRANT/REVOKE/DROP/ALTER/DELETE.
--
-- Estado esperado HOJE (prod pré-APPLY B):
--   * função presente; authenticated TEM EXECUTE → B02 = WARN (motivo do fix)
--   * corpo SEM gate auth.uid/premium (ainda) → B03 = WARN
--   * board / trajectory DEFINER setam utime.close_limit e chamam close → B04/B06 PASS
--   * rank_as_of DEFINER+premium NÃO chama close (helper) → B05 WARN aceitável
--   * cron (se visível) ainda referencia circle_close_elapsed → B07
-- Se B02 já PASS (auth_exec=false) e B03 PASS (gate no corpo) → NÃO re-APPLY B.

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
    end as anon_exec,
    case
      when to_regprocedure('public.circle_close_elapsed()') is null then false
      else has_function_privilege('public', 'public.circle_close_elapsed()', 'EXECUTE')
    end as public_exec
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
),
rank_def as (
  select
    case
      when to_regprocedure('public.circle_rank_as_of(text,date,date,text)') is null then null
      else pg_get_functiondef('public.circle_rank_as_of(text,date,date,text)'::regprocedure)
    end as def
),
traj_def as (
  select
    case
      when to_regprocedure('public.circle_trajectory(text,date,text)') is null then null
      else pg_get_functiondef('public.circle_trajectory(text,date,text)'::regprocedure)
    end as def
),
cron_meta as (
  -- Não SELECT em cron.job aqui: ausência/ACL quebra o VERIFY inteiro.
  -- Evidência de schedule fica no repo (circle.sql) + Dashboard Cron.
  select
    exists (select 1 from pg_namespace where nspname = 'cron') as has_schema,
    to_regclass('cron.job') is not null as has_job
)
select * from (
  select
    'B00_present'::text as row_id,
    format('present=%s', (select present from close_priv))::text as detail,
    case when (select present from close_priv) then 'PASS' else 'FAIL' end::text as verdict
  union all
  select
    'B01_anon_public_no_exec',
    format(
      'anon_exec=%s public_exec=%s',
      (select anon_exec from close_priv),
      (select public_exec from close_priv)
    ),
    case
      when not (select anon_exec from close_priv) and not (select public_exec from close_priv)
        then 'PASS'
      else 'WARN'
    end
  union all
  select
    'B02_auth_exec_pre_apply',
    format('auth_exec=%s', (select auth_exec from close_priv)),
    case
      when not (select auth_exec from close_priv) then 'PASS'
      else 'WARN'
    end
  union all
  select
    'B03_body_gate_pre_apply',
    format(
      'has_auth_uid=%s has_premium=%s has_default_limit=%s',
      coalesce((select def from close_def) ilike '%auth.uid()%', false),
      coalesce((select def from close_def) ilike '%challenge_is_premium%', false),
      coalesce((select def from close_def) ~* 'limit_periods\s*:=\s*2', false)
    ),
    case
      when coalesce((select def from close_def) ilike '%auth.uid()%', false)
       and coalesce((select def from close_def) ilike '%challenge_is_premium%', false)
       and coalesce((select def from close_def) ~* 'limit_periods\s*:=\s*2', false)
        then 'PASS'
      else 'WARN'
    end
  union all
  select
    'B04_board_deps',
    format(
      'board_calls_close=%s board_close_limit=%s board_premium=%s',
      coalesce((select def from board_def) ilike '%circle_close_elapsed%', false),
      coalesce((select def from board_def) ilike '%utime.close_limit%', false),
      coalesce((select def from board_def) ilike '%utime_require_premium%', false)
    ),
    case
      when (select def from board_def) is null then 'FAIL'
      when coalesce((select def from board_def) ilike '%circle_close_elapsed%', false)
       and coalesce((select def from board_def) ilike '%utime.close_limit%', false)
        then 'PASS'
      else 'WARN'
    end
  union all
  select
    'B05_rank_deps',
    format(
      'rank_calls_close=%s rank_close_limit=%s',
      coalesce((select def from rank_def) ilike '%circle_close_elapsed%', false),
      coalesce((select def from rank_def) ilike '%utime.close_limit%', false)
    ),
    case
      when (select def from rank_def) is null then 'INFO'
      when coalesce((select def from rank_def) ilike '%circle_close_elapsed%', false)
       and coalesce((select def from rank_def) ilike '%utime.close_limit%', false)
        then 'PASS'
      else 'WARN'
    end
  union all
  select
    'B06_trajectory_deps',
    format(
      'traj_calls_close=%s traj_close_limit=%s',
      coalesce((select def from traj_def) ilike '%circle_close_elapsed%', false),
      coalesce((select def from traj_def) ilike '%utime.close_limit%', false)
    ),
    case
      when (select def from traj_def) is null then 'INFO'
      when coalesce((select def from traj_def) ilike '%circle_close_elapsed%', false)
       and coalesce((select def from traj_def) ilike '%utime.close_limit%', false)
        then 'PASS'
      else 'WARN'
    end
  union all
  select
    'B07_cron_schema',
    format(
      'cron_schema=%s cron_job_rel=%s note=confirm_jobs_circle-close-brasilia_in_Dashboard',
      (select has_schema from cron_meta),
      (select has_job from cron_meta)
    ),
    case
      when (select has_schema from cron_meta) and (select has_job from cron_meta) then 'PASS'
      when (select has_schema from cron_meta) then 'INFO'
      else 'INFO'
    end
) q
order by row_id;
