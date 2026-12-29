-- UTime: RASCUNHO — reconhecer selos de contratos cumpridos ANTES da ativação.
-- NÃO EXECUTADO. Exige autorização separada do owner (SIM).
--
-- Este arquivo cria a rotina e roda só a simulação. Não concede XP em nenhum
-- caso: o selo histórico entra com 0 XP e o aplicativo não o mostra como ganho.
-- Só entram contratos com status 'concluded', data de conclusão registrada,
-- 7, 14, 21 ou 28 dias, três compromissos e todas as obrigações comprovadas
-- pelos registros. Rescindidos, substituídos e os antigos de 30 dias ficam fora.
-- Repetir não duplica: cada contrato só pode ter um selo.

create or replace function public.experience_recognize_past_seals(p_execute boolean default false)
returns table (duration_days integer, eligible bigint, created bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  active_on date;
begin
  select setting.activated_on into active_on from public.experience_settings setting;
  if active_on is null then
    raise exception 'Defina a data de ativação antes de reconhecer selos históricos.';
  end if;
  return query
  with candidates as (
    select item.id, item.user_id, item.duration_days, item.starts_on, item.ends_on, item.concluded_at
    from public.challenge_contracts item
    where item.status = 'concluded'
      and item.concluded_at is not null
      and item.ends_on < active_on
      and item.duration_days in (7, 14, 21, 28)
      and not exists (select 1 from public.user_contract_seals seal where seal.contract_id = item.id)
      and (select count(*) from public.challenge_commitments c where c.contract_id = item.id) = 3
      and exists (select 1 from public.challenge_obligations o where o.contract_id = item.id)
      and not exists (
        select 1 from public.challenge_obligations o
        where o.contract_id = item.id
          and (
            select count(*) from public.challenge_checkins k
            where k.contract_id = o.contract_id and k.pillar = o.pillar
              and k.date_key between o.window_start and o.window_end
          ) < o.required_count
      )
  ),
  written as (
    insert into public.user_contract_seals (
      user_id, contract_id, duration_days, starts_on, ends_on, concluded_at, xp, origin
    )
    select c.user_id, c.id, c.duration_days, c.starts_on, c.ends_on, c.concluded_at, 0, 'historical'
    from candidates c
    where p_execute
    order by c.ends_on, c.id
    on conflict (contract_id) do nothing
    returning user_contract_seals.duration_days
  )
  select kinds.days,
         (select count(*) from candidates c where c.duration_days = kinds.days),
         (select count(*) from written w where w.duration_days = kinds.days)
  from (values (7), (14), (21), (28)) as kinds(days);
end;
$$;

revoke all on function public.experience_recognize_past_seals(boolean) from public, anon, authenticated;
alter function public.experience_recognize_past_seals(boolean) owner to postgres;

-- Simulação: mostra quantos seriam reconhecidos, sem gravar.
select * from public.experience_recognize_past_seals(false);

-- Execução real, só com autorização:
-- select * from public.experience_recognize_past_seals(true);
