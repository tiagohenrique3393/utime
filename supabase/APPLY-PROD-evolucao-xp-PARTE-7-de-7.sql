-- UTime: APPLY do XP, PARTE 7 DE 7. NÃO execute sem autorização explícita do owner (SIM).
-- Gerado por scripts/evolucao-xp/split-apply.mjs a partir de APPLY-PROD-evolucao-xp.sql. Não edite.
-- Cole o arquivo inteiro numa consulta nova. Resultado esperado: PARTE 7 DE 7 OK.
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
    select exists (select 1 from public.utime_schema_migrations where id = 'evolucao-xp-1-parte-6') into ready;
  end if;
  if not ready then
    raise exception 'PAROU, nada mudou: rode antes a parte 6 de 7.';
  end if;
end;
$ordem$;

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

delete from public.utime_schema_migrations where id like 'evolucao-xp-1-parte-%';

commit;

select 'PARTE 7 DE 7 OK' as resultado;
