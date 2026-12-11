-- UTime: ROLLBACK — remove allow_account_purge do trigger e do delete_own_account.
-- NÃO execute sem autorização. Restaura o comportamento anterior ao APPLY
-- (exclusão volta a falhar com 'closed day' se houver histórico em dias fechados).

create or replace function public.utime_reject_closed_day()
returns trigger
language plpgsql
as $$
declare
  civil date := public.utime_current_civil_date();
begin
  if tg_op = 'DELETE' then
    if old.occurred_on is distinct from civil then
      raise exception 'closed day';
    end if;
    return old;
  end if;
  if new.occurred_on is distinct from civil or (tg_op = 'UPDATE' and old.occurred_on is distinct from civil) then
    raise exception 'closed day';
  end if;
  return new;
end;
$$;

-- Reaplicar delete-account.sql COMPLETO da revisão anterior ao fix,
-- OU o bloco abaixo (sem set_config). Preferível: checkout do SQL antigo.
-- Abaixo: mesma função sem allow_account_purge (estado pré-fix).

create or replace function public.delete_own_account(
  reason text default null,
  note text default null,
  survey_version text default '1'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  issued numeric := nullif(coalesce(auth.jwt() ->> 'iat', ''), '')::numeric;
  category text := nullif(btrim(coalesce(reason, '')), '');
  version text := nullif(btrim(coalesce(survey_version, '')), '');
  cleaned text;
  blocker record;
  remaining bigint;
begin
  if uid is null
     or issued is null
     or to_timestamp(issued) < pg_catalog.now() - interval '10 minutes'
     or uid::text !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'auth required' using errcode = '28000';
  end if;

  if not exists (select 1 from auth.users where id = uid) then
    raise exception 'account missing' using errcode = 'P0002';
  end if;

  if version is null or version !~ '^[A-Za-z0-9._-]{1,16}$' then
    version := '1';
  end if;

  if category is not null and category not in (
    'prefer_not',
    'infrequent',
    'features',
    'premium_price',
    'other_app',
    'technical',
    'other'
  ) then
    category := null;
  end if;

  begin
    perform public.purge_account_exit_survey();
  exception
    when others then
      null;
  end;

  if category is not null then
    begin
      cleaned := case
        when category = 'other' then public.sanitize_exit_comment(note)
        else null
      end;
      insert into public.account_exit_survey (category, comment, survey_version)
      values (category, cleaned, version);
    exception
      when others then
        null;
    end;
  end if;

  if to_regclass('public.habit_completion_events') is not null then
    delete from public.habit_completion_events where user_id = uid;
  end if;
  if to_regclass('public.habit_day_logs') is not null then
    delete from public.habit_day_logs where user_id = uid;
  end if;
  if to_regclass('public.circle_events') is not null then
    delete from public.circle_events where user_id = uid;
  end if;
  if to_regclass('public.hydration_days') is not null then
    delete from public.hydration_days where user_id = uid;
  end if;
  if to_regclass('public.sleep_checkins') is not null then
    delete from public.sleep_checkins where user_id = uid;
  end if;
  if to_regclass('public.mood_checkins') is not null then
    delete from public.mood_checkins where user_id = uid;
  end if;
  if to_regclass('public.sleep_preferences') is not null then
    delete from public.sleep_preferences where user_id = uid;
  end if;
  if to_regclass('public.checkin_prompt_state') is not null then
    delete from public.checkin_prompt_state where user_id = uid;
  end if;
  if to_regclass('public.day_celebrations') is not null then
    delete from public.day_celebrations where user_id = uid;
  end if;
  if to_regclass('public.user_habits') is not null then
    delete from public.user_habits where user_id = uid;
  end if;
  if to_regclass('public.habit_routines') is not null then
    delete from public.habit_routines where user_id = uid;
  end if;
  if to_regclass('public.circle_friends') is not null then
    delete from public.circle_friends where owner_id = uid or friend_id = uid;
  end if;
  if to_regclass('public.circle_friend_requests') is not null then
    delete from public.circle_friend_requests where from_id = uid or to_id = uid;
  end if;
  if to_regclass('public.circle_memberships') is not null then
    delete from public.circle_memberships where user_id = uid;
  end if;
  if to_regclass('public.circle_results') is not null then
    delete from public.circle_results where user_id = uid;
  end if;
  if to_regclass('public.journey_days') is not null then
    delete from public.journey_days where user_id = uid;
  end if;
  if to_regclass('public.journey_state') is not null then
    delete from public.journey_state where user_id = uid;
  end if;
  if to_regclass('public.profiles') is not null then
    delete from public.profiles where user_id = uid;
  end if;

  if to_regclass('storage.objects') is not null then
    if exists (
      select 1
      from storage.objects object
      where object.bucket_id = 'avatars'
        and (
          object.name = uid::text
          or object.name like uid::text || '/%'
        )
    ) then
      raise exception 'avatar files remain' using errcode = 'P0001';
    end if;
  end if;

  for blocker in
    select ns.nspname as schema_name,
           cl.relname as table_name,
           att.attname as column_name
    from pg_catalog.pg_constraint con
    join pg_catalog.pg_class cl on cl.oid = con.conrelid
    join pg_catalog.pg_namespace ns on ns.oid = cl.relnamespace
    join pg_catalog.pg_attribute att
      on att.attrelid = cl.oid
     and att.attnum = con.conkey[1]
     and not att.attisdropped
    where con.contype = 'f'
      and con.confrelid = 'auth.users'::regclass
      and pg_catalog.cardinality(con.conkey) = 1
      and con.confdeltype <> 'c'
      and ns.nspname in ('public', 'storage')
      and cl.relkind = 'r'
  loop
    execute pg_catalog.format(
      'select count(*) from %I.%I where %I::text = $1',
      blocker.schema_name,
      blocker.table_name,
      blocker.column_name
    ) into remaining using uid::text;
    if remaining > 0 then
      raise exception 'account delete blocked' using errcode = 'P0001';
    end if;
  end loop;

  delete from auth.users where id = uid;

  if exists (select 1 from auth.users where id = uid) then
    raise exception 'account delete failed' using errcode = 'P0001';
  end if;
end;
$$;

revoke all on function public.delete_own_account(text, text, text) from public, anon;
grant execute on function public.delete_own_account(text, text, text) to authenticated;
alter function public.delete_own_account(text, text, text) owner to postgres;
