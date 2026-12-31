-- UTime: VERIFY BEFORE — evolução pessoal (SOMENTE LEITURA).
-- Cole no SQL Editor, execute e envie TODAS as linhas. Não grava, não apaga e não mostra dados de pessoas.
--
-- Confere tudo o que o pacote de XP lê, chama ou usa como referência no banco.
-- A primeira linha é o resultado geral: PODE SEGUIR ou PARE. O APPLY repete a mesma
-- conferência e desiste, sem mudar nada, se houver FALHA.
--
-- Como ler "texto não reconhecido": a consulta ignora comentários, espaços e quebras de
-- linha. Qualquer outra diferença aparece como FALHA, porque a consulta NÃO consegue
-- dizer se ela muda o comportamento. Nesse caso, o agente precisa analisar a função.
--
-- A coluna codigo compara dois bancos (teste e produção) sem revelar o conteúdo.
--
-- Tudo roda numa única transação somente leitura: o banco recusa qualquer gravação, inclusive
-- dentro das funções chamadas, e o ROLLBACK final a encerra. Cole e rode o arquivo inteiro.

begin transaction read only;
do $trava$
begin
  if current_setting('transaction_read_only') <> 'on' then
    raise exception 'PAROU, nada foi consultado: a trava de leitura não ligou. Rode o arquivo inteiro de uma vez.';
  end if;
end;
$trava$;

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
select ordem, item, resultado, detalhe, codigo
from (
  select 0 as ordem, 'RESULTADO GERAL' as item,
    case when count(problem) = 0 then 'PODE SEGUIR' else 'PARE' end as resultado,
    count(*) - count(problem) || ' de ' || count(*) || ' conferências OK' as detalhe,
    left(md5(string_agg(item || coalesce(print, '') || coalesce(problem, ''), '|' order by part, item)), 12) as codigo
  from checked
  union all
  select part, item, case when problem is null then 'OK' else 'FALHA' end, coalesce(problem, ''), coalesce(print, '')
  from checked
  union all
  select 8, 'XP já instalado?', 'INFO',
    case when to_regprocedure('public.evolution_state()') is not null then 'sim (o APPLY pode ser repetido)'
         when to_regclass('public.experience_events') is not null then 'instalado e revertido, ou instalação em partes incompleta'
         else 'não' end, ''
  union all
  select 9, 'agendador pg_cron', 'INFO',
    case when exists (select 1 from pg_extension where extname = 'pg_cron') then 'ligado' else 'DESLIGADO: ligue antes de agendar o fechamento' end, ''
  union all
  select 9, 'versão do Postgres', 'INFO', current_setting('server_version'), ''
  union all
  select 9, 'trava de somente leitura', 'INFO', case when current_setting('transaction_read_only') = 'on' then 'ligada' else 'DESLIGADA' end, ''
) linhas
order by ordem, item;

rollback;
