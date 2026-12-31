-- UTIME: libera a gravação do próprio perfil (nome, modalidade, boas-vindas e foto).
-- Cole o arquivo inteiro e execute uma vez. Resultado esperado: PRONTO.
-- Se aparecer PAROU, nada foi alterado: envie a mensagem ao agente.
--
-- Causa: o gatilho protect_profile_plan consulta uma função fechada para quem usa o aplicativo.
-- Ele roda com a permissão da pessoa, e o banco recusa a gravação inteira.
--
-- Única mudança: o gatilho passa a rodar com a permissão do dono (ALTER FUNCTION).
-- Não reescreve a função e não altera permissões, políticas, tabelas nem contas.
-- Pode ser executado de novo.

begin;
set local lock_timeout = '8s';
set local statement_timeout = '60s';

do $fix$
declare
  fn record;
  helper regprocedure;
  -- Único texto conhecido do gatilho. Só o nome da função consultada varia (com ou sem _email).
  known constant text := $known$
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
  $known$;
begin
  select p.oid, p.prosecdef, p.prosrc, p.proowner, coalesce(p.proconfig, '{}') as config into fn
  from pg_proc p
  where p.oid = to_regprocedure('public.protect_profile_plan()');

  if not found then
    raise exception 'PAROU, nada mudou: a função protect_profile_plan não existe.';
  end if;
  if fn.prosecdef then
    return;
  end if;

  if fn.prosrc ~* '\m(current_user|session_user|current_role|user|role|row_security|session_authorization|is_superuser|has_\w+_privilege)\M' then
    raise exception 'PAROU, nada mudou: a função decide pelo usuário do banco (current_user, role ou similar).';
  end if;
  -- Compara sem comentários e sem espaços.
  if replace(regexp_replace(regexp_replace(fn.prosrc, '--[^\n]*', '', 'g'), '\s', '', 'g'), 'has_lifetime_email(', 'has_lifetime(')
     is distinct from regexp_replace(known, '\s', '', 'g') then
    raise exception 'PAROU, nada mudou: a proteção do plano não foi reconhecida; o texto da função é diferente do conhecido.';
  end if;
  if not fn.config && array['search_path=""', 'search_path=pg_catalog', 'search_path=pg_catalog, pg_temp'] then
    raise exception 'PAROU, nada mudou: a função não tem search_path fixo e seguro.';
  end if;

  if pg_get_userbyid(fn.proowner) <> 'postgres' then
    raise exception 'PAROU, nada mudou: o dono da função é %, e deveria ser postgres.', pg_get_userbyid(fn.proowner);
  end if;
  helper := to_regprocedure('public.' || substring(fn.prosrc from 'utime_user_has_lifetime(?:_email)?') || '(uuid)');
  if helper is null
     or not has_function_privilege(fn.proowner, helper, 'execute')
     or not has_schema_privilege(fn.proowner, 'auth', 'usage')
     or not has_function_privilege(fn.proowner, 'auth.uid()', 'execute') then
    raise exception 'PAROU, nada mudou: o dono não consegue executar as funções que o gatilho consulta.';
  end if;

  -- 23 = antes de gravar, por linha, em INSERT e UPDATE.
  if not exists (
    select 1
    from pg_trigger t
    where t.tgrelid = to_regclass('public.profiles')
      and t.tgfoid = fn.oid
      and not t.tgisinternal
      and t.tgenabled in ('O', 'A')
      and (t.tgtype & 23) = 23
      and t.tgqual is null
      and t.tgattr::text = ''
  ) then
    raise exception 'PAROU, nada mudou: o gatilho do plano em profiles está ausente, desligado ou incompleto.';
  end if;
  if not (select c.relrowsecurity from pg_class c where c.oid = to_regclass('public.profiles')) then
    raise exception 'PAROU, nada mudou: a segurança por linha (RLS) de profiles está desligada.';
  end if;

  alter function public.protect_profile_plan() security definer;
end;
$fix$;

commit;

select case when p.prosecdef then 'PRONTO: o perfil pode ser salvo' else 'NÃO MUDOU' end as resultado
from pg_proc p
where p.oid = to_regprocedure('public.protect_profile_plan()');
