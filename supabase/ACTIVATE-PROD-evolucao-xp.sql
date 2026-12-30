-- UTime: registra a DATA DE ATIVAÇÃO do XP. NÃO execute sem autorização explícita do owner (SIM).
-- Pré-requisito: APPLY + VERIFY-AFTER com PODE SEGUIR.
--
-- A data é uma SEGUNDA-FEIRA futura e pode ser registrada com antecedência. Até 00:00 de
-- Brasília daquele dia nada muda no aplicativo. Nenhum dia, sequência ou semana anterior conta.
-- Enquanto a data não chega, rode de novo com outra segunda-feira para remarcar.
-- Depois que ela chega, não pode mais ser trocada.
--
-- Para outra data, mude só o que está entre aspas na linha marcada com >>>.

begin;
set local lock_timeout = '8s';

do $activate$
declare
  -- >>>
  chosen constant date := '2027-01-04';
begin
  if to_regprocedure('public.experience_activate(date)') is null or to_regprocedure('public.evolution_state()') is null then
    raise exception 'PAROU, nada mudou: o pacote de XP não está instalado por completo.';
  end if;
  if extract(isodow from chosen) <> 1 then
    raise exception 'PAROU, nada mudou: % não é uma segunda-feira.', to_char(chosen, 'DD/MM/YYYY');
  end if;
  if chosen <= public.challenge_sao_paulo_date(now()) then
    raise exception 'PAROU, nada mudou: % já chegou. Escolha a próxima segunda-feira.', to_char(chosen, 'DD/MM/YYYY');
  end if;
  perform public.experience_activate(chosen);
end;
$activate$;

commit;

select case when paused then 'PAUSADO' else 'REGISTRADO' end as resultado,
       to_char(activated_on, 'DD/MM/YYYY') as comeca_em,
       activated_on - public.challenge_sao_paulo_date(now()) as dias_que_faltam
from public.experience_settings;
