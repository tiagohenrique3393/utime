-- UTime: APPLY — evolução pessoal (XP permanente, dez níveis, selos de contrato).
-- NÃO execute sem autorização explícita do owner (SIM).
--
-- Ordem: VERIFY-BEFORE → este APPLY → VERIFY-AFTER → ACTIVATE → CRON.
-- Reversão sem perda de dados: ROLLBACK-PROD-evolucao-xp.sql
-- Para colar num tablet, use os arquivos APPLY-PROD-evolucao-xp-PARTE-n, gerados deste.
--
-- Este arquivo só ACRESCENTA tabelas e funções. Não altera nem recria nenhuma
-- tabela, função, gatilho, política ou agendamento existente. Pode ser
-- executado de novo: nada é duplicado e nenhum registro é apagado.
-- Única mudança em algo que já existe: retira do cliente quatro permissões sem uso
-- em public.profiles (TRUNCATE, REFERENCES, TRIGGER, MAINTAIN). Ver a seção 5.
--
-- Depois deste APPLY o sistema continua DESLIGADO. Nenhum XP é creditado até a data
-- registrada em ACTIVATE chegar. Dias, sequências e semanas anteriores a ela nunca
-- geram XP. Contrato que termina na data ou depois dela vale por inteiro.
--
-- Regras de leitura, sem mudar as regras originais:
--   * dia fechado e fuso: America/Sao_Paulo, como em constancy-day-lock.sql;
--   * percentual do dia: concluídos / previstos sem o hábito oficial de
--     hidratação, como em src/lib/daily-score.ts;
--   * contrato: só vale status = 'concluded', gravado por
--     settle_challenge_contracts();
--   * ranking: só vale semana geral já gravada em circle_results/circle_closures.

begin;
-- Se o aplicativo estiver usando as tabelas de base, desiste em 8 s sem gravar nada, em vez de travar os acessos.
set local lock_timeout = '8s';
set local statement_timeout = '120s';

-- Mesma conferência do VERIFY-BEFORE. Qualquer objeto incompatível cancela o arquivo inteiro.
do $preflight$
declare
  problems text;
begin
-- CONFERENCIA_BEGIN (bloco idêntico em VERIFY-BEFORE e APPLY; drift.test.ts falha se divergirem)
with spec as (
  select '{
    "tables": [
      ["auth.users", "id uuid; created_at timestamp with time zone", "id"],
      ["public.habit_day_logs", "user_id uuid; user_habit_id uuid; occurred_on date; completed boolean", "occurred_on, user_habit_id, user_id"],
      ["public.user_habits", "id uuid; user_id uuid; pillar text; catalog_habit_id text", "id"],
      ["public.habit_routines", "user_id uuid; personalized boolean", "user_id"],
      ["public.profiles", "user_id uuid; plan text", "user_id"],
      ["public.challenge_contracts", "id uuid; user_id uuid; status text; duration_days integer; starts_on date; ends_on date; concluded_at timestamp with time zone", "id"],
      ["public.circle_results", "period_kind text; period_start date; user_id uuid; score numeric(12,1); rank_position integer", "period_kind, period_start, user_id"],
      ["public.circle_closures", "period_kind text; period_start date; closed_at timestamp with time zone", "period_kind, period_start"],
      ["public.circle_events", "user_id uuid; occurred_on date; relevance text; recorded_at timestamp with time zone", ""],
      ["public.circle_memberships", "user_id uuid; joined_at timestamp with time zone; left_at timestamp with time zone", ""]
    ],
    "functions": [
      ["auth.uid()", "uuid", "", ""],
      ["public.challenge_sao_paulo_date(timestamptz)", "date", "", ""],
      ["public.circle_today()", "date", "", "030ea3573ad7"],
      ["public.circle_period_start(text,date)", "date", "", ""],
      ["public.circle_day_points(integer,integer,integer)", "numeric", "", ""],
      ["public.challenge_is_premium(uuid)", "boolean", "definer", "f8c2fce1924b"],
      ["public.utime_require_premium()", "void", "definer", "b6b9a7acd6f0"],
      ["public.utime_ensure_lifetime_plan(uuid)", "text", "definer", "76b37bf2135b"],
      ["public.utime_user_is_lifetime(uuid)", "boolean", "definer", "44835c1ef45b"],
      ["public.utime_lifetime_user_ids()", "uuid[]", "definer", "405de73475ce"],
      ["public.utime_lifetime_emails()", "text[]", "", "dba08f224a01"],
      ["public.utime_user_has_lifetime(uuid)", "boolean", "definer", "0760d97867ee"],
      ["public.utime_user_has_lifetime_email(uuid)", "boolean", "definer", "47cd774a98a6"],
      ["public.utime_my_plan()", "text", "definer", "8ae6b0268bef"],
      ["public.protect_profile_plan()", "trigger", "definer", "af0b43881caa"],
      ["public.settle_challenge_contracts(timestamptz)", "void", "definer", "7d6bdff1a05c"],
      ["public.circle_close_elapsed()", "void", "definer", "e90bee4b1e69 82637171c630 6f7bcdd309e2"],
      ["public.utime_reject_closed_day()", "trigger", "", "88f81abe9dff"],
      ["public.delete_own_account(text,text,text)", "void", "definer", "2c02885ef750"]
    ],
    "behaviour": [
      ["dia de Brasília", "public.challenge_sao_paulo_date(timestamptz)", "public.challenge_sao_paulo_date(''2026-12-31 02:59:59+00''), public.challenge_sao_paulo_date(''2026-12-31 03:00:00+00'')", "(2026-12-30,2026-12-31)"],
      ["semana começa na segunda", "public.circle_period_start(text,date)", "public.circle_period_start(''semana'', ''2027-01-04''), public.circle_period_start(''semana'', ''2027-01-10''), public.circle_period_start(''semana'', ''2027-01-03'')", "(2027-01-04,2027-01-04,2026-12-28)"],
      ["pontos do ranking", "public.circle_day_points(integer,integer,integer)", "public.circle_day_points(1,0,0)::real, public.circle_day_points(3,5,5)::real, public.circle_day_points(9,9,9)::real", "(20,108.5,110)"]
    ]
  }'::jsonb as body
),
want_table as (
  select item->>0 as name, to_regclass(item->>0) as oid, item->>1 as cols, item->>2 as keys
  from spec, jsonb_array_elements(body->'tables') item
),
want_function as (
  select item->>0 as name, to_regprocedure(item->>0) as oid, item->>1 as returns, item->>2 as mode, item->>3 as bodies
  from spec, jsonb_array_elements(body->'functions') item
),
found_table as (
  select want.*,
    (select string_agg(piece, ', ') from unnest(string_to_array(want.cols, '; ')) piece
      where not exists (
        select 1 from pg_attribute a
        where a.attrelid = want.oid and a.attnum > 0 and not a.attisdropped
          and a.attname || ' ' || format_type(a.atttypid, a.atttypmod) = piece
      )) as missing,
    want.keys = '' or exists (
      select 1 from pg_index i
      where i.indrelid = want.oid and i.indisunique and i.indisvalid and i.indpred is null
        and (select string_agg(a.attname, ', ' order by a.attname) from pg_attribute a
             where a.attrelid = i.indrelid and a.attnum = any (i.indkey::int2[])) = want.keys
    ) as keyed,
    has_table_privilege('postgres', want.oid, 'select') and has_table_privilege('postgres', want.oid, 'references') as readable,
    (select c.relrowsecurity from pg_class c where c.oid = want.oid) as secured
  from want_table want
),
found_function as (
  select want.*, pg_get_function_result(p.oid) as result, p.prosecdef as definer,
    coalesce(p.proconfig, '{}') && array['search_path=""', 'search_path=pg_catalog', 'search_path=pg_catalog, pg_temp'] as pinned,
    has_function_privilege('postgres', p.oid, 'execute') as usable,
    -- Sem comentários, espaços e quebras de linha: só diferença de formatação não muda este código.
    left(md5(regexp_replace(regexp_replace(regexp_replace(p.prosrc, '/\*.*?\*/', '', 'g'), '--[^\n]*', '', 'g'), '\s', '', 'g')), 12) as body
  from want_function want
  left join pg_proc p on p.oid = want.oid
),
checked as (
  select 1 as part, 'tabela ' || name as item,
    case
      when oid is null then 'não existe'
      when missing is not null then 'coluna ausente ou de outro tipo: ' || missing
      when not keyed then 'falta a chave única (' || keys || ')'
      when not readable then 'o dono do pacote não consegue ler'
      when name like 'public.%' and not secured then 'RLS desligado'
    end as problem,
    left(md5(cols || keys), 12) as print
  from found_table
  union all
  select 2, 'função ' || name,
    case
      when oid is null then 'não existe'
      when result <> returns then 'devolve ' || result || ', esperado ' || returns
      when mode = 'definer' and not definer then 'deveria ser SECURITY DEFINER'
      when mode = 'definer' and not pinned then 'search_path sem valor fixo'
      when not usable then 'o dono do pacote não consegue executar'
      when bodies <> '' and not body = any (string_to_array(bodies, ' ')) then 'texto não reconhecido (código ' || body || '); precisa de análise'
    end,
    -- As funções de auth são do Supabase e mudam com a versão do projeto.
    case when name like 'public.%' then body end
  from found_function
  union all
  select 3, 'regra ' || (item->>0),
    case
      when to_regprocedure(item->>1) is null then 'função ausente'
      when shown.answer is distinct from item->>3 then 'resultado ' || coalesce(shown.answer, 'vazio') || ', esperado ' || (item->>3)
    end,
    left(md5(shown.answer), 12)
  from spec, jsonb_array_elements(body->'behaviour') item
  cross join lateral (
    select case when to_regprocedure(item->>1) is not null then
      (xpath('//v/text()', query_to_xml('select row(' || (item->>2) || ')::text as v', false, true, '')))[1]::text
    end as answer
  ) shown
  union all
  select 4, 'gatilho dia fechado em habit_day_logs',
    case when not exists (
      select 1 from pg_trigger t
      where t.tgrelid = to_regclass('public.habit_day_logs') and t.tgfoid = to_regprocedure('public.utime_reject_closed_day()')
        and not t.tgisinternal and t.tgenabled in ('O', 'A') and (t.tgtype & 31) = 31 and t.tgqual is null and t.tgattr::text = ''
    ) then 'ausente, desligado ou incompleto' end,
    ''
  union all
  select 4, 'gatilho que protege o plano em profiles',
    case when not exists (
      select 1 from pg_trigger t
      where t.tgrelid = to_regclass('public.profiles') and t.tgfoid = to_regprocedure('public.protect_profile_plan()')
        and not t.tgisinternal and t.tgenabled in ('O', 'A') and (t.tgtype & 23) = 23 and t.tgqual is null
        and (t.tgattr::text = '' or (select a.attnum from pg_attribute a where a.attrelid = t.tgrelid and a.attname = 'plan') = any (t.tgattr::int2[]))
    ) then 'ausente, desligado ou incompleto' end,
    ''
  union all
  select 5, 'contratos de 7, 14, 21 e 28 dias',
    case when not exists (
      select 1 from pg_constraint k
      where k.conrelid = to_regclass('public.challenge_contracts') and k.contype = 'c'
        and pg_get_constraintdef(k.oid) ~ 'duration_days.*\m7\M.*\m14\M.*\m21\M.*\m28\M'
    ) then 'a tabela não aceita os quatro prazos' end,
    ''
  union all
  select 6, 'situações do contrato',
    case when not exists (
      select 1 from pg_constraint k
      where k.conrelid = to_regclass('public.challenge_contracts') and k.contype = 'c'
        and pg_get_constraintdef(k.oid) ~ 'status.*active.*concluded.*rescinded'
    ) then 'faltam active, concluded ou rescinded' end,
    ''
  union all
  select 7, 'nomes do XP livres',
    case when (to_regclass('public.user_experience') is not null or to_regclass('public.experience_events') is not null)
      and to_regprocedure('public.experience_rules()') is null then 'já existe outra coisa com os nomes do XP' end,
    ''
)
-- CONFERENCIA_END
select string_agg(item || ': ' || problem, '; ' order by part, item) into problems from checked where problem is not null;
  if problems is not null then
    raise exception 'EVOLUCAO XP BLOQUEADO, nada mudou. %', problems;
  end if;
end;
$preflight$;

create table if not exists public.utime_schema_migrations (
  id text primary key,
  applied_at timestamptz not null default now()
);
alter table public.utime_schema_migrations enable row level security;
revoke all on table public.utime_schema_migrations from public, anon, authenticated;

-- >>> CORTE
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

-- >>> CORTE
-- -----------------------------------------------------------------------------
-- 2) Tabelas. RLS ligado e nenhum acesso direto do cliente: leitura só pelas
--    funções evolution_*, que usam auth.uid(). Toda chave para auth.users é
--    ON DELETE CASCADE, para delete_own_account() continuar funcionando.
-- -----------------------------------------------------------------------------
create table if not exists public.experience_settings (
  singleton boolean primary key default true,
  activated_on date,
  paused boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint experience_settings_single check (singleton)
);
alter table public.experience_settings enable row level security;
insert into public.experience_settings (singleton) values (true) on conflict (singleton) do nothing;

create table if not exists public.user_experience (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance bigint not null default 0,
  level integer not null default 1,
  started_on date not null,
  last_closed_on date not null,
  last_ranking_week date,
  streak_days integer not null default 0,
  streak_started_on date,
  updated_at timestamptz not null default now(),
  constraint user_experience_balance check (balance >= 0),
  constraint user_experience_level check (level between 1 and 10),
  constraint user_experience_streak check (
    (streak_days = 0 and streak_started_on is null)
    or (streak_days > 0 and streak_started_on is not null)
  )
);
alter table public.user_experience enable row level security;

create table if not exists public.experience_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null,
  idempotency_key text not null,
  xp integer not null,
  balance_after bigint not null,
  reference_date date not null,
  period_start date,
  period_end date,
  occurred_at timestamptz not null,
  confirmed_at timestamptz not null,
  rule_version text not null,
  batch_id uuid not null,
  metadata jsonb not null default '{}'::jsonb,
  constraint experience_events_category check (
    category in ('daily_habits', 'daily_balance', 'consistency_bonus', 'contract_completed', 'weekly_ranking')
  ),
  constraint experience_events_xp check (xp > 0),
  constraint experience_events_once unique (user_id, idempotency_key)
);
alter table public.experience_events enable row level security;
create index if not exists experience_events_user_date_idx
  on public.experience_events (user_id, reference_date);
create index if not exists experience_events_user_id_idx
  on public.experience_events (user_id, id desc);

create table if not exists public.user_level_history (
  user_id uuid not null references auth.users (id) on delete cascade,
  level integer not null,
  reached_on date not null,
  confirmed_at timestamptz not null,
  balance bigint not null,
  event_id bigint references public.experience_events (id) on delete cascade,
  primary key (user_id, level),
  constraint user_level_history_level check (level between 1 and 10)
);
alter table public.user_level_history enable row level security;

create table if not exists public.user_contract_seals (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  contract_id uuid not null references public.challenge_contracts (id) on delete cascade,
  duration_days integer not null,
  starts_on date not null,
  ends_on date not null,
  concluded_at timestamptz not null,
  xp integer not null default 0,
  origin text not null,
  event_id bigint references public.experience_events (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_contract_seals_once unique (contract_id),
  constraint user_contract_seals_duration check (duration_days in (7, 14, 21, 28)),
  constraint user_contract_seals_origin check (
    (origin = 'earned' and xp > 0 and event_id is not null)
    or (origin = 'historical' and xp = 0 and event_id is null)
  )
);
alter table public.user_contract_seals enable row level security;
create index if not exists user_contract_seals_user_idx
  on public.user_contract_seals (user_id, duration_days, ends_on desc);

create table if not exists public.experience_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  planned integer not null,
  done integer not null,
  pillars jsonb not null,
  qualified boolean not null,
  closed_at timestamptz not null,
  primary key (user_id, day)
);
alter table public.experience_days enable row level security;

create table if not exists public.experience_presentations (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  ref bigint not null,
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  constraint experience_presentations_kind check (kind in ('seal', 'level')),
  constraint experience_presentations_once unique (user_id, kind, ref)
);
alter table public.experience_presentations enable row level security;
create index if not exists experience_presentations_pending_idx
  on public.experience_presentations (user_id) where seen_at is null;

-- Registro das execuções automáticas, sem identificar pessoas. Guarda 90 dias.
create table if not exists public.experience_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null,
  finished_at timestamptz not null,
  processed integer not null,
  failed integer not null,
  finished_all boolean not null,
  error text
);
alter table public.experience_runs enable row level security;

do $lockdown$
declare
  item text;
begin
  foreach item in array array[
    'experience_settings', 'user_experience', 'experience_events', 'user_level_history',
    'user_contract_seals', 'experience_days', 'experience_presentations', 'experience_runs'
  ] loop
    execute format('revoke all on table public.%I from public, anon, authenticated', item);
  end loop;
end;
$lockdown$;
revoke all on sequence public.experience_events_id_seq from public, anon, authenticated;
revoke all on sequence public.user_contract_seals_id_seq from public, anon, authenticated;
revoke all on sequence public.experience_presentations_id_seq from public, anon, authenticated;
revoke all on sequence public.experience_runs_id_seq from public, anon, authenticated;

-- Extrato, níveis, selos e dias fechados não são editáveis. A exclusão só passa
-- na exclusão de conta: com o GUC de delete_own_account ou quando a conta já
-- saiu de auth.users (exclusão pelo painel, em cascata).
create or replace function public.experience_guard_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and (
    coalesce(pg_catalog.current_setting('utime.allow_account_purge', true), '') = '1'
    or not exists (select 1 from auth.users account where account.id = old.user_id)
  ) then
    return old;
  end if;
  raise exception 'experience history is immutable';
end;
$$;

do $guards$
declare
  item text;
begin
  foreach item in array array['experience_events', 'user_level_history', 'user_contract_seals', 'experience_days'] loop
    execute format('drop trigger if exists %I on public.%I', item || '_guard', item);
    execute format(
      'create trigger %I before update or delete on public.%I for each row execute function public.experience_guard_history()',
      item || '_guard', item
    );
  end loop;
end;
$guards$;

-- >>> CORTE
-- -----------------------------------------------------------------------------
-- 3) Crédito. Funções internas, sem EXECUTE para o cliente.
-- -----------------------------------------------------------------------------
create or replace function public.experience_active_on(p_now timestamptz default now())
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select setting.activated_on
  from public.experience_settings setting
  where setting.paused is not true
    and setting.activated_on is not null
    and setting.activated_on <= public.challenge_sao_paulo_date(p_now);
$$;

-- Pré-condição: a linha de user_experience do usuário está travada por
-- experience_reconcile_user. A chave não contém a versão da regra.
create or replace function public.experience_grant(
  p_user uuid,
  p_category text,
  p_key text,
  p_xp integer,
  p_reference date,
  p_period_start date,
  p_period_end date,
  p_occurred timestamptz,
  p_now timestamptz,
  p_batch uuid,
  p_metadata jsonb
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_balance bigint;
  current_level integer;
  next_level integer;
  reached integer;
  event_id bigint;
  reached_date date;
begin
  if coalesce(p_xp, 0) <= 0 then
    return null;
  end if;
  select account.balance, account.level into current_balance, current_level
  from public.user_experience account
  where account.user_id = p_user
  for update;
  if not found then
    raise exception 'experience account missing';
  end if;

  insert into public.experience_events (
    user_id, category, idempotency_key, xp, balance_after, reference_date,
    period_start, period_end, occurred_at, confirmed_at, rule_version, batch_id, metadata
  ) values (
    p_user, p_category, p_key, p_xp, current_balance + p_xp, p_reference,
    p_period_start, p_period_end, p_occurred, p_now,
    public.experience_rules()->>'version', p_batch, coalesce(p_metadata, '{}'::jsonb)
  )
  on conflict (user_id, idempotency_key) do nothing
  returning id into event_id;
  if event_id is null then
    return null;
  end if;

  next_level := greatest(current_level, public.experience_level_for(current_balance + p_xp));
  update public.user_experience
  set balance = current_balance + p_xp,
      level = next_level,
      updated_at = p_now
  where user_id = p_user;

  if next_level > current_level then
    -- Um crédito que chega atrasado não pode pôr um nível antes do anterior.
    select greatest(p_reference, coalesce(max(history.reached_on), p_reference))
      into reached_date
    from public.user_level_history history
    where history.user_id = p_user;
    for reached in current_level + 1 .. next_level loop
      insert into public.user_level_history (user_id, level, reached_on, confirmed_at, balance, event_id)
      values (p_user, reached, reached_date, p_now, current_balance + p_xp, event_id)
      on conflict (user_id, level) do nothing;
      insert into public.experience_presentations (user_id, kind, ref, created_at)
      values (p_user, 'level', reached, p_now)
      on conflict (user_id, kind, ref) do nothing;
    end loop;
  end if;
  return event_id;
end;
$$;

create or replace function public.experience_credit_contracts(
  p_user uuid, p_active_on date, p_through date, p_now timestamptz, p_batch uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  contract record;
  gained integer;
  event_id bigint;
  seal_id bigint;
begin
  for contract in
    select item.id, item.duration_days, item.starts_on, item.ends_on, item.concluded_at
    from public.challenge_contracts item
    where item.user_id = p_user
      and item.status = 'concluded'
      and item.concluded_at is not null
      and item.ends_on >= p_active_on
      and item.ends_on <= p_through
      and item.duration_days in (7, 14, 21, 28)
      and not exists (
        select 1 from public.user_contract_seals seal where seal.contract_id = item.id
      )
    order by item.ends_on, item.concluded_at, item.id
  loop
    gained := public.experience_contract_xp(contract.duration_days);
    event_id := public.experience_grant(
      p_user, 'contract_completed', 'contract:' || contract.id::text, gained,
      contract.ends_on, contract.starts_on, contract.ends_on,
      contract.concluded_at, p_now, p_batch,
      jsonb_build_object('contractId', contract.id, 'days', contract.duration_days)
    );
    if event_id is not null then
      insert into public.user_contract_seals (
        user_id, contract_id, duration_days, starts_on, ends_on, concluded_at, xp, origin, event_id, created_at
      ) values (
        p_user, contract.id, contract.duration_days, contract.starts_on, contract.ends_on,
        contract.concluded_at, gained, 'earned', event_id, p_now
      )
      returning id into seal_id;
      insert into public.experience_presentations (user_id, kind, ref, created_at)
      values (p_user, 'seal', seal_id, p_now)
      on conflict (user_id, kind, ref) do nothing;
    end if;
  end loop;
end;
$$;

-- Lê somente o resultado oficial já fechado. A semana avança mesmo sem crédito:
-- quem assinar o Premium depois não recebe semanas antigas.
create or replace function public.experience_credit_weeks(
  p_user uuid, p_active_on date, p_through date, p_now timestamptz, p_batch uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  week record;
  standing record;
  valid integer;
  premium boolean;
begin
  for week in
    select closure.period_start, closure.closed_at
    from public.circle_closures closure
    where closure.period_kind = 'semana'
      and closure.period_start >= p_active_on
      and closure.period_start + 6 <= p_through
      and closure.period_start > coalesce(
        (select account.last_ranking_week from public.user_experience account where account.user_id = p_user),
        '-infinity'::date
      )
    order by closure.period_start
  loop
    if premium is null then
      premium := public.challenge_is_premium(p_user);
    end if;
    if premium then
      select result.rank_position, result.score into standing
      from public.circle_results result
      where result.period_kind = 'semana'
        and result.period_start = week.period_start
        and result.user_id = p_user
        and result.score > 0;
      if found then
        select count(*)::integer into valid
        from public.circle_results result
        where result.period_kind = 'semana'
          and result.period_start = week.period_start
          and result.score > 0;
        perform public.experience_grant(
          p_user, 'weekly_ranking', 'ranking:semana:' || week.period_start::text,
          public.experience_ranking_xp(standing.rank_position, valid),
          week.period_start + 6, week.period_start, week.period_start + 6,
          week.closed_at, p_now, p_batch,
          jsonb_build_object('position', standing.rank_position, 'participants', valid)
        );
      end if;
    end if;
    update public.user_experience
    set last_ranking_week = week.period_start
    where user_id = p_user;
  end loop;
end;
$$;

-- >>> CORTE
-- Fecha, em ordem de data, tudo o que está pendente para uma conta. Segura para
-- repetir e para duas execuções ao mesmo tempo: a linha da conta fica travada.
create or replace function public.experience_reconcile_user(p_user uuid, p_now timestamptz default now())
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  active_on date := public.experience_active_on(p_now);
  -- Um minuto de folga: uma marcação iniciada antes da meia-noite ainda termina.
  last_day date := public.challenge_sao_paulo_date(p_now - interval '1 minute') - 1;
  batch uuid := pg_catalog.gen_random_uuid();
  account public.user_experience%rowtype;
  created date;
  personalized boolean;
  entry record;
  gained integer;
  streak integer;
  streak_start date;
  is_qualified boolean;
  goal jsonb;
begin
  if active_on is null or p_user is null then
    return false;
  end if;

  select greatest(active_on, public.challenge_sao_paulo_date(person.created_at)) into created
  from auth.users person
  where person.id = p_user;
  if created is null then
    return false;
  end if;

  insert into public.user_experience (user_id, started_on, last_closed_on, updated_at)
  values (p_user, created, created - 1, p_now)
  on conflict (user_id) do nothing;

  select item.* into account
  from public.user_experience item
  where item.user_id = p_user
  for update;

  insert into public.user_level_history (user_id, level, reached_on, confirmed_at, balance)
  values (p_user, 1, account.started_on, p_now, 0)
  on conflict (user_id, level) do nothing;

  streak := account.streak_days;
  streak_start := account.streak_started_on;

  select coalesce(routine.personalized, false) into personalized
  from public.habit_routines routine
  where routine.user_id = p_user;
  personalized := coalesce(personalized, false);

  if account.last_closed_on < last_day then
    for entry in
      with logged as (
        select
          log.occurred_on as day,
          habit.pillar,
          habit.catalog_habit_id,
          log.completed
        from public.habit_day_logs log
        join public.user_habits habit on habit.id = log.user_habit_id
        where log.user_id = p_user
          and log.occurred_on > account.last_closed_on
          and log.occurred_on <= last_day
          and habit.catalog_habit_id is distinct from 'corpo-hidratacao'
      ),
      touched as (
        select distinct logged.day from logged
      ),
      -- Rotina padrão: os nove hábitos sugeridos que Meu Dia exibe são os
      -- previstos, mesmo os que ainda não têm linha em user_habits.
      standard as (
        select touched.day, suggestion.id, suggestion.pillar
        from touched
        cross join (values
          ('corpo-atividade', 'corpo'), ('corpo-refeicao', 'corpo'), ('corpo-higiene', 'corpo'),
          ('mente-estudo', 'mente'), ('mente-leitura', 'mente'), ('mente-prioridades', 'mente'),
          ('espirito-meditacao', 'espirito'), ('espirito-atencao', 'espirito'), ('espirito-gratidao', 'espirito')
        ) as suggestion(id, pillar)
        where not personalized
      ),
      eligible as (
        select logged.day, logged.pillar, logged.completed
        from logged
        where personalized
        union all
        select
          standard.day,
          standard.pillar,
          exists (
            select 1 from logged
            where logged.day = standard.day
              and logged.catalog_habit_id = standard.id
              and logged.completed
          )
        from standard
      ),
      totals as (
        select
          eligible.day,
          count(*)::integer as planned,
          (count(*) filter (where eligible.completed))::integer as done,
          (count(*) filter (where eligible.pillar = 'corpo'))::integer as corpo_planned,
          (count(*) filter (where eligible.pillar = 'corpo' and eligible.completed))::integer as corpo_done,
          (count(*) filter (where eligible.pillar = 'mente'))::integer as mente_planned,
          (count(*) filter (where eligible.pillar = 'mente' and eligible.completed))::integer as mente_done,
          (count(*) filter (where eligible.pillar = 'espirito'))::integer as espirito_planned,
          (count(*) filter (where eligible.pillar = 'espirito' and eligible.completed))::integer as espirito_done
        from eligible
        group by eligible.day
      )
      select
        calendar.day::date as day,
        coalesce(totals.planned, 0) as planned,
        coalesce(totals.done, 0) as done,
        coalesce(totals.corpo_planned, 0) as corpo_planned,
        coalesce(totals.corpo_done, 0) as corpo_done,
        coalesce(totals.mente_planned, 0) as mente_planned,
        coalesce(totals.mente_done, 0) as mente_done,
        coalesce(totals.espirito_planned, 0) as espirito_planned,
        coalesce(totals.espirito_done, 0) as espirito_done
      from pg_catalog.generate_series(
        (account.last_closed_on + 1)::timestamp, last_day::timestamp, interval '1 day'
      ) as calendar(day)
      left join totals on totals.day = calendar.day::date
      order by calendar.day
    loop
      is_qualified := entry.planned > 0
        and entry.done::bigint * 100
          >= entry.planned::bigint * (public.experience_rules()->>'qualifyingPercent')::bigint;

      if entry.planned > 0 then
        insert into public.experience_days (user_id, day, planned, done, pillars, qualified, closed_at)
        values (
          p_user, entry.day, entry.planned, entry.done,
          jsonb_build_object(
            'corpo', jsonb_build_array(entry.corpo_done, entry.corpo_planned),
            'mente', jsonb_build_array(entry.mente_done, entry.mente_planned),
            'espirito', jsonb_build_array(entry.espirito_done, entry.espirito_planned)
          ),
          is_qualified, p_now
        )
        on conflict (user_id, day) do nothing;

        perform public.experience_grant(
          p_user, 'daily_habits', 'habits:' || entry.day::text,
          public.experience_habits_xp(entry.done, entry.planned),
          entry.day, entry.day, entry.day,
          (entry.day + 1)::timestamp at time zone 'America/Sao_Paulo', p_now, batch,
          jsonb_build_object('done', entry.done, 'planned', entry.planned)
        );

        gained := public.experience_balance_xp(
          entry.corpo_done, entry.corpo_planned,
          entry.mente_done, entry.mente_planned,
          entry.espirito_done, entry.espirito_planned
        );
        perform public.experience_grant(
          p_user, 'daily_balance', 'balance:' || entry.day::text, gained,
          entry.day, entry.day, entry.day,
          (entry.day + 1)::timestamp at time zone 'America/Sao_Paulo', p_now, batch, '{}'::jsonb
        );
      end if;

      if is_qualified then
        if streak = 0 then
          streak_start := entry.day;
        end if;
        streak := streak + 1;
        for goal in
          select item from jsonb_array_elements(public.experience_rules()->'consistency') item
          where (item->>'days')::integer = streak
        loop
          perform public.experience_grant(
            p_user, 'consistency_bonus',
            'consistency:' || streak_start::text || ':' || streak::text,
            (goal->>'xp')::integer,
            entry.day, streak_start, entry.day,
            (entry.day + 1)::timestamp at time zone 'America/Sao_Paulo', p_now, batch,
            jsonb_build_object('days', streak)
          );
        end loop;
      else
        streak := 0;
        streak_start := null;
      end if;

      perform public.experience_credit_contracts(p_user, active_on, entry.day, p_now, batch);
      perform public.experience_credit_weeks(p_user, active_on, entry.day, p_now, batch);
    end loop;

    update public.user_experience
    set last_closed_on = last_day,
        streak_days = streak,
        streak_started_on = streak_start,
        updated_at = p_now
    where user_id = p_user;
  end if;

  -- Contrato ou semana que fechou depois do dia já processado.
  perform public.experience_credit_contracts(
    p_user, active_on, public.challenge_sao_paulo_date(p_now) - 1, p_now, batch
  );
  perform public.experience_credit_weeks(
    p_user, active_on, public.challenge_sao_paulo_date(p_now) - 1, p_now, batch
  );
  return true;
end;
$$;

-- Fechamento geral, para funcionar com o aplicativo fechado. Uma conta com erro
-- não impede as outras. As contas ficam travadas até o fim da execução: p_budget
-- limita essa espera, e o que sobrar fica para a execução seguinte.
create or replace function public.experience_close_batch(
  p_now timestamptz, p_limit integer, p_budget interval,
  out processed integer, out failed integer, out finished_all boolean, out error text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  active_on date := public.experience_active_on(p_now);
  last_day date := public.challenge_sao_paulo_date(p_now - interval '1 minute') - 1;
  started timestamptz := pg_catalog.clock_timestamp();
  target record;
begin
  processed := 0;
  failed := 0;
  finished_all := true;
  if active_on is null then
    return;
  end if;
  for target in
    select person.id
    from auth.users person
    left join public.user_experience account on account.user_id = person.id
    where account.user_id is null
      or account.last_closed_on < last_day
      or exists (
        select 1 from public.challenge_contracts item
        where item.user_id = person.id
          and item.status = 'concluded'
          and item.ends_on >= active_on
          and item.duration_days in (7, 14, 21, 28)
          and not exists (select 1 from public.user_contract_seals seal where seal.contract_id = item.id)
      )
      or exists (
        select 1 from public.circle_closures closure
        where closure.period_kind = 'semana'
          and closure.period_start >= active_on
          and closure.period_start > coalesce(account.last_ranking_week, '-infinity'::date)
      )
    order by account.last_closed_on nulls first, person.id
    limit p_limit
  loop
    if pg_catalog.clock_timestamp() - started > p_budget then
      finished_all := false;
      exit;
    end if;
    begin
      perform 1 from public.user_experience account
      where account.user_id = target.id
      for update nowait;
      if public.experience_reconcile_user(target.id, p_now) then
        processed := processed + 1;
      end if;
    exception
      when lock_not_available then
        finished_all := false;
      when others then
        failed := failed + 1;
        error := coalesce(error, sqlstate || ': ' || sqlerrm);
        raise warning 'experience_close_batch: conta não processada (%)', sqlerrm;
    end;
  end loop;
end;
$$;

create or replace function public.experience_close_all(p_now timestamptz default now(), p_limit integer default null)
returns integer
language sql
security definer
set search_path = ''
as $$
  select batch.processed from public.experience_close_batch(p_now, p_limit, null) batch;
$$;

-- Chamada pelo agendamento. Se a execução anterior ainda estiver aberta, sai sem esperar.
-- Os 5 segundos ficam abaixo do limite de 8 segundos do aplicativo para a mesma conta.
create or replace function public.experience_run(p_now timestamptz default now())
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  started timestamptz := pg_catalog.clock_timestamp();
  batch record;
begin
  if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended('utime:experience-run', 0)) then
    return 'ocupado';
  end if;
  if public.experience_active_on(p_now) is null then
    return 'inativo';
  end if;
  select * into batch from public.experience_close_batch(p_now, null, interval '5 seconds');
  insert into public.experience_runs (started_at, finished_at, processed, failed, finished_all, error)
  values (started, pg_catalog.clock_timestamp(), batch.processed, batch.failed, batch.finished_all, left(batch.error, 300));
  delete from public.experience_runs run where run.started_at < started - interval '90 days';
  return case when batch.failed > 0 then 'com erros' when batch.finished_all then 'completo' else 'continua na próxima' end;
end;
$$;

-- Liga o sistema uma única vez, de hoje em diante. Não aceita data passada, para
-- que o processamento de pendências nunca vire XP retroativo.
create or replace function public.experience_activate(p_on date)
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := public.challenge_sao_paulo_date(now());
  current_date_set date;
begin
  if p_on is null or p_on < today then
    raise exception 'A data de ativação precisa ser hoje (%) ou uma data futura.', today;
  end if;
  select setting.activated_on into current_date_set
  from public.experience_settings setting
  for update;
  if current_date_set is not null and current_date_set <= today then
    raise exception 'O sistema já está ativo desde %.', current_date_set;
  end if;
  update public.experience_settings
  set activated_on = p_on, updated_at = now();
  return p_on;
end;
$$;

-- >>> CORTE
-- -----------------------------------------------------------------------------
-- 4) Leituras do aplicativo. Todas usam auth.uid() e só devolvem a própria conta.
-- -----------------------------------------------------------------------------
create or replace function public.evolution_event_json(item public.experience_events)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', item.id,
    'category', item.category,
    'xp', item.xp,
    'balanceAfter', item.balance_after,
    'referenceDate', item.reference_date,
    'periodStart', item.period_start,
    'periodEnd', item.period_end,
    'confirmedAt', item.confirmed_at,
    'metadata', item.metadata
  );
$$;

create or replace function public.evolution_state()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  premium boolean;
  account public.user_experience%rowtype;
  first_event bigint;
  last_event bigint;
  pending_level jsonb;
  pending_seals jsonb := '[]'::jsonb;
  seal_counts jsonb;
begin
  if actor is null then
    raise exception 'auth required' using errcode = '28000';
  end if;
  if public.experience_active_on(now()) is null then
    return jsonb_build_object('active', false);
  end if;

  -- Aplica a regra original de encerramento só aos contratos desta conta.
  perform public.settle_challenge_contracts();
  perform public.experience_reconcile_user(actor, now());
  premium := public.challenge_is_premium(actor);

  select item.* into account from public.user_experience item where item.user_id = actor;
  if not found then
    return jsonb_build_object('active', false);
  end if;

  if exists (
    select 1 from public.experience_presentations shown
    where shown.user_id = actor and shown.kind = 'level' and shown.seen_at is null
  ) then
    -- Resumo de todos os créditos dos fechamentos que geraram níveis ainda não exibidos.
    select min(event.id), max(event.id) into first_event, last_event
    from public.experience_events event
    where event.user_id = actor
      and event.batch_id in (
        select source.batch_id
        from public.experience_presentations shown
        join public.user_level_history history
          on history.user_id = shown.user_id and history.level = shown.ref
        join public.experience_events source on source.id = history.event_id
        where shown.user_id = actor and shown.kind = 'level' and shown.seen_at is null
      );
    select jsonb_build_object(
      'level', (
        select max(shown.ref) from public.experience_presentations shown
        where shown.user_id = actor and shown.kind = 'level' and shown.seen_at is null
      ),
      'ids', (
        select jsonb_agg(shown.id) from public.experience_presentations shown
        where shown.user_id = actor and shown.kind = 'level' and shown.seen_at is null
      ),
      'previousBalance', (
        select event.balance_after - event.xp from public.experience_events event where event.id = first_event
      ),
      'newBalance', (
        select event.balance_after from public.experience_events event where event.id = last_event
      ),
      'credits', (
        select jsonb_agg(jsonb_build_object(
          'category', grouped.category, 'days', grouped.days, 'xp', grouped.xp, 'count', grouped.amount
        ) order by grouped.first_id)
        from (
          select
            event.category,
            case when event.category in ('contract_completed', 'consistency_bonus')
              then (event.metadata->>'days')::integer end as days,
            sum(event.xp) as xp,
            count(*) as amount,
            min(event.id) as first_id
          from public.experience_events event
          where event.user_id = actor and event.id between first_event and last_event
          group by 1, 2
        ) grouped
      )
    ) into pending_level;
  end if;

  if premium then
    select coalesce(jsonb_agg(jsonb_build_object(
      'presentationId', shown.id,
      'sealId', seal.id,
      'contractId', seal.contract_id,
      'days', seal.duration_days,
      'xp', seal.xp,
      'count', (
        select count(*) from public.user_contract_seals other
        where other.user_id = actor and other.duration_days = seal.duration_days and other.id <= seal.id
      )
    ) order by seal.id), '[]'::jsonb) into pending_seals
    from public.experience_presentations shown
    join public.user_contract_seals seal on seal.id = shown.ref and seal.user_id = shown.user_id
    where shown.user_id = actor and shown.kind = 'seal' and shown.seen_at is null;

    select coalesce(jsonb_object_agg(grouped.duration_days::text, grouped.amount), '{}'::jsonb) into seal_counts
    from (
      select seal.duration_days, count(*) as amount
      from public.user_contract_seals seal
      where seal.user_id = actor
      group by seal.duration_days
    ) grouped;
  end if;

  return jsonb_build_object(
    'active', true,
    'ruleVersion', public.experience_rules()->>'version',
    'today', public.challenge_sao_paulo_date(now()),
    'premium', premium,
    'balance', account.balance,
    'level', account.level,
    'startedOn', account.started_on,
    'lastClosedOn', account.last_closed_on,
    'streak', jsonb_build_object('days', account.streak_days, 'startedOn', account.streak_started_on),
    'levels', (
      select jsonb_agg(jsonb_build_object(
        'level', history.level,
        'reachedOn', history.reached_on,
        'balance', history.balance,
        'category', event.category,
        'xp', event.xp
      ) order by history.level)
      from public.user_level_history history
      left join public.experience_events event on event.id = history.event_id
      where history.user_id = actor
    ),
    'lastCredit', (
      select public.evolution_event_json(event)
      from public.experience_events event
      where event.user_id = actor
      order by event.id desc
      limit 1
    ),
    'sealCounts', seal_counts,
    'pending', jsonb_build_object('seals', pending_seals, 'level', pending_level)
  );
end;
$$;

-- >>> CORTE
-- Extrato detalhado: Premium.
create or replace function public.evolution_history(p_before bigint default null, p_limit integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then
    raise exception 'auth required' using errcode = '28000';
  end if;
  if not coalesce(public.challenge_is_premium(actor), false) then
    raise exception 'O extrato detalhado é uma função Premium.';
  end if;
  return coalesce((
    select jsonb_agg(public.evolution_event_json(event) order by event.id desc)
    from (
      select item.*
      from public.experience_events item
      where item.user_id = actor
        and (p_before is null or item.id < p_before)
      order by item.id desc
      limit least(greatest(coalesce(p_limit, 30), 1), 100)
    ) event
  ), '[]'::jsonb);
end;
$$;

-- Créditos confirmados num intervalo. No gratuito, períodos maiores que um dia
-- só devolvem o equilíbrio, porque 3 Pilares já é aberto a todos os planos.
create or replace function public.evolution_period(p_start date, p_end date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  everything boolean;
begin
  if actor is null then
    raise exception 'auth required' using errcode = '28000';
  end if;
  if p_start is null or p_end is null or p_end < p_start or p_end - p_start > 366 then
    raise exception 'invalid period';
  end if;
  everything := p_start = p_end or coalesce(public.challenge_is_premium(actor), false);
  return (
    select jsonb_build_object(
      'complete', everything,
      'total', case when everything then coalesce(sum(grouped.xp), 0) end,
      'categories', coalesce(jsonb_object_agg(grouped.category, grouped.xp) filter (where grouped.category is not null), '{}'::jsonb)
    )
    from (
      select event.category, sum(event.xp) as xp
      from public.experience_events event
      where event.user_id = actor
        and event.reference_date between p_start and p_end
        and (everything or event.category = 'daily_balance')
      group by event.category
    ) grouped
  );
end;
$$;

create or replace function public.evolution_seals()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then
    raise exception 'auth required' using errcode = '28000';
  end if;
  if not coalesce(public.challenge_is_premium(actor), false) then
    raise exception 'Desafios é uma função Premium.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', seal.id,
      'contractId', seal.contract_id,
      'days', seal.duration_days,
      'startsOn', seal.starts_on,
      'endsOn', seal.ends_on,
      'concludedAt', seal.concluded_at,
      'xp', seal.xp,
      'historical', seal.origin = 'historical'
    ) order by seal.ends_on desc, seal.id desc)
    from public.user_contract_seals seal
    where seal.user_id = actor
  ), '[]'::jsonb);
end;
$$;

-- Só marca a apresentação como vista. Não credita nada.
create or replace function public.evolution_mark_seen(p_ids bigint[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'auth required' using errcode = '28000';
  end if;
  if p_ids is null or cardinality(p_ids) = 0 then
    return;
  end if;
  if cardinality(p_ids) > 200 then
    raise exception 'invalid presentation query';
  end if;
  update public.experience_presentations
  set seen_at = now()
  where user_id = auth.uid()
    and id = any (p_ids)
    and seen_at is null;
end;
$$;

-- Nível público em lote: só o número do nível de quem participa do círculo.
-- Mesmo alcance e mesmo limite de circle_avatars.
create or replace function public.evolution_public_levels(ids uuid[])
returns table (user_id uuid, level integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then
    raise exception 'auth required' using errcode = '28000';
  end if;
  perform public.utime_require_premium();
  if ids is null or cardinality(ids) = 0 or public.experience_active_on(now()) is null then
    return;
  end if;
  if cardinality(ids) > 200 then
    raise exception 'invalid level query';
  end if;
  return query
  select person.id, coalesce(account.level, 1)
  from auth.users person
  left join public.user_experience account on account.user_id = person.id
  where person.id = any (ids)
    and (
      person.id = actor
      or exists (
        select 1 from public.circle_memberships membership
        where membership.user_id = person.id
          and membership.left_at is null
      )
    );
end;
$$;

-- Bônus da semana. Semana aberta: posição provisória, com o mesmo cálculo de
-- circle_close_elapsed(). Semana fechada: o crédito que existe no extrato.
create or replace function public.evolution_weekly_bonus(p_week date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  today date := public.circle_today();
  this_week date := public.circle_period_start('semana', public.circle_today());
  week date := coalesce(p_week, public.circle_period_start('semana', public.circle_today()));
  place integer;
  valid integer;
  credited integer;
begin
  if actor is null then
    raise exception 'auth required' using errcode = '28000';
  end if;
  if not coalesce(public.challenge_is_premium(actor), false) then
    raise exception 'O UTime Circle é uma função Premium.';
  end if;
  if public.experience_active_on(now()) is null then
    return jsonb_build_object('active', false);
  end if;
  if week <> public.circle_period_start('semana', week) or week > this_week then
    raise exception 'invalid period';
  end if;

  if week < this_week then
    select event.xp, (event.metadata->>'position')::integer, (event.metadata->>'participants')::integer
      into credited, place, valid
    from public.experience_events event
    where event.user_id = actor
      and event.idempotency_key = 'ranking:semana:' || week::text;
    return jsonb_build_object(
      'active', true, 'confirmed', credited is not null, 'open', false,
      'position', place, 'participants', valid, 'xp', credited
    );
  end if;

  with points as (
    select daily.user_id, sum(daily.day_points)::numeric(12, 1) as score
    from (
      select
        event.user_id,
        public.circle_day_points(
          (count(*) filter (where event.relevance = 'alta'))::integer,
          (count(*) filter (where event.relevance = 'media'))::integer,
          (count(*) filter (where event.relevance = 'baixa'))::integer
        ) as day_points
      from public.circle_events event
      where event.occurred_on >= week
        and event.occurred_on <= today
        and exists (
          select 1 from public.circle_memberships cycle
          where cycle.user_id = event.user_id
            and cycle.joined_at <= event.recorded_at
            and (cycle.left_at is null or event.recorded_at < cycle.left_at)
        )
      group by event.user_id, event.occurred_on
    ) daily
    where exists (
      select 1 from public.circle_memberships membership
      where membership.user_id = daily.user_id and membership.left_at is null
    )
    group by daily.user_id
  ),
  ranked as (
    select points.user_id, rank() over (order by points.score desc)::integer as place_number
    from points
    where points.score > 0
  )
  select
    (select ranked.place_number from ranked where ranked.user_id = actor),
    (select count(*)::integer from ranked)
  into place, valid;

  return jsonb_build_object(
    'active', true, 'confirmed', false, 'open', true,
    -- A semana em que o sistema foi ligado no meio não gera bônus.
    'eligible', week >= public.experience_active_on(now()),
    'position', place, 'participants', valid,
    'xp', case when place is not null then public.experience_ranking_xp(place, valid) end
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 5) Permissões mínimas
-- -----------------------------------------------------------------------------
do $grants$
declare
  proc record;
begin
  for proc in
    select p.oid::regprocedure as signature, p.proname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and (p.proname like 'experience\_%' or p.proname like 'evolution\_%')
  loop
    execute format('alter function %s owner to postgres', proc.signature);
    execute format('revoke all on function %s from public, anon, authenticated', proc.signature);
    if proc.proname in (
      'evolution_state', 'evolution_history', 'evolution_period', 'evolution_seals',
      'evolution_mark_seen', 'evolution_public_levels', 'evolution_weekly_bonus'
    ) then
      execute format('grant execute on function %s to authenticated', proc.signature);
    end if;
  end loop;
end;
$grants$;

-- O plano mora em public.profiles. TRUNCATE ignora RLS e gatilhos de linha, e o aplicativo não usa
-- nenhuma destas permissões. Ler, criar, editar e apagar a própria linha continuam como estão.
do $perfil$
begin
  revoke truncate, references, trigger on table public.profiles from public, anon, authenticated;
  if current_setting('server_version_num')::integer >= 170000 then
    execute 'revoke maintain on table public.profiles from public, anon, authenticated';
  end if;
end;
$perfil$;

-- Reaplicar depois de um ROLLBACK volta a permitir o processamento.
update public.experience_settings set paused = false, updated_at = now() where paused;

insert into public.utime_schema_migrations (id)
values ('evolucao-xp-1')
on conflict (id) do nothing;

notify pgrst, 'reload schema';

commit;
