-- UTIME: libera a gravação do próprio perfil (nome, modalidade, boas-vindas e foto).
-- SÓ execute se DIAGNOSE-PROD-assinatura-e-perfil-READ-ONLY.sql responder CORRIGIR para o perfil.
--
-- Causa: o gatilho protect_profile_plan consulta utime_user_has_lifetime, função fechada para
-- quem usa o aplicativo. O gatilho roda com a permissão da pessoa e o banco recusa a gravação:
-- permission denied for function utime_user_has_lifetime.
--
-- O gatilho passa a rodar com a permissão do dono. O texto dele não muda: o plano continua
-- protegido, o Premium vitalício continua garantido e as funções fechadas continuam fechadas.
-- Pode ser executado de novo. Não altera nenhuma conta.

begin;
set local lock_timeout = '8s';
set local statement_timeout = '60s';

alter function public.protect_profile_plan() security definer;

commit;
