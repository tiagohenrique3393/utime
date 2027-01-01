/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  XP_RULES,
  balanceXp,
  contractXp,
  formatGain,
  formatXp,
  habitsXp,
  accessibleLevel,
  levelFor,
  levelLabel,
  levelLockedForPlan,
  levelProgress,
  planProgress,
  nextConsistencyGoal,
  rankingXp,
} from './xp-rules';

test('níveis nos limites exatos', () => {
  const cases: [number, number][] = [
    [0, 1], [249, 1], [250, 2], [749, 2], [750, 3], [1499, 3], [1500, 4], [2999, 4], [3000, 5], [5999, 5],
    [6000, 6], [11999, 6], [12000, 7], [19999, 7], [20000, 8], [34999, 8], [35000, 9], [59999, 9], [60000, 10], [100000, 10],
  ];
  for (const [xp, level] of cases) {
    assert.equal(levelFor(xp), level, `${xp} XP`);
  }
});

test('gratuito para no Bronze e Premium segue o XP confirmado', () => {
  assert.equal(accessibleLevel(0, false), 1);
  assert.equal(accessibleLevel(125, false), 1);
  assert.equal(accessibleLevel(250, false), 2);
  assert.equal(accessibleLevel(750, false), 2);
  assert.equal(accessibleLevel(60000, false), 2);
  assert.equal(accessibleLevel(750, true), 3);
  assert.equal(accessibleLevel(60000, true), 10);
  assert.equal(levelLockedForPlan(2, false), false);
  assert.equal(levelLockedForPlan(3, false), true);
  assert.equal(levelLockedForPlan(10, true), false);
  assert.equal(planProgress(125, false).percent, 50);
  assert.equal(planProgress(125, false).target, 250);
  assert.deepEqual(planProgress(250, false), { level: 2, next: null, target: null, remaining: 0, percent: 100, freeCap: true });
  assert.deepEqual(planProgress(750, false), { level: 2, next: null, target: null, remaining: 0, percent: 100, freeCap: true });
  assert.equal(planProgress(750, true).level, 3);
  assert.equal(planProgress(750, true).target, 1500);
  assert.equal(planProgress(60000, true).freeCap, false);
  assert.equal(planProgress(60000, true).percent, 100);
});

test('barra usa o requisito total do próximo nível', () => {
  assert.equal(levelProgress(6000, 6).percent, 50);
  const almost = levelProgress(5850, 5);
  assert.equal(almost.percent, 97.5);
  assert.equal(almost.remaining, 150);
  assert.deepEqual(levelProgress(250000, 10), { next: null, target: null, remaining: 0, percent: 100 });
  assert.equal(levelProgress(0, 1).percent, 0);
});

test('hábitos: maior faixa, sem arredondar', () => {
  const at = (percentTimes100: number) => habitsXp(percentTimes100, 10000);
  assert.deepEqual(
    [2999, 3000, 4999, 5000, 6999, 7000, 7999, 8000, 8999, 9000, 9999, 10000].map(at),
    [0, 5, 5, 10, 10, 20, 20, 25, 25, 30, 30, 40],
  );
  assert.equal(habitsXp(0, 0), 0);
  assert.equal(habitsXp(2, 3), 10);
});

test('equilíbrio exige os três pilares', () => {
  const p = (...values: number[]) => balanceXp(values.map((done) => ({ done, planned: 100 })));
  assert.equal(p(70, 70, 70), 10);
  assert.equal(p(100, 100, 100), 20);
  assert.equal(p(100, 100, 69), 0);
  assert.equal(p(80, 90, 75), 10);
  assert.equal(balanceXp([{ done: 1, planned: 1 }, { done: 1, planned: 1 }, { done: 0, planned: 0 }]), 0);
  assert.equal(habitsXp(9, 9) + p(100, 100, 100), 60);
});

test('contratos, ranking e marcos', () => {
  assert.deepEqual([7, 14, 21, 28, 30].map(contractXp), [150, 350, 600, 1000, 0]);
  assert.deepEqual([1, 2, 3, 4, 10, 11, 25, 26, 50, 51].map((place) => rankingXp(place, 100)), [150, 125, 100, 80, 80, 50, 50, 30, 30, 20]);
  assert.equal(rankingXp(4, 39), 50);
  assert.equal(rankingXp(0, 10), 0);
  assert.equal(nextConsistencyGoal(0)?.days, 3);
  assert.equal(nextConsistencyGoal(3)?.days, 7);
  assert.equal(nextConsistencyGoal(365), null);
  assert.equal(XP_RULES.levels.length, 10);
});

test('formato brasileiro e ganho zero oculto', () => {
  assert.equal(formatXp(6000), '6.000 XP');
  assert.equal(formatXp(100000), '100.000 XP');
  assert.equal(formatGain(150), '+150 XP');
  assert.equal(formatGain(0), '');
  assert.equal(levelLabel(6), 'Nível 06, Diamante');
});
