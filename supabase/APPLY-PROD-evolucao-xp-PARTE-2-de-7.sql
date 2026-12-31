-- UTime: APPLY do XP, PARTE 2 DE 7. NÃO execute sem autorização explícita do owner (SIM).
-- Gerado por scripts/evolucao-xp/split-apply.mjs a partir de APPLY-PROD-evolucao-xp.sql. Não edite.
-- Cole o arquivo inteiro numa consulta nova. Resultado esperado: PARTE 2 DE 7 OK.
-- Se aparecer erro, esta parte não mudou nada: pare e envie a mensagem. Pode repetir a mesma parte.
-- Interromper entre as partes é seguro: o aplicativo continua como está.

begin;
set local lock_timeout = '8s';
set local statement_timeout = '120s';

do $ordem$
declare
  ready boolean := false;
begin
  if to_regclass('public.utime_schema_migrations') is not null then
    select exists (select 1 from public.utime_schema_migrations where id = 'evolucao-xp-1-parte-1') into ready;
  end if;
  if not ready then
    raise exception 'PAROU, nada mudou: rode antes a parte 1 de 7.';
  end if;
end;
$ordem$;

-- -----------------------------------------------------------------------------
-- 1) Regras: fonte única do banco. src/lib/xp-rules.ts carrega a mesma versão e
--    src/lib/xp-rules-sql.test.mjs falha se as duas divergirem.
-- -----------------------------------------------------------------------------
create or replace function public.experience_rules()
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select
  -- XP_RULES_BEGIN
  '{
    "version": "xp-1",
    "qualifyingPercent": 70,
    "levels": [
      {"level": 1, "xp": 0},
      {"level": 2, "xp": 250},
      {"level": 3, "xp": 750},
      {"level": 4, "xp": 1500},
      {"level": 5, "xp": 3000},
      {"level": 6, "xp": 6000},
      {"level": 7, "xp": 12000},
      {"level": 8, "xp": 20000},
      {"level": 9, "xp": 35000},
      {"level": 10, "xp": 60000}
    ],
    "habits": [
      {"minPercent": 30, "xp": 5},
      {"minPercent": 50, "xp": 10},
      {"minPercent": 70, "xp": 20},
      {"minPercent": 80, "xp": 25},
      {"minPercent": 90, "xp": 30},
      {"minPercent": 100, "xp": 40}
    ],
    "balance": [
      {"minPercent": 70, "xp": 10},
      {"minPercent": 100, "xp": 20}
    ],
    "consistency": [
      {"days": 3, "xp": 15},
      {"days": 7, "xp": 50},
      {"days": 14, "xp": 100},
      {"days": 21, "xp": 150},
      {"days": 30, "xp": 250},
      {"days": 60, "xp": 500},
      {"days": 90, "xp": 1000},
      {"days": 180, "xp": 2000},
      {"days": 365, "xp": 5000}
    ],
    "contracts": [
      {"days": 7, "xp": 150},
      {"days": 14, "xp": 350},
      {"days": 21, "xp": 600},
      {"days": 28, "xp": 1000}
    ],
    "ranking": {
      "podium": [
        {"position": 1, "xp": 150},
        {"position": 2, "xp": 125},
        {"position": 3, "xp": 100}
      ],
      "top": [
        {"maxPercent": 10, "xp": 80},
        {"maxPercent": 25, "xp": 50},
        {"maxPercent": 50, "xp": 30}
      ],
      "participation": 20
    }
  }'
  -- XP_RULES_END
  ::jsonb;
$$;

create or replace function public.experience_level_for(p_xp bigint)
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce(max((item->>'level')::integer), 1)
  from jsonb_array_elements(public.experience_rules()->'levels') item
  where (item->>'xp')::bigint <= p_xp;
$$;

-- Comparação só com inteiros: 69,99% nunca vira 70%.
create or replace function public.experience_habits_xp(p_done integer, p_planned integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when coalesce(p_planned, 0) <= 0 or coalesce(p_done, 0) <= 0 then 0
    else coalesce((
      select max((item->>'xp')::integer)
      from jsonb_array_elements(public.experience_rules()->'habits') item
      where p_done::bigint * 100 >= p_planned::bigint * (item->>'minPercent')::bigint
    ), 0)
  end;
$$;

create or replace function public.experience_balance_xp(
  p_corpo_done integer, p_corpo_planned integer,
  p_mente_done integer, p_mente_planned integer,
  p_espirito_done integer, p_espirito_planned integer
)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when coalesce(p_corpo_planned, 0) <= 0
      or coalesce(p_mente_planned, 0) <= 0
      or coalesce(p_espirito_planned, 0) <= 0 then 0
    else coalesce((
      select max((item->>'xp')::integer)
      from jsonb_array_elements(public.experience_rules()->'balance') item
      where coalesce(p_corpo_done, 0)::bigint * 100 >= p_corpo_planned::bigint * (item->>'minPercent')::bigint
        and coalesce(p_mente_done, 0)::bigint * 100 >= p_mente_planned::bigint * (item->>'minPercent')::bigint
        and coalesce(p_espirito_done, 0)::bigint * 100 >= p_espirito_planned::bigint * (item->>'minPercent')::bigint
    ), 0)
  end;
$$;

create or replace function public.experience_contract_xp(p_days integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce((
    select (item->>'xp')::integer
    from jsonb_array_elements(public.experience_rules()->'contracts') item
    where (item->>'days')::integer = p_days
  ), 0);
$$;

-- p_valid = participantes com pontuação maior que zero, o mesmo corte do pódio oficial.
create or replace function public.experience_ranking_xp(p_position integer, p_valid integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when coalesce(p_position, 0) <= 0 or coalesce(p_valid, 0) <= 0 then 0
    else coalesce(
      (
        select (item->>'xp')::integer
        from jsonb_array_elements(public.experience_rules()->'ranking'->'podium') item
        where (item->>'position')::integer = p_position
      ),
      (
        select max((item->>'xp')::integer)
        from jsonb_array_elements(public.experience_rules()->'ranking'->'top') item
        where p_position::bigint * 100 <= p_valid::bigint * (item->>'maxPercent')::bigint
      ),
      (public.experience_rules()->'ranking'->>'participation')::integer
    )
  end;
$$;

do $fechar$
declare
  proc record;
begin
  for proc in
    select p.oid::regprocedure as signature, p.proname
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and (p.proname like 'experience\_%' or p.proname like 'evolution\_%')
      -- Numa reaplicação, o que o aplicativo já usa continua aberto.
      and not (p.proname like 'evolution\_%' and exists (select 1 from public.utime_schema_migrations where id = 'evolucao-xp-1'))
  loop
    execute format('revoke all on function %s from public, anon, authenticated', proc.signature);
  end loop;
end;
$fechar$;

insert into public.utime_schema_migrations (id) values ('evolucao-xp-1-parte-2') on conflict (id) do nothing;

commit;

select 'PARTE 2 DE 7 OK' as resultado;
