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
    confirmed: false, open: true, position: null, participants: 0, xp: null,
  });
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
