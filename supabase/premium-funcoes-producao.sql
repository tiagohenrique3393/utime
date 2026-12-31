-- UTime: funções de Premium como estão no banco oficial, montadas por scripts/evolucao-xp/premium-defs.mjs.
-- Uso: XP_PREMIUM_DEFS=<este arquivo> no teste scripts/evolucao-xp/premium-gate.test.ts.
set check_function_bodies = off;

create or replace function public.utime_user_is_lifetime(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $utime$
SELECT target IS NOT NULL
AND target = ANY(public.utime_lifetime_user_ids());
$utime$;
alter function public.utime_user_is_lifetime(uuid) owner to postgres;
revoke all on function public.utime_user_is_lifetime(uuid) from public, anon, authenticated, service_role;
grant execute on function public.utime_user_is_lifetime(uuid) to service_role;

create or replace function public.utime_user_has_lifetime_email(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $utime$
SELECT public.utime_user_is_lifetime(target);
$utime$;
alter function public.utime_user_has_lifetime_email(uuid) owner to postgres;
revoke all on function public.utime_user_has_lifetime_email(uuid) from public, anon, authenticated, service_role;
grant execute on function public.utime_user_has_lifetime_email(uuid) to service_role;

create or replace function public.utime_user_has_lifetime(target uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $utime$

begin
  if target is null then
    return false;
  end if;
  if target = any (public.utime_lifetime_user_ids()) then
    return true;
  end if;
  return public.utime_user_has_lifetime_email(target);
end;

$utime$;
alter function public.utime_user_has_lifetime(uuid) owner to postgres;
revoke all on function public.utime_user_has_lifetime(uuid) from public, anon, authenticated, service_role;
grant execute on function public.utime_user_has_lifetime(uuid) to service_role;

create or replace function public.utime_my_plan()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $utime$
BEGIN
RETURN public.utime_ensure_lifetime_plan(auth.uid());
END;
$utime$;
alter function public.utime_my_plan() owner to postgres;
revoke all on function public.utime_my_plan() from public, anon, authenticated, service_role;
grant execute on function public.utime_my_plan() to authenticated, service_role;

create or replace function public.utime_lifetime_user_ids()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $utime$

  select coalesce(array_agg(distinct users.id), '{}'::uuid[])
  from auth.users users
  where lower(btrim(users.email)) = any (public.utime_lifetime_emails())
     or exists (
       select 1
       from auth.identities ident
       where ident.user_id = users.id
         and lower(btrim(ident.identity_data->>'email')) = any (public.utime_lifetime_emails())
     );

$utime$;
alter function public.utime_lifetime_user_ids() owner to postgres;
revoke all on function public.utime_lifetime_user_ids() from public, anon, authenticated, service_role;

-- Endereços não aparecem aqui: a lista que o banco já tem é regravada com o texto da produção.
do $lista$
begin
  execute format('create or replace function public.utime_lifetime_emails() returns text[] language sql immutable security invoker set search_path = '''' as %L',
    'SELECT ARRAY[' || (select string_agg(quote_literal(item.endereco), ',' order by item.ordem) from unnest(public.utime_lifetime_emails()) with ordinality item(endereco, ordem)) || ']::text[];');
end;
$lista$;
alter function public.utime_lifetime_emails() owner to postgres;
revoke all on function public.utime_lifetime_emails() from public, anon, authenticated, service_role;

create or replace function public.utime_ensure_lifetime_plan(target uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $utime$
DECLARE
current_plan text;
BEGIN
IF target IS NULL THEN
RETURN 'free';
END IF;
IF public.utime_user_is_lifetime(target) THEN
RETURN 'premium';
END IF;
SELECT plan::text INTO current_plan
FROM public.profiles
WHERE user_id = target;
IF current_plan = 'premium' THEN
RETURN 'premium';
END IF;
RETURN 'free';
END;
$utime$;
alter function public.utime_ensure_lifetime_plan(uuid) owner to postgres;
revoke all on function public.utime_ensure_lifetime_plan(uuid) from public, anon, authenticated, service_role;
grant execute on function public.utime_ensure_lifetime_plan(uuid) to service_role;

create or replace function public.protect_profile_plan()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $utime$

begin
  if new.plan is null or new.plan not in ('free', 'premium') then
    new.plan := 'free';
  end if;

  if tg_op = 'UPDATE'
     and old.plan = 'premium'
     and new.plan is distinct from 'premium'
     and public.utime_user_has_lifetime(new.user_id) then
    new.plan := 'premium';
    return new;
  end if;

  if auth.uid() is null
     or current_setting('utime.allow_plan_change', true) = 'on' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.plan := 'free';
    return new;
  end if;

  new.plan := old.plan;
  return new;
end;

$utime$;
alter function public.protect_profile_plan() owner to postgres;
revoke all on function public.protect_profile_plan() from public, anon, authenticated, service_role;
grant execute on function public.protect_profile_plan() to authenticated, service_role;

create or replace function public.utime_require_premium()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $utime$
begin
if auth.uid() is null
or not coalesce(public.challenge_is_premium(auth.uid()), false) then
raise exception 'O UTime Circle é uma função Premium.';
end if;
end;
$utime$;
alter function public.utime_require_premium() owner to postgres;
revoke all on function public.utime_require_premium() from public, anon, authenticated, service_role;
grant execute on function public.utime_require_premium() to service_role;

create or replace function public.challenge_is_premium(uid uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $utime$
BEGIN
IF uid IS NULL THEN
RETURN false;
END IF;
RETURN public.utime_ensure_lifetime_plan(uid) = 'premium';
END;
$utime$;
alter function public.challenge_is_premium(uuid) owner to postgres;
revoke all on function public.challenge_is_premium(uuid) from public, anon, authenticated, service_role;
grant execute on function public.challenge_is_premium(uuid) to service_role;

reset check_function_bodies;
