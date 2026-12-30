-- UTime: APPLY do XP, PARTE 3 DE 7. NÃO execute sem autorização explícita do owner (SIM).
-- Gerado por scripts/evolucao-xp/split-apply.mjs a partir de APPLY-PROD-evolucao-xp.sql. Não edite.
-- Cole o arquivo inteiro numa consulta nova. Resultado esperado: PARTE 3 DE 7 OK.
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
    select exists (select 1 from public.utime_schema_migrations where id = 'evolucao-xp-1-parte-2') into ready;
  end if;
  if not ready then
    raise exception 'PAROU, nada mudou: rode antes a parte 2 de 7.';
  end if;
end;
$ordem$;

-- -----------------------------------------------------------------------------
-- 2) Tabelas. RLS ligado e nenhum acesso direto do cliente: leitura só pelas
--    funções evolution_*, que usam auth.uid(). Toda chave para auth.users é
--    ON DELETE CASCADE, para delete_own_account() continuar funcionando.
-- -----------------------------------------------------------------------------
create table if not exists public.experience_settings (
  singleton boolean primary key default true,
  activated_on date,
  paused boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint experience_settings_single check (singleton)
);
alter table public.experience_settings enable row level security;
insert into public.experience_settings (singleton) values (true) on conflict (singleton) do nothing;

create table if not exists public.user_experience (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance bigint not null default 0,
  level integer not null default 1,
  started_on date not null,
  last_closed_on date not null,
  last_ranking_week date,
  streak_days integer not null default 0,
  streak_started_on date,
  updated_at timestamptz not null default now(),
  constraint user_experience_balance check (balance >= 0),
  constraint user_experience_level check (level between 1 and 10),
  constraint user_experience_streak check (
    (streak_days = 0 and streak_started_on is null)
    or (streak_days > 0 and streak_started_on is not null)
  )
);
alter table public.user_experience enable row level security;

create table if not exists public.experience_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null,
  idempotency_key text not null,
  xp integer not null,
  balance_after bigint not null,
  reference_date date not null,
  period_start date,
  period_end date,
  occurred_at timestamptz not null,
  confirmed_at timestamptz not null,
  rule_version text not null,
  batch_id uuid not null,
  metadata jsonb not null default '{}'::jsonb,
  constraint experience_events_category check (
    category in ('daily_habits', 'daily_balance', 'consistency_bonus', 'contract_completed', 'weekly_ranking')
  ),
  constraint experience_events_xp check (xp > 0),
  constraint experience_events_once unique (user_id, idempotency_key)
);
alter table public.experience_events enable row level security;
create index if not exists experience_events_user_date_idx
  on public.experience_events (user_id, reference_date);
create index if not exists experience_events_user_id_idx
  on public.experience_events (user_id, id desc);

create table if not exists public.user_level_history (
  user_id uuid not null references auth.users (id) on delete cascade,
  level integer not null,
  reached_on date not null,
  confirmed_at timestamptz not null,
  balance bigint not null,
  event_id bigint references public.experience_events (id) on delete cascade,
  primary key (user_id, level),
  constraint user_level_history_level check (level between 1 and 10)
);
alter table public.user_level_history enable row level security;

create table if not exists public.user_contract_seals (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  contract_id uuid not null references public.challenge_contracts (id) on delete cascade,
  duration_days integer not null,
  starts_on date not null,
  ends_on date not null,
  concluded_at timestamptz not null,
  xp integer not null default 0,
  origin text not null,
  event_id bigint references public.experience_events (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_contract_seals_once unique (contract_id),
  constraint user_contract_seals_duration check (duration_days in (7, 14, 21, 28)),
  constraint user_contract_seals_origin check (
    (origin = 'earned' and xp > 0 and event_id is not null)
    or (origin = 'historical' and xp = 0 and event_id is null)
  )
);
alter table public.user_contract_seals enable row level security;
create index if not exists user_contract_seals_user_idx
  on public.user_contract_seals (user_id, duration_days, ends_on desc);

create table if not exists public.experience_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  planned integer not null,
  done integer not null,
  pillars jsonb not null,
  qualified boolean not null,
  closed_at timestamptz not null,
  primary key (user_id, day)
);
alter table public.experience_days enable row level security;

create table if not exists public.experience_presentations (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  ref bigint not null,
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  constraint experience_presentations_kind check (kind in ('seal', 'level')),
  constraint experience_presentations_once unique (user_id, kind, ref)
);
alter table public.experience_presentations enable row level security;
create index if not exists experience_presentations_pending_idx
  on public.experience_presentations (user_id) where seen_at is null;

-- Registro das execuções automáticas, sem identificar pessoas. Guarda 90 dias.
create table if not exists public.experience_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null,
  finished_at timestamptz not null,
  processed integer not null,
  failed integer not null,
  finished_all boolean not null,
  error text
);
alter table public.experience_runs enable row level security;

do $lockdown$
declare
  item text;
begin
  foreach item in array array[
    'experience_settings', 'user_experience', 'experience_events', 'user_level_history',
    'user_contract_seals', 'experience_days', 'experience_presentations', 'experience_runs'
  ] loop
    execute format('revoke all on table public.%I from public, anon, authenticated', item);
  end loop;
end;
$lockdown$;
revoke all on sequence public.experience_events_id_seq from public, anon, authenticated;
revoke all on sequence public.user_contract_seals_id_seq from public, anon, authenticated;
revoke all on sequence public.experience_presentations_id_seq from public, anon, authenticated;
revoke all on sequence public.experience_runs_id_seq from public, anon, authenticated;

-- Extrato, níveis, selos e dias fechados não são editáveis. A exclusão só passa
-- na exclusão de conta: com o GUC de delete_own_account ou quando a conta já
-- saiu de auth.users (exclusão pelo painel, em cascata).
create or replace function public.experience_guard_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and (
    coalesce(pg_catalog.current_setting('utime.allow_account_purge', true), '') = '1'
    or not exists (select 1 from auth.users account where account.id = old.user_id)
  ) then
    return old;
  end if;
  raise exception 'experience history is immutable';
end;
$$;

do $guards$
declare
  item text;
begin
  foreach item in array array['experience_events', 'user_level_history', 'user_contract_seals', 'experience_days'] loop
    execute format('drop trigger if exists %I on public.%I', item || '_guard', item);
    execute format(
      'create trigger %I before update or delete on public.%I for each row execute function public.experience_guard_history()',
      item || '_guard', item
    );
  end loop;
end;
$guards$;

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

insert into public.utime_schema_migrations (id) values ('evolucao-xp-1-parte-3') on conflict (id) do nothing;

commit;

select 'PARTE 3 DE 7 OK' as resultado;
