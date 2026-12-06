import { relativePercentDelta } from '@/lib/progress-compare';
import { monthCalendarWeeks, wellbeingSeries } from '@/lib/progress-wellbeing';
import {
  cumulativeBucketX,
  formatHabitEndPercent,
  habitEndLabelTone,
} from '@/lib/wellbeing-chart-visual';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assert(condition: boolean, label: string) {
  if (!condition) {
    throw new Error(label);
  }
}

function assertClose(actual: number, expected: number, label: string) {
  if (Math.abs(actual - expected) >= 0.01) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

// Etiqueta final: 2 casas + vírgula; tom = % atual vs META 70% (não o delta).
assertEqual(formatHabitEndPercent(75.32), '75,32%', 'etiqueta 2 casas');
assertEqual(formatHabitEndPercent(70), '70,00%', 'inteiro ainda com 2 casas');
assertEqual(formatHabitEndPercent(100), '100,00%', '100% com 2 casas');
assertEqual(formatHabitEndPercent(0), '0,00%', '0% com 2 casas');
assertEqual(habitEndLabelTone(75.32), 'up', 'semana 75,32% ≥ meta → verde');
assertEqual(habitEndLabelTone(75.76), 'up', 'mês 75,76% ≥ meta → verde');
assertEqual(habitEndLabelTone(70.39), 'up', 'ano 70,39% ≥ meta → verde');
assertEqual(habitEndLabelTone(70), 'neutral', 'exato na meta → neutro');
assertEqual(habitEndLabelTone(69.99), 'down', 'abaixo da meta → vermelho');
assertEqual(habitEndLabelTone(0), 'down', '0% → vermelho');
assertEqual(habitEndLabelTone(null), 'neutral', 'sem score → neutro');
assertEqual(habitEndLabelTone(undefined), 'neutral', 'undefined → neutro');

// Comparação dos cards permanece independente do tom da etiqueta.
const up = relativePercentDelta(75.76, 74.36);
assertEqual(up.kind, 'delta', 'comparação válida');
if (up.kind === 'delta') {
  assert(up.delta > 0, 'mês +1,4% no card');
  assertEqual(habitEndLabelTone(75.76), 'up', 'etiqueta mês ainda vs meta');
}
const down = relativePercentDelta(75.32, 81.82);
assertEqual(down.kind, 'delta', 'semana com queda no card');
if (down.kind === 'delta') {
  assert(down.delta < 0, 'semana −6,5% no card');
  assertEqual(habitEndLabelTone(75.32), 'up', 'etiqueta semana verde apesar do delta');
}
assertEqual(relativePercentDelta(70, null).kind, 'none', 'SEM COMPARAÇÃO no card');
assertEqual(habitEndLabelTone(70.39), 'up', 'ANO sem comparação: badge verde vs meta');

// Origem visual: padX ≠ primeiro bucket; último bucket = borda direita.
const width = 340;
const padX = 36;
assertEqual(cumulativeBucketX(0, 7, width, padX), padX + (width - padX * 2) / 7, 'SEG ≠ origem');
assertClose(cumulativeBucketX(6, 7, width, padX), width - padX, 'DOM na borda direita');
assert(cumulativeBucketX(0, 4, width, padX) > padX, '1ª SEM à direita da origem');
assertClose(cumulativeBucketX(3, 4, width, padX), width - padX, '4ª SEM na borda');
assertClose(cumulativeBucketX(11, 12, width, padX), width - padX, 'Dez na borda');

// Cenários de calendário: 28 / 29 / 30 / 31 dias + bissexto.
const feb28 = monthCalendarWeeks('2026-02-28');
assertEqual(feb28[3]?.dates.at(-1), '2026-02-28', 'fev 28');
const feb29 = monthCalendarWeeks('2024-02-29');
assertEqual(feb29[3]?.dates.at(-1), '2024-02-29', 'fev bissexto 29');
const apr30 = monthCalendarWeeks('2026-04-30');
assertEqual(apr30[3]?.dates.at(-1), '2026-04-30', 'abril 30');
const jan31 = monthCalendarWeeks('2026-01-31');
assertEqual(jan31[3]?.dates.at(-1), '2026-01-31', 'janeiro 31');

// Novo usuário / parcial: ausência ≠ 0; ponta = card.
// 2026-11-27 = sexta; semana SEG 23 → DOM 29.
const partial = wellbeingSeries({
  today: '2026-11-27',
  period: 'semana',
  sleep: [{ localDate: '2026-11-27', score: 80 }],
  mood: [{ localDate: '2026-11-27', period: 'manha', score: 70 }],
  habits: [{ key: '2026-11-27', label: 'Sex', value: 50 }],
});
assertEqual(partial.habit[0], null, 'SEG sem hábito ≠ 0');
assertEqual(partial.sleep[0], null, 'SEG sem sono ≠ 0');
assertEqual(partial.habit[4], 50, 'SEX acumulado');
assertEqual(partial.habit[4], partial.habitScore, 'ponta hábitos = card');
assertEqual(partial.sleep[4], partial.sleepScore, 'ponta sono = card');
assertEqual(partial.mood[4], partial.moodScore, 'ponta humor = card');
assertEqual(partial.habit[5], null, 'SÁB futuro');
assertEqual(partial.habit[6], null, 'DOM futuro');

// Extremos 0 / 70 / 100 sem adulterar fórmula.
const extremes = wellbeingSeries({
  today: '2026-11-27',
  period: 'mes',
  sleep: [
    { localDate: '2026-11-03', score: 0 },
    { localDate: '2026-11-27', score: 100 },
  ],
  mood: [
    { localDate: '2026-11-03', period: 'manha', score: 70 },
    { localDate: '2026-11-27', period: 'manha', score: 70 },
  ],
  habits: [
    { key: '2026-11-03', label: '3', value: 0 },
    { key: '2026-11-27', label: '27', value: 100 },
  ],
});
assertEqual(extremes.habit[0], 0, '1ª SEM hábitos 0% real');
assertEqual(extremes.habitScore, 50, 'mês hábitos (0+100)/2');
assert(extremes.habit[0] != null && extremes.habit[3] === extremes.habitScore, '4ª = card');
assertEqual(extremes.moodScore, 70, 'humor meta 70%');
assertEqual(extremes.sleepScore, 50, 'sono (0+100)/2');

console.log('wellbeing-chart-visual-ok');
