-- UTIME: desfaz APPLY-PROD-protect-profile-plan-definer-EDITOR.sql.
-- ATENÇÃO: o erro original volta. Ninguém conseguirá salvar nome, modalidade, boas-vindas e foto.
-- Nenhum dado é perdido: o que já foi salvo continua salvo, e os planos não mudam.
-- Resultado esperado: DESFEITO.

begin;
set local lock_timeout = '8s';
set local statement_timeout = '60s';

alter function public.protect_profile_plan() security invoker;

commit;

select case when p.prosecdef then 'NÃO MUDOU' else 'DESFEITO: o erro ao salvar o perfil voltou' end as resultado
from pg_proc p
where p.oid = to_regprocedure('public.protect_profile_plan()');
