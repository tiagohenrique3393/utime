/// <reference types="node" />
/**
 * Revisão adversarial do pacote de XP num Postgres LOCAL descartável: sequência
 * do owner, somente leitura, permissões, concorrência, calendário e ativação.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

import {
  account, activate, as, asAsync, contract, day, db, denied, events, flags, fulfil, json, midnight, psql, q, reconcile, root, routine, run, seals, settle, shift, state, today, total, useDatabase, user,
} from './harness';

useDatabase(false);

const path = (name: string) => resolve(root, 'supabase', name);
const file = (name: string) => psql(['-f', path(name)]);
const APPLY = 'APPLY-PROD-evolucao-xp.sql';
const READ_ONLY = ['VERIFY-BEFORE-PROD-evolucao-xp-READ-ONLY.sql', 'ANALYZE-PROD-evolucao-xp-READ-ONLY.sql', 'VERIFY-AFTER-PROD-evolucao-xp-READ-ONLY.sql'];
const TABLES = ['experience_settings', 'user_experience', 'experience_events', 'user_level_history', 'user_contract_seals', 'experience_days', 'experience_presentations', 'experience_runs'];
const readOnly = (name: string) => psql(['-c', 'set default_transaction_read_only = on', '-f', path(name)]);
const closeAll = (now = 'now()') => run('psql', [...flags, '-d', db, '-c', `select public.experience_close_all(${now})`]);
const settled = () => q('select (select count(*) from public.experience_events), (select coalesce(sum(xp), 0) from public.experience_events), (select count(*) from public.user_contract_seals), (select count(*) from public.user_level_history), (select count(*) from public.experience_days), (select coalesce(sum(balance), 0) from public.user_experience)');

/**
 * Tudo o que já existia em public: definição, dono, permissões, gatilhos, políticas, colunas e índices.
 * Única mudança prevista: as permissões sem uso retiradas de profiles, provadas em P22 de premium-gate.test.ts.
 */
const existing = () => q(`
  with skip(name) as (select unnest(array['${TABLES.join("','")}', 'utime_schema_migrations']))
  select md5(string_agg(line, E'\\n' order by line)) || ' ' || count(*) from (
    select 'f ' || p.oid::regprocedure || md5(pg_get_functiondef(p.oid)) || p.proowner::regrole || coalesce(p.proacl::text, '') as line
      from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and p.proname not like 'experience\\_%' and p.proname not like 'evolution\\_%'
        and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
    union all select 't ' || c.relname || c.relrowsecurity || case when c.relname = 'profiles' then
        (select string_agg(a.grantee || ' ' || a.privilege_type, ',' order by a.grantee, a.privilege_type) from aclexplode(c.relacl) a
          where not (a.privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN') and a.grantee in (0, 'anon'::regrole, 'authenticated'::regrole)))
        else coalesce(c.relacl::text, '') end from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'S')
      and c.relname not in (select name from skip) and c.relname !~ '^(experience_|user_contract_seals|user_experience|user_level_history)'
    union all select 'c ' || table_name || column_name || data_type || coalesce(column_default, '') || is_nullable from information_schema.columns where table_schema = 'public' and table_name not in (select name from skip)
    union all select 'g ' || pg_get_triggerdef(t.oid) from pg_trigger t join pg_class c on c.oid = t.tgrelid where not t.tgisinternal and c.relnamespace = 'public'::regnamespace and c.relname not in (select name from skip)
    union all select 'p ' || tablename || policyname || cmd || roles::text || coalesce(qual, '') || coalesce(with_check, '') from pg_policies where schemaname = 'public' and tablename not in (select name from skip)
    union all select 'k ' || conrelid::regclass || conname || pg_get_constraintdef(oid) from pg_constraint where connamespace = 'public'::regnamespace and conrelid::regclass::text not in (select name from skip) and conrelid <> 0
    union all select 'i ' || indexdef from pg_indexes where schemaname = 'public' and tablename not in (select name from skip)
  ) x`);

let before = '';

test('APPLY desiste em 8 s, sem deixar nada, quando a base está travada', async () => {
  before = existing();
  assert.doesNotMatch(readOnly(READ_ONLY[0]), /FALHA|PARE/);
  readOnly(READ_ONLY[1]);
  const holder = spawn('psql', [...flags, '-d', db, '-c', 'begin; lock table public.challenge_contracts in access exclusive mode; select pg_sleep(20);']);
  await new Promise((done) => setTimeout(done, 800));
  const started = Date.now();
  denied(() => file(APPLY), /lock timeout/);
  assert.ok(Date.now() - started < 11000);
  holder.kill();
  q(`select pg_terminate_backend(pid) from pg_stat_activity where datname = '${db}' and query like '%pg_sleep(20)%' and pid <> pg_backend_pid()`);
  assert.equal(q("select to_regclass('public.experience_events') is null"), 't');
  assert.equal(existing(), before);
});

test('sequência do owner: aplicar duas vezes, ativar, reverter e voltar sem perder dados', () => {
  file(APPLY);
  const once = q(`select md5(string_agg(pg_get_functiondef(oid) || coalesce(proacl::text, ''), '' order by oid::regprocedure::text)) from pg_proc where pronamespace = 'public'::regnamespace and (proname like 'experience\\_%' or proname like 'evolution\\_%')`);
  file(APPLY);
  assert.equal(q(`select md5(string_agg(pg_get_functiondef(oid) || coalesce(proacl::text, ''), '' order by oid::regprocedure::text)) from pg_proc where pronamespace = 'public'::regnamespace and (proname like 'experience\\_%' or proname like 'evolution\\_%')`), once);
  assert.equal(existing(), before, 'funções, gatilhos, políticas e permissões antigas iguais');
  assert.equal(q('select count(*) from public.experience_settings'), '1');
  assert.doesNotMatch(readOnly(READ_ONLY[2]), /FALHA|PARE/);

  const uid = user();
  routine(uid, 1, 1, 1);
  day(uid, shift(today(), -1), 1, 1, 1);
  q(`select public.experience_activate('${today()}')`);
  state(uid);
  assert.equal(account(uid).balance, 0, 'ontem não conta');

  const first = midnight(shift(today(), 1));
  day(uid, today(), 1, 1, 1);
  q(`select public.experience_close_all(${first})`);
  assert.equal(account(uid).balance, 60);
  const saved = settled();
  file('ROLLBACK-PROD-evolucao-xp.sql');
  file('ROLLBACK-PROD-evolucao-xp.sql');
  assert.equal(settled(), saved);
  assert.equal(existing(), before);
  day(uid, shift(today(), 1), 1, 1, 1);
  day(uid, shift(today(), 2), 1, 1, 1);
  assert.equal(q(`select public.experience_close_all(${midnight(shift(today(), 3))})`), '0', 'pausado');
  file(APPLY);
  assert.equal(q('select paused, activated_on = public.challenge_sao_paulo_date(now()) from public.experience_settings'), 'f|t');
  assert.equal(settled(), saved, 'voltar não muda o que já existia');
  q(`select public.experience_close_all(${midnight(shift(today(), 3))})`);
  assert.equal(account(uid).balance, 195, 'dias da pausa entram uma vez, com o marco de 3 dias');
  assert.equal(account(uid).streak_days, 3);
});

test('arquivos READ-ONLY rodam em transação somente leitura e não têm comando de escrita', () => {
  const saved = settled();
  for (const name of READ_ONLY) {
    // A trava de leitura do VERIFY-BEFORE é o único trecho além do SELECT.
    const text = readFileSync(path(name), 'utf8').replace(/^begin transaction read only;\ndo \$trava\$[\s\S]*?\$trava\$;$/m, '').replace(/^rollback;$/m, '').replace(/^\s*--.*$/gm, '').replace(/'[^']*'/g, "''");
    assert.doesNotMatch(text, /\b(insert|update|delete|drop|alter|create|truncate|grant|revoke|call|do|copy|set)\b/i, name);
    assert.equal(text.split(';').filter((part) => part.trim()).length, 1, `${name}: um único SELECT`);
    // O SQL Editor pode acrescentar um LIMIT ao fim do último SELECT.
    if (/^rollback;$/m.test(readFileSync(path(name), 'utf8'))) continue;
    const limited = psql(['-c', 'set default_transaction_read_only = on', '-c', `${readFileSync(path(name), 'utf8').trim().replace(/;$/, '')}\nlimit 100;`]);
    assert.equal(limited, readOnly(name));
    assert.ok(limited.split('\n').length < 100, name);
  }
  assert.equal(settled(), saved);
});

test('permissões: nenhuma tabela, coluna, sequência ou função interna aberta ao cliente', () => {
  assert.equal(q(`select count(*) from unnest(array['${TABLES.join("','")}']) t, unnest(array['anon', 'authenticated']) r, unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) p
    where has_table_privilege(r, 'public.' || t, p)`), '0');
  assert.equal(q(`select count(*) from unnest(array['${TABLES.join("','")}']) t, unnest(array['anon', 'authenticated']) r, unnest(array['select', 'insert', 'update', 'references']) p
    where has_any_column_privilege(r, 'public.' || t, p)`), '0');
  assert.equal(q(`select count(*) from pg_class c, unnest(array['anon', 'authenticated']) r where c.relkind = 'S' and c.relnamespace = 'public'::regnamespace
    and c.relname ~ '^(experience_|user_contract_seals)' and has_sequence_privilege(r, c.oid, 'usage, select, update')`), '0');
  assert.equal(q(`select count(*) from pg_class where oid = any (array['${TABLES.map((name) => `public.${name}`).join("','")}']::regclass[]) and relrowsecurity`), '8');
  assert.equal(q(`select count(*) from pg_policies where tablename in ('${TABLES.join("','")}')`), '0');
  const open = json<string[]>(`select json_agg(oid::regprocedure::text order by proname) from pg_proc where pronamespace = 'public'::regnamespace
    and (proname like 'experience\\_%' or proname like 'evolution\\_%') and has_function_privilege('authenticated', oid, 'execute')`);
  assert.deepEqual(open, ['evolution_history(bigint,integer)', 'evolution_mark_seen(bigint[])', 'evolution_period(date,date)', 'evolution_public_levels(uuid[])', 'evolution_seals()', 'evolution_state()', 'evolution_weekly_bonus(date)']);
  assert.equal(q(`select count(*) from pg_proc where pronamespace = 'public'::regnamespace and (proname like 'experience\\_%' or proname like 'evolution\\_%')
    and (has_function_privilege('anon', oid, 'execute') or not ('search_path=""' = any (coalesce(proconfig, '{}'))) or proowner <> 'postgres'::regrole)`), '0');
  for (const call of ['evolution_state()', 'evolution_history()', 'evolution_seals()', 'evolution_mark_seen(array[1])', 'evolution_period(current_date, current_date)', `evolution_public_levels(array[gen_random_uuid()])`, 'evolution_weekly_bonus()']) {
    denied(() => as(null, `select public.${call}`, 'anon'), /permission denied/);
    denied(() => as(null, `select public.${call}`), /auth required/);
  }
});

test('identificadores de outra pessoa não dão leitura nem alteração', () => {
  activate(shift(today(), -10));
  const owner = user();
  const other = user();
  routine(owner, 1, 1, 1);
  for (let back = -7; back < 0; back += 1) day(owner, shift(today(), back), 1, 1, 1);
  fulfil(contract(owner, 7, shift(today(), -7)), shift(today(), -1));
  const pending = state(owner).pending;
  assert.equal(pending.seals.length, 1);
  assert.ok(pending.level);
  const ids = json<number[]>(`select json_agg(id) from public.experience_presentations where user_id = '${owner}'`);
  as(other, `select public.evolution_mark_seen(array[${ids}])`);
  assert.deepEqual(state(owner).pending, pending, 'outra conta não apaga a comemoração');
  const last = events(owner).at(-1)!.id;
  assert.equal(as(other, `select public.evolution_history(${last + 1}, 100)`), '[]');
  assert.equal(as(other, 'select public.evolution_seals()'), '[]');
  assert.equal(as(other, `select count(*) from public.evolution_public_levels(array['${owner}'::uuid])`), '0', 'fora do círculo não aparece');
  denied(() => as(other, `select public.evolution_public_levels(array(select gen_random_uuid() from generate_series(1, 201)))`), /invalid level query/);
});

test('contratos, sequências e semanas iniciados antes da ativação', () => {
  const now = today();
  const start = shift(now, -4);
  activate(start);
  const uid = user();
  routine(uid, 1, 1, 1);
  for (let back = -20; back < 0; back += 1) day(uid, shift(now, back), 1, 1, 1);
  const before = contract(uid, 7, shift(now, -11));
  fulfil(before, shift(now, -5));
  settle(midnight(start));
  assert.equal(q(`select concluded_at >= ${midnight(start, '0 minutes')} from public.challenge_contracts where id = '${before}'`), 't', 'concluído já no dia da ativação');
  const across = contract(uid, 14, shift(now, -14));
  fulfil(across, shift(now, -1));
  settle('now()');
  reconcile(uid);
  assert.equal(events(uid).filter((item) => item.reference_date < start).length, 0);
  assert.equal(account(uid).streak_days, 4, 'a sequência começa do zero na ativação');
  assert.equal(account(uid).streak_started_on, start);
  assert.equal(total(uid, 'consistency_bonus'), 15);
  assert.deepEqual(seals(uid).map((item) => item.contract_id), [across], 'só o que termina na ativação ou depois');
  assert.equal(total(uid, 'contract_completed'), 350);
});

test('ausência de dez dias fecha tudo em ordem, uma vez', () => {
  const now = today();
  activate(shift(now, -30));
  const uid = user();
  routine(uid, 1, 1, 1);
  day(uid, shift(now, -12), 1, 1, 1);
  reconcile(uid, midnight(shift(now, -11)));
  day(uid, shift(now, -11), 1, 1, 1);
  day(uid, shift(now, -10), 1, 1, 1);
  state(uid);
  state(uid);
  assert.deepEqual(events(uid).filter((item) => item.category !== 'daily_balance').map((item) => item.reference_date), [shift(now, -12), shift(now, -11), shift(now, -10), shift(now, -10)]);
  assert.equal(account(uid).streak_days, 0);
  assert.equal(account(uid).last_closed_on, shift(now, -1));
});

test('meia-noite de Brasília, e não a de UTC, fecha o dia e o contrato', () => {
  const now = today();
  activate(shift(now, -30));
  const uid = user();
  routine(uid, 1, 1, 1);
  const last = shift(now, -1);
  for (let back = -7; back < 0; back += 1) day(uid, shift(now, back), 1, 1, 1);
  fulfil(contract(uid, 7, shift(now, -7)), last);
  const utc = `(timestamp '${now} 00:00' at time zone 'UTC' + interval '30 minutes')`;
  settle(utc);
  reconcile(uid, utc);
  assert.equal(account(uid).last_closed_on, shift(last, -1), '21h30 em Brasília ainda é o mesmo dia');
  assert.equal(seals(uid).length, 0);
  settle(midnight(now, '-1 second'));
  reconcile(uid, midnight(now, '-1 second'));
  assert.equal(seals(uid).length, 0);
  settle(midnight(now, '61 seconds'));
  reconcile(uid, midnight(now, '61 seconds'));
  assert.equal(account(uid).last_closed_on, last);
  assert.equal(seals(uid).length, 1);
});

test('fechamentos atrasados: contrato e semana que chegam depois do dia já processado', () => {
  const now = today();
  const week = q(`select public.circle_period_start('semana', '${now}') - 7`);
  activate(shift(week, -7));
  const uid = user();
  routine(uid, 1, 1, 1);
  for (let back = 0; back < 7; back += 1) day(uid, shift(week, back), 1, 1, 1);
  const id = contract(uid, 7, week);
  fulfil(id, shift(week, 6));
  reconcile(uid);
  const partial = account(uid).balance;
  assert.equal(seals(uid).length, 0);
  settle('now()');
  q(`insert into public.circle_results values ('semana', '${week}', '${uid}', 40, 1) on conflict do nothing;
     insert into public.circle_closures (period_kind, period_start) values ('semana', '${week}') on conflict do nothing`);
  q('select public.experience_close_all()');
  q('select public.experience_close_all()');
  assert.equal(account(uid).balance, partial + 150 + 150);
  assert.deepEqual(events(uid).slice(-2).map((item) => item.reference_date), [shift(week, 6), shift(week, 6)]);
});

test('semana de 28/12/2026 a 03/01/2027: um crédito, na virada certa', async () => {
  activate('2026-12-28');
  const uid = user();
  routine(uid, 1, 1, 1);
  for (let n = 0; n < 7; n += 1) day(uid, shift('2026-12-28', n), 1, 1, 1);
  fulfil(contract(uid, 7, '2026-12-28'), '2027-01-03');
  assert.equal(q("select public.circle_period_start('semana', '2027-01-03'), public.circle_period_start('semana', '2027-01-04')"), '2026-12-28|2027-01-04');
  reconcile(uid, midnight('2027-01-01'));
  assert.equal(account(uid).streak_days, 4);
  q(`insert into public.circle_results values ('semana', '2026-12-28', '${uid}', 10, 1), ('mes', '2026-12-01', '${uid}', 10, 1), ('ano', '2026-01-01', '${uid}', 10, 1);
     insert into public.circle_closures (period_kind, period_start) values ('semana', '2026-12-28'), ('mes', '2026-12-01'), ('ano', '2026-01-01') on conflict do nothing`);
  settle(midnight('2027-01-03', '23 hours'));
  reconcile(uid, midnight('2027-01-03', '23 hours'));
  assert.equal(total(uid, 'weekly_ranking') + total(uid, 'contract_completed'), 0);
  settle(midnight('2027-01-04'));
  await Promise.all(Array.from({ length: 4 }, () => closeAll(midnight('2027-01-04'))));
  reconcile(uid, midnight('2027-01-04'));
  assert.equal(total(uid, 'weekly_ranking'), 150);
  assert.equal(total(uid, 'contract_completed'), 150);
  assert.equal(account(uid).streak_days, 7);
  assert.equal(account(uid).balance, 7 * 60 + 65 + 300);
});

test('sessões paralelas de verdade: dia, contrato e semana ao mesmo tempo', async () => {
  const now = today();
  const week = q(`select public.circle_period_start('semana', '${now}') - 7`);
  activate(week);
  const people = Array.from({ length: 6 }, () => user());
  for (const uid of people) {
    routine(uid, 1, 1, 1);
    for (let n = 0; n < 7; n += 1) day(uid, shift(week, n), 1, 1, 1);
    fulfil(contract(uid, 7, week), shift(week, 6));
  }
  q(`delete from public.circle_closures where period_kind = 'semana' and period_start = '${week}'; delete from public.circle_results where period_kind = 'semana' and period_start = '${week}'`);
  const close = `insert into public.circle_results values ${people.map((uid, n) => `('semana', '${week}', '${uid}', ${90 - n}, ${n + 1})`).join(', ')} on conflict do nothing;
    insert into public.circle_closures (period_kind, period_start) values ('semana', '${week}') on conflict do nothing`;
  const jobs = [
    ...people.flatMap((uid) => Array.from({ length: 4 }, () => asAsync(uid, 'select public.evolution_state()'))),
    ...Array.from({ length: 4 }, () => closeAll()),
    ...Array.from({ length: 3 }, () => run('psql', [...flags, '-d', db, '-c', 'select public.settle_challenge_contracts()'])),
    ...Array.from({ length: 2 }, () => run('psql', [...flags, '-d', db, '-c', `begin; ${close}; commit;`])),
  ];
  const results = await Promise.allSettled(jobs);
  assert.deepEqual(results.filter((item) => item.status === 'rejected').map((item: any) => String(item.reason.stderr)), []);
  await closeAll();
  people.forEach((uid, index) => {
    const ranking = index < 3 ? [150, 125, 100][index] : 20 + (index + 1 <= 3 ? 10 : 0);
    assert.equal(account(uid).balance, 7 * 60 + 65 + 150 + total(uid, 'weekly_ranking'));
    assert.equal(total(uid, 'weekly_ranking'), ranking);
    assert.equal(seals(uid).length, 1);
  });
  assert.equal(q('select count(*) from (select user_id, idempotency_key from public.experience_events group by 1, 2 having count(*) > 1) x'), '0');
});

test('execuções sobrepostas: quem está travado fica para a próxima, sem espera', async () => {
  const now = today();
  activate(shift(now, -2));
  const uid = user();
  routine(uid, 1, 1, 1);
  reconcile(uid, midnight(shift(now, -1)));
  day(uid, shift(now, -1), 1, 1, 1);
  const holder = run('psql', [...flags, '-d', db, '-c', `begin; select 1 from public.user_experience where user_id = '${uid}' for update; select pg_sleep(3); commit;`]);
  await new Promise((done) => setTimeout(done, 700));
  const started = Date.now();
  await closeAll();
  assert.ok(Date.now() - started < 2000);
  assert.equal(account(uid).balance, 0);
  await holder;
  await closeAll();
  assert.equal(account(uid).balance, 60);
});

test('erro numa conta não impede as outras', async () => {
  const now = today();
  activate(shift(now, -2));
  const [bad, good] = [user(), user()];
  for (const uid of [bad, good]) {
    routine(uid, 1, 1, 1);
    day(uid, shift(now, -1), 1, 1, 1);
  }
  q(`create function public.test_break() returns trigger language plpgsql as $$ begin if new.user_id = '${bad}' then raise exception 'falha de teste'; end if; return new; end $$;
     create trigger test_break before insert on public.experience_events for each row execute function public.test_break()`);
  await closeAll();
  assert.equal(account(good).balance, 60);
  assert.equal(account(bad), null, 'nada pela metade');
  q('drop trigger test_break on public.experience_events; drop function public.test_break()');
  await closeAll();
  assert.equal(account(bad).balance, 60);
});

test('excluir a conta durante fechamentos paralelos não deixa resto', async () => {
  const now = today();
  activate(shift(now, -8));
  const uid = user();
  routine(uid, 1, 1, 1);
  for (let back = -7; back < 0; back += 1) day(uid, shift(now, back), 1, 1, 1);
  fulfil(contract(uid, 7, shift(now, -7)), shift(now, -1));
  await Promise.allSettled([
    ...Array.from({ length: 4 }, () => asAsync(uid, 'select public.evolution_state()')),
    run('psql', [...flags, '-d', db, '-c', `begin; set local utime.allow_account_purge = '1'; set local session_replication_role = origin; delete from public.habit_day_logs where user_id = '${uid}'; delete from auth.users where id = '${uid}'; commit;`]),
    closeAll(),
  ]);
  if (q(`select count(*) from auth.users where id = '${uid}'`) === '1') {
    q(`begin; set local utime.allow_account_purge = '1'; delete from public.habit_day_logs where user_id = '${uid}'; delete from auth.users where id = '${uid}'; commit;`);
  }
  for (const table of TABLES.slice(1, -1)) assert.equal(q(`select count(*) from public.${table} where user_id = '${uid}'`), '0', table);
});

test('plano: cancelar no meio do contrato e voltar', () => {
  const now = today();
  activate(shift(now, -30));
  const uid = user();
  routine(uid, 1, 1, 1);
  for (let back = -7; back < 0; back += 1) day(uid, shift(now, back), 1, 1, 1);
  fulfil(contract(uid, 7, shift(now, -7)), shift(now, -1));
  q(`update public.profiles set plan = 'free' where user_id = '${uid}'`);
  const free = state(uid);
  assert.equal(free.premium, false);
  assert.equal(free.balance, 635, 'o contrato assinado e cumprido conta mesmo com o plano encerrado');
  assert.deepEqual(free.pending.seals, []);
  assert.equal(free.sealCounts, null);
  denied(() => as(uid, 'select public.evolution_seals()'), /Premium/);
  q(`update public.profiles set plan = 'premium' where user_id = '${uid}'`);
  const back = state(uid);
  assert.equal(back.balance, 635);
  assert.equal(back.pending.seals.length, 1, 'o selo é apresentado na volta');
});

test('saldo, nível e extrato continuam coerentes depois de todos os cenários', () => {
  assert.equal(q(`select count(*) from public.user_experience u where u.balance <> coalesce((select sum(e.xp) from public.experience_events e where e.user_id = u.user_id), 0)
    or u.level <> public.experience_level_for(u.balance) or u.level <> (select max(h.level) from public.user_level_history h where h.user_id = u.user_id)`), '0');
  assert.equal(q(`select count(*) from (select balance_after - xp - coalesce(lag(balance_after) over (partition by user_id order by id), 0) as gap from public.experience_events) x where gap <> 0`), '0');
  assert.equal(existing(), before);
});
