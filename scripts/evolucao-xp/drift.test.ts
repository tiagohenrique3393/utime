/// <reference types="node" />
/**
 * Diferenças entre a produção e o repositório, instalação em partes, ativação
 * futura e execução agendada, num Postgres LOCAL descartável.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

import {
  account, activate, contract, day, db, denied, events, flags, fulfil, midnight, psql, q, reconcile, root, routine, run, seals, settle, shift, state, today, total, useDatabase, user,
} from './harness';

useDatabase(false);

const path = (name: string) => resolve(root, 'supabase', name);
const read = (name: string) => readFileSync(path(name), 'utf8');
const VERIFY = 'VERIFY-BEFORE-PROD-evolucao-xp-READ-ONLY.sql';
const APPLY = 'APPLY-PROD-evolucao-xp.sql';
const PARTS = readdirSync(path('.')).filter((name) => /^APPLY-PROD-evolucao-xp-PARTE-/.test(name)).sort();
const block = (name: string) => read(name).split('-- CONFERENCIA_BEGIN')[1].split('-- CONFERENCIA_END')[0];
const verify = () => psql(['-c', 'set default_transaction_read_only = on', '-f', path(VERIFY)]).split('\n').map((line) => line.split('|'));
const functionText = (signature: string) => q(`select pg_get_functiondef('${signature}'::regprocedure)`);
const installed = () => q(`select count(*) from pg_class where relnamespace = 'public'::regnamespace and relname ~ '^(experience_|user_experience|user_contract_seals|user_level_history)'`);
const catalog = () => q(`
  select md5(string_agg(line, E'\\n' order by line)) || ' ' || count(*) from (
    select 'f ' || pg_get_functiondef(p.oid) || p.proowner::regrole || coalesce(p.proacl::text, '') as line from pg_proc p
      where p.pronamespace = 'public'::regnamespace and (p.proname like 'experience\\_%' or p.proname like 'evolution\\_%')
    union all select 't ' || c.relname || c.relkind::text || c.relrowsecurity::text || coalesce(c.relacl::text, '') from pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relname ~ '^(experience_|user_experience|user_contract_seals|user_level_history|utime_schema)'
    union all select 'c ' || a.attrelid::regclass || a.attnum::text || a.attname || format_type(a.atttypid, a.atttypmod) || a.attnotnull::text from pg_attribute a
      where a.attnum > 0 and a.attrelid::regclass::text ~ '^(experience_|user_experience|user_contract_seals|user_level_history)'
    union all select 'k ' || conrelid::regclass || conname || pg_get_constraintdef(oid) from pg_constraint
      where conrelid::regclass::text ~ '^(experience_|user_experience|user_contract_seals|user_level_history)'
    union all select 'g ' || pg_get_triggerdef(oid) from pg_trigger where not tgisinternal and tgrelid::regclass::text ~ '^(experience_|user_)'
    union all select 'm ' || id from public.utime_schema_migrations
  ) x`);

test('VERIFY-BEFORE e APPLY usam a mesma conferência e a base do repositório passa', () => {
  assert.equal(block(VERIFY), block(APPLY));
  const lines = verify();
  assert.deepEqual(lines[0].slice(1, 4), ['RESULTADO GERAL', 'PODE SEGUIR', '28 de 28 conferências OK']);
  assert.equal(lines.filter((line) => line[2] === 'FALHA').length, 0);
  assert.equal(verify()[0][4], lines[0][4], 'código estável');
});

/** Cada diferença é aplicada numa cópia da base, para uma não esconder a outra. */
function inCopy(change: string, check: (copy: string) => void) {
  const copy = `${db}_x`;
  psql(['-c', `drop database if exists ${copy} with (force)`, '-c', `create database ${copy} template ${db}`], 'postgres');
  try {
    psql(['-c', change], copy);
    check(copy);
  } finally {
    psql(['-c', `drop database if exists ${copy} with (force)`], 'postgres');
  }
}
const verifyIn = (copy: string) => psql(['-f', path(VERIFY)], copy).split('\n').map((line) => line.split('|'));

const changed = (signature: string, from: string | RegExp, to: string) => () => {
  const before = functionText(signature);
  const after = before.replace(from, to);
  assert.notEqual(after, before, signature);
  return after;
};

const incompatible: [string, string | (() => string), RegExp][] = [
  ['coluna com outro nome', 'alter table public.circle_results rename column rank_position to place', /circle_results.*rank_position integer/],
  ['coluna com outro tipo', 'alter table public.challenge_contracts alter column concluded_at type timestamp', /challenge_contracts.*concluded_at/],
  ['tabela ausente', 'drop table public.circle_closures cascade', /circle_closures.*não existe/],
  ['sem chave única', 'alter table public.circle_closures drop constraint circle_closures_pkey', /circle_closures.*chave única/],
  ['RLS desligado', 'alter table public.profiles disable row level security', /profiles.*RLS desligado/],
  ['função ausente', 'drop function public.utime_require_premium() cascade', /utime_require_premium.*não existe/],
  ['contrato conclui no próprio dia', changed('public.settle_challenge_contracts(timestamptz)', 'today > contract.ends_on', 'today >= contract.ends_on'), /settle_challenge_contracts.*não reconhecido/],
  ['ranking com outra ordem', changed('public.circle_close_elapsed()', '0) desc)', '0) asc)'), /circle_close_elapsed.*não reconhecido/],
  ['exclusão de conta alterada', changed('public.delete_own_account(text,text,text)', "'utime.allow_account_purge', '1'", "'utime.allow_account_purge', '0'"), /delete_own_account.*não reconhecido/],
  ['função sem SECURITY DEFINER', 'alter function public.challenge_is_premium(uuid) security invoker', /challenge_is_premium.*SECURITY DEFINER/],
  ['função sem search_path', 'alter function public.settle_challenge_contracts(timestamptz) reset search_path', /settle_challenge_contracts.*search_path/],
  ['semana começa no domingo', changed('public.circle_period_start(text,date)', '+ 6) % 7', '+ 0) % 7'), /semana começa na segunda/],
  ['pontos com outro peso', changed('public.circle_day_points(integer,integer,integer)', '2) * 20', '2) * 25'), /pontos do ranking/],
  ['dia em UTC', changed('public.challenge_sao_paulo_date(timestamptz)', 'America/Sao_Paulo', 'UTC'), /dia de Brasília/],
  ['gatilho de dia fechado desligado', 'alter table public.habit_day_logs disable trigger habit_day_logs_closed_day', /dia fechado/],
  ['sem contrato de 28 dias', 'alter table public.challenge_contracts drop constraint challenge_contracts_duration, add constraint challenge_contracts_duration check (duration_days in (7, 14, 21, 30)) not valid', /7, 14, 21 e 28/],
  ['nome ocupado por outra coisa', 'create table public.experience_events (id integer)', /nomes do XP/],
];
for (const [title, change, expected] of incompatible) {
  test(`diferença com efeito: ${title}. A conferência acusa e o APPLY não muda nada`, () => {
    inCopy(typeof change === 'string' ? change : change(), (copy) => {
      const lines = verifyIn(copy);
      assert.equal(lines[0][2], 'PARE');
      assert.match(lines.filter((line) => line[2] === 'FALHA').map((line) => line.join('|')).join('\n'), expected);
      const tables = `select string_agg(relname, ',' order by relname) from pg_class where relnamespace = 'public'::regnamespace`;
      const before = psql(['-c', tables], copy);
      for (const file of [APPLY, PARTS[0]]) {
        denied(() => psql(['-f', path(file)], copy), expected);
        denied(() => psql(['-f', path(file)], copy), /BLOQUEADO, nada mudou/);
      }
      assert.equal(psql(['-c', tables], copy), before);
    });
  });
}

test('comentário, recuo, quebra do Windows e coluna extra não causam parada falsa', () => {
  const signature = 'public.settle_challenge_contracts(timestamptz)';
  const text = functionText(signature)
    .replace(/\nbegin\n/, '\r\nbegin\r\n -- comentário novo\r\n   /* outro\n comentário */\r\n')
    .replace(/ = /g, '  =  ');
  inCopy(`${text}; alter table public.profiles add column extra text`, (copy) => {
    assert.equal(verifyIn(copy)[0][2], 'PODE SEGUIR');
    assert.equal(verifyIn(copy)[0][4], verify()[0][4]);
    psql(['-f', path(APPLY)], copy);
  });
});

test('partes para o tablet: atualizadas, em ordem, sem abrir nada antes da última e iguais ao arquivo inteiro', () => {
  execFileSync('node', [resolve(root, 'scripts/evolucao-xp/split-apply.mjs'), '--conferir'], { stdio: 'pipe' });
  denied(() => psql(['-f', path(PARTS[1])]), /rode antes a parte 1/);
  assert.equal(installed(), '0');
  const uid = user();
  for (const [index, name] of PARTS.entries()) {
    if (index + 1 < PARTS.length) denied(() => psql(['-f', path(PARTS[index + 1])]), /rode antes a parte/);
    if (index) {
      assert.equal(q(`select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'experience\\_%' or p.proname like 'evolution\\_%')
        and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))`), '0', `aberto depois da parte ${index}`);
      denied(() => state(uid), /does not exist|permission denied/);
    }
    assert.equal(psql(['-f', path(name)]), `PARTE ${index + 1} DE ${PARTS.length} OK`);
    if (index < PARTS.length - 1) psql(['-f', path(name)]);
  }
  assert.deepEqual(state(uid), { active: false });
  const byParts = catalog();
  psql(['-f', path(APPLY)]);
  assert.equal(catalog(), byParts, 'o arquivo inteiro não muda nada depois das partes');
  assert.match(psql(['-f', path('VERIFY-AFTER-PROD-evolucao-xp-READ-ONLY.sql')]).split('\n')[0], /PODE SEGUIR/);
});

test('partes repetidas num sistema já instalado não escondem o XP', () => {
  const uid = user();
  for (const name of PARTS.slice(0, -1)) {
    psql(['-f', path(name)]);
    assert.deepEqual(state(uid), { active: false }, name);
  }
  psql(['-f', path(PARTS[PARTS.length - 1])]);
  assert.equal(q(`select string_agg(id, ',') from public.utime_schema_migrations where id like 'evolucao-xp%'`), 'evolucao-xp-1');
});

const nextMonday = (from: string) => q(`select date '${from}' + (8 - extract(isodow from date '${from}'))::integer`);
const activation = (date: string) => read('ACTIVATE-PROD-evolucao-xp.sql').replace(/'\d{4}-\d{2}-\d{2}'/, `'${date}'`);

test('ACTIVATE: só segunda-feira futura, remarcável até chegar, e nada muda antes', () => {
  const now = today();
  const monday = nextMonday(now);
  assert.match(read('ACTIVATE-PROD-evolucao-xp.sql'), /chosen constant date := '2027-01-04'/);
  denied(() => q(activation(shift(monday, 1))), /não é uma segunda-feira/);
  denied(() => q(activation(shift(monday, -7))), /já chegou/);
  assert.equal(q('select activated_on is null from public.experience_settings'), 't');
  assert.match(q(activation(monday)), /REGISTRADO/);
  assert.match(q(activation(shift(monday, 7))), /REGISTRADO/, 'remarcar');
  assert.match(q(activation(monday)), /REGISTRADO/);

  const uid = user();
  routine(uid, 1, 1, 1);
  for (let back = 5; back >= 1; back -= 1) day(uid, shift(monday, -back), 1, 1, 1);
  assert.deepEqual(state(uid), { active: false });
  assert.equal(q(`select public.experience_run(${midnight(shift(monday, -1), '23 hours 59 minutes')})`), 'inativo');
  assert.equal(q(`select public.experience_run(${midnight(monday)})`), 'completo');
  assert.equal(account(uid).balance, 0);
  assert.equal(account(uid).streak_days, 0, 'a sequência anterior não conta');
  day(uid, monday, 1, 1, 1);
  q(`select public.experience_run(${midnight(shift(monday, 1), '15 minutes')})`);
  assert.deepEqual(events(uid).map((item) => [item.category, item.reference_date, item.xp]), [['daily_habits', monday, 40], ['daily_balance', monday, 20]]);
  assert.equal(account(uid).streak_days, 1);
});

test('ativar na segunda ou na quarta: dia, sequência, semana e contrato', () => {
  const monday = '2027-01-04';
  const wednesday = '2027-01-06';
  const outcome = (on: string) => {
    q(`set utime.allow_account_purge = '1'; delete from auth.users; delete from public.circle_closures; delete from public.circle_results; delete from public.experience_runs`);
    activate(on);
    const uid = user();
    routine(uid, 1, 1, 1);
    for (let back = 7; back >= 1; back -= 1) day(uid, shift(monday, -back), 1, 1, 1);
    for (let ahead = 0; ahead < 14; ahead += 1) day(uid, shift(monday, ahead), 1, 1, 1);
    // Começou antes e terminou no primeiro domingo.
    const before = contract(uid, 7, monday);
    fulfil(before, '2027-01-10');
    settle(midnight('2027-01-11'));
    for (const week of [shift(monday, -7), monday, shift(monday, 7)]) {
      q(`insert into public.circle_results values ('semana', '${week}', '${uid}', 100, 1);
         insert into public.circle_closures (period_kind, period_start, closed_at) values ('semana', '${week}', ${midnight(shift(week, 7))})`);
    }
    reconcile(uid, midnight('2027-01-18', '15 minutes'));
    const list = events(uid);
    return {
      firstDay: list[0].reference_date,
      days: list.filter((item) => item.category === 'daily_habits').length,
      streak: account(uid).streak_days,
      bonuses: total(uid, 'consistency_bonus'),
      weeks: list.filter((item) => item.category === 'weekly_ranking').map((item) => item.period_start),
      contract: total(uid, 'contract_completed'),
      seals: seals(uid).length,
    };
  };
  assert.deepEqual(outcome(monday), { firstDay: '2027-01-04', days: 14, streak: 14, bonuses: 165, weeks: ['2027-01-04', '2027-01-11'], contract: 150, seals: 1 });
  assert.deepEqual(outcome(wednesday), { firstDay: '2027-01-06', days: 12, streak: 12, bonuses: 65, weeks: ['2027-01-11'], contract: 150, seals: 1 });
});

test('execução agendada: registra, recupera horas perdidas, não repete e não se sobrepõe', async () => {
  q('set utime.allow_account_purge = 1; delete from auth.users; delete from public.circle_closures; delete from public.experience_runs');
  const now = today();
  activate(shift(now, -6));
  const uid = user();
  routine(uid, 1, 1, 1);
  for (let back = 6; back >= 1; back -= 1) day(uid, shift(now, -back), 1, 1, 1);
  const last = () => q(`select processed, failed, finished_all, error from public.experience_runs order by id desc limit 1`);
  assert.equal(q('select public.experience_run()'), 'completo');
  assert.equal(last(), '1|0|t|');
  assert.equal(account(uid).balance, 6 * 60 + 15, 'seis dias perdidos entram de uma vez, com o marco de 3');
  const saved = events(uid).length;
  assert.equal(q('select public.experience_run()'), 'completo');
  assert.equal(last(), '0|0|t|');
  assert.equal(events(uid).length, saved);

  const holder = run('psql', [...flags, '-d', db, '-c', 'begin; select public.experience_run(); select pg_sleep(2); commit;']);
  await new Promise((done) => setTimeout(done, 700));
  assert.equal(q('select public.experience_run()'), 'ocupado');
  await holder;

  const [bad, good] = [user(), user()];
  q(`create function public.test_break() returns trigger language plpgsql as $$ begin if new.user_id = '${bad}' then raise exception 'falha de teste'; end if; return new; end $$;
     create trigger test_break before insert on public.user_experience for each row execute function public.test_break()`);
  assert.equal(q('select public.experience_run()'), 'com erros');
  assert.equal(last(), '1|1|t|P0001: falha de teste');
  assert.ok(account(good));
  q('drop trigger test_break on public.user_experience; drop function public.test_break()');
  assert.equal(q('select public.experience_run()'), 'completo', 'o erro anterior é reprocessado');
  assert.ok(account(bad));
  assert.equal(q(`select processed, finished_all from public.experience_close_batch(now() + interval '2 days', null, interval '0')`), '0|f', 'limite de tempo deixa para a próxima');

  q(`insert into public.experience_runs (started_at, finished_at, processed, failed, finished_all) values (now() - interval '91 days', now(), 0, 0, true)`);
  q('select public.experience_run()');
  assert.equal(q(`select count(*) from public.experience_runs where started_at < now() - interval '90 days'`), '0');
  assert.equal(q(`select string_agg(column_name, ',' order by ordinal_position) from information_schema.columns where table_name = 'experience_runs'`), 'id,started_at,finished_at,processed,failed,finished_all,error', 'sem identificador de pessoa');
});
