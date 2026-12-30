/// <reference types="node" />
/**
 * Correção do gatilho protect_profile_plan nas três variantes do repositório:
 * antes, depois e após desfazer. Só Postgres LOCAL. Em load-supabase-like.sh, "postgres" não é superusuário.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

import { as, psql, q, root, useDatabase } from './harness';

useDatabase(false);

const read = (name: string) => readFileSync(resolve(root, 'supabase', name), 'utf8');
// Uma única mensagem com o arquivo inteiro, como faz o SQL Editor.
const paste = (name: string, suffix = '') => q(read(name).trimEnd().replace(/;$/, `${suffix};`));
const APPLY = 'APPLY-PROD-protect-profile-plan-definer-EDITOR.sql';
const ROLLBACK = 'ROLLBACK-PROD-protect-profile-plan-definer-EDITOR.sql';
const VERIFY = 'VERIFY-PROD-protect-profile-plan-definer-READ-ONLY.sql';
const variants = ['premium-plan-rpc.sql', 'APPLY-PROD-sleep-mood.sql', 'premium-lifetime-uuid-pin.sql'];
const load = (variant: string) => psql(['-f', resolve(root, 'supabase', variant)]);
const failures = (suffix = '') => paste(VERIFY, suffix).split('\n').filter((line) => line.endsWith('|FALHA')).map((line) => Number(line.split('|')[0]));

type Kind = 'free' | 'premium' | 'lifetime';
function person(kind: Kind = 'free') {
  const id = randomUUID();
  const email = kind === 'lifetime' ? '(public.utime_lifetime_emails())[1]' : `'${id}@example.test'`;
  if (kind === 'lifetime') q(`delete from auth.users where email = ${email}`);
  q(`insert into auth.users (id, email) values ('${id}', ${email})`);
  q(`update public.profiles set first_name = 'Original', plan = '${kind === 'free' ? 'free' : 'premium'}' where user_id = '${id}'`);
  return id;
}
const plan = (id: string) => q(`select plan from public.profiles where user_id = '${id}'`) || 'sem perfil';
const row = (id: string, columns: string) => q(`select ${columns} from public.profiles where user_id = '${id}'`);

function attempt(action: () => string) {
  try {
    return action();
  } catch (error: any) {
    const text = String(error.stderr ?? error);
    if (/permission denied for function utime_user_has_lifetime/.test(text)) return 'ERRO DO GATILHO';
    if (/row-level security/.test(text)) return 'recusado: RLS';
    if (/permission denied for (table|function)/.test(text)) return 'recusado: permissão';
    return text.split('\n')[0];
  }
}
const save = (id: string, values: string, target = id) => as(id, `update public.profiles set ${values} where user_id = '${target}'`);
const service = (sql: string) => as(null, sql, 'service_role');
const without = (id: string) => q(`delete from public.profiles where user_id = '${id}'`);

/** [caso, resultado com o erro, resultado com a correção] */
type Scenario = [string, () => string, string, string];
const TRIGGER = 'ERRO DO GATILHO';
const scenarios: Scenario[] = [
  ['salvar nome', () => { const id = person(); save(id, "first_name = 'Novo'"); return row(id, 'first_name'); }, TRIGGER, 'Novo'],
  ['salvar modalidade', () => { const id = person(); save(id, "journey = 'womantime'"); return row(id, 'journey'); }, TRIGGER, 'womantime'],
  ['salvar foto', () => { const id = person(); save(id, `avatar_path = '${id}/${randomUUID()}.webp'`); return row(id, 'avatar_path is not null'); }, TRIGGER, 't'],
  ['remover foto', () => { const id = person(); save(id, 'avatar_path = null'); return 'ok'; }, TRIGGER, 'ok'],
  ['concluir boas-vindas', () => { const id = person(); save(id, "first_name = 'Ana', journey = 'metime', goals = array['corpo'], onboarding_completed = true"); return row(id, 'first_name, journey, goals, onboarding_completed, plan'); }, TRIGGER, 'Ana|metime|{corpo}|t|free'],
  ['espelhar aceite dos termos', () => { const id = person(); save(id, "terms_version = '1', privacy_version = '1', terms_accepted_at = now(), privacy_acknowledged_at = now()"); return row(id, 'terms_version'); }, TRIGGER, '1'],
  ['criar o próprio perfil', () => { const id = person(); without(id); as(id, `insert into public.profiles (user_id, first_name) values ('${id}', 'Criado')`); return row(id, 'first_name, plan'); }, TRIGGER, 'Criado|free'],
  ['upsert do próprio perfil', () => { const id = person(); as(id, `insert into public.profiles (user_id, first_name) values ('${id}', 'Upsert') on conflict (user_id) do update set first_name = excluded.first_name`); return row(id, 'first_name, plan'); }, TRIGGER, 'Upsert|free'],

  ['gratuito tenta premium por UPDATE', () => { const id = person(); save(id, "plan = 'premium'"); return plan(id); }, TRIGGER, 'free'],
  ['gratuito tenta premium por INSERT', () => { const id = person(); without(id); as(id, `insert into public.profiles (user_id, plan) values ('${id}', 'premium')`); return plan(id); }, TRIGGER, 'free'],
  ['gratuito tenta premium por upsert', () => { const id = person(); as(id, `insert into public.profiles (user_id, plan) values ('${id}', 'premium') on conflict (user_id) do update set plan = excluded.plan`); return plan(id); }, TRIGGER, 'free'],
  ['premium salva e continua premium', () => { const id = person('premium'); save(id, "first_name = 'Novo'"); return row(id, 'first_name, plan'); }, TRIGGER, 'Novo|premium'],
  ['premium tenta virar gratuito', () => { const id = person('premium'); save(id, "plan = 'free'"); return plan(id); }, TRIGGER, 'premium'],
  ['vitalício salva e continua premium', () => { const id = person('lifetime'); save(id, "first_name = 'Novo'"); return row(id, 'first_name, plan'); }, TRIGGER, 'Novo|premium'],
  ['vitalício tenta virar gratuito', () => { const id = person('lifetime'); save(id, "plan = 'free'"); return plan(id); }, TRIGGER, 'premium'],
  // Só com SQL direto. A API não oferece set_config; ver o teste das funções expostas.
  ['SQL direto com a chave interna ligada', () => { const id = person(); as(id, `set local "utime.allow_plan_change" to 'on'; update public.profiles set plan = 'premium' where user_id = '${id}'`); return plan(id); }, TRIGGER, 'premium'],

  ['alterar o perfil de outra pessoa', () => { const other = person(); save(person(), "first_name = 'Invasor'", other); return row(other, 'first_name'); }, 'Original', 'Original'],
  ['criar perfil para outra pessoa', () => { const other = person(); without(other); as(person(), `insert into public.profiles (user_id) values ('${other}')`); return 'gravou'; }, TRIGGER, 'recusado: RLS'],
  ['passar o próprio perfil para outra pessoa', () => { const other = person(); without(other); save(person(), `user_id = '${other}'`); return 'gravou'; }, TRIGGER, 'recusado: RLS'],
  ['visitante altera perfil', () => { const id = person(); return as(null, `update public.profiles set first_name = 'X' where user_id = '${id}'`, 'anon') || 'gravou'; }, 'recusado: permissão', 'recusado: permissão'],
  ['visitante cria perfil', () => as(null, `insert into public.profiles (user_id) values ('${randomUUID()}')`, 'anon') || 'gravou', 'recusado: permissão', 'recusado: permissão'],
  ['pessoa consulta a função do vitalício', () => as(person(), `select public.utime_user_has_lifetime_email('${randomUUID()}')`), TRIGGER, TRIGGER],

  ['servidor concede premium', () => { const id = person(); service(`update public.profiles set plan = 'premium' where user_id = '${id}'`); return plan(id); }, 'premium', 'premium'],
  ['servidor concede premium por upsert', () => { const id = person(); without(id); service(`insert into public.profiles (user_id, plan) values ('${id}', 'premium') on conflict (user_id) do update set plan = excluded.plan`); return plan(id); }, 'premium', 'premium'],
  ['servidor encerra premium comum', () => { const id = person('premium'); service(`update public.profiles set plan = 'free' where user_id = '${id}'`); return plan(id); }, 'free', 'free'],
  ['servidor tenta encerrar vitalício', () => { const id = person('lifetime'); service(`update public.profiles set plan = 'free' where user_id = '${id}'`); return plan(id); }, 'premium', 'premium'],

  ['cadastro cria perfil gratuito', () => { const id = randomUUID(); q(`insert into auth.users (id, email) values ('${id}', '${id}@example.test')`); return plan(id); }, 'free', 'free'],
  ['utime_ensure_lifetime_plan repara o vitalício', () => { const id = person('lifetime'); without(id); q(`insert into public.profiles (user_id) values ('${id}')`); return `${plan(id)} > ${q(`select public.utime_ensure_lifetime_plan('${id}')`)} > ${plan(id)}`; }, 'free > premium > premium', 'free > premium > premium'],
  ['utime_my_plan do vitalício', () => { const id = person('lifetime'); without(id); return `${as(id, 'select public.utime_my_plan()')} > ${plan(id)}`; }, 'premium > premium', 'premium > premium'],
  ['utime_my_plan do gratuito', () => { const id = person(); return `${as(id, 'select public.utime_my_plan()')} > ${plan(id)}`; }, 'free > free', 'free > free'],
  ['salvar bio', () => { const id = person(); as(id, "select public.profile_set_bio('Minha bio')"); return row(id, 'bio'); }, 'Minha bio', 'Minha bio'],
  ['salvar nome de usuário', () => { const id = person(); const handle = `p${id.slice(0, 8)}`; return String(as(id, `select public.profile_set_handle('${handle}')`) === handle); }, 'true', 'true'],
  ['premium acessa Desafios', () => String(JSON.parse(as(person('premium'), 'select public.challenge_state()')).plan), 'premium', 'premium'],
  ['gratuito não acessa Desafios', () => String(JSON.parse(as(person(), 'select public.challenge_state()')).plan), 'free', 'free'],
  ['enviar arquivo da foto', () => { const id = person(); as(id, `insert into storage.objects (bucket_id, name, owner) values ('avatars', '${id}/${randomUUID()}.webp', '${id}')`); return 'ok'; }, 'ok', 'ok'],
  ['excluir a própria conta', () => { const id = person('premium'); as(id, "select public.delete_own_account('prefer_not', null, '1')"); return q(`select (select count(*) from auth.users where id = '${id}') + (select count(*) from public.profiles where user_id = '${id}')`); }, '0', '0'],
];
const outcomes = () => Object.fromEntries(scenarios.map(([name, action]) => [name, attempt(action)]));
const expected = (fixed: boolean) => Object.fromEntries(scenarios.map(([name, , broken, ok]) => [name, fixed ? ok : broken]));

/** Tudo o que a correção não pode tocar. xmin muda se uma linha for regravada. */
const snapshot = () => q(`
  select 'linhas', count(*)::text, md5(coalesce(string_agg(p.xmin::text || p.ctid::text || p::text, '|' order by p.user_id), '')) from public.profiles p
  union all select 'permissões', count(*)::text, md5(string_agg(c.relname || coalesce(c.relacl::text, '') || c.relrowsecurity, '|' order by c.oid)) from pg_class c where c.relnamespace = 'public'::regnamespace
  union all select 'colunas', count(*)::text, md5(string_agg(a.attrelid::text || a.attname || coalesce(a.attacl::text, ''), '|' order by a.attrelid, a.attnum)) from pg_attribute a where a.attrelid = 'public.profiles'::regclass
  union all select 'políticas', count(*)::text, md5(string_agg(p::text, '|' order by p.oid)) from pg_policy p
  union all select 'gatilhos', count(*)::text, md5(string_agg(t.tgenabled::text || pg_get_triggerdef(t.oid), '|' order by t.oid)) from pg_trigger t where not t.tgisinternal
  union all select 'funções', count(*)::text, md5(string_agg(p.oid::text || p.prosrc || p.proowner || coalesce(p.proacl::text, '') || coalesce(p.proconfig::text, '') || case when p.proname = 'protect_profile_plan' then '' else p.prosecdef::text end, '|' order by p.oid)) from pg_proc p where p.pronamespace = 'public'::regnamespace`);

for (const variant of variants) {
  test(`${variant}: antes, depois e desfeito`, () => {
    load(variant);
    person('premium');
    person('lifetime');
    assert.deepEqual(failures(), [1], 'antes, só a linha 1 falha');
    assert.deepEqual(outcomes(), expected(false), 'antes');

    const before = snapshot();
    assert.match(paste(APPLY), /^PRONTO/);
    assert.equal(snapshot(), before, 'a correção não toca em dados, permissões, políticas nem gatilhos');
    assert.deepEqual(failures(), []);
    assert.deepEqual(failures(' limit 100'), []);
    assert.deepEqual(outcomes(), expected(true), 'depois');
    assert.match(paste(APPLY, ' limit 100'), /^PRONTO/, 'repetir é inofensivo');

    const fixed = snapshot();
    assert.match(paste(ROLLBACK, ' limit 100'), /^DESFEITO/);
    assert.equal(snapshot(), fixed, 'desfazer não perde dados');
    assert.deepEqual(failures(), [1]);
    assert.deepEqual(outcomes(), expected(false), 'desfeito');
  });
}

test('a conferência é somente leitura', () => {
  q(`begin read only; ${read(VERIFY)} rollback;`);
});

test('a API não oferece como ligar a chave interna do plano', () => {
  const open = q(`select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace and has_function_privilege('authenticated', p.oid, 'execute')
      and (p.prosrc ~ 'set_config\\([^'']' or p.prosrc ~ 'allow_plan_change' or p.prosrc ~* '\\mexecute\\M')
      and p.prorettype <> 'trigger'::regtype`);
  // O EXECUTE desta função só recebe nome de tabela do catálogo e o id da própria pessoa.
  assert.equal(open, 'delete_own_account(text,text,text)');
});

const fn = 'public.protect_profile_plan()';
const redefine = (change: string) => `do $x$ begin execute ${change}; end $x$`;
const body = (from: string, to: string) => redefine(`replace(pg_get_functiondef('${fn}'::regprocedure), $a$${from}$a$, $b$${to}$b$)`);
const trigger = 'profiles_protect_plan on public.profiles';
const blocks: [string, string, RegExp][] = [
  ['função ausente', `drop function ${fn} cascade`, /não existe/],
  ['decide por current_user', body('auth.uid() is null', "current_user = 'service_role'"), /usuário do banco/],
  ['decide por auth.role()', body('auth.uid() is null', "auth.role() = 'service_role'"), /usuário do banco/],
  ['não restaura o plano', body('new.plan := old.plan;', ''), /não foi reconhecida/],
  ['proteção só em comentário', body('new.plan := old.plan;', '-- new.plan := old.plan;'), /não foi reconhecida/],
  ['não força gratuito ao criar', body("if tg_op = 'INSERT' then", 'if false then'), /não foi reconhecida/],
  ['exceção desconhecida', body('auth.uid() is null', "auth.uid() is null or new.first_name = 'x'"), /não foi reconhecida/],
  ['sem search_path', `alter function ${fn} reset search_path`, /search_path/],
  ['search_path com public', `alter function ${fn} set search_path = public`, /search_path/],
  ['gatilho ausente', `drop trigger ${trigger}`, /gatilho do plano/],
  ['gatilho desligado', 'alter table public.profiles disable trigger profiles_protect_plan', /gatilho do plano/],
  ['gatilho só ao criar', `drop trigger ${trigger}; create trigger profiles_protect_plan before insert on public.profiles for each row execute function ${fn}`, /gatilho do plano/],
  ['gatilho só na coluna do plano', `drop trigger ${trigger}; create trigger profiles_protect_plan before insert or update of plan on public.profiles for each row execute function ${fn}`, /gatilho do plano/],
  ['RLS desligada', 'alter table public.profiles disable row level security', /RLS/],
  ['dono inesperado', `grant create on schema public to service_role; alter function ${fn} owner to service_role`, /o dono da função é service_role/],
];
const superuser = () => q("select rolsuper from pg_roles where rolname = 'postgres'") === 't';

for (const variant of variants) {
  test(`${variant}: a correção para sem mudar nada quando algo não confere`, (t) => {
    const cases = [...blocks];
    if (superuser()) t.diagnostic('postgres é superusuário aqui: o caso "dono sem acesso" só roda em load-supabase-like.sh');
    else cases.push(['dono sem acesso à função consultada', 'revoke execute on function public.utime_user_has_lifetime(uuid), public.utime_user_has_lifetime_email(uuid) from postgres, service_role', /o dono não consegue/]);
    for (const [name, change, message] of cases) {
      load(variant);
      q(change);
      const before = snapshot();
      const definer = () => q(`select prosecdef from pg_proc where oid = to_regprocedure('${fn}')`);
      const was = definer();
      assert.throws(() => paste(APPLY), (error: any) => {
        assert.match(String(error.stderr), /PAROU, nada mudou/, name);
        assert.match(String(error.stderr), message, name);
        return true;
      }, name);
      assert.equal(definer(), was, name);
      assert.equal(snapshot(), before, name);
      assert.notDeepEqual(failures(), [1], `${name}: a conferência também acusa`);
      q(`alter table public.profiles enable row level security; revoke create on schema public from service_role;
         grant execute on function public.utime_user_has_lifetime(uuid), public.utime_user_has_lifetime_email(uuid) to postgres, service_role`);
      q(`do $x$ begin if to_regprocedure('${fn}') is not null then alter function ${fn} owner to postgres; end if; end $x$`);
    }
    load(variant);
    q(`alter table public.profiles enable trigger profiles_protect_plan`);
    assert.deepEqual(failures(), [1]);
  });
}

test('comentários, quebras de linha do Windows e outro recuo não causam parada falsa', () => {
  for (const variant of variants) {
    load(variant);
    q(redefine(`replace(replace(pg_get_functiondef('${fn}'::regprocedure), E'\\n', E' -- nota\\r\\n\\t'), E'$function$ -- nota', '$function$')`));
    assert.match(q(`select prosrc from pg_proc where oid = '${fn}'::regprocedure`), /nota\r?\n/);
    assert.match(paste(APPLY), /^PRONTO/);
  }
});
