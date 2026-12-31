/// <reference types="node" />
/**
 * Testes de execução real do pacote de XP num Postgres LOCAL descartável.
 * Rodar por scripts/evolucao-xp/run-sql-tests.sh. Nunca aponta para produção.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import test from 'node:test';

import { XP_RULES, balanceXp, contractXp, habitsXp, levelFor, rankingXp } from '../../src/lib/xp-rules';
import {
  account, activate, as, asAsync, contract, day, db, denied, events, flags, fulfil, json, midnight, psql, q, reconcile, root, routine, run, seals, seedBalance, settle, shift, state, today, total, useDatabase, user,
} from './harness';

useDatabase();

test('desligado por padrão: nada é creditado', () => {
  const uid = user();
  routine(uid, 1, 1, 1);
  day(uid, shift(today(), -1), 1, 1, 1);
  assert.deepEqual(state(uid), { active: false });
  assert.equal(q('select public.experience_close_all()'), '0');
  assert.equal(q('select count(*) from public.experience_events'), '0');
});

test('ativação não aceita data passada nem segunda ativação', () => {
  denied(() => q(`select public.experience_activate('${shift(today(), -1)}')`), /precisa ser hoje/);
  q(`select public.experience_activate('${today()}')`);
  denied(() => q(`select public.experience_activate('${shift(today(), 3)}')`), /já está ativo/);
});

test('funções do banco dão o mesmo resultado que as do aplicativo', () => {
  assert.deepEqual(json('select public.experience_rules()'), JSON.parse(JSON.stringify(XP_RULES)));
  const levels = [0, 249, 250, 749, 750, 1499, 1500, 2999, 3000, 5999, 6000, 11999, 12000, 19999, 20000, 34999, 35000, 59999, 60000, 100000];
  assert.deepEqual(
    json(`select json_agg(public.experience_level_for(x) order by n) from unnest(array[${levels}]::bigint[]) with ordinality t(x, n)`),
    levels.map(levelFor),
  );
  const habits = json<number[][]>('select json_agg(json_build_array(d, p, public.experience_habits_xp(d, p))) from generate_series(0, 60) p, generate_series(0, p) d');
  assert.ok(habits.length > 1800);
  for (const [done, planned, xp] of habits) assert.equal(xp, habitsXp(done, planned), `${done}/${planned}`);
  assert.equal(q('select public.experience_habits_xp(6999, 10000), public.experience_habits_xp(7000, 10000), public.experience_habits_xp(9999, 10000), public.experience_habits_xp(10000, 10000)'), '10|20|30|40');
  const balance = json<number[][]>('select json_agg(json_build_array(a, b, c, public.experience_balance_xp(a, 10, b, 10, c, 10))) from generate_series(0, 10) a, generate_series(0, 10) b, generate_series(0, 10) c');
  for (const [a, b, c, xp] of balance) assert.equal(xp, balanceXp([a, b, c].map((done) => ({ done, planned: 10 }))));
  const ranking = json<number[][]>('select json_agg(json_build_array(p, v, public.experience_ranking_xp(p, v))) from generate_series(1, 210) v, generate_series(1, v) p');
  for (const [place, valid, xp] of ranking) assert.equal(xp, rankingXp(place, valid), `${place}/${valid}`);
  for (const days of [7, 14, 21, 28, 30]) assert.equal(q(`select public.experience_contract_xp(${days})`), String(contractXp(days)));
});

test('hábitos e equilíbrio: um crédito por dia, só depois do fechamento', () => {
  const now = today();
  activate(shift(now, -5));
  const uid = user();
  routine(uid, 10, 10, 10);
  day(uid, shift(now, -5), 7, 7, 7);
  day(uid, shift(now, -4), 10, 10, 10);
  day(uid, shift(now, -3), 10, 10, 6);
  day(uid, shift(now, -2), 8, 9, 7);
  day(uid, now, 10, 10, 10);
  reconcile(uid);
  const list = events(uid).map((item) => [item.category, item.reference_date, item.xp]);
  assert.deepEqual(list.filter((item) => item[0] !== 'consistency_bonus'), [
    ['daily_habits', shift(now, -5), 20], ['daily_balance', shift(now, -5), 10],
    ['daily_habits', shift(now, -4), 40], ['daily_balance', shift(now, -4), 20],
    ['daily_habits', shift(now, -3), 25],
    ['daily_habits', shift(now, -2), 25], ['daily_balance', shift(now, -2), 10],
  ]);
  const before = account(uid);
  for (let i = 0; i < 4; i += 1) reconcile(uid);
  assert.deepEqual(account(uid).balance, before.balance);
  assert.equal(before.streak_days, 0, 'ontem sem registro encerra a sequência');
});

test('um pilar sem hábitos não dá equilíbrio; sem hábitos elegíveis não dá nada', () => {
  const now = today();
  activate(shift(now, -3));
  const partial = user();
  routine(partial, 2, 2, 0);
  day(partial, shift(now, -1), 2, 2, 0);
  reconcile(partial);
  assert.deepEqual(events(partial).map((item) => [item.category, item.xp]), [['daily_habits', 40]]);
  const none = user();
  reconcile(none);
  assert.equal(events(none).length, 0);
  assert.equal(account(none).level, 1);
});

test('hidratação oficial fica fora e a rotina padrão usa os nove hábitos sugeridos', () => {
  const now = today();
  activate(shift(now, -2));
  const uid = user();
  const yesterday = shift(now, -1);
  q(`insert into public.user_habits (user_id, catalog_habit_id, period, pillar, sort_order, relevance)
     select '${uid}', id, period, pillar, sort_order, 'alta' from public.habit_catalog
     where id in ('corpo-hidratacao', 'mente-leitura', 'mente-estudo', 'corpo-atividade');
     set session_replication_role = replica;
     insert into public.habit_day_logs (user_id, user_habit_id, occurred_on, completed)
     select '${uid}', id, '${yesterday}', true from public.user_habits where user_id = '${uid}';`);
  reconcile(uid);
  const [item] = events(uid);
  assert.deepEqual(item.metadata, { done: 3, planned: 9 });
  assert.equal(item.xp, 5);
});

test('alternar várias vezes no mesmo dia gera um único crédito, com o valor final', () => {
  const now = today();
  activate(now);
  const uid = user();
  routine(uid, 1, 1, 1);
  const habits = json<string[]>(`select json_agg(id) from public.user_habits where user_id = '${uid}'`);
  for (let round = 0; round < 3; round += 1) {
    for (const done of [true, false]) {
      as(uid, `insert into public.habit_day_logs (user_id, user_habit_id, occurred_on, completed)
        select '${uid}', unnest(array['${habits.join("','")}']::uuid[]), '${now}', ${done}
        on conflict (user_id, user_habit_id, occurred_on) do update set completed = excluded.completed`);
      reconcile(uid);
    }
  }
  assert.equal(events(uid).length, 0);
  as(uid, `update public.habit_day_logs set completed = true where user_id = '${uid}'`);
  const next = shift(now, 1);
  reconcile(uid, midnight(next, '30 seconds'));
  assert.equal(events(uid).length, 0, 'antes da folga de um minuto o dia não fecha');
  reconcile(uid, midnight(next));
  reconcile(uid, midnight(next));
  assert.deepEqual(events(uid).map((item) => item.xp), [40, 20]);
});

test('constância: todos os marcos, ausência longa, quebra e nova sequência', () => {
  const now = today();
  const start = shift(now, -380);
  activate(start);
  const uid = user();
  routine(uid, 1, 1, 1);
  q(`set session_replication_role = replica;
     insert into public.habit_day_logs (user_id, user_habit_id, occurred_on, completed)
     select '${uid}', h.id, d::date, true from public.user_habits h, generate_series(date '${start}', date '${shift(now, -1)}', interval '1 day') d
     where h.user_id = '${uid}' and d::date <> date '${shift(start, 369)}'`);
  reconcile(uid);
  const bonuses = events(uid).filter((item) => item.category === 'consistency_bonus');
  assert.deepEqual(bonuses.map((item) => [item.metadata.days, item.xp]), [...XP_RULES.consistency.map((item) => [item.days, item.xp]), [3, 15], [7, 50]]);
  assert.equal(bonuses[8].reference_date, shift(start, 364));
  const row = account(uid);
  assert.equal(row.streak_days, 10);
  assert.equal(row.balance, 379 * 60 + 9065 + 65);
  assert.equal(row.balance, events(uid).reduce((sum, item) => sum + item.xp, 0));
  const dates = events(uid).map((item) => item.reference_date);
  assert.deepEqual(dates, [...dates].sort(), 'ordem cronológica');
  assert.equal(json(`select count(*) from public.user_level_history where user_id = '${uid}'`), row.level);
});

test('dia aberto não encerra a sequência e dia abaixo de 70% encerra', () => {
  const now = today();
  activate(shift(now, -4));
  const uid = user();
  routine(uid, 10, 10, 10);
  for (const back of [-4, -3, -2, -1]) day(uid, shift(now, back), 7, 7, 7);
  reconcile(uid);
  assert.equal(account(uid).streak_days, 4);
  day(uid, now, 2, 2, 2);
  reconcile(uid);
  assert.equal(account(uid).streak_days, 4);
  reconcile(uid, midnight(shift(now, 1)));
  assert.equal(account(uid).streak_days, 0);
  assert.equal(total(uid, 'consistency_bonus'), 15);
});

test('dias anteriores à ativação nunca viram XP', () => {
  const now = today();
  activate(shift(now, -1));
  const uid = user();
  routine(uid, 1, 1, 1);
  for (let back = -10; back < 0; back += 1) day(uid, shift(now, back), 1, 1, 1);
  const old = contract(uid, 7, shift(now, -9));
  fulfil(old, shift(now, -3));
  settle('now()');
  assert.equal(q(`select status from public.challenge_contracts where id = '${old}'`), 'concluded');
  reconcile(uid);
  assert.deepEqual(events(uid).map((item) => item.reference_date), [shift(now, -1), shift(now, -1)]);
  assert.equal(seals(uid).length, 0);
});

test('salto de vários níveis registra todos e apresenta só o maior', () => {
  const now = today();
  activate(shift(now, -1));
  const uid = user();
  reconcile(uid);
  q(`select public.experience_grant('${uid}', 'consistency_bonus', 'jump', 3200, '${shift(now, -1)}', null, null, now(), now(), gen_random_uuid(), '{"days": 365}')`);
  const seen = state(uid);
  assert.deepEqual(seen.levels.map((item: any) => item.level), [1, 2, 3, 4, 5]);
  assert.equal(seen.pending.level.level, 5);
  assert.equal(seen.pending.level.previousBalance, 0);
  assert.equal(seen.pending.level.newBalance, 3200);
  as(uid, `select public.evolution_mark_seen(array[${seen.pending.level.ids}]::bigint[])`);
  assert.equal(state(uid).pending.level, null, 'não reaparece em outro aparelho nem depois de atualizar');
  assert.equal(state(uid).levels.length, 5);
});

for (const [days, xp] of [[7, 150], [14, 350], [21, 600], [28, 1000]] as const) {
  test(`contrato de ${days} dias: um selo e ${xp} XP, só depois do prazo`, () => {
    const now = today();
    activate(shift(now, -40));
    const uid = user();
    const id = contract(uid, days, shift(now, -days));
    fulfil(id, shift(now, -1));
    settle(midnight(shift(now, -1), '23 hours'));
    reconcile(uid, midnight(shift(now, -1), '23 hours'));
    assert.equal(seals(uid).length, 0, 'a regra original só conclui depois do último dia');
    const seen = state(uid);
    assert.equal(seen.pending.seals.length, 1);
    assert.deepEqual([seen.pending.seals[0].days, seen.pending.seals[0].xp, seen.pending.seals[0].count], [days, xp, 1]);
    assert.deepEqual(seals(uid).map((item) => [item.duration_days, item.xp, item.contract_id]), [[days, xp, id]]);
    assert.equal(total(uid, 'contract_completed'), xp);
  });
}

test('seis ordens de marcação no último dia, pelo caminho real do aplicativo', () => {
  const orders = [
    ['corpo', 'mente', 'espirito'], ['corpo', 'espirito', 'mente'], ['mente', 'corpo', 'espirito'],
    ['mente', 'espirito', 'corpo'], ['espirito', 'corpo', 'mente'], ['espirito', 'mente', 'corpo'],
  ];
  const now = today();
  activate(shift(now, -40));
  for (const order of orders) {
    const uid = user();
    const id = contract(uid, 7, shift(now, -6));
    fulfil(id, shift(now, -1));
    for (const pillar of order) {
      as(uid, `select public.challenge_checkin('${id}', '${pillar}')`);
      state(uid);
      assert.equal(seals(uid).length, 0);
    }
    denied(() => as(uid, `select public.challenge_checkin('${id}', '${order[2]}')`), /já foi registrado hoje/);
    const later = midnight(shift(now, 1));
    settle(later);
    reconcile(uid, later);
    reconcile(uid, later);
    assert.deepEqual(seals(uid).map((item) => item.xp), [150]);
    assert.equal(account(uid).balance, 150);
  }
});

test('dia do meio, dias da semana, semanal e prazo seguem a frequência do contrato', () => {
  const now = today();
  activate(shift(now, -60));
  const start = shift(now, -14);
  const weekday = Number(q(`select extract(dow from date '${start}')`));
  const uid = user();
  const id = contract(uid, 14, start, [
    { kind: 'weekdays', days: [weekday] }, { kind: 'weekly', times: 2 }, { kind: 'deadline', date: shift(start, 5) },
  ]);
  fulfil(id, shift(now, -8));
  settle(midnight(shift(now, -7)));
  reconcile(uid, midnight(shift(now, -7)));
  assert.equal(q(`select status from public.challenge_contracts where id = '${id}'`), 'active');
  assert.equal(seals(uid).length, 0);
  fulfil(id, shift(now, -1));
  state(uid);
  assert.deepEqual(seals(uid).map((item) => item.xp), [350]);
});

test('contrato rescindido, substituído e legado de 30 dias não geram selo nem XP', () => {
  const now = today();
  activate(shift(now, -60));
  const uid = user();
  contract(uid, 7, shift(now, -7));
  assert.equal(state(uid).pending.seals.length, 0);
  assert.equal(q(`select status from public.challenge_contracts where user_id = '${uid}'`), 'rescinded');
  const active = contract(uid, 7, now);
  as(uid, `select public.challenge_replace('${active}')`);
  q(`insert into public.challenge_contracts (user_id, client_key, status, duration_days, starts_on, ends_on, clause_version, signature_mode, signature_text, accepted, concluded_at)
     values ('${uid}', gen_random_uuid(), 'concluded', 30, '${shift(now, -31)}', '${shift(now, -2)}', 'desafios-1', 'typed', 'Pessoa Fictícia', true, now())`);
  state(uid);
  assert.equal(seals(uid).length, 0);
  assert.equal(total(uid, 'contract_completed'), 0);
});

test('sessões simultâneas: um selo, um crédito, um registro', async () => {
  const now = today();
  activate(shift(now, -30));
  const uid = user();
  routine(uid, 1, 1, 1);
  for (let back = -7; back < 0; back += 1) day(uid, shift(now, back), 1, 1, 1);
  fulfil(contract(uid, 7, shift(now, -7)), shift(now, -1));
  const answers = await Promise.all([
    ...Array.from({ length: 10 }, () => asAsync(uid, 'select public.evolution_state()')),
    ...Array.from({ length: 3 }, () => run('psql', [...flags, '-d', db, '-c', 'select public.experience_close_all()'])),
  ]);
  assert.equal(answers.length, 13);
  assert.equal(seals(uid).length, 1);
  assert.equal(total(uid, 'contract_completed'), 150);
  assert.equal(total(uid, 'daily_habits'), 280);
  assert.equal(total(uid, 'daily_balance'), 140);
  assert.equal(total(uid, 'consistency_bonus'), 65);
  assert.equal(account(uid).balance, 635);
  assert.equal(state(uid).sealCounts['7'], 1);
});

test('duplo clique simultâneo na última marcação', async () => {
  const now = today();
  activate(shift(now, -30));
  const uid = user();
  const id = contract(uid, 7, shift(now, -6));
  fulfil(id, shift(now, -1));
  as(uid, `select public.challenge_checkin('${id}', 'corpo')`);
  as(uid, `select public.challenge_checkin('${id}', 'mente')`);
  const taps = await Promise.allSettled([1, 2].map(() => asAsync(uid, `select public.challenge_checkin('${id}', 'espirito')`)));
  assert.equal(taps.filter((item) => item.status === 'fulfilled').length, 1);
  const later = midnight(shift(now, 1));
  settle(later);
  reconcile(uid, later);
  assert.equal(seals(uid).length, 1);
});

test('exemplo do PDF: 5.850 XP e um Ouro terminam em 6.000 XP, Diamante e Ouro ×2', () => {
  const now = today();
  activate(shift(now, -60));
  const uid = user();
  const first = contract(uid, 7, shift(now, -20));
  fulfil(first, shift(now, -14));
  state(uid);
  seedBalance(uid, 5850);
  assert.equal(account(uid).level, 5);
  fulfil(contract(uid, 7, shift(now, -7)), shift(now, -1));
  const seen = state(uid);
  assert.equal(seen.balance, 6000);
  assert.equal(seen.level, 6);
  assert.deepEqual(seen.sealCounts, { 7: 2 });
  assert.equal(seen.pending.seals[0].count, 2);
  assert.deepEqual(
    [seen.pending.level.level, seen.pending.level.previousBalance, seen.pending.level.newBalance, seen.pending.level.credits],
    [6, 5850, 6000, [{ category: 'contract_completed', days: 7, xp: 150, count: 1 }]],
  );
  assert.equal(seen.lastCredit.xp, 150);
  assert.equal(JSON.parse(as(uid, 'select public.evolution_seals()')).length, 2);
  assert.equal(JSON.parse(as(uid, `select json_agg(level) from public.evolution_public_levels(array['${uid}']::uuid[])`))[0], 6);
});

test('ranking: só a semana geral fechada, com pódio, percentis e empate', () => {
  const now = today();
  const week = q(`select public.circle_period_start('semana', '${now}') - 7`);
  activate(shift(week, -7));
  const people = Array.from({ length: 24 }, () => user());
  // 20 pontuam (dois empatados em 4º), 4 ficam com zero.
  people.forEach((uid, index) => {
    const score = index >= 20 ? 0 : index === 4 ? 97 : 100 - index;
    const place = index >= 20 ? 21 : index === 4 ? 4 : index + 1;
    q(`insert into public.circle_results values ('semana', '${week}', '${uid}', ${score}, ${place}), ('mes', date_trunc('month', date '${week}'), '${uid}', ${score}, ${place})`);
  });
  const xp = () => people.map((uid) => {
    reconcile(uid);
    return total(uid, 'weekly_ranking');
  });
  assert.ok(xp().every((value) => value === 0), 'sem fechamento oficial não há crédito');
  q(`insert into public.circle_closures (period_kind, period_start) values ('semana', '${week}'), ('mes', date_trunc('month', date '${week}'))`);
  const expected = [150, 125, 100, 50, 50, 30, 30, 30, 30, 30, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 0, 0, 0, 0];
  assert.deepEqual(xp(), expected);
  assert.deepEqual(xp(), expected, 'repetir não duplica');
  assert.equal(events(people[0]).filter((item) => item.category === 'weekly_ranking').length, 1);
});

test('gratuito não recebe bônus semanal e não recebe semanas antigas ao assinar', () => {
  const now = today();
  const week = q(`select public.circle_period_start('semana', '${now}') - 14`);
  activate(week);
  const uid = user('free');
  q(`insert into public.circle_results values ('semana', '${week}', '${uid}', 50, 1);
     insert into public.circle_closures values ('semana', '${week}') on conflict do nothing`);
  reconcile(uid);
  q(`update public.profiles set plan = 'premium' where user_id = '${uid}'`);
  reconcile(uid);
  assert.equal(total(uid, 'weekly_ranking'), 0);
});

test('prévia da semana usa a mesma posição do círculo e não altera pontos', () => {
  const now = today();
  q(`delete from public.circle_events; delete from public.circle_memberships`);
  activate(q(`select public.circle_period_start('semana', '${now}')`));
  const people = Array.from({ length: 5 }, () => user());
  people.forEach((uid, index) => {
    routine(uid, 4, 4, 4);
    q(`insert into public.circle_memberships (user_id, joined_at) values ('${uid}', now() - interval '20 days')`);
    q(`insert into public.circle_events (user_id, user_habit_id, occurred_on, relevance)
       select '${uid}', id, '${now}', 'alta' from public.user_habits where user_id = '${uid}' limit ${index === 4 ? 0 : 6 - index}`);
  });
  const board = () => JSON.parse(as(people[0], `select json_agg(json_build_array(user_id, score, rank_position) order by user_id) from public.circle_board('semana', null, 'todos')`));
  const before = board();
  people.forEach((uid) => {
    const preview = JSON.parse(as(uid, 'select public.evolution_weekly_bonus()'));
    const official = before.find((row: any) => row[0] === uid);
    if (official[1] > 0) {
      assert.equal(preview.position, official[2]);
      assert.equal(preview.participants, 4);
      assert.equal(preview.xp, rankingXp(official[2], 4));
    } else {
      assert.equal(preview.xp, null);
    }
    assert.equal(preview.confirmed, false);
    seedBalance(uid, 9000);
  });
  assert.deepEqual(board(), before, 'XP não muda PTS nem posição');
  assert.equal(events(people[0]).filter((item) => item.category === 'weekly_ranking').length, 0);
});

test('plano: alternar não perde XP, nível nem selo; gratuito para no Bronze', () => {
  const now = today();
  activate(shift(now, -30));
  const uid = user();
  fulfil(contract(uid, 7, shift(now, -7)), shift(now, -1));
  state(uid);
  const before = account(uid);
  q(`update public.profiles set plan = 'free' where user_id = '${uid}'`);
  const free = state(uid);
  assert.equal(free.balance, before.balance);
  assert.equal(free.sealCounts, null);
  denied(() => as(uid, 'select public.evolution_seals()'), /Premium/);
  denied(() => as(uid, 'select public.evolution_history()'), /Premium/);
  q(`update public.profiles set plan = 'premium' where user_id = '${uid}'`);
  assert.equal(JSON.parse(as(uid, 'select public.evolution_seals()')).length, 1);
  assert.equal(state(uid).pending.seals.length, 1);

  const simple = user('free');
  for (const [xp, level] of [[0, 1], [125, 1], [250, 2], [750, 2], [1500, 2], [60000, 2]]) {
    seedBalance(simple, xp);
    const seen = state(simple);
    assert.deepEqual([seen.balance, seen.level, seen.premium], [xp, level, false]);
    assert.ok(seen.levels.every((item: { level: number }) => item.level <= 2));
  }
  const credits = q(`select count(*) from public.experience_events where user_id = '${simple}'`);
  q(`update public.profiles set plan = 'premium' where user_id = '${simple}'`);
  const upgraded = state(simple);
  assert.equal(upgraded.balance, 60000);
  assert.equal(upgraded.level, 10);
  q(`update public.profiles set plan = 'free' where user_id = '${simple}'`);
  const cancelled = state(simple);
  assert.equal(cancelled.balance, 60000);
  assert.equal(cancelled.level, 2);
  q(`update public.profiles set plan = 'premium' where user_id = '${simple}'`);
  assert.equal(state(simple).level, 10);
  assert.equal(q(`select count(*) from public.experience_events where user_id = '${simple}'`), credits);
});

test('Premium vitalício libera o nível do saldo, e o cancelamento comercial não apaga o XP', () => {
  activate(shift(today(), -1));
  const mail = q('select (public.utime_lifetime_emails())[1]');
  const lifetime = randomUUID();
  q(`insert into auth.users (id, email, created_at) values ('${lifetime}', '${mail}', now() - interval '900 days');
     insert into public.profiles (user_id, first_name, plan) values ('${lifetime}', 'Teste', 'free')
     on conflict (user_id) do update set plan = 'free';`);
  seedBalance(lifetime, 60000);
  const seen = state(lifetime);
  assert.equal(seen.premium, true);
  assert.equal(seen.balance, 60000);
  assert.equal(seen.level, 10);
  q(`update public.profiles set plan = 'free' where user_id = '${lifetime}'`);
  const still = state(lifetime);
  assert.equal(still.premium, true);
  assert.equal(still.balance, 60000);
  assert.equal(still.level, 10);

  const paid = user('premium');
  seedBalance(paid, 750);
  assert.equal(state(paid).level, 3);
  const credits = q(`select count(*) from public.experience_events where user_id = '${paid}'`);
  q(`update public.profiles set plan = 'free' where user_id = '${paid}'`);
  const cancelled = state(paid);
  assert.equal(cancelled.premium, false);
  assert.equal(cancelled.balance, 750);
  assert.equal(cancelled.level, 2);
  assert.equal(q(`select count(*) from public.experience_events where user_id = '${paid}'`), credits);
  denied(() => as(paid, `select public.experience_grant('${paid}', 'consistency_bonus', 'cliente', 15, current_date, null, null, now(), now(), gen_random_uuid(), '{}'::jsonb)`), /permission denied/);
  denied(() => as(paid, `update public.user_experience set level = 10 where user_id = '${paid}'`), /permission denied/);
});

test('períodos: gratuito vê o dia; intervalo maior só devolve equilíbrio', () => {
  const now = today();
  activate(shift(now, -3));
  const uid = user('free');
  routine(uid, 1, 1, 1);
  day(uid, shift(now, -1), 1, 1, 1);
  state(uid);
  const period = (from: string, to: string) => JSON.parse(as(uid, `select public.evolution_period('${from}', '${to}')`));
  assert.deepEqual(period(shift(now, -1), shift(now, -1)), { complete: true, total: 60, categories: { daily_habits: 40, daily_balance: 20 } });
  assert.deepEqual(period(shift(now, -3), now), { complete: false, total: null, categories: { daily_balance: 20 } });
  assert.deepEqual(period(now, now), { complete: true, total: 0, categories: {} });
});

test('segurança: cliente não altera nem lê o que não é dele', () => {
  const now = today();
  activate(shift(now, -3));
  const owner = user();
  const other = user();
  routine(owner, 1, 1, 1);
  day(owner, shift(now, -1), 1, 1, 1);
  state(owner);
  state(other);
  const tables = ['experience_settings', 'user_experience', 'experience_events', 'user_level_history', 'user_contract_seals', 'experience_days', 'experience_presentations'];
  for (const role of ['authenticated', 'anon']) {
    for (const table of tables) {
      denied(() => as(role === 'anon' ? null : other, `select * from public.${table}`, role), /permission denied/);
      denied(() => as(role === 'anon' ? null : other, `delete from public.${table}`, role), /permission denied/);
    }
  }
  denied(() => as(other, `update public.user_experience set balance = 99999`), /permission denied/);
  denied(() => as(other, `insert into public.user_contract_seals (user_id) values ('${other}')`), /permission denied/);
  denied(() => as(other, `update public.challenge_contracts set status = 'concluded'`), /permission denied/);
  const internal = json<string[]>(`select json_agg(p.oid::regprocedure::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'experience\\_%'
      and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))`);
  assert.equal(internal, null, 'nenhuma função interna é executável pelo cliente');
  for (const call of [
    `public.experience_grant('${other}', 'daily_habits', 'x', 999, current_date, null, null, now(), now(), gen_random_uuid(), '{}')`,
    `public.experience_reconcile_user('${owner}', now())`, `public.experience_activate(current_date)`, 'public.experience_close_all()',
  ]) denied(() => as(other, `select ${call}`), /permission denied/);
  for (const call of ['public.evolution_state()', 'public.evolution_history()', 'public.evolution_seals()']) {
    denied(() => as(null, `select ${call}`, 'anon'), /permission denied/);
  }
  assert.equal(JSON.parse(as(other, 'select public.evolution_history()')).length, 0);
  assert.equal(JSON.parse(as(owner, 'select public.evolution_history()')).length, 2);
  assert.equal(q("select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname like any (array['experience\\_%', 'user\\_experience', 'user\\_level%', 'user\\_contract%']) and c.relkind = 'r' and not c.relrowsecurity"), '0');
  const fixed = q("select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and (p.proname like 'experience\\_%' or p.proname like 'evolution\\_%') and not ('search_path=\"\"' = any (coalesce(p.proconfig, '{}')))");
  assert.equal(fixed, '0');
  // Marcar como visto o que é de outra pessoa não tem efeito.
  q(`select public.experience_grant('${owner}', 'consistency_bonus', 'p', 300, '${now}', null, null, now(), now(), gen_random_uuid(), '{}')`);
  const id = q(`select max(id) from public.experience_presentations where user_id = '${owner}'`);
  as(other, `select public.evolution_mark_seen(array[${id}]::bigint[])`);
  assert.equal(q(`select seen_at is null from public.experience_presentations where id = ${id}`), 't');
});

test('nível público: só nível, só participantes, em lote', () => {
  activate(shift(today(), -3));
  const viewer = user();
  const member = user();
  const freeMember = user('free');
  const hidden = user();
  seedBalance(member, 800);
  seedBalance(freeMember, 800);
  q(`insert into public.circle_memberships (user_id) values ('${member}'), ('${freeMember}')`);
  const rows = JSON.parse(as(viewer, `select json_agg(row_to_json(x)) from public.evolution_public_levels(array['${member}', '${freeMember}', '${hidden}', '${viewer}']::uuid[]) x`));
  assert.deepEqual(rows.map((row: any) => Object.keys(row).join()), ['user_id,level', 'user_id,level', 'user_id,level']);
  assert.equal(rows.find((row: any) => row.user_id === member).level, 3);
  assert.equal(rows.find((row: any) => row.user_id === freeMember).level, 2);
  assert.equal(rows.some((row: any) => row.user_id === hidden), false);
  denied(() => as(user('free'), `select public.evolution_public_levels(array['${member}']::uuid[])`), /Premium/);
});

test('extrato é imutável e a exclusão de conta remove tudo', () => {
  const now = today();
  activate(shift(now, -30));
  const make = () => {
    const uid = user();
    routine(uid, 1, 1, 1);
    day(uid, shift(now, -1), 1, 1, 1);
    fulfil(contract(uid, 7, shift(now, -7)), shift(now, -1));
    state(uid);
    seedBalance(uid, 700);
    return uid;
  };
  const left = (uid: string) => ['user_experience', 'experience_events', 'user_level_history', 'user_contract_seals', 'experience_days', 'experience_presentations']
    .map((table) => Number(q(`select count(*) from public.${table} where user_id = '${uid}'`)));
  const uid = make();
  assert.ok(left(uid).every((count) => count > 0));
  denied(() => q(`update public.experience_events set xp = 1 where user_id = '${uid}'`), /immutable/);
  denied(() => q(`delete from public.user_contract_seals where user_id = '${uid}'`), /immutable/);
  denied(() => q(`delete from public.challenge_contracts where user_id = '${uid}'`), /immutable/);
  as(uid, `select public.delete_own_account('prefer_not', null, '1')`);
  assert.equal(q(`select count(*) from auth.users where id = '${uid}'`), '0');
  assert.deepEqual(left(uid), [0, 0, 0, 0, 0, 0]);

  const panel = make();
  q(`begin; set local session_replication_role = replica; delete from public.habit_day_logs where user_id = '${panel}'; commit;`);
  q(`delete from auth.users where id = '${panel}'`);
  assert.deepEqual(left(panel), [0, 0, 0, 0, 0, 0]);
});

test('fechamento geral processa quem está com o aplicativo fechado e isola erros', () => {
  const now = today();
  activate(shift(now, -2));
  const uid = user();
  routine(uid, 1, 1, 1);
  day(uid, shift(now, -1), 1, 1, 1);
  assert.ok(Number(q('select public.experience_close_all()')) > 0);
  assert.equal(account(uid).balance, 60);
  assert.equal(q('select public.experience_close_all()'), '0', 'nada pendente na segunda execução');
});

test('viradas de mês, ano e 29 de fevereiro', () => {
  activate('2027-12-29');
  const uid = user();
  routine(uid, 1, 1, 1);
  for (const on of ['2027-12-29', '2027-12-30', '2027-12-31', '2028-01-01', '2028-01-02', '2028-01-03', '2028-01-04']) day(uid, on, 1, 1, 1);
  reconcile(uid, midnight('2028-01-05'));
  assert.equal(account(uid).streak_days, 7);
  assert.equal(total(uid, 'consistency_bonus'), 65);
  for (const on of ['2028-02-28', '2028-02-29', '2028-03-01']) day(uid, on, 1, 1, 1);
  reconcile(uid, midnight('2028-03-02'));
  assert.equal(account(uid).streak_days, 3);
  assert.equal(q(`select utc.day from (select ('2028-03-02 02:30+00'::timestamptz at time zone 'America/Sao_Paulo')::date as day) utc`), '2028-03-01');
});

test('pacote do owner: verificar, analisar, selos históricos e reverter sem perder dados', () => {
  const file = (name: string) => psql(['-f', resolve(root, 'supabase', name)]);
  const now = today();
  activate(shift(now, -8));
  const uid = user();
  const old = contract(uid, 7, shift(now, -30));
  fulfil(old, shift(now, -24));
  settle(midnight(shift(now, -23)));
  const broken = contract(uid, 14, shift(now, -23));
  q(`update public.challenge_contracts set status = 'concluded', concluded_at = now() where id = '${broken}'`);
  fulfil(contract(uid, 7, shift(now, -7)), shift(now, -1));
  state(uid);

  assert.doesNotMatch(file('VERIFY-BEFORE-PROD-evolucao-xp-READ-ONLY.sql'), /FALHA|PARE/);
  const after = file('VERIFY-AFTER-PROD-evolucao-xp-READ-ONLY.sql');
  // A00 e A11 ficam fora: os testes anteriores mudam a data de ativação, o que experience_activate não permite.
  assert.doesNotMatch(after.split('\n').filter((line) => !/^A(00|11)/.test(line)).join('\n'), /FALHA/);
  assert.match(file('ANALYZE-PROD-evolucao-xp-READ-ONLY.sql'), /Concluídos com obrigação sem comprovação\|[1-9]/);

  const balance = account(uid).balance;
  file('PREPARE-PROD-evolucao-xp-selos-historicos-DRAFT.sql');
  assert.equal(seals(uid).length, 1, 'a simulação não grava');
  q('select * from public.experience_recognize_past_seals(true)');
  q('select * from public.experience_recognize_past_seals(true)');
  assert.deepEqual(seals(uid).map((item) => [item.contract_id === old, item.origin, item.xp]), [[false, 'earned', 150], [true, 'historical', 0]]);
  assert.equal(account(uid).balance, balance);

  const count = () => q('select (select count(*) from public.experience_events), (select count(*) from public.user_contract_seals), (select sum(balance) from public.user_experience)');
  const saved = count();
  file('ROLLBACK-PROD-evolucao-xp.sql');
  denied(() => state(uid), /does not exist/);
  assert.equal(q('select public.experience_close_all()'), '0', 'pausado');
  assert.equal(count(), saved);
  JSON.parse(as(uid, 'select public.challenge_state()'));
  file('APPLY-PROD-evolucao-xp.sql');
  assert.equal(state(uid).balance, balance);
});

const diagnosisOf = (item: string) =>
  psql(['-f', resolve(root, 'supabase/DIAGNOSE-PROD-assinatura-e-perfil-READ-ONLY.sql')])
    .split('\n').map((line) => line.split('|')).find(([name]) => name.startsWith(item))?.[1];

test('assinar pelo aplicativo grava o contrato, e o diagnóstico reconhece a versão com erro', () => {
  const diagnosis = () => diagnosisOf('Assinar');
  const uid = user();
  const pillars = ['corpo', 'mente', 'espirito'];
  const commitments = JSON.stringify(pillars.map((pillar) => ({ pillar, text: `Meta de ${pillar}`, frequency: { kind: 'daily' } })));
  const key = randomUUID();
  const sign = (client = key) => as(uid, `select public.challenge_sign('${client}', 7, '${commitments}', 'typed', 'Pessoa Teste', null, true)`);
  assert.equal(diagnosis(), 'OK');
  const id = sign();
  assert.equal(sign(), id, 'repetir o envio não cria outro contrato');
  denied(() => sign(randomUUID()), /Encerre o contrato ativo/);
  assert.equal(q(`select status || duration_days || (ends_on - starts_on) from public.challenge_contracts where id = '${id}'`), 'active76');
  assert.equal(q(`select count(*) from public.challenge_obligations where contract_id = '${id}'`), '21');
  for (const pillar of pillars) as(uid, `select public.challenge_checkin('${id}', '${pillar}')`);
  assert.equal(q(`select count(*) from public.challenge_checkins where contract_id = '${id}'`), '3');

  psql(['-f', resolve(root, 'supabase/desafios-assinatura.sql')]);
  assert.equal(diagnosis(), 'CORRIGIR');
  denied(() => sign(randomUUID()), /missing FROM-clause entry for table "sign_fn"/);
  psql(['-f', resolve(root, 'supabase/APPLY-PROD-challenge-sign-parametros-EDITOR.sql')]);
  assert.equal(diagnosis(), 'OK');
  assert.equal(sign(), id);
});

test('a pessoa grava o próprio perfil e não muda o plano, e o diagnóstico reconhece o gatilho fechado', () => {
  const uid = user('free');
  const other = user('free');
  const photo = `${uid}/${randomUUID()}.webp`;
  const save = (values: string, target = uid) => as(uid, `update public.profiles set ${values} where user_id = '${target}'`);
  const profile = (target = uid) => q(`select first_name, plan, avatar_path from public.profiles where user_id = '${target}'`);
  assert.equal(diagnosisOf('Salvar'), 'OK');
  save(`first_name = 'Novo', plan = 'premium', avatar_path = '${photo}'`);
  assert.equal(profile(), `Novo|free|${photo}`);
  save("first_name = 'Invasor'", other);
  assert.equal(profile(other), '|free|');
  denied(() => as(uid, `select public.utime_user_has_lifetime('${uid}')`), /permission denied/);

  q('alter function public.protect_profile_plan() security invoker');
  assert.equal(diagnosisOf('Salvar'), 'CORRIGIR');
  denied(() => save("first_name = 'Outro'"), /permission denied for function utime_user_has_lifetime/);
  psql(['-f', resolve(root, 'supabase/APPLY-PROD-protect-profile-plan-definer-EDITOR.sql')]);
  assert.equal(diagnosisOf('Salvar'), 'OK');
  save("first_name = 'Outro'");
  assert.equal(profile(), `Outro|free|${photo}`);
});
