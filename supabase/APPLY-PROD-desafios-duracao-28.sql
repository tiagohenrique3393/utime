-- =============================================================================
-- UTime | Desafios Premium: duração 30 → 28 (novos contratos)
-- =============================================================================
-- Projeto: svsxqpejzqejcvlshost (oficial)
--
-- Justificativa:
--   • Novas assinaturas: opções 7 / 14 / 21 / 28 (4 semanas × 7).
--   • Contratos já assinados/ativos/concluídos/rescindidos com 30: PRESERVADOS.
--   • Rascunhos com 30: duração limpa (NULL) — usuário escolhe de novo; sem rewrite
--     de contratos.
--
-- Segurança / impacto:
--   • Não destrutivo em challenge_contracts (nenhum UPDATE/DELETE de contratos).
--   • Constraint de contratos passa a aceitar 28 e continua aceitando 30 históricos.
--   • challenge_build_obligations (única porta de criação) rejeita 30 e aceita 28.
--   • Idempotente.
--
-- Como usar: colar este arquivo inteiro no SQL Editor do Supabase → Run
-- =============================================================================

begin;

create table if not exists public.utime_schema_migrations (
  id text primary key,
  applied_at timestamptz not null default now()
);

alter table public.utime_schema_migrations enable row level security;
revoke all on table public.utime_schema_migrations from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 1) Contratos: permitir 28 + preservar 30 legado
-- -----------------------------------------------------------------------------
alter table public.challenge_contracts
  drop constraint if exists challenge_contracts_duration;

alter table public.challenge_contracts
  add constraint challenge_contracts_duration
  check (duration_days in (7, 14, 21, 28, 30));

-- -----------------------------------------------------------------------------
-- 2) Rascunhos: limpar seleção 30 (não afeta contratos) e restringir a novas opções
-- -----------------------------------------------------------------------------
update public.challenge_drafts
set duration_days = null,
    updated_at = now()
where duration_days = 30;

alter table public.challenge_drafts
  drop constraint if exists challenge_drafts_duration;

alter table public.challenge_drafts
  add constraint challenge_drafts_duration
  check (duration_days is null or duration_days in (7, 14, 21, 28));

-- -----------------------------------------------------------------------------
-- 3) Função de obrigações: só 7/14/21/28 para NOVOS contratos
-- -----------------------------------------------------------------------------
create or replace function public.challenge_build_obligations(starts_on date, duration_days integer, commitments jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  ends_on date := starts_on + (duration_days - 1);
  item jsonb;
  kind text;
  pillar text;
  body text;
  seen text[] := array[]::text[];
  days int[];
  raw_times text;
  times int;
  raw_deadline text;
  deadline date;
  cursor date;
  monday date;
  dow int;
  window_start date;
  window_end date;
  day_count int;
  matched int;
  obligations jsonb := '[]'::jsonb;
begin
  if duration_days not in (7, 14, 21, 28) then
    raise exception 'Escolha uma duração de 7, 14, 21 ou 28 dias.';
  end if;
  if jsonb_typeof(commitments) <> 'array' or jsonb_array_length(commitments) <> 3 then
    raise exception 'Informe os três compromissos.';
  end if;
  for item in select value from jsonb_array_elements(commitments) loop
    pillar := item->>'pillar';
    body := btrim(coalesce(item->>'text', ''));
    kind := item#>>'{frequency,kind}';
    if pillar not in ('corpo', 'mente', 'espirito') or pillar = any (seen) then
      raise exception 'Os três pilares são obrigatórios.';
    end if;
    seen := seen || pillar;
    if char_length(body) < 1 or char_length(body) > 120 then
      raise exception 'Escreva cada compromisso com até 120 caracteres.';
    end if;
    if kind = 'daily' then
      cursor := starts_on;
      while cursor <= ends_on loop
        obligations := obligations || jsonb_build_array(jsonb_build_object(
          'pillar', pillar, 'dueOn', cursor, 'windowStart', cursor, 'windowEnd', cursor, 'requiredCount', 1
        ));
        cursor := cursor + 1;
      end loop;
    elsif kind = 'weekdays' then
      select coalesce(array_agg(distinct value::int), array[]::int[])
        into days
      from jsonb_array_elements_text(coalesce(item#>'{frequency,days}', '[]'::jsonb)) as value
      where value ~ '^[0-6]$';
      if coalesce(cardinality(days), 0) = 0 then
        raise exception 'Escolha ao menos um dia da semana.';
      end if;
      matched := 0;
      cursor := starts_on;
      while cursor <= ends_on loop
        dow := extract(dow from cursor)::int;
        if dow = any (days) then
          matched := matched + 1;
          obligations := obligations || jsonb_build_array(jsonb_build_object(
            'pillar', pillar, 'dueOn', cursor, 'windowStart', cursor, 'windowEnd', cursor, 'requiredCount', 1
          ));
        end if;
        cursor := cursor + 1;
      end loop;
      if matched = 0 then
        raise exception 'Nenhum dia escolhido cai dentro do período.';
      end if;
    elsif kind = 'weekly' then
      raw_times := item#>>'{frequency,times}';
      if raw_times is null or raw_times !~ '^[1-7]$' then
        raise exception 'Informe de 1 a 7 vezes por semana.';
      end if;
      times := raw_times::int;
      monday := starts_on - ((extract(dow from starts_on)::int + 6) % 7);
      while monday <= ends_on loop
        window_start := greatest(monday, starts_on);
        window_end := least(monday + 6, ends_on);
        if window_start <= window_end then
          day_count := (window_end - window_start) + 1;
          obligations := obligations || jsonb_build_array(jsonb_build_object(
            'pillar', pillar,
            'dueOn', window_end,
            'windowStart', window_start,
            'windowEnd', window_end,
            'requiredCount', least(times, day_count)
          ));
        end if;
        monday := monday + 7;
      end loop;
    elsif kind = 'deadline' then
      raw_deadline := item#>>'{frequency,date}';
      if raw_deadline is null or raw_deadline !~ '^\d{4}-\d{2}-\d{2}$' then
        raise exception 'Escolha um prazo dentro do período.';
      end if;
      deadline := raw_deadline::date;
      if deadline < starts_on or deadline > ends_on then
        raise exception 'Escolha um prazo dentro do período.';
      end if;
      obligations := obligations || jsonb_build_array(jsonb_build_object(
        'pillar', pillar, 'dueOn', deadline, 'windowStart', starts_on, 'windowEnd', deadline, 'requiredCount', 1
      ));
    else
      raise exception 'Defina a frequência de cada compromisso.';
    end if;
  end loop;
  if not ('corpo' = any (seen) and 'mente' = any (seen) and 'espirito' = any (seen)) then
    raise exception 'Informe os três compromissos.';
  end if;
  return obligations;
end;
$$;

revoke all on function public.challenge_build_obligations(date, integer, jsonb) from public, anon, authenticated;

insert into public.utime_schema_migrations (id)
values ('desafios-duracao-28-2026-12-07')
on conflict (id) do nothing;

commit;

-- =============================================================================
-- VERIFY (somente leitura — rodar após o APPLY)
-- =============================================================================
-- select conname, pg_get_constraintdef(oid)
-- from pg_constraint
-- where conrelid in ('public.challenge_contracts'::regclass, 'public.challenge_drafts'::regclass)
--   and conname like '%duration%';
--
-- select pg_get_functiondef('public.challenge_build_obligations(date,integer,jsonb)'::regprocedure)
--   like '%7, 14, 21, 28%' as accepts_28,
--   pg_get_functiondef('public.challenge_build_obligations(date,integer,jsonb)'::regprocedure)
--   like '%ou 30 dias%' as still_mentions_30_new;
--
-- select count(*) filter (where duration_days = 30) as contracts_30_preserved,
--        count(*) filter (where duration_days = 28) as contracts_28
-- from public.challenge_contracts;
