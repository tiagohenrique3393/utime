import assert from 'node:assert/strict';
import test from 'node:test';

import { allObligationsMet, dayMarks, fulfilledCheckins, type ChallengeObligation } from './desafios';

const day = (date: string): ChallengeObligation => ({ pillar: 'corpo', dueOn: date, windowStart: date, windowEnd: date, requiredCount: 1 });
const week: ChallengeObligation = { pillar: 'mente', dueOn: '2026-12-07', windowStart: '2026-12-01', windowEnd: '2026-12-07', requiredCount: 3 };

test('contrato diário concluído mostra todos os dias feitos', () => {
  const obligations = ['01', '02', '03', '04', '05', '06', '07'].map((n) => day(`2026-12-${n}`));
  const checkins = fulfilledCheckins(obligations, [{ pillar: 'corpo', date: '2026-12-01' }]);
  assert.equal(checkins.length, 7);
  assert.ok(dayMarks('2026-12-01', 7, 'corpo', checkins).every(Boolean));
});

test('frequência semanal não inventa os dias em que foi cumprida', () => {
  const known = [{ pillar: 'mente' as const, date: '2026-12-02' }];
  assert.deepEqual(fulfilledCheckins([week], known), known);
});

test('tudo cumprido respeita a frequência semanal e não exige três marcações por dia', () => {
  const marks = (dates: string[]) => dates.map((date) => ({ pillar: 'mente' as const, date }));
  assert.equal(allObligationsMet({ status: 'active', obligations: [week], checkins: marks(['2026-12-01', '2026-12-03']) }), false);
  assert.equal(allObligationsMet({ status: 'active', obligations: [week], checkins: marks(['2026-12-01', '2026-12-03', '2026-12-05']) }), true);
  assert.equal(allObligationsMet({ status: 'active', obligations: [], checkins: [] }), false);
});
