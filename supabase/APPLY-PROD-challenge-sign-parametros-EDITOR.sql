-- UTIME: corrige os nomes usados dentro da assinatura do contrato (challenge_sign).
-- SÓ execute se DIAGNOSE-PROD-assinatura-e-perfil-READ-ONLY.sql responder CORRIGIR para a assinatura.
--
-- Causa: a versão do repositório lê os campos enviados pelo aplicativo como sign_fn.<campo>.
-- No Postgres, esse rótulo só alcança as variáveis do bloco; os parâmetros pertencem ao
-- nome da função. Toda assinatura falha com: missing FROM-clause entry for table "sign_fn".
--
-- As regras do contrato não mudam: validações, prazos, metas e textos são os mesmos.
-- Pode ser executado de novo. Não altera contratos existentes nem as permissões da função.

begin;
set local lock_timeout = '8s';
set local statement_timeout = '60s';

create or replace function public.challenge_sign(
  client_key uuid,
  duration_days integer,
  commitments jsonb,
  signature_mode text,
  signature_text text,
  signature_strokes jsonb,
  accepted boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
<<sign_fn>>
declare
  actor uuid := auth.uid();
  today date;
  existing uuid;
  obligations jsonb;
  item jsonb;
  created uuid;
  points int := 0;
  stroke jsonb;
  point jsonb;
  usable boolean := false;
begin
  if sign_fn.actor is null then
    raise exception 'Entre na sua conta para assinar.';
  end if;
  if not public.challenge_is_premium(sign_fn.actor) then
    raise exception 'Desafios é uma função Premium.';
  end if;
  if challenge_sign.accepted is not true then
    raise exception 'Confirme que leu e aceitou o contrato.';
  end if;
  select contract.id into existing
  from public.challenge_contracts contract
  where contract.user_id = sign_fn.actor and contract.client_key = challenge_sign.client_key;
  if existing is not null then
    return existing;
  end if;
  perform public.settle_challenge_contracts();
  if exists (select 1 from public.challenge_contracts contract where contract.user_id = sign_fn.actor and contract.status = 'active') then
    raise exception 'Encerre o contrato ativo antes de assinar outro.';
  end if;
  if challenge_sign.signature_mode = 'typed' then
    if challenge_sign.signature_strokes is not null or char_length(btrim(coalesce(challenge_sign.signature_text, ''))) < 2 or char_length(btrim(challenge_sign.signature_text)) > 80 then
      raise exception 'Digite o nome completo para assinar.';
    end if;
  elsif challenge_sign.signature_mode = 'touch' then
    if challenge_sign.signature_text is not null or jsonb_typeof(challenge_sign.signature_strokes) <> 'array' then
      raise exception 'Desenhe a assinatura na tela.';
    end if;
    for stroke in select value from jsonb_array_elements(challenge_sign.signature_strokes) loop
      if jsonb_typeof(stroke) <> 'array' then
        raise exception 'Desenhe a assinatura na tela.';
      end if;
      if jsonb_array_length(stroke) >= 2 then
        usable := true;
      end if;
      for point in select value from jsonb_array_elements(stroke) loop
        points := points + 1;
        if points > 4000
          or jsonb_typeof(point) <> 'object'
          or (point->>'x') !~ '^[0-9]+(\.[0-9]+)?$'
          or (point->>'y') !~ '^[0-9]+(\.[0-9]+)?$'
          or (point->>'x')::numeric < 0 or (point->>'x')::numeric > 1
          or (point->>'y')::numeric < 0 or (point->>'y')::numeric > 1 then
          raise exception 'Desenhe a assinatura na tela.';
        end if;
      end loop;
    end loop;
    if not usable then
      raise exception 'Desenhe a assinatura na tela.';
    end if;
  else
    raise exception 'Escolha assinar na tela ou digitar o nome.';
  end if;
  today := public.challenge_sao_paulo_date(now());
  obligations := public.challenge_build_obligations(today, challenge_sign.duration_days, challenge_sign.commitments);
  insert into public.challenge_contracts (
    user_id, client_key, status, duration_days, starts_on, ends_on, clause_version,
    signature_mode, signature_text, signature_strokes, accepted
  ) values (
    sign_fn.actor, challenge_sign.client_key, 'active', challenge_sign.duration_days, today, today + (challenge_sign.duration_days - 1), 'desafios-1',
    challenge_sign.signature_mode,
    case when challenge_sign.signature_mode = 'typed' then btrim(challenge_sign.signature_text) else null end,
    case when challenge_sign.signature_mode = 'touch' then challenge_sign.signature_strokes else null end,
    true
  ) returning id into created;
  for item in select value from jsonb_array_elements(challenge_sign.commitments) loop
    insert into public.challenge_commitments (
      contract_id, user_id, pillar, body, frequency_kind, weekdays, weekly_times, deadline_on
    ) values (
      created,
      sign_fn.actor,
      item->>'pillar',
      btrim(item->>'text'),
      item#>>'{frequency,kind}',
      case
        when item#>>'{frequency,kind}' = 'weekdays' then (
          select coalesce(array_agg(distinct value::smallint), array[]::smallint[])
          from jsonb_array_elements_text(item#>'{frequency,days}') as value
          where value ~ '^[0-6]$'
        )
        else null
      end,
      case when item#>>'{frequency,kind}' = 'weekly' then (item#>>'{frequency,times}')::int else null end,
      case when item#>>'{frequency,kind}' = 'deadline' then (item#>>'{frequency,date}')::date else null end
    );
  end loop;
  for item in select value from jsonb_array_elements(obligations) loop
    insert into public.challenge_obligations (
      contract_id, user_id, pillar, due_on, window_start, window_end, required_count
    ) values (
      created,
      sign_fn.actor,
      item->>'pillar',
      (item->>'dueOn')::date,
      (item->>'windowStart')::date,
      (item->>'windowEnd')::date,
      (item->>'requiredCount')::int
    );
  end loop;
  delete from public.challenge_drafts draft where draft.user_id = sign_fn.actor;
  return created;
exception
  when unique_violation then
    select contract.id into existing
    from public.challenge_contracts contract
    where contract.user_id = sign_fn.actor and contract.client_key = challenge_sign.client_key;
    if existing is not null then
      return existing;
    end if;
    raise;
end;
$$;

commit;
