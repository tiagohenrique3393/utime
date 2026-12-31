-- UTime: APPLY do XP, PARTE 6 DE 7. NÃO execute sem autorização explícita do owner (SIM).
-- Gerado por scripts/evolucao-xp/split-apply.mjs a partir de APPLY-PROD-evolucao-xp.sql. Não edite.
-- Cole o arquivo inteiro numa consulta nova. Resultado esperado: PARTE 6 DE 7 OK.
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
    select exists (select 1 from public.utime_schema_migrations where id = 'evolucao-xp-1-parte-5') into ready;
  end if;
  if not ready then
    raise exception 'PAROU, nada mudou: rode antes a parte 5 de 7.';
  end if;
end;
$ordem$;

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

insert into public.utime_schema_migrations (id) values ('evolucao-xp-1-parte-6') on conflict (id) do nothing;

commit;

select 'PARTE 6 DE 7 OK' as resultado;
