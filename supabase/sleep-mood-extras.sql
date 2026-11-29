-- Extras opcionais dos check-ins inteligentes (não alteram score principal).
-- jsonb com fallback no cliente se a coluna ainda não existir.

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

-- RLS e grants já existentes em sleep_checkins / mood_checkins permanecem.
-- Validação:
--   select column_name from information_schema.columns
--   where table_schema = 'public' and table_name in ('sleep_checkins','mood_checkins')
--     and column_name = 'extras';
