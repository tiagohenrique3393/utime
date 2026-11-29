-- APPLY-PROD | extras jsonb para Humor/Sono (insights complementares)
-- Seguro para reexecução. Não altera score, RLS nem grants existentes.

alter table public.sleep_checkins add column if not exists extras jsonb;
alter table public.mood_checkins add column if not exists extras jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'sleep_checkins_extras_object'
  ) then
    alter table public.sleep_checkins
      add constraint sleep_checkins_extras_object
      check (extras is null or jsonb_typeof(extras) = 'object');
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'mood_checkins_extras_object'
  ) then
    alter table public.mood_checkins
      add constraint mood_checkins_extras_object
      check (extras is null or jsonb_typeof(extras) = 'object');
  end if;
end $$;

-- Validação:
select 'coluna sleep_checkins.extras' as check,
       case when exists (
         select 1 from information_schema.columns
         where table_schema = 'public' and table_name = 'sleep_checkins' and column_name = 'extras'
       ) then 'OK' else 'FALHA' end as status
union all
select 'coluna mood_checkins.extras',
       case when exists (
         select 1 from information_schema.columns
         where table_schema = 'public' and table_name = 'mood_checkins' and column_name = 'extras'
       ) then 'OK' else 'FALHA' end
union all
select 'RLS sleep_checkins',
       case when exists (
         select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public' and c.relname = 'sleep_checkins' and c.relrowsecurity
       ) then 'OK' else 'FALHA' end
union all
select 'RLS mood_checkins',
       case when exists (
         select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public' and c.relname = 'mood_checkins' and c.relrowsecurity
       ) then 'OK' else 'FALHA' end;
