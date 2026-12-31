import assert from 'node:assert/strict';
import { test } from 'node:test';

import { keepLoadedLogs } from '@/lib/daily-board';

const earlier = [{ habitId: 'agua', completed: true }];

test('leitura concluída substitui a anterior, inclusive quando o dia está mesmo vazio', () => {
  assert.deepEqual(keepLoadedLogs({ ok: true, rows: [] }, earlier), []);
  assert.deepEqual(keepLoadedLogs({ ok: true, rows: [{ habitId: 'sono', completed: true }] }, null), [
    { habitId: 'sono', completed: true },
  ]);
});

test('leitura que falhou preserva a última do dia', () => {
  assert.deepEqual(keepLoadedLogs({ ok: false, rows: [] }, earlier), earlier);
});

test('sem nenhuma leitura o dia é desconhecido, não 0%', () => {
  assert.equal(keepLoadedLogs({ ok: false, rows: [] }, null), null);
});
