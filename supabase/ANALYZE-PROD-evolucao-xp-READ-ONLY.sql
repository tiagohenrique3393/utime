-- UTime: ANÁLISE do histórico para a evolução pessoal (SOMENTE LEITURA).
-- Pode rodar antes ou depois do APPLY. Não grava e não concede nada.
-- Mostra totais, sem nomes, e-mails nem identificadores.
-- O XP potencial é uma ESTIMATIVA do que as regras xp-1 dariam ao histórico.
-- XP retroativo está desativado e este arquivo não o ativa.

with clock as (
  select (timezone('America/Sao_Paulo', now()))::date as today
),
suggestion(id, pillar) as (
  values ('corpo-atividade', 'corpo'), ('corpo-refeicao', 'corpo'), ('corpo-higiene', 'corpo'),
         ('mente-estudo', 'mente'), ('mente-leitura', 'mente'), ('mente-prioridades', 'mente'),
         ('espirito-meditacao', 'espirito'), ('espirito-atencao', 'espirito'), ('espirito-gratidao', 'espirito')
),
logged as (
  select log.user_id, log.occurred_on as day, habit.pillar, habit.catalog_habit_id, log.completed,
         coalesce(routine.personalized, false) as personalized
  from public.habit_day_logs log
  join public.user_habits habit on habit.id = log.user_habit_id
  left join public.habit_routines routine on routine.user_id = log.user_id
  cross join clock
  where log.occurred_on < clock.today
    and habit.catalog_habit_id is distinct from 'corpo-hidratacao'
),
eligible as (
  select user_id, day, pillar, completed from logged where personalized
  union all
  select touched.user_id, touched.day, suggestion.pillar, finished.catalog_habit_id is not null
  from (select distinct user_id, day from logged where not personalized) touched
  cross join suggestion
  left join (
    select distinct user_id, day, catalog_habit_id from logged where completed and catalog_habit_id is not null
  ) finished
    on finished.user_id = touched.user_id and finished.day = touched.day and finished.catalog_habit_id = suggestion.id
),
pillars as (
  select user_id, day, pillar, count(*) as planned, count(*) filter (where completed) as done
  from eligible group by user_id, day, pillar
),
days as (
  select user_id, day,
         sum(planned) as planned, sum(done) as done,
         count(*) as pillar_count,
         bool_and(done * 100 >= planned * 70) as all_70,
         bool_and(done = planned) as all_100
  from pillars group by user_id, day
),
scored as (
  select *,
    done * 100 >= planned * 70 as qualified,
    case when done * 100 >= planned * 100 then 40 when done * 100 >= planned * 90 then 30
         when done * 100 >= planned * 80 then 25 when done * 100 >= planned * 70 then 20
         when done * 100 >= planned * 50 then 10 when done * 100 >= planned * 30 then 5 else 0 end as habits_xp,
    case when pillar_count < 3 then 0 when all_100 then 20 when all_70 then 10 else 0 end as balance_xp
  from days
),
islands as (
  select user_id, day, day - (row_number() over (partition by user_id order by day))::integer as island
  from scored where qualified
),
streaks as (
  select user_id, island, count(*) as length from islands group by user_id, island
),
goals(days, xp) as (
  values (3, 15), (7, 50), (14, 100), (21, 150), (30, 250), (60, 500), (90, 1000), (180, 2000), (365, 5000)
),
bonuses as (
  select goals.days, goals.xp, count(*) as amount
  from streaks join goals on streaks.length >= goals.days
  group by goals.days, goals.xp
),
contract_check as (
  select item.id, item.user_id, item.duration_days, item.status, item.concluded_at,
         exists (
           select 1 from public.challenge_obligations o
           where o.contract_id = item.id
             and (select count(*) from public.challenge_checkins k
                  where k.contract_id = o.contract_id and k.pillar = o.pillar
                    and k.date_key between o.window_start and o.window_end) < o.required_count
         ) as unmet,
         not exists (select 1 from public.challenge_obligations o where o.contract_id = item.id) as no_obligations
  from public.challenge_contracts item
),
podium as (
  select rank_position, count(*) as amount
  from public.circle_results
  where period_kind = 'semana' and score > 0 and rank_position <= 3
  group by rank_position
)
select 1 as line, 'Usuários' as section, 'Contas existentes' as item, (select count(*) from auth.users)::text as value
union all select 2, 'Usuários', 'Contas com pelo menos um dia fechado elegível', (select count(distinct user_id) from scored)::text
union all select 3, 'Hábitos', 'Dias fechados com hábitos elegíveis', (select count(*) from scored)::text
union all select 4, 'Hábitos', 'Primeiro e último dia', (select coalesce(min(day)::text || ' a ' || max(day)::text, 'sem dados') from scored)
union all select 5, 'Hábitos', 'Dias com 70% ou mais', (select count(*) from scored where qualified)::text
union all select 6, 'XP potencial', 'Hábitos diários', (select coalesce(sum(habits_xp), 0) from scored)::text
union all select 7, 'XP potencial', 'Equilíbrio dos três pilares', (select coalesce(sum(balance_xp), 0) from scored)::text
union all select 8, 'XP potencial', 'Constância', (select coalesce(sum(xp * amount), 0) from bonuses)::text
union all select 9, 'XP potencial', 'Contratos cumpridos',
  (select coalesce(sum(case duration_days when 7 then 150 when 14 then 350 when 21 then 600 when 28 then 1000 else 0 end), 0)
   from contract_check where status = 'concluded' and concluded_at is not null and not unmet and not no_obligations)::text
union all select 9 + row_number() over (order by days)::integer, 'Constância', 'Marcos de ' || days || ' dias', amount::text from bonuses
union all select 20 + duration_days, 'Contratos', 'Cumpridos de ' || duration_days || ' dias', count(*)::text
  from contract_check where status = 'concluded' group by duration_days
union all select 60, 'Contratos', 'Rescindidos (sem selo)', (select count(*) from contract_check where status = 'rescinded')::text
union all select 60 + rank_position, 'Ranking', rank_position || 'º lugar em semanas fechadas', amount::text from podium
union all select 70, 'Inconsistências', 'Concluídos sem data de conclusão', (select count(*) from contract_check where status = 'concluded' and concluded_at is null)::text
union all select 71, 'Inconsistências', 'Concluídos com obrigação sem comprovação', (select count(*) from contract_check where status = 'concluded' and unmet)::text
union all select 72, 'Inconsistências', 'Contratos antigos de 30 dias (sem selo previsto)', (select count(*) from contract_check where duration_days = 30)::text
union all select 73, 'Registros insuficientes', 'Concluídos sem obrigações gravadas', (select count(*) from contract_check where status = 'concluded' and no_obligations)::text
union all select 74, 'Registros insuficientes', 'Dias em rotina padrão (previstos = nove sugestões)',
  (select count(*) from (select distinct user_id, day from logged where not personalized) t)::text
union all select 75, 'Registros insuficientes', 'Contas sem nenhum registro de hábito',
  (select count(*) from auth.users u where not exists (select 1 from public.habit_day_logs l where l.user_id = u.id))::text
order by line;
