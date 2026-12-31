-- UTime: APPLY do XP, PARTE 4 DE 7. NÃO execute sem autorização explícita do owner (SIM).
-- Gerado por scripts/evolucao-xp/split-apply.mjs a partir de APPLY-PROD-evolucao-xp.sql. Não edite.
-- Cole o arquivo inteiro numa consulta nova. Resultado esperado: PARTE 4 DE 7 OK.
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
    select exists (select 1 from public.utime_schema_migrations where id = 'evolucao-xp-1-parte-3') into ready;
  end if;
  if not ready then
    raise exception 'PAROU, nada mudou: rode antes a parte 3 de 7.';
  end if;
end;
$ordem$;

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

insert into public.utime_schema_migrations (id) values ('evolucao-xp-1-parte-4') on conflict (id) do nothing;

commit;

select 'PARTE 4 DE 7 OK' as resultado;
