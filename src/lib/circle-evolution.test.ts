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
  evolutionYAxisTicks,
  formatEvolutionAxisTick,
  formatEvolutionDelta,
  formatEvolutionPercent,
  formatEvolutionScore,
  lastAccumulatedEvolutionScore,
  lastEvolutionSubdivisionGain,
  monthEvolutionAxisX,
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
assertEqual(week[1]?.delta, -12, 'Ter: gain 0 − Seg 12 = −12 (não acumulado−acumulado)');
assertEqual(week[3]?.score, 38, 'acumulado intermediário');
assertEqual(week[4]?.score, 50, 'último ponto sincroniza com score oficial');
assertEqual(week[4]?.gain, 12, 'Sex: conquistados = 50−38');
assertEqual(week[4]?.delta, -1, 'Sex: gain 12 − Qui gain 13 = −1');
assertEqual(week[5]?.score, null, 'futuro sem projeção');
assertEqual(week[0]?.delta, null, 'primeiro bucket sem comparação interna');
assertEqual(lastAccumulatedEvolutionScore(week), 50, 'card e último ponto da semana iguais');

// Caso canônico: Sex 70 / Sáb 40 → etiqueta −30 (não +40).
const sexSab = buildEvolutionPoints({
  kind: 'semana',
  buckets: [
    { key: '2026-12-01', label: 'SEG', asOf: '2026-12-01' },
    { key: '2026-12-02', label: 'TER', asOf: '2026-12-02' },
    { key: '2026-12-03', label: 'QUA', asOf: '2026-12-03' },
    { key: '2026-12-04', label: 'QUI', asOf: '2026-12-04' },
    { key: '2026-12-05', label: 'SEX', asOf: '2026-12-05' },
    { key: '2026-12-06', label: 'SÁB', asOf: '2026-12-06' },
    { key: '2026-12-07', label: 'DOM', asOf: '2026-12-07' },
  ],
  series: [
    { key: '2026-12-01', label: 'SEG', asOf: '2026-12-01', rank: 1, score: 200 },
    { key: '2026-12-02', label: 'TER', asOf: '2026-12-02', rank: 1, score: 250 },
    { key: '2026-12-03', label: 'QUA', asOf: '2026-12-03', rank: 1, score: 300 },
    { key: '2026-12-04', label: 'QUI', asOf: '2026-12-04', rank: 1, score: 360 },
    { key: '2026-12-05', label: 'SEX', asOf: '2026-12-05', rank: 1, score: 430 },
    { key: '2026-12-06', label: 'SÁB', asOf: '2026-12-06', rank: 1, score: 470 },
  ],
  today: '2026-12-06',
  officialScore: 470,
});
assertEqual(sexSab[4]?.gain, 70, 'Sex conquistou 70');
assertEqual(sexSab[5]?.gain, 40, 'Sáb conquistou 40');
assertEqual(sexSab[5]?.delta, -30, 'Sáb etiqueta = 40−70 = −30 (não +40)');
assertEqual(lastAccumulatedEvolutionScore(sexSab), 470, 'card = último ponto Sex/Sáb');

const month = buildEvolutionPoints({
  kind: 'mes',
  buckets: [
    { key: '2026-12-w1', label: 'S1', asOf: '2026-12-07' },
    { key: '2026-12-w8', label: 'S2', asOf: '2026-12-14' },
    { key: '2026-12-w15', label: 'S3', asOf: '2026-12-21' },
    { key: '2026-12-w22', label: 'S4', asOf: '2026-12-31' },
  ],
  series: [
    { key: '2026-12-w1', label: 'S1', asOf: '2026-12-07', rank: 2, score: 327.5 },
    { key: '2026-12-w8', label: 'S2', asOf: '2026-12-14', rank: 2, score: 690 },
    { key: '2026-12-w15', label: 'S3', asOf: '2026-12-21', rank: 1, score: 1050 },
    { key: '2026-12-w22', label: 'S4', asOf: '2026-12-31', rank: 1, score: 1420 },
  ],
  today: '2026-12-31',
  officialScore: 1420,
});

assertEqual(month[0]?.rangeLabel, '1–7', 'bucket S1 cobre 1-7');
assertEqual(month[0]?.gain, 327.5, 'S1 conquistou 327.5');
assertEqual(month[0]?.delta, null, 'S1 Semana inicial sem comparação');
assertEqual(month[1]?.gain, 362.5, 'S2 conquistou 362.5');
assertEqual(month[1]?.delta, 35, 'S2 etiqueta +35 = 362.5−327.5');
assertEqual(month[2]?.gain, 360, 'S3 conquistou 360');
assertEqual(month[2]?.delta, -2.5, 'S3 etiqueta −2.5 = 360−362.5');
assertEqual(month[3]?.gain, 370, 'S4 conquistou 370');
assertEqual(month[3]?.delta, 10, 'S4 etiqueta +10 = 370−360');
assertEqual(lastAccumulatedEvolutionScore(month), 1420, 'card e último ponto do mês iguais');

// Dezembro em andamento: 1 ponto válido (S1), semanas futuras null — sem zerar futuro.
const decBuckets = trajectoryBuckets('mes', '2026-12-01', '2026-12-04');
const december = buildEvolutionPoints({
  kind: 'mes',
  buckets: decBuckets,
  series: [{ key: '2026-12-w1', label: '1ª SEM', asOf: '2026-12-04', rank: 1, score: 200 }],
  today: '2026-12-04',
  officialScore: 327.5,
  priorSubdivisionGain: 452.5,
});
assertEqual(decBuckets.length, 4, 'eixo do mês mantém S1–S4');
assertEqual(december[0]?.score, 327.5, 'S1 único sincroniza com board oficial');
assertEqual(december[0]?.gain, 327.5, 'S1 conquistou 327,5 (âncora 0 não entra no gain)');
assertEqual(december[0]?.delta, -125, 'S1 etiqueta = 327,5 − 452,5 (semana mês anterior)');
assertEqual(december[1]?.score, null, 'S2 futuro permanece vazio');
assertEqual(december[2]?.score, null, 'S3 futuro permanece vazio');
assertEqual(december[3]?.score, null, 'S4 futuro permanece vazio');
assertEqual(lastAccumulatedEvolutionScore(december), 327.5, 'card dezembro = último acumulado');
assertEqual(
  december.filter((point) => point.score != null).length,
  1,
  'dezembro parcial tem exatamente 1 ponto válido',
);

// Sem priorSubdivisionGain → Semana inicial (delta null); zero visual não afeta.
const decemberNoPrior = buildEvolutionPoints({
  kind: 'mes',
  buckets: decBuckets,
  series: [{ key: '2026-12-w1', label: '1ª SEM', asOf: '2026-12-04', rank: 1, score: 327.5 }],
  today: '2026-12-04',
  officialScore: 327.5,
});
assertEqual(decemberNoPrior[0]?.delta, null, 'sem histórico semanal anterior: Semana inicial');
assertEqual(lastAccumulatedEvolutionScore(decemberNoPrior), 327.5, 'card intacto sem prior');

// Layout mensal: origem X ≠ Semana 1; linha termina em Semana 1 (não avança para S2).
const axis = monthEvolutionAxisX({ weekCount: 4, chartWidth: 332, padLeft: 40, padRight: 18 });
assertEqual(axis.originX, 40, 'origem visual no padLeft');
assertEqual(axis.weekX(0) > axis.originX, true, 'Semana 1 à direita da origem');
assertEqual(axis.weekX(0), 40 + axis.stepX, 'Semana 1 = origem + 1 passo');
assertEqual(axis.weekX(1), 40 + axis.stepX * 2, 'Semana 2 = origem + 2 passos (não recebe o 1º score)');
assertEqual(axis.weekX(3), 40 + axis.stepX * 4, 'Semana 4 no fim do eixo');

// Semana sem novos pontos = horizontal (gain 0); sem crescimento artificial.
const flatWeek = buildEvolutionPoints({
  kind: 'mes',
  buckets: [
    { key: '2026-11-w1', label: 'S1', asOf: '2026-11-07' },
    { key: '2026-11-w8', label: 'S2', asOf: '2026-11-14' },
    { key: '2026-11-w15', label: 'S3', asOf: '2026-11-21' },
    { key: '2026-11-w22', label: 'S4', asOf: '2026-11-30' },
  ],
  series: [
    { key: '2026-11-w1', label: 'S1', asOf: '2026-11-07', rank: 1, score: 400 },
    { key: '2026-11-w8', label: 'S2', asOf: '2026-11-14', rank: 1, score: 400 },
  ],
  today: '2026-11-14',
  officialScore: 400,
});
assertEqual(flatWeek[1]?.gain, 0, 'semana sem novos pontos: gain 0 (horizontal)');
assertEqual(flatWeek[1]?.delta, -400, 'etiqueta = 0 − 400');
assertEqual(flatWeek[2]?.score, null, 'S3 futuro vazio');
assertEqual(lastEvolutionSubdivisionGain(flatWeek), 0, 'último gain da série plana');

// priorSubdivisionGain só aplica no mês — semana ignora.
const weekIgnoresPrior = buildEvolutionPoints({
  kind: 'semana',
  buckets: [
    { key: '2026-12-01', label: 'SEG', asOf: '2026-12-01' },
    { key: '2026-12-02', label: 'TER', asOf: '2026-12-02' },
  ],
  series: [{ key: '2026-12-01', label: 'SEG', asOf: '2026-12-01', rank: 1, score: 50 }],
  today: '2026-12-01',
  officialScore: 50,
  priorSubdivisionGain: 999,
});
assertEqual(weekIgnoresPrior[0]?.delta, null, 'semana ignora priorSubdivisionGain');
assertEqual(lastAccumulatedEvolutionScore(weekIgnoresPrior), 50, 'semana: card = último ponto');

// Ano: Nov 1200 / Dez 327.5 → etiqueta −872.5 (não +327.5).
const yearBuckets = trajectoryBuckets('ano', '2026-01-01', '2026-12-04');
const year = buildEvolutionPoints({
  kind: 'ano',
  buckets: yearBuckets,
  series: [
    { key: '2026-01-01', label: 'JAN', asOf: '2026-01-31', rank: 3, score: 0 },
    { key: '2026-10-01', label: 'OUT', asOf: '2026-10-31', rank: 1, score: 14692.5 },
    { key: '2026-11-01', label: 'NOV', asOf: '2026-11-30', rank: 1, score: 15892.5 },
    { key: '2026-12-01', label: 'DEZ', asOf: '2026-12-04', rank: 1, score: 15892.5 },
  ],
  today: '2026-12-04',
  officialScore: 16220,
});
assertEqual(lastAccumulatedEvolutionScore(year), 16220, 'ano: card = último ponto = board');
assertEqual(year[11]?.score, 16220, 'DEZ recebe score oficial do board');
assertEqual(year[10]?.score, 15892.5, 'NOV preserva acumulado histórico');
assertEqual(year[10]?.gain, 1200, 'NOV conquistou 1200');
assertEqual(year[11]?.gain, 327.5, 'DEZ conquistou 327.5');
assertEqual(year[11]?.delta, -872.5, 'DEZ etiqueta = 327.5−1200 = −872.5 (não +327.5)');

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
assertEqual(evolutionYAxisTicks(430).join(','), '0,150,300,450', 'eixo semana arredondado 0/150/300/450');
assertEqual(evolutionYAxisTicks(1420).join(','), '0,500,1000,1500', 'eixo mês arredondado');
assertEqual(evolutionYAxisTicks(16220).join(','), '0,6000,12000,18000', 'eixo ano arredondado');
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
