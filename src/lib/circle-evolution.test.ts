import {
  buildEquivalentComparisonWindow,
  buildEvolutionPoints,
  compareEvolutionPeriods,
  evolutionAxisLabel,
  evolutionChartFooter,
  evolutionChartSubtitle,
  evolutionComparisonState,
  evolutionGrowthCapsuleLabel,
  evolutionInitialBucketLabel,
  evolutionPeriodHeadline,
  evolutionPointHeadline,
  evolutionStoryCopy,
  evolutionSubdivisionVersusLabel,
  evolutionVersusLabel,
  formatEvolutionAxisTick,
  formatEvolutionDelta,
  formatEvolutionPercent,
  formatEvolutionScore,
  lastAccumulatedEvolutionScore,
} from '@/lib/circle-evolution';
import { trajectoryBuckets } from '@/lib/circle-trajectory';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

const week = buildEvolutionPoints({
  kind: 'semana',
  buckets: [
    { key: '2026-11-30', label: 'SEG', asOf: '2026-11-30' },
    { key: '2026-12-01', label: 'TER', asOf: '2026-12-01' },
    { key: '2026-12-02', label: 'QUA', asOf: '2026-12-02' },
    { key: '2026-12-03', label: 'QUI', asOf: '2026-12-03' },
    { key: '2026-12-04', label: 'SEX', asOf: '2026-12-04' },
    { key: '2026-12-05', label: 'SÁB', asOf: '2026-12-05' },
    { key: '2026-12-06', label: 'DOM', asOf: '2026-12-06' },
  ],
  series: [
    { key: '2026-11-30', label: 'SEG', asOf: '2026-11-30', rank: 5, score: 12 },
    { key: '2026-12-01', label: 'TER', asOf: '2026-12-01', rank: 5, score: 12 },
    { key: '2026-12-02', label: 'QUA', asOf: '2026-12-02', rank: 4, score: 25 },
    { key: '2026-12-03', label: 'QUI', asOf: '2026-12-03', rank: 3, score: 38 },
  ],
  today: '2026-12-04',
  officialScore: 50,
});

assertEqual(week[0]?.score, 12, 'score inicial');
assertEqual(week[1]?.gain, 0, 'dia sem pontos mantém linha');
assertEqual(week[3]?.score, 38, 'acumulado intermediário');
assertEqual(week[4]?.score, 50, 'último ponto sincroniza com score oficial');
assertEqual(week[5]?.score, null, 'futuro sem projeção');
assertEqual(lastAccumulatedEvolutionScore(week), 50, 'card e último ponto da semana iguais');

const month = buildEvolutionPoints({
  kind: 'mes',
  buckets: [
    { key: '2026-12-w1', label: 'S1', asOf: '2026-12-07' },
    { key: '2026-12-w8', label: 'S2', asOf: '2026-12-14' },
    { key: '2026-12-w15', label: 'S3', asOf: '2026-12-21' },
    { key: '2026-12-w22', label: 'S4', asOf: '2026-12-31' },
  ],
  series: [
    { key: '2026-12-w1', label: 'S1', asOf: '2026-12-07', rank: 2, score: 110 },
    { key: '2026-12-w8', label: 'S2', asOf: '2026-12-14', rank: 2, score: 220 },
  ],
  today: '2026-12-14',
  officialScore: 220,
});

assertEqual(month[0]?.rangeLabel, '1–7', 'bucket S1 cobre 1-7');
assertEqual(month[3]?.score, null, 'S4 futuro em mês parcial');
assertEqual(lastAccumulatedEvolutionScore(month), 220, 'card e último ponto do mês iguais');

// Dezembro em andamento: 1 ponto válido (S1), semanas futuras null — sem zerar futuro.
const decBuckets = trajectoryBuckets('mes', '2026-12-01', '2026-12-04');
const december = buildEvolutionPoints({
  kind: 'mes',
  buckets: decBuckets,
  series: [{ key: '2026-12-w1', label: '1ª SEM', asOf: '2026-12-04', rank: 1, score: 200 }],
  today: '2026-12-04',
  officialScore: 265,
});
assertEqual(decBuckets.length, 4, 'eixo do mês mantém S1–S4');
assertEqual(december[0]?.score, 265, 'S1 único sincroniza com board oficial');
assertEqual(december[1]?.score, null, 'S2 futuro permanece vazio');
assertEqual(december[2]?.score, null, 'S3 futuro permanece vazio');
assertEqual(december[3]?.score, null, 'S4 futuro permanece vazio');
assertEqual(lastAccumulatedEvolutionScore(december), 265, 'card dezembro = último acumulado');
assertEqual(
  december.filter((point) => point.score != null).length,
  1,
  'dezembro parcial tem exatamente 1 ponto válido',
);

// Ano: card e último ponto usam officialScore mesmo se a série histórica divergir.
const yearBuckets = trajectoryBuckets('ano', '2026-01-01', '2026-12-04');
const year = buildEvolutionPoints({
  kind: 'ano',
  buckets: yearBuckets,
  series: [
    { key: '2026-01-01', label: 'JAN', asOf: '2026-01-31', rank: 3, score: 400 },
    { key: '2026-11-01', label: 'NOV', asOf: '2026-11-30', rank: 1, score: 3146 },
    { key: '2026-12-01', label: 'DEZ', asOf: '2026-12-04', rank: 1, score: 3146 },
  ],
  today: '2026-12-04',
  officialScore: 3295,
});
assertEqual(lastAccumulatedEvolutionScore(year), 3295, 'ano: card = último ponto = board (não série local)');
assertEqual(year[11]?.score, 3295, 'DEZ recebe score oficial do board');
assertEqual(year[10]?.score, 3146, 'NOV preserva acumulado histórico da trajetória');

const up = compareEvolutionPeriods(1284, 1272);
assertEqual(up.delta, 12, 'delta +12');
assertEqual(up.percent, 0.9, 'delta percentual arredondado');
assertEqual(up.trend, 'up', 'trend positivo');

const zeroBase = compareEvolutionPeriods(12, 0);
assertEqual(zeroBase.percent, null, 'base zero sem percentual');
assertEqual(evolutionComparisonState(zeroBase), 'zero-base', 'estado base zero');

const missing = compareEvolutionPeriods(12, null);
assertEqual(evolutionComparisonState(missing), 'missing', 'estado sem historico');

const weekWindow = buildEquivalentComparisonWindow('semana', '2026-12-01', '2026-12-04');
assertEqual(weekWindow.currentEndExclusive, '2026-12-05', 'semana parcial termina no dia equivalente');
assertEqual(weekWindow.previousStart, '2026-11-30', 'semana anterior alinhada');
assertEqual(weekWindow.previousEndExclusive, '2026-12-04', 'semana anterior usa mesmo recorte');
assertEqual(weekWindow.hasEquivalentHistory, true, 'semana com histórico equivalente');

const monthWindow = buildEquivalentComparisonWindow('mes', '2026-03-01', '2026-03-04');
assertEqual(monthWindow.previousStart, '2026-02-01', 'mês anterior alinhado');
assertEqual(monthWindow.previousEndExclusive, '2026-02-05', 'mês parcial 1-4 vs 1-4');

const yearWindow = buildEquivalentComparisonWindow('ano', '2024-01-01', '2024-02-29');
assertEqual(yearWindow.hasEquivalentHistory, false, 'ano bissexto sem recorte equivalente suficiente');
assertEqual(yearWindow.previousEndExclusive, null, 'sem fechamento inventado quando falta histórico');

assertEqual(evolutionPointHeadline('semana', week[4]!), '04/12/2026', 'headline semanal');
assertEqual(evolutionPointHeadline('mes', month[0]!), 'Semana 1', 'headline mês Semana N');
assertEqual(evolutionAxisLabel('mes', month[1]!, 1), 'Semana 2', 'eixo mês Semana N');
assertEqual(formatEvolutionDelta(12), '+12', 'delta formatado');
assertEqual(formatEvolutionScore(1284), '1.284', 'score formatado com milhar');
assertEqual(formatEvolutionScore(3295), '3.295', 'score anual formatado');
assertEqual(formatEvolutionAxisTick(6000, 'ano'), '6 mil', 'eixo anual abreviado');
assertEqual(formatEvolutionAxisTick(450, 'semana'), '450', 'eixo semanal sem abreviação');
assertEqual(evolutionPeriodHeadline('semana'), 'EVOLUÇÃO NA SEMANA', 'headline visual semana');
assertEqual(evolutionPeriodHeadline('mes'), 'EVOLUÇÃO NO MÊS', 'headline visual mês');
assertEqual(evolutionPeriodHeadline('ano'), 'EVOLUÇÃO NO ANO', 'headline visual ano');
assertEqual(evolutionVersusLabel('semana'), 'versus semana anterior', 'versus semana');
assertEqual(evolutionSubdivisionVersusLabel('semana'), 'vs. dia anterior', 'gráfico vs dia');
assertEqual(evolutionSubdivisionVersusLabel('mes'), 'vs. semana anterior', 'gráfico vs semana');
assertEqual(evolutionSubdivisionVersusLabel('ano'), 'vs. mês anterior', 'gráfico vs mês');
assertEqual(evolutionChartSubtitle('semana'), 'Total acumulado no período', 'subtítulo semana/ano');
assertEqual(evolutionChartSubtitle('mes'), 'Total acumulado ao longo do mês', 'subtítulo mês');
assertEqual(evolutionChartFooter('semana'), 'Pontos por dia · Acumulado da semana', 'rodapé semana');
assertEqual(evolutionChartFooter('mes'), 'Pontos por semana · Acumulado do mês', 'rodapé mês');
assertEqual(evolutionChartFooter('ano'), 'Pontos por mês · Acumulado do ano', 'rodapé ano');
assertEqual(evolutionInitialBucketLabel('mes'), 'Semana inicial', 'rótulo bucket inicial mês');
assertEqual(formatEvolutionPercent(0.9), '+0,9%', 'percentual formatado');
assertEqual(
  evolutionStoryCopy('semana', up),
  'Você somou 12 pontos a mais do que na semana anterior.',
  'story positiva',
);
assertEqual(evolutionGrowthCapsuleLabel(up), 'ALTA DE +0,9%', 'cápsula alta');
assertEqual(evolutionGrowthCapsuleLabel(zeroBase), null, 'cápsula ausente em base zero');

const down = compareEvolutionPeriods(400, 430);
assertEqual(evolutionGrowthCapsuleLabel(down), 'QUEDA DE −7,0%', 'cápsula queda');

console.log('circle-evolution-ok');
