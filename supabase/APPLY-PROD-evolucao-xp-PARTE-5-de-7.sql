-- UTime: APPLY do XP, PARTE 5 DE 7. NÃO execute sem autorização explícita do owner (SIM).
-- Gerado por scripts/evolucao-xp/split-apply.mjs a partir de APPLY-PROD-evolucao-xp.sql. Não edite.
-- Cole o arquivo inteiro numa consulta nova. Resultado esperado: PARTE 5 DE 7 OK.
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
    select exists (select 1 from public.utime_schema_migrations where id = 'evolucao-xp-1-parte-4') into ready;
  end if;
  if not ready then
    raise exception 'PAROU, nada mudou: rode antes a parte 4 de 7.';
  end if;
end;
$ordem$;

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

insert into public.utime_schema_migrations (id) values ('evolucao-xp-1-parte-5') on conflict (id) do nothing;

commit;

select 'PARTE 5 DE 7 OK' as resultado;
