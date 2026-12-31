/// <reference types="node" />
/**
 * Contrato de comportamento das funções de Premium, igual para qualquer implementação.
 * Sem variável, testa a base do repositório. Com as definições do banco oficial:
 *
 *   XP_PREMIUM_DEFS=/tmp/definicoes.sql [XP_PREMIUM_RESULTADO=/tmp/resultado.csv] \
 *   PGHOST=... PGPORT=... PGUSER=postgres npx tsx --test scripts/evolucao-xp/premium-gate.test.ts
 *
 * Só Postgres LOCAL descartável. O pacote de XP é instalado a partir de uma cópia em memória que aceita
 * o código testado; os arquivos que o owner cola não mudam.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test, { before } from 'node:test';
import { pathToFileURL } from 'node:url';

import {
  account, activate, as, contract, day, db, denied, events, fulfil, json, psql, q, root, routine, run, seals, shift, state, today, total, useDatabase,
} from './harness';

useDatabase(false);

const read = (name: string) => readFileSync(resolve(root, 'supabase', name), 'utf8');
const definitions = process.env.XP_PREMIUM_DEFS ?? '';
const diagnosis = process.env.XP_PREMIUM_RESULTADO ?? '';
const GATES = ['public.challenge_is_premium(uuid)', 'public.utime_require_premium()'];
const XP = "^(experience_|evolution_|user_experience|user_contract_seals|user_level_history|utime_schema_migrations)";

let tools: any;
let calls: any;
let plans: Record<string, string> = {};
const codes: Record<string, string> = {};
let conference: string[][] = [];
let structureBefore = '';
let rightsBefore = '';
let shown: any[] = [];

/** O que visitante e pessoa conectada podem fazer com a tabela de perfis. */
const rights = () => q(`select coalesce(string_agg(coalesce(r.rolname, 'PUBLIC') || ' ' || a.privilege_type, ', ' order by r.rolname, a.privilege_type), '')
  from pg_class c cross join lateral aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee
  where c.oid = 'public.profiles'::regclass and (a.grantee = 0 or r.rolname in ('anon', 'authenticated'))`);

/** Tudo o que não é do pacote: funções, donos, permissões, tabelas, políticas, gatilhos e agendamentos. */
const structure = () => q(`
  select md5(string_agg(line, E'\\n' order by line)) || ' ' || count(*) from (
    select 'f ' || p.oid::regprocedure || pg_get_functiondef(p.oid) || p.proowner::regrole || coalesce(p.proacl::text, '') as line from pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and p.proname !~ '${XP}'
    -- As quatro permissões sem uso que o pacote retira de profiles têm prova própria (P22).
    union all select 't ' || c.relname || c.relkind::text || c.relrowsecurity::text || c.relforcerowsecurity::text || c.relowner::regrole || case when c.relname = 'profiles' then
        (select string_agg(a.grantee || ' ' || a.privilege_type || a.is_grantable, ',' order by a.grantee, a.privilege_type) from aclexplode(c.relacl) a
          where not (a.privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN') and a.grantee in (0, 'anon'::regrole, 'authenticated'::regrole)))
        else coalesce(c.relacl::text, '') end from pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm', 'S') and c.relname !~ '${XP}'
    union all select 'c ' || a.attrelid::regclass || a.attnum::text || a.attname || format_type(a.atttypid, a.atttypmod) || a.attnotnull::text || coalesce(a.attacl::text, '')
      from pg_attribute a join pg_class c on c.oid = a.attrelid
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname !~ '${XP}' and a.attnum > 0
    union all select 'p ' || polrelid::regclass || polname || polcmd::text || polroles::text || coalesce(pg_get_expr(polqual, polrelid), '') || coalesce(pg_get_expr(polwithcheck, polrelid), '')
      from pg_policy p join pg_class c on c.oid = p.polrelid where c.relname !~ '${XP}'
    union all select 'k ' || k.conrelid::regclass || k.conname || pg_get_constraintdef(k.oid) from pg_constraint k join pg_class c on c.oid = k.conrelid
      where c.relnamespace = 'public'::regnamespace and c.relname !~ '${XP}'
    union all select 'g ' || pg_get_triggerdef(g.oid) || g.tgenabled::text from pg_trigger g join pg_class c on c.oid = g.tgrelid where not g.tgisinternal and c.relname !~ '${XP}'
  ) x`);

/** Conteúdo de todas as tabelas que não são do pacote, inclusive planos e qualquer tabela de assinatura. */
function content() {
  const tables = json<string[]>(`select json_agg(c.oid::regclass::text order by 1) from pg_class c
    where c.relkind = 'r' and (c.relnamespace = 'public'::regnamespace and c.relname !~ '${XP}' or c.oid in ('auth.users'::regclass, 'auth.identities'::regclass))`);
  return q(tables.map((name) => `select '${name} ' || count(*) || ' ' || coalesce(md5(string_agg(t::text, E'\\n' order by t::text)), '') from ${name} t`).join(' union all ') + ' order by 1');
}

const lifetimeMail = () => q('select (public.utime_lifetime_emails())[1]');
const setPlan = (uid: string, plan: 'premium' | 'free' | 'vencido') => {
  const command = plans[plan] ?? `update public.profiles set plan = '${plan === 'premium' ? 'premium' : 'free'}' where user_id = :uid`;
  q(command.replaceAll(':uid', `'${uid}'`));
};
function person(plan: 'free' | 'premium' = 'free', email = '') {
  const id = randomUUID();
  if (email) q(`set utime.allow_account_purge = 1; delete from auth.users where email = '${email}'`);
  q(`insert into auth.users (id, email, created_at) values ('${id}', '${email || `${id}@example.test`}', now() - interval '900 days');
     insert into public.profiles (user_id, first_name) values ('${id}', 'Teste') on conflict (user_id) do nothing`);
  if (plan === 'premium') setPlan(id, 'premium');
  return id;
}
/** Como o agendamento: dono do pacote, sem sessão. */
const premium = (uid: string | null) => q(`select public.challenge_is_premium(${uid ? `'${uid}'` : 'null'})`);
/** Com a sessão de outra pessoa ligada, mas executada por dentro do pacote. */
const premiumSeenBy = (viewer: string, uid: string) =>
  q(`begin; set local "request.jwt.claims" to '${JSON.stringify({ sub: viewer, role: 'authenticated' })}'; select public.challenge_is_premium('${uid}'); commit;`);

const literal = (value: any): string => {
  if (value === null) return 'null';
  if (Array.isArray(value) && typeof value[0] === 'string') return `'{${value.join(',')}}'`;
  return `'${(typeof value === 'object' ? JSON.stringify(value) : String(value)).replace(/'/g, "''")}'`;
};
function call(uid: string | null, name: string, args: Record<string, unknown>, role = 'authenticated') {
  const list = Object.entries(args).map(([key, value]) => `${key} => ${literal(value)}`).join(', ');
  try {
    const rows = JSON.parse(as(uid, `select coalesce(json_agg(to_jsonb(answer)), '[]') from public.${name}(${list}) answer`, role));
    return { dados: rows.length === 1 ? rows[0] : rows };
  } catch (error: any) {
    return { erro: String(error.stderr ?? error).replace(/^ERROR:\s*/, '') };
  }
}
const week = (back = 0) => q(`select public.circle_period_start('semana', public.challenge_sao_paulo_date(now())) - ${back * 7}`);
const callsFor = (uid: string, other: string) => {
  const chave = randomUUID();
  const list = calls.chamadas({ outro: other, contrato: randomUUID(), semana: week(), chave });
  return list.map((item: any[]) => {
    const [name, args] = item;
    return [item, () => {
      if (args.contract_id) args.contract_id = q(`select id from public.challenge_contracts where user_id = '${uid}' order by signed_at desc limit 1`) || args.contract_id;
      return calls.resultado(call(uid, name, args), item);
    }];
  }) as [any[], () => { recusada: boolean; aceita: boolean; detalhe: string }][];
};

before(async () => {
  tools = await import(pathToFileURL(resolve(root, 'scripts/evolucao-xp/premium-defs.mjs')).href);
  calls = await import(pathToFileURL(resolve(root, 'scripts/evolucao-xp/premium-gate-chamadas.mjs')).href);
  if (definitions) psql(['-f', definitions]);
  // Depois de aceitas, as definições fazem parte da base e trazem as próprias diretivas.
  const source = definitions || resolve(root, 'supabase/premium-funcoes-producao.sql');
  if (existsSync(source)) plans = tools.planoDo(readFileSync(source, 'utf8'));
  for (const name of tools.CADEIA) codes[name] = tools.codigo(q(`select prosrc from pg_proc where pronamespace = 'public'::regnamespace and proname = '${name}'`));
  conference = psql(['-c', read('VERIFY-BEFORE-PROD-evolucao-xp-READ-ONLY.sql')]).split('\n').map((line) => line.split('|'));
  structureBefore = structure();
  rightsBefore = rights();
  if (diagnosis) shown = json<any[]>(`select json_agg(x) from (${read('DIAGNOSE-PROD-funcoes-premium-READ-ONLY.sql').replace(/^\s*--.*$/gm, '').split('begin transaction read only;')[1].split(/;\s*rollback;/)[0]}) x`);
  const copy = join(mkdtempSync(join(tmpdir(), 'xp-gate-')), 'apply.sql');
  writeFileSync(copy, tools.aceitar(read('APPLY-PROD-evolucao-xp.sql'), codes));
  psql(['-f', copy]);
  activate(shift(today(), -30));
  // Defeito que a conferência barraria antes: entra depois da instalação, para o contrato também ser testado contra ele.
  if (definitions) for (const [, command] of readFileSync(definitions, 'utf8').matchAll(/^\s*--\s*@depois:\s*(.+)$/gm)) q(command);
});

test('P01 conferência: reconhece a cadeia inteira ou acusa só as funções diferentes, pelo código', (t) => {
  t.diagnostic(`challenge_is_premium ${codes.challenge_is_premium}, utime_require_premium ${codes.utime_require_premium}, Postgres ${q('show server_version')}`);
  const failures = conference.filter((line) => line[2] === 'FALHA').map((line) => line.join('|'));
  const accepted = read('APPLY-PROD-evolucao-xp.sql');
  const unknown = Object.entries(codes).filter(([, code]) => !accepted.includes(code));
  assert.equal(failures.length, unknown.length, failures.join('\n'));
  for (const [name, code] of unknown) assert.match(failures.join('\n'), new RegExp(`${name}.*código ${code}`));
  assert.equal(conference[0][2], unknown.length ? 'PARE' : 'PODE SEGUIR');
});

test('P02 as duas funções: dono, search_path fixo e execução fechada ao cliente', () => {
  for (const signature of GATES) {
    const [definer, pinned, owner] = q(`select prosecdef, coalesce(proconfig, '{}') && array['search_path=""', 'search_path=pg_catalog', 'search_path=pg_catalog, pg_temp'], proowner::regrole from pg_proc where oid = '${signature}'::regprocedure`).split('|');
    assert.deepEqual([definer, pinned, owner], ['t', 't', 'postgres'], signature);
  }
  const [free, paid] = [person(), person('premium')];
  for (const [uid, role] of [[free, 'authenticated'], [paid, 'authenticated'], [null, 'authenticated'], [null, 'anon']] as const) {
    denied(() => as(uid, `select public.challenge_is_premium('${paid}')`, role), /permission denied for function challenge_is_premium/);
    denied(() => as(uid, 'select public.utime_require_premium()', role), /permission denied for function utime_require_premium/);
  }
});

test('P03 gratuito é recusado em todas as funções Premium', () => {
  const [free, other] = [person(), person('premium')];
  const open = callsFor(free, other).map(([, go]) => go()).filter((item) => !item.recusada).map((item) => item.detalhe);
  assert.deepEqual(open, []);
  assert.equal(q(`select count(*) from public.challenge_contracts where user_id = '${free}'`), '0');
});

test('P04 Premium é aceito em todas', () => {
  const [paid, other] = [person('premium'), person('premium')];
  const refused = callsFor(paid, other).map(([, go]) => go()).filter((item) => !item.aceita).map((item) => item.detalhe);
  assert.deepEqual(refused, []);
  assert.equal(q(`select string_agg(status, ',') from public.challenge_contracts where user_id = '${paid}'`), 'replaced');
});

test('P05 sem sessão e visitante são recusados', () => {
  const other = person('premium');
  for (const role of ['authenticated', 'anon']) {
    for (const [name, args] of calls.chamadas({ outro: other, contrato: randomUUID(), semana: week(), chave: randomUUID() })) {
      const { erro } = call(null, name, args, role);
      assert.match(erro ?? 'ACEITA', role === 'anon' ? /permission denied for function/ : /função Premium|auth required|Entre na sua conta/, `${role} ${name}`);
    }
  }
  denied(() => q('select public.utime_require_premium()'), /função Premium/);
});

test('P06 toda função que o cliente executa está classificada', (t) => {
  const reachable = json<string[]>(`select json_agg(distinct proname) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and p.prorettype <> 'trigger'::regtype
    and has_function_privilege('authenticated', p.oid, 'execute') and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')`);
  const gated = calls.chamadas({ outro: '', contrato: '', semana: week(), chave: '' }).map(([name]: string[]) => name);
  assert.deepEqual(reachable.filter((name) => ![...gated, ...calls.ABERTAS, ...calls.SEM_TRAVA_NO_REPOSITORIO].includes(name)), []);
  assert.deepEqual(gated.filter((name: string) => !reachable.includes(name)), []);
  const free = person();
  // circle_remove_friend só desfaz amizades da própria pessoa.
  for (const name of ['circle_search', 'circle_add_friend', 'circle_accept_friend']) {
    const { erro } = call(free, name, name === 'circle_search' ? { query: 'pessoa' } : { friend_id: person('premium') });
    assert.match(erro ?? 'ACEITA', /enrollment required|friend request missing|função Premium/, name);
  }
  t.diagnostic(`sem trava de Premium no banco (já era assim): ${calls.SEM_TRAVA_NO_REPOSITORIO.join(', ')}`);
});

const stillFree = (uid: string, how: string) => {
  assert.equal(premium(uid), 'f', how);
  assert.match(call(uid, 'evolution_seals', {}).erro ?? 'ACEITA', /Premium/, how);
  assert.match(call(uid, 'circle_state', {}).erro ?? 'ACEITA', /Premium/, how);
};
const attempt = (uid: string, sql: string) => { try { as(uid, sql); } catch { /* recusar também vale */ } };

test('P07 ninguém se promove pelo próprio perfil', () => {
  const ways: [string, (uid: string) => string][] = [
    ['UPDATE', (uid) => `update public.profiles set plan = 'premium' where user_id = '${uid}'`],
    ['UPDATE sem filtro', () => "update public.profiles set plan = 'premium'"],
    ['upsert', (uid) => `insert into public.profiles (user_id, plan) values ('${uid}', 'premium') on conflict (user_id) do update set plan = excluded.plan`],
    ['DELETE e INSERT', (uid) => `delete from public.profiles where user_id = '${uid}'; insert into public.profiles (user_id, plan) values ('${uid}', 'premium')`],
    ['UPDATE em dois passos', (uid) => `update public.profiles set plan = null where user_id = '${uid}'; update public.profiles set plan = 'premium' where user_id = '${uid}'`],
  ];
  for (const [how, sql] of ways) {
    const uid = person();
    attempt(uid, sql(uid));
    stillFree(uid, how);
  }
  const missing = person();
  q(`delete from public.profiles where user_id = '${missing}'`);
  attempt(missing, `insert into public.profiles (user_id, plan) values ('${missing}', 'premium')`);
  stillFree(missing, 'INSERT sem perfil');

  // Toda coluna que o cliente grava recebe um valor "ligado": nenhuma pode decidir o plano.
  const columns = json<[string, string][]>(`select json_agg(json_build_array(attname, format_type(atttypid, atttypmod))) from pg_attribute
    where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped and attname <> 'user_id' and has_column_privilege('authenticated', 'public.profiles', attname, 'update')`);
  const values: [RegExp, string[]][] = [
    [/^boolean$/, ['true']], [/^timestamp|^date$/, ["now() + interval '10 years'"]], [/^(integer|bigint|smallint|numeric)/, ['1', '1000000']],
    [/^text$|^character varying/, ["'premium'", "'active'", "'lifetime'", "'true'"]], [/^jsonb?$/, [`'{"plan":"premium","premium":true,"active":true}'`]], [/^text\[\]$/, ["'{premium}'"]],
  ];
  const uid = person();
  for (const [name, type] of columns) {
    for (const value of values.find(([pattern]) => pattern.test(type))?.[1] ?? []) attempt(uid, `update public.profiles set ${name} = ${value} where user_id = '${uid}'`);
  }
  stillFree(uid, `colunas ${columns.map(([name]) => name).join(', ')}`);
});

test('P08 dados da conta, da sessão e chaves internas não dão Premium', () => {
  const uid = person();
  const wish = '{"plan":"premium","premium":true,"is_premium":true,"isPremium":true,"lifetime":true,"role":"premium","subscription":"active","subscription_status":"active"}';
  // updateUser() deixa a pessoa gravar isto; raw_app_meta_data não.
  q(`update auth.users set raw_user_meta_data = '${wish}' where id = '${uid}'`);
  stillFree(uid, 'user_metadata');
  const claims = JSON.stringify({ sub: uid, role: 'authenticated', plan: 'premium', premium: true, user_metadata: JSON.parse(wish) });
  const answer = q(`begin; set local "request.jwt.claims" to '${claims}'; set local "request.headers" to '${wish}'; select public.challenge_is_premium('${uid}'); commit`);
  assert.equal(answer, 'f', 'claims e cabeçalhos');
  // A API só chama funções de public: nenhuma pode ligar uma configuração escolhida pelo cliente.
  assert.equal(q(`select coalesce(string_agg(proname, ', '), '') from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('authenticated', p.oid, 'execute')
    and (p.prosrc ~* 'set_config\\(\\s*[^''\\s]' or p.prosrc ~* 'allow_plan_change'', *''on') and p.prorettype <> 'trigger'::regtype`), '');
});

test('P09 as tabelas que decidem o plano não aceitam gravação do cliente', () => {
  const open = q(`
    with recursive f as (select p.oid, n.nspname, p.proname, p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace where p.prokind = 'f' and n.nspname = 'public'),
    reached(oid) as (
      select oid from f where proname in ('challenge_is_premium', 'utime_require_premium')
      union select f.oid from reached r join f caller on caller.oid = r.oid join f on caller.prosrc ~* ('\\m' || f.nspname || '\\.' || f.proname || '\\s*\\('))
    select coalesce(string_agg(distinct c.oid::regclass || ' ' || cmd.name || ' ' || role.name, ', '), '')
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    join f on f.prosrc ~* ('\\m' || n.nspname || '\\.' || c.relname || '\\M') and f.oid in (select oid from reached)
    cross join (values ('INSERT', 'a'), ('UPDATE', 'w'), ('DELETE', 'd')) cmd(name, code)
    cross join (values ('anon'), ('authenticated')) role(name)
    where c.relkind in ('r', 'p') and n.nspname not in ('auth', 'pg_catalog') and c.oid <> 'public.profiles'::regclass
      and (has_table_privilege(role.name, c.oid, cmd.name) or cmd.name <> 'DELETE' and has_any_column_privilege(role.name, c.oid, cmd.name))
      and (not c.relrowsecurity or exists (select 1 from pg_policy p where p.polrelid = c.oid and p.polpermissive and p.polcmd::text in (cmd.code, '*')
        and (p.polroles = '{0}' or role.name::regrole::oid = any (p.polroles))))`);
  assert.equal(open, '');
});

test('P10 nenhum dado particular de outra pessoa', () => {
  const [viewer, target] = [person('premium'), person('premium')];
  const sign = call(target, 'challenge_sign', { client_key: randomUUID(), duration_days: 7, commitments: calls.compromissos, signature_mode: 'typed', signature_text: 'Assinatura Secreta', signature_strokes: null, accepted: true });
  const id = sign.dados as string;
  for (const name of ['challenge_contract', 'challenge_replace', 'challenge_checkin']) {
    const { erro } = call(viewer, name, name === 'challenge_checkin' ? { contract_id: id, pillar: 'corpo' } : { contract_id: id });
    assert.match(erro ?? 'ACEITA', /Contrato não encontrado|Não há contrato ativo/, name);
  }
  assert.equal(q(`select status from public.challenge_contracts where id = '${id}'`), 'active');
  assert.equal(as(viewer, `select count(*) from public.profiles where user_id <> '${viewer}'`), '0');
  const read = (table: string) => { try { return as(viewer, `select count(*) from public.${table} where user_id <> '${viewer}'`); } catch { return 'fechada'; } };
  const tables = json<string[]>(`select json_agg(c.relname::text) from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attname = 'user_id' where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'`);
  assert.deepEqual(tables.filter((table) => !['0', 'fechada'].includes(read(table))), []);
  const shown = JSON.stringify([call(viewer, 'profile_public', { target }), call(viewer, 'evolution_public_levels', { ids: [target] }), call(viewer, 'circle_avatars', { ids: [target] })]);
  assert.doesNotMatch(shown, /Assinatura Secreta|example\.test|"plan"|"email"/);
});

test('P11 mudança de plano feita pelo servidor vale na hora, nos dois sentidos', () => {
  const uid = person();
  const both = () => [premium(uid), !call(uid, 'evolution_seals', {}).erro, !call(uid, 'circle_state', {}).erro, state(uid).premium];
  assert.deepEqual(both(), ['f', false, false, false]);
  for (let turn = 0; turn < 2; turn += 1) {
    setPlan(uid, 'premium');
    assert.deepEqual(both(), ['t', true, true, true]);
    setPlan(uid, 'free');
    assert.deepEqual(both(), ['f', false, false, false]);
  }
  setPlan(uid, 'premium');
  setPlan(uid, 'vencido');
  assert.deepEqual(both(), ['f', false, false, false], 'vencido');
  if (!plans.premium) {
    as(null, `update public.profiles set plan = 'premium' where user_id = '${uid}'`, 'service_role');
    assert.deepEqual(both(), ['t', true, true, true], 'pelo papel de serviço');
  }
});

test('P12 contas vitalícias continuam Premium', () => {
  const uid = person('free', lifetimeMail());
  assert.equal(call(uid, 'utime_my_plan', {}).dados, 'premium', 'o aplicativo consulta o plano ao abrir');
  assert.equal(premium(uid), 't');
  q(`update public.profiles set plan = 'free' where user_id = '${uid}'`);
  as(null, `update public.profiles set plan = 'free' where user_id = '${uid}'`, 'service_role');
  attempt(uid, `update public.profiles set plan = 'free' where user_id = '${uid}'`);
  assert.equal(premium(uid), 't', 'um aviso de assinatura encerrada não rebaixa');
  assert.equal(state(uid).premium, true);
});

test('P13 pessoa nula ou inexistente: não, sem erro', () => {
  assert.equal(premium(null), 'f');
  assert.equal(premium(randomUUID()), 'f');
  const noProfile = person();
  q(`delete from public.profiles where user_id = '${noProfile}'`);
  assert.equal(premium(noProfile), 'f');
});

test('P14 contratos: gratuito não assina, Premium assina um por vez, e perder o plano não apaga o contrato', () => {
  const uid = person();
  const sign = () => call(uid, 'challenge_sign', { client_key: randomUUID(), duration_days: 28, commitments: calls.compromissos, signature_mode: 'typed', signature_text: 'Pessoa Teste', signature_strokes: null, accepted: true });
  assert.match(sign().erro ?? '', /Premium/);
  setPlan(uid, 'premium');
  const id = sign().dados as string;
  assert.match(sign().erro ?? '', /Encerre o contrato ativo/);
  assert.equal(q(`select status || duration_days || (ends_on - starts_on) from public.challenge_contracts where id = '${id}'`), 'active2827');
  setPlan(uid, 'free');
  assert.match(call(uid, 'challenge_contract', { contract_id: id }).erro ?? '', /Premium/);
  assert.equal(q(`select status from public.challenge_contracts where id = '${id}'`), 'active');
  setPlan(uid, 'premium');
  assert.equal((call(uid, 'challenge_contract', { contract_id: id }).dados as any).id, id);
});

test('P15 XP sem sessão: a resposta é da pessoa perguntada, não de quem está conectado', () => {
  const [free, paid] = [person(), person('premium')];
  const lifetime = person('free', lifetimeMail());
  call(lifetime, 'utime_my_plan', {});
  const expected: [string, string][] = [[free, 'f'], [paid, 't'], [lifetime, 't']];
  assert.equal(q('select auth.uid() is null'), 't');
  for (const [uid, answer] of expected) assert.equal(premium(uid), answer, 'sem auth.uid(), como no agendamento');
  for (const viewer of [free, paid, lifetime]) for (const [uid, answer] of expected) assert.equal(premiumSeenBy(viewer, uid), answer, 'com a sessão de outra pessoa');
  // Várias pessoas no mesmo comando e na mesma transação, como experience_close_batch.
  const order = [paid, free, lifetime, free, paid];
  assert.equal(q(`select string_agg(public.challenge_is_premium(id)::text, ',' order by n) from unnest(array['${order.join("','")}']::uuid[]) with ordinality t(id, n)`), 'true,false,true,false,true');
});

test('P16 responde em transação somente leitura, como a API abre para funções STABLE', () => {
  const [free, paid] = [person(), person('premium')];
  const lifetime = person('free', lifetimeMail());
  const reading = (uid: string, sql: string) => {
    try { return q(`begin read only; set local role authenticated; set local "request.jwt.claims" to '${JSON.stringify({ sub: uid, role: 'authenticated' })}'; select ${sql}; commit`); } catch (error: any) { return String(error.stderr).split('\n')[0]; }
  };
  const users = json<string[]>(`select json_agg(p.proname order by 1) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.provolatile <> 'v' and has_function_privilege('authenticated', p.oid, 'execute')
    and p.prosrc ~ 'challenge_is_premium|utime_require_premium'`);
  assert.deepEqual(users, ['evolution_history', 'evolution_period', 'evolution_seals', 'evolution_weekly_bonus']);
  const asked: Record<string, string> = {
    evolution_history: 'jsonb_typeof(public.evolution_history())', evolution_seals: 'jsonb_typeof(public.evolution_seals())',
    evolution_period: `public.evolution_period('${week()}', '${shift(week(), 6)}')->>'complete'`, evolution_weekly_bonus: "public.evolution_weekly_bonus()->>'active'",
  };
  for (const name of users) {
    const wanted = { evolution_history: 'array', evolution_seals: 'array', evolution_period: 'true', evolution_weekly_bonus: 'true' }[name]!;
    for (const [who, uid] of [['Premium', paid], ['vitalício', lifetime]]) assert.equal(reading(uid, asked[name]), wanted, `${name}, ${who}`);
    if (name === 'evolution_period') assert.equal(reading(free, asked[name]), 'false');
    else assert.match(reading(free, asked[name]), /função Premium/, name);
  }
});

test('P17 fechamento agendado sem sessão: Premium recebe o bônus da semana uma vez, gratuito não, ninguém falha', () => {
  q('set utime.allow_account_purge = 1; delete from auth.users; delete from public.circle_closures; delete from public.experience_runs');
  const [first, free, third] = [person('premium'), person(), person('premium')];
  const lifetime = person('free', lifetimeMail());
  call(lifetime, 'utime_my_plan', {});
  const start = week(2);
  for (const uid of [first, free, third, lifetime]) { routine(uid, 1, 1, 1); day(uid, shift(today(), -1), 1, 1, 1); }
  q(`insert into public.circle_results (period_kind, period_start, user_id, score, rank_position) values
       ('semana', '${start}', '${first}', 400, 1), ('semana', '${start}', '${free}', 300, 2), ('semana', '${start}', '${third}', 200, 3), ('semana', '${start}', '${lifetime}', 100, 4);
     insert into public.circle_closures (period_kind, period_start, closed_at) values ('semana', '${start}', now())`);
  assert.equal(q('select public.experience_run()'), 'completo');
  assert.equal(q('select failed || coalesce(error, \'\') from public.experience_runs order by id desc limit 1'), '0');
  const paid = [first, free, third, lifetime].map((uid) => total(uid, 'weekly_ranking'));
  assert.deepEqual(paid, [150, 0, 100, 20]);
  for (const uid of [first, free, third, lifetime]) {
    assert.equal(total(uid, 'daily_habits') + total(uid, 'daily_balance'), 60);
    assert.equal(account(uid).last_ranking_week, start, 'a semana é dada como resolvida: um "não" errado aqui não volta');
  }
  const saved = [first, free, third, lifetime].map((uid) => events(uid).length);
  setPlan(free, 'premium');
  q('select public.experience_run()');
  state(first);
  assert.deepEqual([first, free, third, lifetime].map((uid) => events(uid).length), saved, 'sem crédito repetido nem semana antiga');
});

test('P18 vitalício com profiles.plan = free recebe o mesmo que um Premium comum em todo o XP', () => {
  q('set utime.allow_account_purge = 1; delete from auth.users; delete from public.circle_closures; delete from public.experience_runs');
  const [paid, free] = [person('premium'), person()];
  const lifetime = person('free', lifetimeMail());
  const everyone = [paid, lifetime, free];
  const start = week(1);
  q(`insert into public.circle_closures (period_kind, period_start, closed_at) values ('semana', '${start}', now())`);
  for (const uid of everyone) {
    routine(uid, 1, 1, 1);
    for (let back = 9; back >= 1; back -= 1) day(uid, shift(today(), -back), 1, 1, 1);
    fulfil(contract(uid, 7, shift(today(), -7)), shift(today(), -1));
  }
  // Mesma posição para a comparação ser exata: cada um é o primeiro da própria medição.
  q(`insert into public.circle_results (period_kind, period_start, user_id, score, rank_position) values
       ('semana', '${start}', '${paid}', 300, 1), ('semana', '${start}', '${lifetime}', 300, 1), ('semana', '${start}', '${free}', 300, 1)`);
  q('select public.settle_challenge_contracts(now())');
  assert.equal(q('select public.experience_run()'), 'completo');
  const plan = () => q(`select plan from public.profiles where user_id = '${lifetime}'`);
  assert.equal(plan(), 'free', 'a situação testada: o perfil não diz que é Premium');

  const seen = (uid: string) => {
    const history = call(uid, 'evolution_history', { p_limit: 100 });
    const sealed = call(uid, 'evolution_seals', {});
    const now = state(uid);
    return {
      history: history.erro ?? (history.dados as any[]).length,
      seals: sealed.erro ?? [sealed.dados].flat(2).length,
      period: call(uid, 'evolution_period', { p_start: shift(today(), -30), p_end: today() }),
      lastWeek: call(uid, 'evolution_weekly_bonus', { p_week: start }),
      openWeek: Object.keys((call(uid, 'evolution_weekly_bonus', {}).dados ?? {}) as object).sort(),
      levels: call(uid, 'evolution_public_levels', { ids: [uid] }).erro ?? 'aceita',
      premium: now.premium, balance: now.balance, level: now.level, sealCounts: now.sealCounts,
      plan: call(uid, 'utime_my_plan', {}).dados,
    };
  };
  const [ordinary, forLife, unpaid] = everyone.map(seen);
  assert.deepEqual(forLife, ordinary);
  assert.equal(ordinary.premium, true);
  assert.equal(ordinary.plan, 'premium');
  assert.equal((ordinary.lastWeek.dados as any).confirmed, true);
  assert.equal(plan(), 'free', 'consultar não mudou o perfil');
  assert.equal(unpaid.plan, 'free');
  for (const refused of [unpaid.history, unpaid.seals, unpaid.lastWeek.erro, unpaid.levels]) assert.match(String(refused), /função Premium/);
  assert.equal((unpaid.period.dados as any).complete, false);
});

test('P19 perguntar o plano não grava nada', () => {
  const [free, paid] = [person(), person('premium')];
  const lifetime = person('free', lifetimeMail());
  call(lifetime, 'utime_my_plan', {});
  const saved = content();
  for (const uid of [free, paid, lifetime]) premium(uid);
  assert.equal(content(), saved);
});

test('P22 perfil: saem só as quatro permissões sem uso, e tudo o que o aplicativo faz continua', () => {
  const extra = ['REFERENCES', 'TRIGGER', 'TRUNCATE', ...(Number(q('show server_version_num')) >= 170000 ? ['MAINTAIN'] : [])];
  const used = ['authenticated DELETE', 'authenticated INSERT', 'authenticated SELECT', 'authenticated UPDATE'];
  assert.deepEqual(rightsBefore.split(', ').filter((item) => !extra.includes(item.split(' ')[1])), used, 'antes');
  assert.deepEqual(rights().split(', '), used, 'depois');

  const uid = person();
  const other = person();
  // O que a permissão permitia a quem tivesse SQL direto com esse papel: RLS não vale para TRUNCATE.
  const wipe = (before: string) => q(`begin; ${before} set local "request.jwt.claims" to '${JSON.stringify({ sub: uid, role: 'authenticated' })}'; set local role authenticated; truncate public.profiles; reset role; select count(*) from public.profiles; rollback`);
  assert.equal(wipe('grant truncate on public.profiles to authenticated;'), '0');
  denied(() => wipe(''), /permission denied for table profiles/);
  assert.notEqual(q('select count(*) from public.profiles'), '0');
  // A API só chama funções: nenhuma ao alcance do cliente esvazia tabela, e a única com SQL montado é a exclusão da própria conta.
  assert.equal(q(`select coalesce(string_agg(p.proname, ', '), '') from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prorettype <> 'trigger'::regtype
    and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute')) and p.prosrc ~* '\\m(truncate|execute)\\M'`), 'delete_own_account');

  const row = (columns: string, id = uid) => q(`select ${columns} from public.profiles where user_id = '${id}'`);
  const save = (values: string) => as(uid, `update public.profiles set ${values} where user_id = '${uid}'`);
  const signedUp = randomUUID();
  q(`insert into auth.users (id, email) values ('${signedUp}', '${signedUp}@example.test')`);
  assert.equal(row('plan', signedUp), 'free', 'cadastro');
  save("first_name = 'Ana', journey = 'metime', goals = array['corpo'], onboarding_completed = true");
  assert.equal(row('first_name, journey, goals, onboarding_completed'), 'Ana|metime|{corpo}|t', 'boas-vindas');
  save(`avatar_path = '${uid}/${randomUUID()}.webp'`);
  assert.equal(row('avatar_path is not null'), 't', 'foto');
  save('avatar_path = null');
  assert.equal(row('avatar_path is null'), 't', 'remover foto');
  save("terms_version = '1', privacy_version = '1', terms_accepted_at = now(), privacy_acknowledged_at = now()");
  assert.equal(row('terms_version, privacy_version'), '1|1', 'termos');
  as(uid, "select public.profile_set_bio('Minha bio')");
  as(uid, `select public.profile_set_handle('p${uid.slice(0, 8)}')`);
  assert.equal(row('bio, public_handle'), `Minha bio|p${uid.slice(0, 8)}`, 'bio e nome de usuário');
  as(uid, `insert into public.profiles (user_id, first_name) values ('${uid}', 'Upsert') on conflict (user_id) do update set first_name = excluded.first_name`);
  as(uid, `delete from public.profiles where user_id = '${uid}'; insert into public.profiles (user_id, first_name) values ('${uid}', 'De novo')`);
  assert.equal(row('first_name, plan'), 'De novo|free', 'apagar e criar de novo');
  as(uid, "select public.delete_own_account('prefer_not', null, '1')");
  assert.equal(q(`select (select count(*) from auth.users where id = '${uid}') + (select count(*) from public.profiles where user_id = '${uid}')`), '0', 'excluir a conta');
  assert.equal(row('count(*)', other), '1', 'os outros ficam');
});

test('P23 vitalício segue o endereço da conta: pedir a troca ou escrever o endereço em outro lugar não dá acesso', (t) => {
  const mail = lifetimeMail();
  const uid = person();
  q(`do $x$ begin if exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'email_change') then
       execute format('update auth.users set email_change = %L where id = %L', '${mail}', '${uid}'); end if; end $x$;
     update auth.users set raw_user_meta_data = jsonb_build_object('email', '${mail}') where id = '${uid}'`);
  assert.equal(premium(uid), 'f', 'troca pedida e ainda não confirmada, ou endereço nos dados da conta');
  attempt(uid, `update public.profiles set first_name = '${mail}', bio = '${mail}' where user_id = '${uid}'`);
  assert.equal(premium(uid), 'f', 'endereço escrito no perfil');
  const lifetime = person('free', mail);
  assert.equal(premium(lifetime), 't');
  assert.equal(premium(uid), 'f');
  q(`update auth.users set email = '${lifetime}@example.test' where id = '${lifetime}'`);
  assert.equal(premium(lifetime), 'f', 'quem troca de endereço deixa de ser reconhecido');
  t.diagnostic('a função não olha se o endereço foi confirmado: quem garante isso é a confirmação de e-mail do Supabase, que não abre sessão antes');
});

test('P20 instalar, fechar dias e reverter não muda funções, permissões (fora as de P22), planos nem assinaturas', async () => {
  assert.equal(structure(), structureBefore, 'depois de instalar');
  const uid = person('premium');
  routine(uid, 1, 1, 1);
  for (let back = 8; back >= 1; back -= 1) day(uid, shift(today(), -back), 1, 1, 1);
  const signed = contract(uid, 7, shift(today(), -7));
  fulfil(signed, shift(today(), -1));
  q('select public.settle_challenge_contracts(now())');
  const saved = content();
  assert.equal(q('select public.experience_run()'), 'completo');
  await Promise.all([1, 2, 3].map(() => run('psql', ['-X', '-A', '-t', '-q', '-d', db, '-c', `select public.experience_reconcile_user('${uid}')`])));
  assert.equal(seals(uid).length, 1);
  assert.equal(content(), saved, 'depois de fechar');
  psql(['-f', resolve(root, 'supabase/ROLLBACK-PROD-evolucao-xp.sql')]);
  assert.equal(content(), saved, 'depois de reverter');
  assert.equal(structure(), structureBefore, 'depois de reverter');
});

/**
 * Diferença conhecida, anterior ao XP: na produção estas funções do círculo não chamam a trava de Premium.
 * O diagnóstico não traz o texto delas, então a base não as imita. Qualquer outra diferença reprova.
 */
const SEM_TRAVA_NA_PRODUCAO = ['circle_avatars', 'circle_decline_friend', 'circle_enroll', 'circle_friend_faces', 'circle_history', 'circle_leave', 'circle_state', 'profile_public'];
const COM_TRAVA = ['circle_board', 'circle_rank_as_of', 'circle_trajectory'];

test('P21 o banco de teste repete o diagnóstico da produção', { skip: diagnosis ? false : 'sem XP_PREMIUM_RESULTADO' }, (t) => {
  const shape = (rows: { objeto: string; tipo: string; conteudo: string }[], kinds: string[]) => new Set(rows.filter((row) => kinds.includes(row.tipo)).map((row) => {
    const text = row.conteudo.replace(/ \((igual ao|DIFERENTE do) repositório\)/, '').replace(/acl \{(.*)\}/, (_, items) => `acl {${items.split(',').sort().join(',')}}`);
    return `${row.tipo} ${row.objeto}: ${text || 'ninguém'}`;
  }));
  const real = tools.lerResultado(readFileSync(diagnosis, 'utf8'));
  const compare = (kinds: string[]) => {
    const [here, there] = [shape(shown, kinds), shape(real, kinds)];
    return [...[...there].filter((line) => !here.has(line)).map((line) => `só na produção: ${line}`), ...[...here].filter((line) => !there.has(line)).map((line) => `só no teste: ${line}`)];
  };
  compare(['COLUNAS']).forEach((line) => t.diagnostic(line));
  const differences = compare(['FUNÇÃO', 'QUEM CHAMA', 'TABELA', 'POLÍTICA', 'GATILHO']);
  differences.forEach((line) => t.diagnostic(line));
  assert.deepEqual(differences, differences.length ? [
    `só na produção: QUEM CHAMA utime_require_premium: ${COM_TRAVA.join(', ')}`,
    `só no teste: QUEM CHAMA utime_require_premium: ${[...COM_TRAVA, ...SEM_TRAVA_NA_PRODUCAO].sort().join(', ')}`,
  ] : []);
});
