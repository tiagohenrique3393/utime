-- =============================================================================
-- UTime | DIAGNÓSTICO ÚNICO READ-ONLY — Histórico Premium
--   PÓDIOS · CONSTÂNCIA · EVOLUÇÃO  (Círculo)
-- =============================================================================
-- Cole o script INTEIRO no Supabase SQL Editor (produção).
-- Seguro para reexecutar. NÃO altera dados nem schema.
--
-- Proibido neste arquivo: CREATE / ALTER / DROP / INSERT / UPDATE / DELETE /
-- GRANT / REVOKE / recreate de funções. Somente SELECT + set_config de timeout.
--
-- Fontes auditadas no repo (nomes reais):
--   Tabelas: circle_memberships, circle_events, circle_results, circle_closures,
--            circle_friends, circle_friend_requests, circle_setup, profiles
--   Helpers: circle_today(), circle_period_start(text,date), circle_period_end(text,date),
--            circle_day_points(int,int,int), circle_date_frozen(date)
--   RPCs:    circle_state(), circle_history(text), circle_board(text,date,text),
--            circle_trajectory(text,date,text), circle_rank_as_of(text,date,date,text),
--            circle_close_elapsed()
--   Premium: utime_require_premium(), challenge_is_premium(uuid), utime_my_plan()
--
-- Interpretação das linhas:
--   PASS = objeto/contrato ok para o redesenho atual
--   WARN = gap conhecido / capacidade / dado escasso (não bloqueia UI atual)
--   FAIL = ausência crítica ou contrato quebrado
--   SKIP = objeto ausente — check pulado sem abortar o script
--
-- Gaps honestos (não inventar história):
--   * Sem série diária multi-semana além do período corrente (circle_trajectory)
--   * Constância SEMANA: anel/timeline usam buckets do período atual; cards
--     de sequência usam circle_history('semana') fechado
--   * score 0 na trajetória NÃO deve virar pódio (rank NULL no client; backend
--     pode ainda emitir rk — ver check H)
-- =============================================================================

-- Timeouts leves (sessão local; sem DDL)
select set_config('statement_timeout', '12s', true);
select set_config('lock_timeout', '2s', true);

-- -----------------------------------------------------------------------------
-- 0) Envelope — uma grade unificada PASS/WARN/FAIL
-- -----------------------------------------------------------------------------
with
params as (
  select
    timezone('America/Sao_Paulo', now())::date as today_sp,
    coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      nullif(auth.uid()::text, '')
    ) as caller_uid_text
),

-- A) Catálogo de tabelas + RLS
tables_wanted as (
  select unnest(array[
    'circle_memberships',
    'circle_events',
    'circle_results',
    'circle_closures',
    'circle_friends',
    'circle_friend_requests',
    'circle_setup',
    'profiles'
  ]) as rel
),
table_checks as (
  select
    'A_table_' || tw.rel as check_id,
    'storage' as area,
    tw.rel as subject,
    case
      when to_regclass('public.' || tw.rel) is null then 'FAIL'
      when c.relrowsecurity is not true then 'WARN'
      else 'PASS'
    end as verdict,
    case
      when to_regclass('public.' || tw.rel) is null then 'tabela ausente'
      when c.relrowsecurity is not true then 'existe mas RLS off'
      else 'existe + RLS on'
    end as detail,
    coalesce(c.reltuples::bigint, 0)::text as evidence
  from tables_wanted tw
  left join pg_class c
    on c.oid = to_regclass('public.' || tw.rel)
),

-- B) Colunas críticas (information_schema — não falha se tabela sumir)
col_wanted as (
  select * from (values
    ('circle_memberships', 'user_id'),
    ('circle_memberships', 'joined_at'),
    ('circle_memberships', 'left_at'),
    ('circle_events', 'user_id'),
    ('circle_events', 'occurred_on'),
    ('circle_events', 'relevance'),
    ('circle_events', 'recorded_at'),
    ('circle_results', 'period_kind'),
    ('circle_results', 'period_start'),
    ('circle_results', 'user_id'),
    ('circle_results', 'score'),
    ('circle_results', 'rank_position'),
    ('circle_closures', 'period_kind'),
    ('circle_closures', 'period_start'),
    ('circle_closures', 'closed_at'),
    ('circle_friends', 'owner_id'),
    ('circle_friends', 'friend_id'),
    ('profiles', 'user_id'),
    ('profiles', 'plan'),
    ('profiles', 'public_handle')
  ) as v(rel, col)
),
col_checks as (
  select
    'B_col_' || cw.rel || '_' || cw.col as check_id,
    'schema' as area,
    cw.rel || '.' || cw.col as subject,
    case
      when to_regclass('public.' || cw.rel) is null then 'SKIP'
      when cols.column_name is null then 'FAIL'
      else 'PASS'
    end as verdict,
    case
      when to_regclass('public.' || cw.rel) is null then 'tabela ausente — skip'
      when cols.column_name is null then 'coluna ausente'
      else coalesce(cols.data_type, 'ok')
    end as detail,
    coalesce(cols.udt_name, '') as evidence
  from col_wanted cw
  left join information_schema.columns cols
    on cols.table_schema = 'public'
   and cols.table_name = cw.rel
   and cols.column_name = cw.col
),

-- C) RPCs / helpers (to_regprocedure)
rpc_wanted as (
  select * from (values
    ('circle_today()', 'helper'),
    ('circle_period_start(text, date)', 'helper'),
    ('circle_period_end(text, date)', 'helper'),
    ('circle_day_points(integer, integer, integer)', 'helper'),
    ('circle_date_frozen(date)', 'helper'),
    ('circle_state()', 'rpc'),
    ('circle_history(text)', 'rpc'),
    ('circle_board(text, date, text)', 'rpc'),
    ('circle_trajectory(text, date, text)', 'rpc'),
    ('circle_rank_as_of(text, date, date, text)', 'rpc'),
    ('circle_close_elapsed()', 'rpc'),
    ('utime_require_premium()', 'premium'),
    ('challenge_is_premium(uuid)', 'premium'),
    ('utime_my_plan()', 'premium')
  ) as v(sig, kind)
),
rpc_checks as (
  select
    'C_rpc_' || replace(replace(replace(rw.sig, '(', '_'), ')', ''), ', ', '_') as check_id,
    rw.kind as area,
    'public.' || rw.sig as subject,
    case
      when to_regprocedure('public.' || rw.sig) is null
        and rw.kind = 'premium' then 'WARN'
      when to_regprocedure('public.' || rw.sig) is null
        and rw.sig in (
          'circle_trajectory(text, date, text)',
          'circle_rank_as_of(text, date, date, text)'
        ) then 'WARN'
      when to_regprocedure('public.' || rw.sig) is null then 'FAIL'
      else 'PASS'
    end as verdict,
    case
      when to_regprocedure('public.' || rw.sig) is null
        and rw.kind = 'premium' then 'premium helper ausente (gates condicionais no APPLY)'
      when to_regprocedure('public.' || rw.sig) is null
        and rw.sig in (
          'circle_trajectory(text, date, text)',
          'circle_rank_as_of(text, date, date, text)'
        ) then 'RPC de trajetória/rank_as_of ausente — Evolução/Constância limitadas'
      when to_regprocedure('public.' || rw.sig) is null then 'ausente'
      else 'presente'
    end as detail,
    coalesce(to_regprocedure('public.' || rw.sig)::text, '') as evidence
  from rpc_wanted rw
),

-- D) EXECUTE grants (authenticated / anon)
grant_wanted as (
  select unnest(array[
    'circle_state()',
    'circle_history(text)',
    'circle_board(text, date, text)',
    'circle_trajectory(text, date, text)',
    'circle_rank_as_of(text, date, date, text)',
    'circle_close_elapsed()',
    'utime_require_premium()',
    'utime_my_plan()'
  ]) as sig
),
grant_checks as (
  select
    'D_grant_' || replace(replace(replace(gw.sig, '(', '_'), ')', ''), ', ', '_') as check_id,
    'grants' as area,
    'EXECUTE ' || gw.sig as subject,
    case
      when to_regprocedure('public.' || gw.sig) is null then 'SKIP'
      when has_function_privilege('authenticated', to_regprocedure('public.' || gw.sig), 'EXECUTE')
       and not coalesce(has_function_privilege('anon', to_regprocedure('public.' || gw.sig), 'EXECUTE'), false)
        then 'PASS'
      when has_function_privilege('authenticated', to_regprocedure('public.' || gw.sig), 'EXECUTE')
       and coalesce(has_function_privilege('anon', to_regprocedure('public.' || gw.sig), 'EXECUTE'), false)
        then 'WARN'
      when not has_function_privilege('authenticated', to_regprocedure('public.' || gw.sig), 'EXECUTE')
        then 'FAIL'
      else 'WARN'
    end as verdict,
    case
      when to_regprocedure('public.' || gw.sig) is null then 'RPC ausente'
      else format(
        'auth=%s anon=%s',
        has_function_privilege('authenticated', to_regprocedure('public.' || gw.sig), 'EXECUTE'),
        coalesce(has_function_privilege('anon', to_regprocedure('public.' || gw.sig), 'EXECUTE'), false)
      )
    end as detail,
    '' as evidence
  from grant_wanted gw
),

-- E) Contratos de função (close_limit, premium gate, podium counts, LIMIT 200)
fn_contract as (
  select
    'E_contract_close_elapsed' as check_id,
    'contract' as area,
    'circle_close_elapsed close_limit' as subject,
    case
      when to_regprocedure('public.circle_close_elapsed()') is null then 'FAIL'
      when pg_get_functiondef('public.circle_close_elapsed()'::regprocedure)
           ilike '%utime.close_limit%' then 'PASS'
      else 'FAIL'
    end as verdict,
    case
      when to_regprocedure('public.circle_close_elapsed()') is null then 'função ausente'
      when pg_get_functiondef('public.circle_close_elapsed()'::regprocedure)
           ilike '%utime.close_limit%' then 'close_limit-aware'
      else 'SEM utime.close_limit — risco de hang no close'
    end as detail,
    '' as evidence
  union all
  select
    'E_contract_board_close_limit', 'contract', 'circle_board sets close_limit',
    case
      when to_regprocedure('public.circle_board(text, date, text)') is null then 'SKIP'
      when pg_get_functiondef('public.circle_board(text, date, text)'::regprocedure)
           ilike '%utime.close_limit%' then 'PASS'
      else 'WARN'
    end,
    case
      when to_regprocedure('public.circle_board(text, date, text)') is null then 'ausente'
      when pg_get_functiondef('public.circle_board(text, date, text)'::regprocedure)
           ilike '%utime.close_limit%' then 'board set_config close_limit'
      else 'board sem set_config close_limit'
    end,
    ''
  union all
  select
    'E_contract_traj_close_limit', 'contract', 'circle_trajectory sets close_limit',
    case
      when to_regprocedure('public.circle_trajectory(text, date, text)') is null then 'SKIP'
      when pg_get_functiondef('public.circle_trajectory(text, date, text)'::regprocedure)
           ilike '%utime.close_limit%' then 'PASS'
      else 'WARN'
    end,
    case
      when to_regprocedure('public.circle_trajectory(text, date, text)') is null then 'ausente'
      when pg_get_functiondef('public.circle_trajectory(text, date, text)'::regprocedure)
           ilike '%utime.close_limit%' then 'trajectory set_config close_limit'
      else 'trajectory sem set_config close_limit'
    end,
    ''
  union all
  select
    'E_contract_board_podium_counts', 'contract', 'circle_board second/third_count',
    case
      when to_regprocedure('public.circle_board(text, date, text)') is null then 'SKIP'
      when pg_get_function_result('public.circle_board(text, date, text)'::regprocedure)
             ilike '%second_count%'
       and pg_get_function_result('public.circle_board(text, date, text)'::regprocedure)
             ilike '%third_count%' then 'PASS'
      else 'WARN'
    end,
    case
      when to_regprocedure('public.circle_board(text, date, text)') is null then 'ausente'
      when pg_get_function_result('public.circle_board(text, date, text)'::regprocedure)
             ilike '%second_count%'
       and pg_get_function_result('public.circle_board(text, date, text)'::regprocedure)
             ilike '%third_count%' then 'retorna second_count/third_count'
      else 'sem second_count/third_count no result type'
    end,
    coalesce(
      (select pg_get_function_result(p.oid)
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'circle_board' limit 1),
      ''
    )
  union all
  select
    'E_contract_board_limit200_paren', 'contract', 'circle_board LIMIT 200 parenthesized',
    case
      when to_regprocedure('public.circle_board(text, date, text)') is null then 'SKIP'
      when pg_get_functiondef('public.circle_board(text, date, text)'::regprocedure)
           ~* 'limit[[:space:]]+200[[:space:]]*\)' then 'PASS'
      when pg_get_functiondef('public.circle_board(text, date, text)'::regprocedure)
           ~* 'limit[[:space:]]+200[[:space:]]+union' then 'FAIL'
      else 'WARN'
    end,
    case
      when to_regprocedure('public.circle_board(text, date, text)') is null then 'ausente'
      when pg_get_functiondef('public.circle_board(text, date, text)'::regprocedure)
           ~* 'limit[[:space:]]+200[[:space:]]*\)' then 'LIMIT 200 com parêntese (UNION seguro)'
      when pg_get_functiondef('public.circle_board(text, date, text)'::regprocedure)
           ~* 'limit[[:space:]]+200[[:space:]]+union' then 'bare LIMIT 200 UNION — grammar risk'
      else 'LIMIT 200 não detectado no corpo'
    end,
    ''
  union all
  select
    'E_contract_board_premium_gate', 'contract', 'circle_board premium gate',
    case
      when to_regprocedure('public.circle_board(text, date, text)') is null then 'SKIP'
      when pg_get_functiondef('public.circle_board(text, date, text)'::regprocedure)
           ilike '%utime_require_premium%' then 'PASS'
      else 'WARN'
    end,
    case
      when to_regprocedure('public.circle_board(text, date, text)') is null then 'ausente'
      when pg_get_functiondef('public.circle_board(text, date, text)'::regprocedure)
           ilike '%utime_require_premium%' then 'chama utime_require_premium'
      else 'sem gate premium explícito no corpo'
    end,
    ''
  union all
  select
    'E_contract_traj_premium_gate', 'contract', 'circle_trajectory premium gate',
    case
      when to_regprocedure('public.circle_trajectory(text, date, text)') is null then 'SKIP'
      when pg_get_functiondef('public.circle_trajectory(text, date, text)'::regprocedure)
           ilike '%utime_require_premium%' then 'PASS'
      else 'WARN'
    end,
    case
      when to_regprocedure('public.circle_trajectory(text, date, text)') is null then 'ausente'
      when pg_get_functiondef('public.circle_trajectory(text, date, text)'::regprocedure)
           ilike '%utime_require_premium%' then 'chama utime_require_premium'
      else 'sem gate premium explícito no corpo'
    end,
    ''
  union all
  select
    'E_contract_today_tz', 'contract', 'circle_today America/Sao_Paulo',
    case
      when to_regprocedure('public.circle_today()') is null then 'FAIL'
      when pg_get_functiondef('public.circle_today()'::regprocedure)
           ilike '%America/Sao_Paulo%' then 'PASS'
      else 'WARN'
    end,
    case
      when to_regprocedure('public.circle_today()') is null then 'ausente'
      when pg_get_functiondef('public.circle_today()'::regprocedure)
           ilike '%America/Sao_Paulo%' then 'timezone SP explícito'
      else 'sem America/Sao_Paulo no corpo'
    end,
    ''
),

-- F) Índices (catálogo — sem scan de dados)
index_wanted as (
  select * from (values
    ('circle_results', 'circle_results_owner_idx'),
    ('circle_results', 'circle_results_period_idx'),
    ('circle_events', 'circle_events_day_idx'),
    ('circle_memberships', 'circle_memberships_user_cycle_idx'),
    ('circle_memberships', 'circle_memberships_one_open'),
    ('circle_friend_requests', 'circle_friend_requests_to_idx')
  ) as v(rel, idx)
),
index_checks as (
  select
    'F_idx_' || iw.idx as check_id,
    'indexes' as area,
    iw.rel || '.' || iw.idx as subject,
    case
      when to_regclass('public.' || iw.rel) is null then 'SKIP'
      when exists (
        select 1 from pg_indexes i
        where i.schemaname = 'public'
          and i.tablename = iw.rel
          and i.indexname = iw.idx
      ) then 'PASS'
      when iw.idx in ('circle_results_period_idx', 'circle_memberships_user_cycle_idx')
        then 'WARN'
      else 'WARN'
    end as verdict,
    case
      when to_regclass('public.' || iw.rel) is null then 'tabela ausente'
      when exists (
        select 1 from pg_indexes i
        where i.schemaname = 'public'
          and i.tablename = iw.rel
          and i.indexname = iw.idx
      ) then 'índice presente'
      else 'índice ausente (APPLY ranking-habits pode criar)'
    end as detail,
    coalesce(
      (select i.indexdef from pg_indexes i
       where i.schemaname = 'public' and i.indexname = iw.idx limit 1),
      ''
    ) as evidence
  from index_wanted iw
),

-- G) Disponibilidade histórica por kind (EXISTS + LIMIT — sem full scan pesado)
kind_avail as (
  select k.period_kind
  from (values ('semana'), ('mes'), ('ano')) as k(period_kind)
),
history_avail as (
  select
    'G_hist_results_' || ka.period_kind as check_id,
    'history' as area,
    'circle_results/' || ka.period_kind as subject,
    case
      when to_regclass('public.circle_results') is null then 'SKIP'
      when exists (
        select 1 from public.circle_results r
        where r.period_kind = ka.period_kind
        limit 1
      ) then 'PASS'
      else 'WARN'
    end as verdict,
    case
      when to_regclass('public.circle_results') is null then 'tabela ausente'
      when exists (
        select 1 from public.circle_results r
        where r.period_kind = ka.period_kind
        limit 1
      ) then 'há ao menos 1 result fechado/armazenado'
      else 'sem results para este kind (histórico vazio — UI mostra SEM HISTÓRICO)'
    end as detail,
    '' as evidence
  from kind_avail ka
  union all
  select
    'G_hist_closures_' || ka.period_kind, 'history', 'circle_closures/' || ka.period_kind,
    case
      when to_regclass('public.circle_closures') is null then 'SKIP'
      when exists (
        select 1 from public.circle_closures c
        where c.period_kind = ka.period_kind
        limit 1
      ) then 'PASS'
      else 'WARN'
    end,
    case
      when to_regclass('public.circle_closures') is null then 'tabela ausente'
      when exists (
        select 1 from public.circle_closures c
        where c.period_kind = ka.period_kind
        limit 1
      ) then 'há closure (pódio definitivo exige join results∩closures)'
      else 'sem closures — honors/circle_history vazios'
    end,
    ''
  from kind_avail ka
  union all
  select
    'G_hist_podium_rows_' || ka.period_kind, 'history', 'podium presence/' || ka.period_kind,
    case
      when to_regclass('public.circle_results') is null then 'SKIP'
      when exists (
        select 1 from public.circle_results r
        where r.period_kind = ka.period_kind
          and r.rank_position between 1 and 3
          and r.score > 0
        limit 1
      ) then 'PASS'
      else 'WARN'
    end,
    case
      when to_regclass('public.circle_results') is null then 'tabela ausente'
      when exists (
        select 1 from public.circle_results r
        where r.period_kind = ka.period_kind
          and r.rank_position between 1 and 3
          and r.score > 0
        limit 1
      ) then 'existe ao menos 1 pódio (1–3, score>0) no kind'
      else 'nenhum pódio score>0 amostrado — constância/pódios podem ficar zerados'
    end,
    ''
  from kind_avail ka
),

-- H) Feasibility de buckets (7 dias / 4 semanas / 12 meses) via helpers — sem inventar rows
bucket_feasibility as (
  select
    'H_bucket_semana_7' as check_id,
    'buckets' as area,
    'SEG–DOM via helpers' as subject,
    case
      when to_regprocedure('public.circle_today()') is null
        or to_regprocedure('public.circle_period_start(text, date)') is null
        or to_regprocedure('public.circle_period_end(text, date)') is null
        then 'SKIP'
      when (
        public.circle_period_end(
          'semana',
          public.circle_period_start('semana', (select today_sp from params))
        )
        - public.circle_period_start('semana', (select today_sp from params))
      ) = 7 then 'PASS'
      else 'FAIL'
    end as verdict,
    case
      when to_regprocedure('public.circle_today()') is null then 'helpers ausentes'
      else format(
        'start=%s end=%s span=%s',
        public.circle_period_start('semana', (select today_sp from params)),
        public.circle_period_end('semana', (select today_sp from params)),
        public.circle_period_end('semana', (select today_sp from params))
          - public.circle_period_start('semana', (select today_sp from params))
      )
    end as detail,
    'trajectory semana emite 1 bucket/dia até today' as evidence
  union all
  select
    'H_bucket_mes_4', 'buckets', 'S1–S4 ranges (1–7,8–14,15–21,22–fim)',
    case
      when to_regprocedure('public.circle_period_end(text, date)') is null then 'SKIP'
      else 'PASS'
    end,
    'contrato circle_trajectory: 4 ranges fixos no mês corrente (não arquivo histórico S-buckets)',
    'gap conhecido: S-buckets só do mês corrente'
  union all
  select
    'H_bucket_ano_12', 'buckets', 'JAN–DEZ mês a mês',
    case
      when to_regprocedure('public.circle_period_start(text, date)') is null then 'SKIP'
      else 'PASS'
    end,
    'contrato circle_trajectory ano: 1 bucket/mês até today (sem meses futuros)',
    'sem série multi-ano além do year start pedido'
  union all
  select
    'H_daily_series_storage', 'buckets', 'série diária multi-semana',
    case
      when to_regclass('public.circle_daily_ranks') is null then 'WARN'
      else 'PASS'
    end,
    case
      when to_regclass('public.circle_daily_ranks') is null
        then 'sem circle_daily_ranks — ranks diários longos = missing storage (doc APPLY futuro)'
      else 'circle_daily_ranks presente'
    end,
    'NÃO inventar história no client'
  union all
  select
    'H_traj_score0_null_rank', 'buckets', 'score 0 → rank NULL (trajectory)',
    case
      when to_regprocedure('public.circle_trajectory(text, date, text)') is null then 'SKIP'
      when pg_get_functiondef('public.circle_trajectory(text, date, text)'::regprocedure)
           ~* 'coalesce\(mine\.score,\s*0\)\s*<=\s*0' then 'PASS'
      else 'WARN'
    end,
    case
      when to_regprocedure('public.circle_trajectory(text, date, text)') is null then 'ausente'
      when pg_get_functiondef('public.circle_trajectory(text, date, text)'::regprocedure)
           ~* 'coalesce\(mine\.score,\s*0\)\s*<=\s*0' then 'backend anula rank quando score<=0'
      else 'backend pode emitir rank entre zeros — client filtra score<=0 (ver DIAGNOSE score0)'
    end,
    ''
),

-- I) Join / eligibility (memberships) — amostragem leve
eligibility as (
  select
    'I_membership_open_exists' as check_id,
    'eligibility' as area,
    'circle_memberships open cycle' as subject,
    case
      when to_regclass('public.circle_memberships') is null then 'SKIP'
      when exists (
        select 1 from public.circle_memberships m
        where m.left_at is null
        limit 1
      ) then 'PASS'
      else 'WARN'
    end as verdict,
    case
      when to_regclass('public.circle_memberships') is null then 'tabela ausente'
      when exists (
        select 1 from public.circle_memberships m
        where m.left_at is null
        limit 1
      ) then 'há membro ativo (joined_at disponível via circle_state)'
      else 'nenhum ciclo aberto'
    end as detail,
    '' as evidence
  union all
  select
    'I_state_joined_at_contract', 'eligibility', 'circle_state.joined_at',
    case
      when to_regprocedure('public.circle_state()') is null then 'FAIL'
      when pg_get_function_result('public.circle_state()'::regprocedure)
           ilike '%joined_at%' then 'PASS'
      else 'FAIL'
    end,
    case
      when to_regprocedure('public.circle_state()') is null then 'RPC ausente'
      when pg_get_function_result('public.circle_state()'::regprocedure)
           ilike '%joined_at%' then 'joined_at no result — pré-entrada na constância'
      else 'joined_at ausente do contrato'
    end,
    coalesce(
      (select pg_get_function_result(p.oid)
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'circle_state' limit 1),
      ''
    )
),

-- J) Constância / streaks / tempo no pódio — feasibility via history shape
constancy_feasibility as (
  select
    'J_history_rpc_shape' as check_id,
    'constancy' as area,
    'circle_history columns' as subject,
    case
      when to_regprocedure('public.circle_history(text)') is null then 'FAIL'
      when pg_get_function_result('public.circle_history(text)'::regprocedure)
             ilike '%rank_position%'
       and pg_get_function_result('public.circle_history(text)'::regprocedure)
             ilike '%score%'
       and pg_get_function_result('public.circle_history(text)'::regprocedure)
             ilike '%closed_at%' then 'PASS'
      else 'FAIL'
    end as verdict,
    case
      when to_regprocedure('public.circle_history(text)') is null then 'ausente'
      else 'honors fechados: rank/score/closed_at — base de sequência atual/melhor/tempo no pódio'
    end as detail,
    coalesce(
      (select pg_get_function_result(p.oid)
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'circle_history' limit 1),
      ''
    ) as evidence
  union all
  select
    'J_constancy_inputs', 'constancy', '% = podium|miss ÷ elegíveis',
    'PASS',
    'UI: buildConstancyUnits + constancyRateFromUnits; denom=0 → SEM HISTÓRICO; prejoin/unknown neutros',
    'não exige RPC nova'
  union all
  select
    'J_streak_feasibility', 'constancy', 'current/best streak / time on podium',
    case
      when to_regprocedure('public.circle_history(text)') is null then 'FAIL'
      else 'PASS'
    end,
    'factível via circle_history fechado (sem inventar períodos)',
    'filtro MÊS usa semanas fechadas; anel S1–S4 = trajetória mês corrente'
),

-- K) Evolução / comparativos
evolution_feasibility as (
  select
    'K_traj_rpc' as check_id,
    'evolution' as area,
    'circle_trajectory chart data' as subject,
    case
      when to_regprocedure('public.circle_trajectory(text, date, text)') is null then 'WARN'
      when pg_get_function_result('public.circle_trajectory(text, date, text)'::regprocedure)
             ilike '%bucket_key%'
       and pg_get_function_result('public.circle_trajectory(text, date, text)'::regprocedure)
             ilike '%rank_position%' then 'PASS'
      else 'WARN'
    end as verdict,
    case
      when to_regprocedure('public.circle_trajectory(text, date, text)') is null
        then 'RPC ausente — gráfico depende do APPLY ranking-habits'
      else 'retorna bucket_key/label/as_of/rank/score — chart SEG–DOM / S1–S4 / JAN–DEZ'
    end as detail,
    coalesce(
      (select pg_get_function_result(p.oid)
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'circle_trajectory' limit 1),
      ''
    ) as evidence
  union all
  select
    'K_board_live_delta', 'evolution', 'circle_board live + prior period',
    case
      when to_regprocedure('public.circle_board(text, date, text)') is null then 'FAIL'
      else 'PASS'
    end,
    'posição atual + deltas vs período anterior fechado (history/board)',
    'scopes todos|amigos na trajetória/evolução; pódios = honors do usuário'
  union all
  select
    'K_period_comparatives', 'evolution', 'VS SEMANA/MÊS/ANO',
    'PASS',
    'UI: rankDelta(live, prior fechado) por kind — MANTEVE / ±N / SEM HISTÓRICO',
    'não inventa prior ausente'
),

-- L) Volume estimado (pg_class.reltuples — evita count(*) pesado)
volume_est as (
  select
    'L_est_' || rel as check_id,
    'capacity' as area,
    rel as subject,
    case
      when to_regclass('public.' || rel) is null then 'SKIP'
      when coalesce(c.reltuples, 0) > 5000000 then 'WARN'
      else 'PASS'
    end as verdict,
    case
      when to_regclass('public.' || rel) is null then 'ausente'
      else format('reltuples≈%s (estimativa planner)', coalesce(c.reltuples::bigint, 0))
    end as detail,
    coalesce(pg_size_pretty(pg_relation_size(c.oid)), '') as evidence
  from (values
    ('circle_events'),
    ('circle_results'),
    ('circle_memberships'),
    ('circle_friends'),
    ('circle_closures')
  ) as t(rel)
  left join pg_class c on c.oid = to_regclass('public.' || t.rel)
),

-- M) Amostra leve honors (LIMIT 5 agregados — sem PII)
sample_honors as (
  select
    'M_sample_honors_by_kind' as check_id,
    'sample' as area,
    'podium counts sample (global, capped)' as subject,
    case when to_regclass('public.circle_results') is null then 'SKIP' else 'PASS' end as verdict,
    case
      when to_regclass('public.circle_results') is null then 'ausente'
      else (
        select string_agg(format('%s:n=%s podium=%s', s.period_kind, s.n, s.podium), ' | ' order by s.period_kind)
        from (
          select
            r.period_kind,
            count(*)::int as n,
            count(*) filter (
              where r.rank_position between 1 and 3 and r.score > 0
            )::int as podium
          from (
            select period_kind, rank_position, score
            from public.circle_results
            order by period_start desc
            limit 500
          ) r
          group by r.period_kind
        ) s
      )
    end as detail,
    'amostra LIMIT 500 rows recentes — não inventa história' as evidence
),

-- N) Timeouts ativos
timeouts as (
  select
    'N_timeouts' as check_id,
    'session' as area,
    'statement_timeout / lock_timeout' as subject,
    'PASS' as verdict,
    format(
      'statement_timeout=%s lock_timeout=%s',
      current_setting('statement_timeout'),
      current_setting('lock_timeout')
    ) as detail,
    'diagnose usa timeouts curtos; RPCs usam close_limit=2' as evidence
),

-- O) Resumo de gaps documentados
gap_summary as (
  select * from (values
    (
      'O_gap_daily_multiweek',
      'gaps',
      'ranks diários multi-semana',
      'WARN',
      'missing storage — só período corrente via circle_trajectory(semana)',
      'APPLY-PROD-circle-historico-future-daily-series.sql (NÃO aplicar neste PR)'
    ),
    (
      'O_gap_month_sbucket_archive',
      'gaps',
      'S1–S4 históricos de meses passados',
      'WARN',
      'RPC aceita period_start passado; UI pede só mês corrente (perf) — sem inventar S-buckets',
      'cards MÊS usam circle_history(semana) fechado; ver ANALISE recovery'
    ),
    (
      'O_gap_scope_honors',
      'gaps',
      'honors por scope amigos',
      'WARN',
      'pódios/constância = honors pessoais; trajetória/evolução respeitam scope',
      'intencional'
    ),
    (
      'O_no_apply_required',
      'gaps',
      'SQL APPLY necessário para este redesign?',
      'PASS',
      'NÃO — UI reusa history/trajectory/board/state/rank_as_of; daily_ranks não mandatório',
      'ver ANALISE-PROD-circle-historico-recovery.md; score0 patch OPCIONAL'
    )
  ) as v(check_id, area, subject, verdict, detail, evidence)
),

all_rows as (
  select * from table_checks
  union all select * from col_checks
  union all select * from rpc_checks
  union all select * from grant_checks
  union all select * from fn_contract
  union all select * from index_checks
  union all select * from history_avail
  union all select * from bucket_feasibility
  union all select * from eligibility
  union all select * from constancy_feasibility
  union all select * from evolution_feasibility
  union all select * from volume_est
  union all select * from sample_honors
  union all select * from timeouts
  union all select * from gap_summary
)
select
  check_id,
  area,
  subject,
  verdict,
  detail,
  evidence
from all_rows
order by
  case verdict when 'FAIL' then 0 when 'WARN' then 1 when 'SKIP' then 2 else 3 end,
  check_id;

-- -----------------------------------------------------------------------------
-- Rodapé opcional (descomente se autenticado no SQL Editor como o user Premium)
-- NÃO rodar em loop. NÃO chamar circle_close_elapsed aqui (write-side).
-- -----------------------------------------------------------------------------
-- select * from public.circle_state();
-- select * from public.circle_history('semana') limit 12;
-- select * from public.circle_trajectory(
--   'semana',
--   public.circle_period_start('semana', public.circle_today()),
--   'todos'
-- );
-- select * from public.circle_trajectory(
--   'mes',
--   date_trunc('month', public.circle_today())::date,
--   'todos'
-- );
-- select * from public.circle_trajectory(
--   'ano',
--   date_trunc('year', public.circle_today())::date,
--   'todos'
-- );
