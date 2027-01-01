/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  chartTicks,
  evolutionMissing,
  levelChart,
  readEvent,
  readState,
  readWeeklyBonus,
  relativeDate,
  sealTotals,
  storyItems,
  weeklyBonusCopy,
  type LevelRecord,
  type SealRecord,
} from './evolution-data';

const base = { active: true, balance: 6000, level: 6, today: '2027-01-01', startedOn: '2026-11-01', premium: true };
const level = (id: LevelRecord['level'], reachedOn: string, balance = 0): LevelRecord => ({ level: id, reachedOn, balance, category: null, xp: null });

test('estado desligado, inesperado ou incompleto nunca vira Iniciante com 0 XP', () => {
  assert.equal(readState({ active: false }), 'absent');
  for (const broken of [null, [], {}, { active: true }, { ...base, balance: null }, { ...base, level: 11 }, { ...base, balance: -1 }, { ...base, balance: 1.5 }]) {
    assert.equal(readState(broken), null);
  }
  const state = readState(base);
  assert.ok(state && state !== 'absent');
  assert.equal(state.sealCounts, null);
  assert.deepEqual(state.pending, { seals: [], level: null });
});

test('gratuito com XP de Prata continua no Bronze e não celebra o nível bloqueado', () => {
  const state = readState({
    ...base,
    premium: false,
    balance: 750,
    level: 3,
    pending: { seals: [], level: { level: 3, ids: [9], previousBalance: 700, newBalance: 750, credits: [] } },
  });
  assert.ok(state && state !== 'absent');
  assert.equal(state.balance, 750);
  assert.equal(state.level, 2);
  assert.equal(state.pending.level, null);
});

test('Premium vitalício reconhece o nível pelo saldo confirmado', () => {
  const state = readState({ ...base, premium: true, balance: 750, level: 2 });
  assert.ok(state && state !== 'absent');
  assert.equal(state.level, 3);
  assert.equal(state.balance, 750);
});

test('função ausente é diferente de falha de conexão', () => {
  assert.ok(evolutionMissing({ code: 'PGRST202' }));
  assert.ok(evolutionMissing({ code: '42501' }));
  assert.ok(!evolutionMissing({ code: '' }));
  assert.ok(!evolutionMissing({ code: 'PGRST301' }));
});

test('crédito sem ganho não é lido como ganho', () => {
  const event = { id: 1, category: 'daily_habits', xp: 0, balanceAfter: 10, referenceDate: '2026-12-01', metadata: {} };
  assert.equal(readEvent(event), null);
  assert.equal(readEvent({ ...event, xp: 5, category: 'premium' }), null);
  assert.equal(readEvent({ ...event, xp: 5 })?.xp, 5);
});

test('bônus semanal sem posição não inventa XP', () => {
  assert.equal(readWeeklyBonus({ active: false }), null);
  assert.deepEqual(readWeeklyBonus({ active: true, open: true, confirmed: false, position: null, participants: 0, xp: null }), {
    confirmed: false, open: true, ineligible: false, position: null, participants: 0, xp: null,
  });
});

const openWeek = { active: true, open: true, confirmed: false, position: 1, participants: 8, xp: 150 };
const copyOf = (value: unknown, week: string) => {
  const bonus = readWeeklyBonus(value);
  assert.ok(bonus);
  return weeklyBonusCopy(bonus, week);
};

test('semana em curso na ativação não promete XP e aponta a segunda-feira seguinte', () => {
  const ineligible = { ...openWeek, eligible: false };
  assert.equal(readWeeklyBonus(ineligible)?.xp, null);
  assert.deepEqual(copyOf(ineligible, '2026-12-28'), {
    title: 'BÔNUS SEMANAL', detail: 'Esta semana já estava em andamento. O bônus começa em 04/01.', value: 'Ver regras',
  });
  assert.match(copyOf(ineligible, '2027-02-22').detail, /começa em 01\/03\.$/);
  assert.match(copyOf(ineligible, '2028-02-28').detail, /começa em 06\/03\.$/);
  assert.doesNotMatch(JSON.stringify(copyOf({ ...ineligible, position: null, xp: null }, '2026-12-28')), /XP|previstos|lugar/);
});

test('semana válida e semana fechada mostram os mesmos textos de sempre', () => {
  assert.deepEqual(copyOf({ ...openWeek, eligible: true }, '2027-01-04'), { title: 'BÔNUS SEMANAL PROVISÓRIO', detail: '1º lugar', value: '150 XP previstos' });
  assert.deepEqual(copyOf({ ...openWeek, eligible: true, position: null, xp: null }, '2027-01-04'), { title: 'BÔNUS SEMANAL PROVISÓRIO', detail: 'Sem pontuação válida nesta semana', value: 'Ver regras' });
  // O servidor não envia `eligible` depois do fechamento.
  assert.deepEqual(copyOf({ active: true, open: false, confirmed: true, position: 2, participants: 8, xp: 125 }, '2027-01-04'), { title: 'BÔNUS SEMANAL CONFIRMADO', detail: '2º lugar', value: '+125 XP' });
});

test('semana fechada sem crédito não aparece como provisória nem nega a pontuação', () => {
  assert.deepEqual(copyOf({ active: true, open: false, confirmed: false, position: null, participants: null, xp: null }, '2026-12-21'), {
    title: 'BÔNUS SEMANAL', detail: 'Nenhum bônus creditado nesta semana.', value: 'Ver regras',
  });
});

test('sem saber se a semana vale, a tela não promete nem nega o bônus', () => {
  for (const value of [openWeek, { ...openWeek, eligible: null }, { ...openWeek, eligible: 'sim' }]) {
    assert.deepEqual(copyOf(value, '2027-01-04'), { title: 'BÔNUS SEMANAL PROVISÓRIO', detail: '1º lugar', value: 'Ver regras' });
  }
});

test('gráfico sobe só nas datas reais e segue plano até hoje', () => {
  const chart = levelChart([level(1, '2026-12-01'), level(2, '2026-12-11'), level(3, '2026-12-11')], '2026-12-21', 200, 90);
  assert.ok(chart);
  assert.deepEqual(chart.points.map((point) => point.x), [0, 100, 100]);
  assert.deepEqual(chart.points.map((point) => point.y), [90, 60, 30]);
  assert.equal(chart.line, 'M0 90H100V60H100V30H200');
  assert.deepEqual(chart.rows.map((row) => row.level), [1, 2, 3, 4]);
  assert.equal(levelChart([], '2026-12-21', 200, 90), null);
});

test('gráfico no primeiro dia e no nível máximo', () => {
  const first = levelChart([level(1, '2026-12-21')], '2026-12-21', 200, 90);
  assert.equal(first?.line, 'M0 90H200');
  const max = levelChart([level(1, '2026-12-01'), level(10, '2026-12-21')], '2026-12-21', 200, 90);
  assert.equal(max?.rows.length, 10);
  assert.equal(max?.points[1].y, 0);
});

test('datas do eixo não se sobrepõem', () => {
  const chart = levelChart([level(1, '2026-12-01'), level(2, '2026-12-02'), level(3, '2026-12-11'), level(4, '2026-12-12'), level(5, '2026-12-20')], '2026-12-21', 200, 90);
  assert.deepEqual(chartTicks(chart?.points ?? [], 200, 40).map((tick) => tick.label), ['11 dez']);
});

test('história em ordem decrescente, sem repetição e com o nível acima do crédito', () => {
  const credit = readEvent({ id: 9, category: 'contract_completed', xp: 150, balanceAfter: 6000, referenceDate: '2026-12-20', metadata: { days: 7 } });
  const older = readEvent({ id: 8, category: 'daily_habits', xp: 40, balanceAfter: 5850, referenceDate: '2026-12-19', metadata: {} });
  assert.ok(credit && older);
  const items = storyItems([level(1, '2026-12-01'), level(6, '2026-12-20', 6000)], [credit, older, credit]);
  assert.deepEqual(items.map((item) => item.key), ['level-6', 'credit-9', 'credit-8', 'level-1']);
});

test('selo histórico conta na coleção sem XP recebido', () => {
  const seal: SealRecord = { id: 1, contractId: 'a', days: 7, startsOn: '', endsOn: '', concludedAt: '', xp: 150, historical: false };
  const totals = sealTotals([seal, { ...seal, id: 2, xp: 0, historical: true }]);
  assert.deepEqual(totals.map((item) => [item.days, item.count, item.xp]), [[7, 2, 150], [14, 0, 0], [21, 0, 0], [28, 0, 0]]);
});

test('datas relativas atravessam mês e ano', () => {
  assert.equal(relativeDate('2026-12-31', '2027-01-01'), 'Ontem');
  assert.equal(relativeDate('2027-01-01', '2027-01-01'), 'Hoje');
  assert.equal(relativeDate('2026-12-30', '2027-01-01'), '30 dez 2026');
  assert.equal(relativeDate('2026-12-05', '2026-12-29'), '05 dez');
  assert.equal(relativeDate('2027-01-03', '2027-02-28'), '03 jan');
});
