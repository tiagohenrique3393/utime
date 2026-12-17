import { relativePercentDelta } from '@/lib/progress-compare';
import { monthCalendarWeeks, wellbeingSeries } from '@/lib/progress-wellbeing';
import {
  closeStrokeAsArea,
  cumulativeBucketX,
  endLabelPlacement,
  formatHabitEndPercent,
  HABIT_END_LABEL_GOAL,
  habitEndLabelTone,
  metaLabelOffsetY,
  percentToChartY,
  visualOriginX,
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
assertEqual(habitEndLabelTone(70), 'up', 'exato 70% ≥ meta → verde');
assertEqual(habitEndLabelTone(69.99), 'down', 'abaixo da meta → vermelho');
assertEqual(habitEndLabelTone(68.5), 'down', '68,50% → vermelho');
assertEqual(habitEndLabelTone(55), 'down', '55% → vermelho');
assertEqual(habitEndLabelTone(0), 'down', '0% → vermelho');
assertEqual(habitEndLabelTone(100), 'up', '100% → verde');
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

// Origem cola no 1º sólido — não no canto esquerdo quando o ano começa tarde.
const novX = cumulativeBucketX(10, 12, width, padX);
const yearOrigin = visualOriginX(novX, 12, width, padX);
assertClose(yearOrigin, cumulativeBucketX(9, 12, width, padX), 'origem ANO = passo antes de Nov');
assert(yearOrigin > padX, 'origem ANO ≠ padX quando 1º registro é Nov');
const segX = cumulativeBucketX(0, 7, width, padX);
assertClose(visualOriginX(segX, 7, width, padX), padX, 'origem SEMANA com SEG = padX');

// Fill: fecha a curva até a base cobrindo origem → ponta (ANO tardio incluso).
const lateStroke = `M ${yearOrigin} 154 C 270 154, 275 120, ${novX} 112 C 290 100, 298 70, 304 56`;
const lateArea = closeStrokeAsArea(lateStroke, 154, 304);
assert(lateArea != null && lateArea.startsWith(`M ${yearOrigin} 154`), 'fill começa na origem real');
assert(lateArea!.includes('L 304 154 Z'), 'fill fecha na ponta até a base');
assert(closeStrokeAsArea('', 154, 304) == null, 'stroke vazio → sem fill');
assert(closeStrokeAsArea('M 36 154', 154, 36) != null, 'ponto único ainda gera fill');

// META: só o texto se move; evita humor ~70% e badge da ponta.
const height = 168;
const padY = 14;
const goalY = height - padY - 0.7 * (height - padY * 2);
assert(
  metaLabelOffsetY({
    goalY,
    habitLastY: goalY - 2,
    moodLastY: goalY + 20,
    habitLastX: width - 40,
    width,
    showEndLabel: true,
    endLabelTop: goalY - 20,
  }) >= goalY + 18,
  'META desce quando hábitos ~70% à direita',
);
assertEqual(
  metaLabelOffsetY({
    goalY,
    habitLastY: goalY + 40,
    moodLastY: goalY + 2,
    habitLastX: width - 40,
    width,
    showEndLabel: true,
  }),
  goalY - 12,
  'META sobe quando humor ~70%',
);
assertEqual(
  metaLabelOffsetY({
    goalY,
    habitLastY: goalY + 40,
    moodLastY: goalY + 40,
    habitLastX: width - 40,
    width,
    showEndLabel: false,
  }),
  goalY - 10,
  'META padrão acima da linha',
);

// Escala Y proporcional 0–100% (mesma fórmula das curvas / META).
assertClose(percentToChartY(0, height, padY), height - padY, 'Y 0% = base');
assertClose(percentToChartY(100, height, padY), padY, 'Y 100% = topo');
assertClose(percentToChartY(70, height, padY), goalY, 'Y 70% = META');
assertClose(percentToChartY(HABIT_END_LABEL_GOAL, height, padY), goalY, 'Y meta const');
assert(percentToChartY(69.22, height, padY) > goalY, '69,22% abaixo da META no Y');
assert(percentToChartY(75, height, padY) < goalY, '75% acima da META no Y');

const tipX = width - padX;
const labelH = 18;

function place(percent: number) {
  return endLabelPlacement({
    tipX,
    valueY: percentToChartY(percent, height, padY),
    percent,
    goalY,
    width,
    height,
  });
}

function assertBelowMeta(percent: number, label: string) {
  const placed = place(percent);
  assert(placed.top >= goalY + 2, `${label}: top abaixo da META`);
  assert(habitEndLabelTone(percent) === 'down', `${label}: tom vermelho`);
  assert(placed.left + 56 <= width - 2, `${label}: dentro da largura`);
}

function assertAboveMeta(percent: number, label: string) {
  const placed = place(percent);
  assert(placed.top + labelH <= goalY - 2, `${label}: bottom acima da META`);
  assert(habitEndLabelTone(percent) === 'up', `${label}: tom verde`);
}

// Casos canônicos de posicionamento vs META 70%.
assertBelowMeta(0, '0%');
assertBelowMeta(50, '50%');
assertBelowMeta(69, '69%');
assertBelowMeta(69.22, '69,22% (bug ANO)');
assertBelowMeta(69.99, '69,99%');

const atGoal = place(70);
assertClose(atGoal.top, goalY - labelH / 2, '70% alinhado ao centro da META');
assertEqual(habitEndLabelTone(70), 'up', '70% tom verde');

assertAboveMeta(70.01, '70,01%');
assertAboveMeta(75, '75%');
assertAboveMeta(90, '90%');
assertAboveMeta(100, '100%');

// Independência: ponta da curva no lado oposto da META não move a etiqueta.
const overallBelow = 69.22;
const tipAboveY = percentToChartY(75, height, padY);
assert(tipAboveY < goalY, 'DEZ 75% acima da META');
const labelBelow = place(overallBelow);
assert(labelBelow.top > goalY, 'etiqueta 69,22% abaixo da META apesar da ponta 75%');
assert(
  Math.abs(labelBelow.top - (tipAboveY - labelH - 3)) > 8,
  'Y da etiqueta ≠ Y colado na ponta 75%',
);

const overallAbove = 75;
const tipBelowY = percentToChartY(50, height, padY);
assert(tipBelowY > goalY, 'ponta 50% abaixo da META');
const labelAbove = endLabelPlacement({
  tipX,
  valueY: percentToChartY(overallAbove, height, padY),
  percent: overallAbove,
  goalY,
  width,
  height,
});
assert(labelAbove.top + labelH < goalY, 'etiqueta 75% acima da META apesar da ponta 50%');
assertClose(
  labelAbove.top,
  percentToChartY(75, height, padY) - labelH - 3,
  '75% longe da META: badge logo acima da referência consolidada',
);

// Exato na META: não cruza de forma ambígua; 70% ≈ goal.
assert(
  Math.abs(atGoal.top + labelH / 2 - goalY) < 0.01,
  'badge 70% centrada na linha META',
);

// Cenários de calendário: 28 / 29 / 30 / 31 dias + bissexto.
const feb28 = monthCalendarWeeks('2026-02-28');
assertEqual(feb28[3]?.dates.at(-1), '2026-02-28', 'fev 28');
const feb29 = monthCalendarWeeks('2024-02-29');
assertEqual(feb29[3]?.dates.at(-1), '2024-02-29', 'fev bissexto 29');
const apr30 = monthCalendarWeeks('2026-04-30');
assertEqual(apr30[3]?.dates.at(-1), '2026-04-30', 'abril 30');
const jan31 = monthCalendarWeeks('2026-01-31');
assertEqual(jan31[3]?.dates.at(-1), '2026-01-31', 'janeiro 31');

// Novo usuário / parcial: ausência ≠ 0; pontos individuais; card consolidado.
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
assertEqual(partial.habit[4], 50, 'SEX = % individual');
assertEqual(partial.habitScore, 50, 'card = único dia');
assertEqual(partial.sleep[4], 80, 'SEX sono individual');
assertEqual(partial.mood[4], 70, 'SEX humor individual');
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
assertEqual(extremes.habit[3], 100, '4ª SEM = 100 individual');
assert(extremes.habit[3] !== extremes.habitScore, '4ª individual ≠ card');
assertEqual(extremes.moodScore, 70, 'humor meta 70%');
assertEqual(extremes.sleepScore, 50, 'sono (0+100)/2');

// ANO: meses antes do 1º registro permanecem null (sem fabricar crescimento).
const lateYear = wellbeingSeries({
  today: '2026-12-06',
  period: 'ano',
  sleep: [{ localDate: '2026-11-15', score: 80 }],
  mood: [{ localDate: '2026-11-15', period: 'manha', score: 60 }],
  habits: [
    { key: '2026-11-10', label: '10', value: 60 },
    { key: '2026-12-01', label: '1', value: 80 },
  ],
});
assertEqual(lateYear.habit[0], null, 'Jan sem registro');
assertEqual(lateYear.habit[9], null, 'Out sem registro');
assertEqual(lateYear.habit[10], 60, 'Nov = % individual do mês');
assertEqual(lateYear.habit[11], 80, 'Dez = % individual do mês');
assertEqual(lateYear.habitScore, 70, 'ano card = (60+80)/2');
assert(lateYear.habit[11] !== lateYear.habitScore, 'DEZ individual ≠ card anual');
assertEqual(lateYear.sleep[9], null, 'Out sono sem registro');
assertEqual(lateYear.mood[9], null, 'Out humor sem registro');
assertEqual(lateYear.sleep[10], 80, 'Nov sono = registro real');
assertEqual(lateYear.sleep[11], null, 'Dez sem sono ≠ carrega Nov');

console.log('wellbeing-chart-visual-ok');
