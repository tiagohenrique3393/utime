-- Limite de evolução por plano.
-- NÃO execute em produção sem autorização específica.
-- Não apaga XP, créditos, histórico de níveis nem selos.
-- Não altera os valores de XP.
-- Não muda assinaturas, preços nem a lista de contas vitalícias.
-- O Premium, inclusive o vitalício, continua sendo reconhecido por challenge_is_premium.
-- O gratuito acumula XP, mas o nível liberado para no Bronze.
-- Ao voltar ao Premium, os níveis elegíveis são reconhecidos pelo saldo confirmado,
-- sem criar crédito novo.

create or replace function public.experience_plan_level(p_user uuid, p_xp bigint)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  earned integer;
begin
  earned := public.experience_level_for(coalesce(p_xp, 0));
  if public.challenge_is_premium(p_user) then
    return earned;
  end if;
  return least(earned, 2);
end;
$$;

revoke all on function public.experience_plan_level(uuid, bigint) from public, anon, authenticated;

-- No Premium, completa níveis que o saldo já alcançou e que o gratuito não liberou.
-- Não grava evento de XP. A chave do histórico impede duplicar o mesmo nível.
create or replace function public.experience_sync_plan_level(p_user uuid, p_now timestamptz default now())
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account public.user_experience%rowtype;
  earned integer;
  reached integer;
  reached_date date;
begin
  if p_user is null or not public.challenge_is_premium(p_user) then
    return;
  end if;
  select * into account
  from public.user_experience
  where user_id = p_user
  for update;
  if not found then
    return;
  end if;
  earned := public.experience_level_for(account.balance);
  if earned > account.level then
    update public.user_experience
    set level = earned,
        updated_at = p_now
    where user_id = p_user;
  end if;
  select greatest(
      public.challenge_sao_paulo_date(p_now),
      coalesce(max(history.reached_on), public.challenge_sao_paulo_date(p_now))
    )
    into reached_date
  from public.user_level_history history
  where history.user_id = p_user;
  for reached in 2 .. earned loop
    insert into public.user_level_history (user_id, level, reached_on, confirmed_at, balance, event_id)
    values (p_user, reached, reached_date, p_now, account.balance, null)
    on conflict (user_id, level) do nothing;
    if not exists (
      select 1 from public.user_level_history history
      where history.user_id = p_user and history.level = reached and history.confirmed_at < p_now
    ) then
      insert into public.experience_presentations (user_id, kind, ref, created_at)
      values (p_user, 'level', reached, p_now)
      on conflict (user_id, kind, ref) do nothing;
    end if;
  end loop;
end;
$$;

revoke all on function public.experience_sync_plan_level(uuid, timestamptz) from public, anon, authenticated;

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
  earned integer;
  next_level integer;
  reached integer;
  event_id bigint;
  reached_date date;
  premium boolean;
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

  premium := public.challenge_is_premium(p_user);
  earned := public.experience_level_for(current_balance + p_xp);
  if premium then
    next_level := greatest(current_level, earned);
  elsif current_level > 2 then
    -- Quem já esteve no Premium mantém o nível gravado. O acesso efetivo é limitado na leitura.
    next_level := current_level;
  else
    next_level := least(greatest(current_level, earned), 2);
  end if;

  update public.user_experience
  set balance = current_balance + p_xp,
      level = next_level,
      updated_at = p_now
  where user_id = p_user;

  if next_level > current_level then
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

revoke all on function public.experience_grant(uuid, text, text, integer, date, date, date, timestamptz, timestamptz, uuid, jsonb) from public, anon, authenticated;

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
  shown_level integer;
begin
  if actor is null then
    raise exception 'auth required' using errcode = '28000';
  end if;
  if public.experience_active_on(now()) is null then
    return jsonb_build_object('active', false);
  end if;

  perform public.settle_challenge_contracts();
  perform public.experience_reconcile_user(actor, now());
  premium := public.challenge_is_premium(actor);
  if premium then
    perform public.experience_sync_plan_level(actor, now());
  end if;

  select item.* into account from public.user_experience item where item.user_id = actor;
  if not found then
    return jsonb_build_object('active', false);
  end if;
  shown_level := public.experience_plan_level(actor, account.balance);

  if exists (
    select 1 from public.experience_presentations shown
    where shown.user_id = actor and shown.kind = 'level' and shown.seen_at is null
      and (premium or shown.ref <= 2)
  ) then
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
          and (premium or shown.ref <= 2)
      );
    select jsonb_build_object(
      'level', (
        select max(shown.ref) from public.experience_presentations shown
        where shown.user_id = actor and shown.kind = 'level' and shown.seen_at is null
          and (premium or shown.ref <= 2)
      ),
      'ids', (
        select jsonb_agg(shown.id) from public.experience_presentations shown
        where shown.user_id = actor and shown.kind = 'level' and shown.seen_at is null
          and (premium or shown.ref <= 2)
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
    'level', shown_level,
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
        and (premium or history.level <= 2)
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
  select person.id, public.experience_plan_level(person.id, coalesce(account.balance, 0))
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

revoke all on function public.evolution_state() from public, anon;
revoke all on function public.evolution_public_levels(uuid[]) from public, anon;
grant execute on function public.evolution_state() to authenticated;
grant execute on function public.evolution_public_levels(uuid[]) to authenticated;

insert into public.utime_schema_migrations (id)
values ('niveis-plano-1')
on conflict (id) do nothing;

