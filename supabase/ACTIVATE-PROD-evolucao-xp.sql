-- UTime: LIGA o XP hoje. NÃO execute sem autorização explícita do owner (SIM).
-- Pré-requisito: VERIFY-AFTER com PODE SEGUIR e site novo conferido.
-- Cole o arquivo inteiro, sem mudar nada. Resultado esperado: ATIVO, com a data de hoje em Brasília.
--
-- A data vem do relógio do banco. Colado depois da meia-noite, vale o dia novo.
-- O dia de hoje conta inteiro e o XP dele entra depois da meia-noite. Dias anteriores não contam.
-- Depois de ATIVO, a data não muda mais, e rodar de novo só avisa que já está ligado.
--
-- Para agendar em vez de ligar hoje, troque null por uma data na linha marcada com >>>,
-- por exemplo: date '2027-01-04'. O resultado será AGENDADO, e dá para remarcar até a data chegar.

begin;
set local lock_timeout = '8s';

do $activate$
declare
  -- >>>
  chosen constant date := null;
  today constant date := public.challenge_sao_paulo_date(now());
  installed boolean := false;
  since date;
begin
  if to_regclass('public.utime_schema_migrations') is not null then
    select exists (select 1 from public.utime_schema_migrations where id = 'evolucao-xp-1') into installed;
  end if;
  if not installed or to_regprocedure('public.experience_activate(date)') is null
     or to_regprocedure('public.evolution_state()') is null then
    raise exception 'PAROU, nada mudou: o pacote de XP não está instalado por completo.';
  end if;
  if chosen < today then
    raise exception 'PAROU, nada mudou: % já passou.', to_char(chosen, 'DD/MM/YYYY');
  end if;
  -- A trava faz a segunda execução simultânea esperar e encontrar a data já gravada.
  select activated_on into since from public.experience_settings for update;
  if since <= today then
    raise exception 'PAROU, nada mudou: o XP já está ATIVO desde %.', to_char(since, 'DD/MM/YYYY');
  end if;
  perform public.experience_activate(coalesce(chosen, today));
end;
$activate$;

commit;

select case when paused then 'PAUSADO'
            when activated_on <= public.challenge_sao_paulo_date(now()) then 'ATIVO'
            else 'AGENDADO' end as resultado,
       to_char(activated_on, 'DD/MM/YYYY') as comeca_em,
       to_char(updated_at at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI:SS') as registrado_em_brasilia
from public.experience_settings;
