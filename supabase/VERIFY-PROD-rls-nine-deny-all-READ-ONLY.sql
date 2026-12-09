-- UTime | VERIFY READ-ONLY — 9 tabelas RLS enabled sem policy (deny-all)
-- NÃO altera dados / policies. Sem GRANT/REVOKE/DROP/ALTER/DELETE.
-- Evidência: relrowsecurity + zero pg_policies + privilégios cliente.
-- PASS por tabela = RLS on + 0 policies (deny-all efetivo p/ roles sem BYPASSRLS).
-- Grants: INFO se authenticated ainda tem algum privilege (RLS ainda bloqueia;
-- least-privilege preferiria REVOKE — documentar, não inventar policy).

with
targets as (
  select unnest(array[
    'account_exit_survey',
    'circle_closures',
    'circle_events',
    'circle_memberships',
    'circle_personal_habits',
    'circle_results',
    'circle_setup',
    'revenuecat_webhook_events',
    'utime_schema_migrations'
  ]) as relname
),
meta as (
  select
    t.relname,
    c.oid as relid,
    c.relrowsecurity as rls_on,
    c.relforcerowsecurity as force_rls,
    (
      select count(*)::int
      from pg_policies p
      where p.schemaname = 'public' and p.tablename = t.relname
    ) as n_policies,
    case
      when c.oid is null then false
      else coalesce(has_table_privilege('anon', c.oid, 'SELECT'), false)
    end as anon_select,
    case
      when c.oid is null then false
      else coalesce(has_table_privilege('authenticated', c.oid, 'SELECT'), false)
    end as auth_select,
    case
      when c.oid is null then false
      else coalesce(has_table_privilege('authenticated', c.oid, 'INSERT'), false)
    end as auth_insert,
    case
      when c.oid is null then false
      else coalesce(has_table_privilege('authenticated', c.oid, 'UPDATE'), false)
    end as auth_update,
    case
      when c.oid is null then false
      else coalesce(has_table_privilege('authenticated', c.oid, 'DELETE'), false)
    end as auth_delete
  from targets t
  left join pg_class c
    on c.relname = t.relname
   and c.relnamespace = 'public'::regnamespace
   and c.relkind = 'r'
)
select
  format('R_%s', relname) as row_id,
  format(
    'exists=%s rls_on=%s force=%s policies=%s anon_sel=%s auth_sel=%s auth_ins=%s auth_upd=%s auth_del=%s',
    relid is not null,
    coalesce(rls_on, false),
    coalesce(force_rls, false),
    coalesce(n_policies, -1),
    anon_select,
    auth_select,
    auth_insert,
    auth_update,
    auth_delete
  ) as detail,
  case
    when relid is null then 'FAIL'
    when rls_on is true and n_policies = 0 then 'PASS'
    when rls_on is true and n_policies > 0 then 'WARN'
    else 'FAIL'
  end as verdict,
  case
    when relid is null then 'tabela ausente'
    when anon_select or auth_select or auth_insert or auth_update or auth_delete
      then 'RLS deny-all OK; grants cliente residual — ACCEPTED se só DEFINER escreve (não criar policy)'
    else 'RLS deny-all + sem grants cliente — ideal'
  end as justification_note
from meta
order by relname;
