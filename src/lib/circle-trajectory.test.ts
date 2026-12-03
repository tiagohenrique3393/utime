import { periodStart } from '@/lib/circle';
import {
  alignTrajectoryToAxis,
  bestPodiumStreak,
  bestRank,
  boardEvolution,
  buildConstancyUnits,
  buildTrajectoryPoints,
  chartPadX,
  closedPeriodsCountedPhrase,
  closedPeriodsPhrase,
  comparativeDeltaHint,
  comparativeDeltaLabel,
  constancyAxisLabel,
  constancyHistoryKind,
  constancyRateFromUnits,
  constancyRatePhrase,
  constancySequenceCaption,
  constancyUnitSummary,
  constancyUnitWord,
  currentPodiumStreak,
  deepestRank,
  deltaCardHint,
  evolutionDeltaHint,
  evolutionPeriodTitle,
  evolutionRelationHint,
  evolutionStoryHint,
  earliestHonorStart,
  effectiveParticipationStart,
  careerStreakUnitWord,
  circleTenureCopy,
  constancyRingTone,
  formatCircleDateBr,
  intraPeriodEvolution,
  lastContiguousValidRun,
  onPodium,
  placeCounts,
  previousPeriodStart,
  previousValidRank,
  rankAxisMarks,
  rankDelta,
  rankToY,
  shortDeltaLabel,
  syncTrajectoryLastPoint,
  podiumRatePercent,
  totalPodiumWeeks,
  trajectoryAxisLabel,
  trajectoryBuckets,
  trajectorySeriesAvailable,
  trajectoryTipCopy,
  verifiedRank,
  type TrajectoryPoint,
} from '@/lib/circle-trajectory';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

function assertDeep(actual: unknown, expected: unknown, label: string) {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) {
    throw new Error(`${label}: esperado ${right}, obtido ${left}`);
  }
}

// --- Deltas: menor número = melhor ---
assertEqual(rankDelta(4, 1).kind, 'up', '4→1 sobe');
assertEqual(rankDelta(4, 1).amount, 3, '4→1 = +3');
assertEqual(rankDelta(4, 1).label, 'SUBIU +3 POSIÇÕES', 'rótulo +3');
assertEqual(rankDelta(2, 1).label, 'SUBIU +1 POSIÇÃO', 'rótulo singular');
assertEqual(rankDelta(1, 3).kind, 'down', '1→3 desce');
assertEqual(rankDelta(1, 3).amount, -2, '1→3 = -2');
assertEqual(rankDelta(1, 3).label, 'DESCEU 2 POSIÇÕES', 'rótulo desceu');
assertEqual(rankDelta(2, 2).kind, 'same', 'manteve');
assertEqual(rankDelta(2, 2).label, 'MANTEVE', 'rótulo manteve');
assertEqual(rankDelta(null, 1).kind, 'none', 'sem histórico inicial');
assertEqual(rankDelta(1, null).label, 'SEM HISTÓRICO', 'sem final');
assertEqual(shortDeltaLabel(rankDelta(5, 2)), '+3', 'atalho positivo');
assertEqual(shortDeltaLabel(rankDelta(1, 4)), '-3', 'atalho negativo');
// Rank oficial: 150→100 = +50; 100→150 = −50; igual = neutro
assertEqual(rankDelta(150, 100).amount, 50, '150→100 = +50');
assertEqual(rankDelta(150, 100).kind, 'up', '150→100 sobe');
assertEqual(rankDelta(100, 150).amount, -50, '100→150 = −50');
assertEqual(rankDelta(100, 150).kind, 'down', '100→150 desce');
assertEqual(rankDelta(42, 42).kind, 'same', '42→42 neutro');
assertEqual(rankDelta(0, 1).kind, 'none', 'posição 0 inválida');

// --- Board strip: evolução = anterior − atual; ESTREIA / SEM COMPARATIVO ---
assertEqual(boardEvolution(4, 1, 'found').kind, 'up', 'board 4→1 sobe');
assertEqual(boardEvolution(4, 1, 'found').amount, 3, 'board 4→1 = +3');
assertEqual(boardEvolution(4, 1, 'found').label, '↑ +3 POSIÇÕES', 'board rótulo +3');
assertEqual(boardEvolution(2, 1, 'found').label, '↑ +1 POSIÇÃO', 'board singular sobe');
assertEqual(boardEvolution(1, 3, 'found').kind, 'down', 'board 1→3 desce');
assertEqual(boardEvolution(1, 3, 'found').amount, -2, 'board 1→3 = −2');
assertEqual(boardEvolution(1, 3, 'found').label, '↓ −2 POSIÇÕES', 'board rótulo desceu');
assertEqual(boardEvolution(1, 2, 'found').label, '↓ −1 POSIÇÃO', 'board singular desce');
assertEqual(boardEvolution(5, 5, 'found').kind, 'same', 'board manteve');
assertEqual(boardEvolution(5, 5, 'found').label, 'MANTEVE', 'board rótulo manteve');
assertEqual(boardEvolution(null, 1, 'absent').label, 'ESTREIA NO RANKING', 'estreia');
assertEqual(boardEvolution(null, 1, 'absent').kind, 'none', 'estreia kind');
assertEqual(boardEvolution(null, 2, 'unavailable').label, 'SEM COMPARATIVO', 'sem comparativo');
assertEqual(boardEvolution(3, null, 'found').label, 'SEM COMPARATIVO', 'sem posição atual');
assertEqual(boardEvolution(150, 100, 'found').amount, 50, 'board 150→100 = +50');
assertEqual(boardEvolution(100, 150, 'found').amount, -50, 'board 100→150 = −50');
assertEqual(evolutionRelationHint('semana'), 'EM RELAÇÃO À SEMANA ANTERIOR', 'hint semana');
assertEqual(evolutionRelationHint('mes'), 'EM RELAÇÃO AO MÊS ANTERIOR', 'hint mês');
assertEqual(evolutionRelationHint('ano'), 'EM RELAÇÃO AO ANO ANTERIOR', 'hint ano');

assertEqual(evolutionPeriodTitle('semana'), 'NESTA SEMANA', 'título semana');
assertEqual(evolutionPeriodTitle('mes'), 'NESTE MÊS', 'título mês');
assertEqual(evolutionPeriodTitle('ano'), 'NESTE ANO', 'título ano');
assertEqual(deltaCardHint(rankDelta(null, 1)), 'Vs período anterior fechado', 'hint sem histórico');
assertEqual(deltaCardHint(rankDelta(2, 2)), 'Posição estável vs anterior', 'hint manteve distinto');
assertEqual(deltaCardHint(rankDelta(4, 1)), 'SUBIU +3 POSIÇÕES', 'hint up');
assertEqual(evolutionDeltaHint(rankDelta(null, 1)), 'Ainda sem comparação neste período', 'hint evo none');
assertEqual(evolutionDeltaHint(rankDelta(2, 2)), 'Estável na trajetória atual', 'hint evo same');
assertEqual(evolutionDeltaHint(rankDelta(4, 1)), 'Comparado ao início do período', 'hint evo up');
assertEqual(closedPeriodsPhrase('semana'), 'semanas encerradas', 'gramática semanas');
assertEqual(closedPeriodsPhrase('mes'), 'meses encerrados', 'gramática meses');
assertEqual(closedPeriodsPhrase('ano'), 'anos encerrados', 'gramática anos');
assertEqual(
  closedPeriodsCountedPhrase('semana', 5, 7),
  'Taxa real: 5 de 7 semanas fechadas no pódio. Período em andamento não entra.',
  'taxa semanas',
);

// --- Contagens de pódio (não confundir weeks-on-podium com ouro) ---
const honors = [
  { position: 1, score: 100 },
  { position: 1, score: 80 },
  { position: 2, score: 40 },
  { position: 2, score: 10 },
  { position: 3, score: 5 },
  { position: 1, score: 0 },
  { position: 4, score: 20 },
];
assertDeep(placeCounts(honors), { first: 2, second: 2, third: 1, total: 5 }, 'lugares 1/2/3');
assertEqual(totalPodiumWeeks(honors), 5, 'total no pódio');
assertEqual(podiumRatePercent(honors), 71, '5/7 ≈ 71%');
assertEqual(podiumRatePercent([]), 0, 'sem períodos = 0%');
assertEqual(podiumRatePercent([{ position: 1, score: 10 }, { position: 4, score: 10 }]), 50, '1/2 = 50%');
assertEqual(onPodium(1, 10), true, 'no pódio');
assertEqual(onPodium(4, 10), false, 'fora do pódio');
assertEqual(onPodium(1, 0), false, 'zero não conta');

// --- Constância competitiva ---
const streakRows = [
  { position: 1, score: 10 },
  { position: 2, score: 10 },
  { position: 3, score: 10 },
  { position: 5, score: 10 },
  { position: 1, score: 10 },
];
assertEqual(currentPodiumStreak(streakRows), 3, 'sequência atual');
assertEqual(bestPodiumStreak(streakRows), 3, 'melhor sequência');
assertEqual(bestPodiumStreak([{ position: 2, score: 1 }, { position: 4, score: 1 }, { position: 1, score: 1 }, { position: 3, score: 1 }]), 2, 'melhor após quebra');

// --- Buckets semana: sempre SEG–DOM (futuro = eixo vazio) ---
const weekStart = periodStart('semana', '2026-11-25'); // quarta
assertEqual(weekStart, '2026-11-23', 'segunda da semana');
const weekBuckets = trajectoryBuckets('semana', '2026-11-23', '2026-11-26');
assertEqual(weekBuckets.length, 7, 'SEG–DOM completo mesmo no meio da semana');
assertEqual(weekBuckets[0]?.label, 'SEG', 'primeiro rótulo');
assertEqual(weekBuckets[0]?.asOf, '2026-11-23', 'asOf SEG');
assertEqual(weekBuckets[3]?.label, 'QUI', 'QUI presente');
assertEqual(weekBuckets[6]?.label, 'DOM', 'DOM no eixo antecipado');

const fullWeek = trajectoryBuckets('semana', '2026-11-23', '2026-11-29');
assertEqual(fullWeek.length, 7, 'semana completa');
assertEqual(fullWeek[6]?.label, 'DOM', 'domingo');

// --- Buckets mês: SEM 1–4 cobrindo todos os dias (incl. 29–31) ---
const novBuckets = trajectoryBuckets('mes', '2026-11-01', '2026-11-29');
assertEqual(novBuckets.length, 4, 'novembro com 4 buckets');
assertEqual(novBuckets[0]?.label, 'SEM 1', '1º bucket = SEM 1');
assertEqual(novBuckets[1]?.label, 'SEM 2', '2º bucket = SEM 2');
assertEqual(novBuckets[2]?.label, 'SEM 3', '3º bucket = SEM 3');
assertEqual(novBuckets[3]?.label, 'SEM 4', '4º bucket = SEM 4');
assertEqual(novBuckets[3]?.asOf, '2026-11-29', '4º bucket até 29');
assertEqual(trajectoryAxisLabel('mes', { label: 'SEM 2', asOf: '2026-11-14' }), 'SEM 2', 'mês mantém SEM N');
assertEqual(trajectoryAxisLabel('mes', { label: '14', asOf: '2026-11-14' }), 'SEM 2', 'fallback dia → SEM');

const earlyMonth = trajectoryBuckets('mes', '2026-11-01', '2026-11-05');
assertEqual(earlyMonth.length, 4, 'mês parcial ainda mostra 4 buckets no eixo');
assertEqual(earlyMonth[0]?.asOf, '2026-11-05', '1º bucket em andamento = hoje');
assertEqual(earlyMonth[0]?.label, 'SEM 1', 'rótulo SEM mesmo em andamento');
assertEqual(earlyMonth[1]?.asOf > '2026-11-05', true, '2º bucket futuro no eixo');

const febBuckets = trajectoryBuckets('mes', '2026-02-01', '2026-02-28');
assertEqual(febBuckets[3]?.asOf, '2026-02-28', 'fevereiro 28');
assertEqual(febBuckets[3]?.label, 'SEM 4', 'fevereiro SEM 4');

const decBuckets = trajectoryBuckets('mes', '2026-12-01', '2026-12-02');
assertEqual(decBuckets.length, 4, 'dezembro com 31 dias → 4 SEM no eixo');
assertEqual(decBuckets[3]?.asOf.endsWith('-31'), true, 'SEM 4 cobre dia 31');
assertEqual(decBuckets[3]?.label, 'SEM 4', 'dezembro SEM 4');

// --- Buckets ano: sempre 12 meses ---
const yearBuckets = trajectoryBuckets('ano', '2026-01-01', '2026-11-29');
assertEqual(yearBuckets.length, 12, 'JAN–DEZ no eixo');
assertEqual(yearBuckets[0]?.label, 'JAN', 'janeiro');
assertEqual(yearBuckets[10]?.label, 'NOV', 'novembro');
assertEqual(yearBuckets[10]?.asOf, '2026-11-29', 'mês corrente corta em hoje');
assertEqual(yearBuckets[11]?.label, 'DEZ', 'dezembro futuro no eixo');
assertEqual(yearBuckets[11]?.asOf > '2026-11-29', true, 'dezembro asOf futuro');

// --- Align: futuro + score 0 → null (causa dos muitos 1º no ano) ---
const alignedYear = alignTrajectoryToAxis(
  yearBuckets,
  [
    { key: '2026-01-01', label: 'JAN', asOf: '2026-01-31', rank: 1, score: 0 },
    { key: '2026-02-01', label: 'FEV', asOf: '2026-02-28', rank: 1, score: 0 },
    { key: '2026-11-01', label: 'NOV', asOf: '2026-11-29', rank: 1, score: 40 },
  ],
  '2026-11-29',
);
assertEqual(alignedYear[0]?.rank, null, 'JAN score 0 ≠ 1º');
assertEqual(alignedYear[1]?.rank, null, 'FEV score 0 ≠ 1º');
assertEqual(alignedYear[10]?.rank, 1, 'NOV com score real');
assertEqual(alignedYear[11]?.rank, null, 'DEZ futuro null');
assertEqual(verifiedRank(1, 0), null, 'verifiedRank score 0');
assertEqual(verifiedRank(2, 10), 2, 'verifiedRank ok');
assertEqual(verifiedRank(0, 10), null, 'verifiedRank pos 0');

// Intra-período: ponto único / sem histórico ≠ MANTEVE
assertEqual(intraPeriodEvolution(alignedYear, 1).kind, 'none', 'um só ponto real = SEM HISTÓRICO');
const multi: TrajectoryPoint[] = [
  { key: 'a', label: 'SEG', asOf: '2026-11-23', rank: 4 },
  { key: 'b', label: 'TER', asOf: '2026-11-24', rank: 2 },
  { key: 'c', label: 'QUA', asOf: '2026-11-25', rank: 1 },
];
assertEqual(intraPeriodEvolution(multi, 1).kind, 'up', '4→1 sobe no período');
assertEqual(intraPeriodEvolution(multi, 1).amount, 3, 'intra +3');
assertEqual(intraPeriodEvolution([{ key: 'x', label: 'SEG', asOf: '2026-11-23', rank: 1 }], 1).kind, 'none', 'único ponto');
assertEqual(
  intraPeriodEvolution(
    [
      { key: 'a', label: 'SEG', asOf: '2026-11-23', rank: 2 },
      { key: 'b', label: 'TER', asOf: '2026-11-24', rank: 2 },
    ],
    2,
  ).kind,
  'same',
  'dois pontos iguais = MANTEVE',
);
assertEqual(
  intraPeriodEvolution(
    [
      { key: 'a', label: 'JAN', asOf: '2026-01-31', rank: 1 },
      { key: 'b', label: 'FEV', asOf: '2026-02-28', rank: null },
      { key: 'c', label: 'DEZ', asOf: '2026-12-02', rank: 1 },
    ],
    1,
  ).kind,
  'none',
  'mesmo rank com buraco no meio ≠ MANTEVE',
);
assertEqual(lastContiguousValidRun([
  { key: 'a', label: 'JAN', asOf: '2026-01-31', rank: 1 },
  { key: 'b', label: 'FEV', asOf: '2026-02-28', rank: null },
  { key: 'c', label: 'NOV', asOf: '2026-11-30', rank: 1 },
  { key: 'd', label: 'DEZ', asOf: '2026-12-02', rank: 1 },
]).length, 2, 'corrida final NOV–DEZ');
assertEqual(
  intraPeriodEvolution(
    [
      { key: 'a', label: 'JAN', asOf: '2026-01-31', rank: 1 },
      { key: 'b', label: 'FEV', asOf: '2026-02-28', rank: null },
      { key: 'c', label: 'NOV', asOf: '2026-11-30', rank: 1 },
      { key: 'd', label: 'DEZ', asOf: '2026-12-02', rank: 1 },
    ],
    1,
  ).kind,
  'same',
  'corrida contígua final ≥2 = MANTEVE',
);

// --- Sync último ponto (filosofia PR #20) ---
const raw: TrajectoryPoint[] = [
  { key: 'a', label: 'SEG', asOf: '2026-11-23', rank: 4 },
  { key: 'b', label: 'TER', asOf: '2026-11-24', rank: 3 },
  { key: 'c', label: 'QUA', asOf: '2026-11-25', rank: 5 },
];
const synced = syncTrajectoryLastPoint(raw, 1);
assertEqual(synced[2]?.rank, 1, 'último ponto = rank oficial');
assertEqual(synced[0]?.rank, 4, 'pontos anteriores intactos');
assertEqual(bestRank(synced.map((point) => point.rank)), 1, 'melhor = min');

const map = new Map<string, number | null>([
  ['2026-11-23', 4],
  ['2026-11-24', 3],
  ['2026-11-25', null],
]);
const built = buildTrajectoryPoints(weekBuckets.slice(0, 3), map);
assertEqual(built[0]?.rank, 4, 'mapa SEG');
assertEqual(built[2]?.rank, null, 'mapa sem dado');
assertEqual(trajectorySeriesAvailable(built), true, 'série parcial disponível');
assertEqual(trajectorySeriesAvailable([{ key: 'x', label: 'X', asOf: '2026-01-01', rank: null }]), false, 'só nulos');

// --- Escala Y: não força 5 ---
assertDeep(rankAxisMarks(1), [1], 'escala só 1º');
assertDeep(rankAxisMarks(2), [1, 2], 'escala 2');
assertDeep(rankAxisMarks(3), [1, 2, 3], 'escala 3');
assertDeep(rankAxisMarks(5), [1, 2, 3, 4, 5], 'escala 5');
assertEqual(rankAxisMarks(50)[0], 1, 'escala 50 começa em 1');
assertEqual(rankAxisMarks(100)[4], 100, 'escala 100');
assertEqual(rankToY(1, 5, 100, 10) < rankToY(5, 5, 100, 10), true, '1º acima de 5º');
assertEqual(deepestRank([{ rank: null }, { rank: 2 }, { rank: 7 }]), 7, 'deepest');
assertEqual(deepestRank([{ rank: null }]), 1, 'deepest vazio');
assertEqual(chartPadX(5), 32, 'pad raso');
assertEqual(chartPadX(100), 42, 'pad 100');

assertEqual(previousPeriodStart('semana', '2026-11-23'), '2026-11-16', 'semana anterior');
assertEqual(previousPeriodStart('mes', '2026-11-01'), '2026-10-01', 'mês anterior');
assertEqual(previousPeriodStart('ano', '2026-01-01'), '2025-01-01', 'ano anterior');

// --- Closed vs open (filosofia SQL definitivo): último ponto = oficial congelado ---
const closedSeries: TrajectoryPoint[] = [
  { key: '2026-11-16', label: 'SEG', asOf: '2026-11-16', rank: 8 },
  { key: '2026-11-17', label: 'TER', asOf: '2026-11-17', rank: 5 },
  { key: '2026-11-18', label: 'QUA', asOf: '2026-11-18', rank: 4 },
  { key: '2026-11-19', label: 'QUI', asOf: '2026-11-19', rank: 6 },
  { key: '2026-11-20', label: 'SEX', asOf: '2026-11-20', rank: 3 },
  { key: '2026-11-21', label: 'SÁB', asOf: '2026-11-21', rank: 2 },
  { key: '2026-11-22', label: 'DOM', asOf: '2026-11-22', rank: 7 }, // events divergiriam
];
const frozenOfficial = 2; // circle_results congelado
const closedSynced = syncTrajectoryLastPoint(closedSeries, frozenOfficial);
assertEqual(closedSynced[6]?.rank, 2, 'fechado: último = stored_score/rank oficial');
assertEqual(closedSynced[0]?.rank, 8, 'fechado: intermediários (events) intactos');
assertEqual(closedSynced[5]?.rank, 2, 'penúltimo intacto');

// Aberto / live: sync com board corrente
const liveSynced = syncTrajectoryLastPoint(
  [
    { key: 'a', label: 'SEG', asOf: '2026-11-23', rank: 12 },
    { key: 'b', label: 'TER', asOf: '2026-11-24', rank: 9 },
  ],
  9,
);
assertEqual(liveSynced[1]?.rank, 9, 'aberto: último = board live');

// Deep ranks no eixo
assertEqual(rankAxisMarks(1000)[0], 1, 'eixo profundo começa em 1');
assertEqual(rankAxisMarks(1000)[4] >= 1000, true, 'eixo acomoda 1k+');
assertEqual(rankAxisMarks(1_000_000)[0], 1, 'eixo 1M');

// --- Tip / previousValidRank (buracos, ponto único, empates) ---
const tipSeries: TrajectoryPoint[] = [
  { key: 'a', label: 'SEG', asOf: '2026-11-23', rank: 150 },
  { key: 'b', label: 'TER', asOf: '2026-11-24', rank: null },
  { key: 'c', label: 'QUA', asOf: '2026-11-25', rank: 100 },
  { key: 'd', label: 'QUI', asOf: '2026-11-26', rank: 100 },
];
assertEqual(previousValidRank(tipSeries, 2), 150, 'pula buraco null');
assertEqual(previousValidRank(tipSeries, 0), null, 'primeiro sem anterior');
const tipUp = trajectoryTipCopy(tipSeries, 2);
assertEqual(tipUp?.delta.amount, 50, 'tip 150→100 = +50');
assertEqual(tipUp?.when, '25/11', 'tip data');
const tipSame = trajectoryTipCopy(tipSeries, 3);
assertEqual(tipSame?.delta.kind, 'same', 'adjacente igual = manteve');
assertEqual(trajectoryTipCopy(tipSeries, 1), null, 'buraco não gera tip');
assertEqual(trajectoryTipCopy([{ key: 'x', label: 'SEG', asOf: '2026-11-23', rank: 7 }], 0)?.delta.kind, 'none', 'ponto único sem histórico');
assertEqual(
  trajectoryTipCopy(
    [
      { key: 'a', label: 'JAN', asOf: '2026-01-31', rank: 1 },
      { key: 'b', label: 'FEV', asOf: '2026-02-28', rank: null },
      { key: 'c', label: 'DEZ', asOf: '2026-12-02', rank: 1 },
    ],
    2,
  )?.delta.kind,
  'none',
  'tip: mesmo rank após buraco ≠ MANTEVE',
);
assertEqual(trajectoryAxisLabel('semana', { label: 'SEG', asOf: '2026-11-23' }), 'SEG', 'semana mantém rótulo');
assertEqual(trajectoryAxisLabel('ano', { label: 'NOV', asOf: '2026-11-30' }), 'NOV', 'ano mantém mês');

// Missing dates / future dates alignment
const weekAligned = alignTrajectoryToAxis(
  weekBuckets,
  [
    { key: '2026-11-23', label: 'SEG', asOf: '2026-11-23', rank: 3, score: 20 },
    { key: '2026-11-25', label: 'QUA', asOf: '2026-11-25', rank: 2, score: 30 },
  ],
  '2026-11-26',
);
assertEqual(weekAligned.length, 7, 'eixo semana 7');
assertEqual(weekAligned[0]?.rank, 3, 'SEG ok');
assertEqual(weekAligned[1]?.rank, null, 'TER missing');
assertEqual(weekAligned[2]?.rank, 2, 'QUA ok');
assertEqual(weekAligned[4]?.rank, null, 'SEX futuro null');
assertEqual(weekAligned[6]?.rank, null, 'DOM futuro null');

// --- Constância competitiva (histórico redesign) ---
assertEqual(constancyAxisLabel('mes', { label: 'SEM 1', asOf: '2026-11-07' }), 'S1', 'S1 curto');
assertEqual(constancyAxisLabel('mes', { label: 'SEM 4', asOf: '2026-11-30' }), 'S4', 'S4 curto');
assertEqual(constancyHistoryKind('semana'), 'semana', 'hist semana');
assertEqual(constancyHistoryKind('mes'), 'semana', 'hist mês → semanas');
assertEqual(constancyHistoryKind('ano'), 'mes', 'hist ano → meses');
assertEqual(constancyUnitWord('mes', 4), '4 semanas', 'unidade mês');
assertEqual(constancyUnitWord('ano', 1), '1 mês', 'unidade ano singular');
assertEqual(comparativeDeltaLabel(rankDelta(3, 1)), '↑ +2 POSIÇÕES', 'comparativo +2');
assertEqual(comparativeDeltaLabel(rankDelta(1, 1)), '= MANTEVE', 'comparativo manteve');
assertEqual(comparativeDeltaLabel(rankDelta(1, 3)), '↓ −2 POSIÇÕES', 'comparativo −2');
assertEqual(comparativeDeltaHint(rankDelta(1, 1)), 'Mesma posição', 'hint manteve');
assertEqual(constancySequenceCaption('semana'), 'Dias da semana selecionada (SEG–DOM)', 'caption semana');
assertEqual(constancySequenceCaption('mes'), 'Semanas do mês selecionado (S1–S4)', 'caption mês');
assertEqual(constancySequenceCaption('ano'), 'Meses do ano selecionado (JAN–DEZ)', 'caption ano');
assertEqual(evolutionStoryHint(rankDelta(3, 1)), 'Você subiu 2 posições no ranking.', 'story +2');
assertEqual(verifiedRank(1, 0), null, 'score 0 ≠ pódio');
assertEqual(verifiedRank(1, 10), 1, 'score >0 ok');
assertEqual(onPodium(1, 0), false, 'onPodium score 0');
assertEqual(onPodium(2, 5), true, 'onPodium 2º');
assertEqual(placeCounts([{ position: 1, score: 0 }, { position: 1, score: 10 }]).first, 1, 'placeCounts ignora score 0');
assertEqual(placeCounts([{ position: 1, score: 10 }, { position: 2, score: 8 }]).total, 2, 'total = first+second+third');

const monthBuckets = trajectoryBuckets('mes', '2026-11-01', '2026-11-26');
const constancyFull = buildConstancyUnits({
  kind: 'mes',
  buckets: monthBuckets,
  series: [
    { key: monthBuckets[0]!.key, label: 'SEM 1', asOf: monthBuckets[0]!.asOf, rank: 1, score: 40 },
    { key: monthBuckets[1]!.key, label: 'SEM 2', asOf: monthBuckets[1]!.asOf, rank: 2, score: 30 },
    { key: monthBuckets[2]!.key, label: 'SEM 3', asOf: '2026-11-21', rank: 1, score: 35 },
  ],
  today: '2026-11-26',
  joinedAt: '2026-01-01',
  periodStartDay: '2026-11-01',
});
assertEqual(constancyFull[0]?.state, 'podium', 'S1 pódio');
assertEqual(constancyFull[1]?.state, 'podium', 'S2 pódio');
assertEqual(constancyFull[2]?.state, 'podium', 'S3 pódio');
assertEqual(constancyFull[3]?.state, 'provisional', 'S4 em andamento');
assertEqual(constancyFull[3]?.label, 'S4', 'rótulo S4');
const rate100 = constancyRateFromUnits(constancyFull);
assertEqual(rate100.percent, 100, 'taxa 100%');
assertEqual(rate100.eligible, 3, '3 elegíveis fechadas');
assertEqual(constancyRatePhrase('mes', rate100), '3 de 3 semanas no pódio', 'frase 100%');

const rate0 = constancyRateFromUnits([
  { key: 'a', label: 'S1', asOf: '2026-11-07', state: 'miss', rank: 5, score: 10 },
  { key: 'b', label: 'S2', asOf: '2026-11-14', state: 'miss', rank: 8, score: 8 },
  { key: 'c', label: 'S3', asOf: '2026-11-21', state: 'miss', rank: 4, score: 12 },
  { key: 'd', label: 'S4', asOf: '2026-11-26', state: 'provisional', rank: 2, score: 20 },
]);
assertEqual(rate0.percent, 0, 'taxa 0%');
assertEqual(rate0.eligible, 3, '0% ainda tem denom');

const rate25 = constancyRateFromUnits([
  { key: 'a', label: 'S1', asOf: '2026-11-07', state: 'podium', rank: 1, score: 10 },
  { key: 'b', label: 'S2', asOf: '2026-11-14', state: 'miss', rank: 5, score: 8 },
  { key: 'c', label: 'S3', asOf: '2026-11-21', state: 'miss', rank: 4, score: 8 },
  { key: 'd', label: 'S4', asOf: '2026-11-26', state: 'miss', rank: 6, score: 8 },
]);
assertEqual(rate25.percent, 25, 'taxa 25%');

const rate50 = constancyRateFromUnits([
  { key: 'a', label: 'S1', asOf: '2026-11-07', state: 'podium', rank: 1, score: 10 },
  { key: 'b', label: 'S2', asOf: '2026-11-14', state: 'podium', rank: 2, score: 8 },
  { key: 'c', label: 'S3', asOf: '2026-11-21', state: 'miss', rank: 4, score: 8 },
  { key: 'd', label: 'S4', asOf: '2026-11-26', state: 'miss', rank: 6, score: 8 },
]);
assertEqual(rate50.percent, 50, 'taxa 50%');

const rate75 = constancyRateFromUnits([
  { key: 'a', label: 'S1', asOf: '2026-11-07', state: 'podium', rank: 1, score: 10 },
  { key: 'b', label: 'S2', asOf: '2026-11-14', state: 'podium', rank: 2, score: 8 },
  { key: 'c', label: 'S3', asOf: '2026-11-21', state: 'podium', rank: 3, score: 8 },
  { key: 'd', label: 'S4', asOf: '2026-11-26', state: 'miss', rank: 6, score: 8 },
]);
assertEqual(rate75.percent, 75, 'taxa 75%');

const rateEmpty = constancyRateFromUnits([
  { key: 'a', label: 'S1', asOf: '2026-11-07', state: 'future', rank: null, score: null },
  { key: 'b', label: 'S2', asOf: '2026-11-14', state: 'unknown', rank: null, score: null },
  { key: 'c', label: 'S3', asOf: '2026-11-21', state: 'prejoin', rank: null, score: null },
  { key: 'd', label: 'S4', asOf: '2026-11-26', state: 'provisional', rank: 1, score: 10 },
]);
assertEqual(rateEmpty.percent, null, 'denom 0 → SEM HISTÓRICO');
assertEqual(constancyRatePhrase('mes', rateEmpty), 'SEM HISTÓRICO', 'frase denom 0');

const weekConstancy = buildConstancyUnits({
  kind: 'semana',
  buckets: weekBuckets,
  series: [
    // SEG sem série + asOf < joinedAt → pré-entrada (não inventar pódio).
    { key: '2026-11-24', label: 'TER', asOf: '2026-11-24', rank: 5, score: 10 },
  ],
  today: '2026-11-26',
  joinedAt: '2026-11-24',
  periodStartDay: '2026-11-23',
});
assertEqual(weekConstancy[0]?.state, 'prejoin', 'SEG antes da entrada sem série');
assertEqual(weekConstancy[1]?.state, 'miss', 'TER fora do pódio');
assertEqual(weekConstancy[2]?.state, 'unknown', 'QUA sem dado ≠ vermelho');
assertEqual(weekConstancy[3]?.state, 'provisional', 'QUI = hoje provisório');
assertEqual(weekConstancy[6]?.state, 'future', 'DOM futuro');
assertEqual(constancyUnitSummary(weekConstancy[1]!).includes('fora do pódio'), true, 'tap summary miss');

// Se a trajetória trouxer rank real antes do ciclo aberto, não mascarar como pré-entrada.
const weekPriorCycle = buildConstancyUnits({
  kind: 'semana',
  buckets: weekBuckets,
  series: [{ key: '2026-11-23', label: 'SEG', asOf: '2026-11-23', rank: 1, score: 20 }],
  today: '2026-11-26',
  joinedAt: '2026-11-24',
  periodStartDay: '2026-11-23',
});
assertEqual(weekPriorCycle[0]?.state, 'podium', 'série pré-ciclo com rank válido conta');

// S4 cobre fim do mês (31)
const decConstancyBuckets = trajectoryBuckets('mes', '2026-12-01', '2026-12-31');
assertEqual(decConstancyBuckets[3]?.label, 'SEM 4', 'dez SEM 4');
assertEqual(decConstancyBuckets[3]?.asOf, '2026-12-31', 'S4 até 31');
assertEqual(constancyAxisLabel('mes', decConstancyBuckets[3]!), 'S4', 'dez S4');

// --- Semana / Mês / Ano: taxa + buckets + verifiedRank (contrato UI) ---
const anoBuckets = trajectoryBuckets('ano', '2026-01-01', '2026-06-15');
assertEqual(anoBuckets.length, 12, 'ano sempre 12');
const anoConstancy = buildConstancyUnits({
  kind: 'ano',
  buckets: anoBuckets,
  series: [
    { key: '2026-01-01', label: 'JAN', asOf: '2026-01-31', rank: 1, score: 50 },
    { key: '2026-02-01', label: 'FEV', asOf: '2026-02-28', rank: 4, score: 20 },
    { key: '2026-03-01', label: 'MAR', asOf: '2026-03-31', rank: 2, score: 30 },
    { key: '2026-04-01', label: 'ABR', asOf: '2026-04-30', rank: 1, score: 0 },
  ],
  today: '2026-06-15',
  joinedAt: '2026-01-01',
  periodStartDay: '2026-01-01',
});
assertEqual(anoConstancy[0]?.state, 'podium', 'JAN pódio');
assertEqual(anoConstancy[1]?.state, 'miss', 'FEV fora');
assertEqual(anoConstancy[2]?.state, 'podium', 'MAR pódio');
assertEqual(anoConstancy[3]?.state, 'unknown', 'ABR score0 ≠ miss');
assertEqual(anoConstancy[5]?.state, 'provisional', 'JUN em andamento');
assertEqual(anoConstancy[11]?.state, 'future', 'DEZ futuro');
const anoRate = constancyRateFromUnits(anoConstancy);
assertEqual(anoRate.eligible, 3, 'ano elegíveis = podium|miss');
assertEqual(anoRate.percent, 67, '2/3 ≈ 67%');
assertEqual(constancyRatePhrase('ano', anoRate), '2 de 3 meses no pódio', 'frase ano');

// Semana taxa 50% (2 podium / 2 miss; resto future/unknown)
const semanaRateUnits = buildConstancyUnits({
  kind: 'semana',
  buckets: trajectoryBuckets('semana', '2026-11-23', '2026-11-26'),
  series: [
    { key: '2026-11-23', label: 'SEG', asOf: '2026-11-23', rank: 1, score: 10 },
    { key: '2026-11-24', label: 'TER', asOf: '2026-11-24', rank: 2, score: 10 },
    { key: '2026-11-25', label: 'QUA', asOf: '2026-11-25', rank: 8, score: 5 },
  ],
  today: '2026-11-26',
  joinedAt: '2026-01-01',
  periodStartDay: '2026-11-23',
});
assertEqual(semanaRateUnits[0]?.state, 'podium', 'SEG');
assertEqual(semanaRateUnits[1]?.state, 'podium', 'TER');
assertEqual(semanaRateUnits[2]?.state, 'miss', 'QUA');
assertEqual(constancyRateFromUnits(semanaRateUnits).percent, 67, 'semana 2/3');

// Fórmula aprovada: valid_closed_units_in_podium / eligible_closed_evaluable_units
// (= podium / (podium+miss)); denom 0 → null (SEM HISTÓRICO)
assertDeep(
  constancyRateFromUnits([
    { key: 'a', label: 'S1', asOf: '2026-11-07', state: 'podium', rank: 1, score: 1 },
    { key: 'b', label: 'S2', asOf: '2026-11-14', state: 'miss', rank: 9, score: 1 },
  ]),
  { percent: 50, onPodium: 1, eligible: 2 },
  'contrato constancy = podium/(podium+miss)',
);

// Todos vs Amigos: client aplica a MESMA math de delta/verifiedRank (scope só no fetch)
assertEqual(boardEvolution(4, 1, 'found').amount, 3, 'todos math');
assertEqual(boardEvolution(4, 1, 'found').amount, boardEvolution(4, 1, 'found').amount, 'amigos same client math');
assertEqual(verifiedRank(3, 0), null, 'amigos/todos: score0 sem rank');
assertEqual(verifiedRank(3, 1), 3, 'amigos/todos: score>0 ok');

// Empates de pódio: placeCounts conta linhas (honors), não dense
assertDeep(
  placeCounts([
    { position: 1, score: 100 },
    { position: 1, score: 100 },
    { position: 3, score: 50 },
  ]),
  { first: 2, second: 0, third: 1, total: 3 },
  'empate 1º conta 2 honors',
);

// --- Cenário 03/12/2026: ciclo aberto 30/10 vs 8 honors semanais anteriores ---
const eightFirsts = [
  { start: '2026-09-01', position: 1, score: 100 },
  { start: '2026-09-08', position: 1, score: 100 },
  { start: '2026-09-15', position: 1, score: 100 },
  { start: '2026-09-22', position: 1, score: 100 },
  { start: '2026-09-29', position: 1, score: 100 },
  { start: '2026-10-06', position: 1, score: 100 },
  { start: '2026-10-13', position: 1, score: 100 },
  { start: '2026-10-20', position: 1, score: 100 },
];
assertEqual(earliestHonorStart(eightFirsts), '2026-09-01', 'carreira começa no 1º honor');
assertEqual(effectiveParticipationStart('2026-10-30', '2026-09-01'), '2026-09-01', 'participação efetiva = honor');
assertEqual(effectiveParticipationStart('2026-10-30', null), '2026-10-30', 'só ciclo aberto');
assertDeep(placeCounts(eightFirsts), { first: 8, second: 0, third: 0, total: 8 }, '8 primeiros válidos');
assertEqual(currentPodiumStreak([...eightFirsts].reverse()), 8, 'sequência atual 8');
assertEqual(bestPodiumStreak(eightFirsts), 8, 'melhor sequência 8');
assertEqual(totalPodiumWeeks(eightFirsts), 8, 'tempo no pódio 8');
assertEqual(formatCircleDateBr('2026-10-30'), '30/10/2026', 'data BR');
const tenure = circleTenureCopy('2026-10-30', '2026-09-01');
assertEqual(tenure.primary, 'Participação desde 01/09/2026', 'copy carreira BR');
assertEqual(
  tenure.detail?.includes('Ciclo atual desde 30/10/2026') === true,
  true,
  'copy distingue ciclo atual BR',
);
assertEqual(careerStreakUnitWord('semana', 8), '8 semanas', 'streak semana');
assertEqual(careerStreakUnitWord('mes', 2), '2 meses', 'streak mês honors → meses');
assertEqual(careerStreakUnitWord('mes', 1), '1 mês', 'streak 1 mês');
assertEqual(careerStreakUnitWord('ano', 1), '1 ano', 'streak ano');
// Filtro ANO usa historyKind=mes → cartões em meses (não semanas)
assertEqual(constancyHistoryKind('ano'), 'mes', 'ano → honors mensais');
assertEqual(careerStreakUnitWord(constancyHistoryKind('ano'), 2), '2 meses', 'ANO cards = meses');

// Anel: faixas oficiais
assertEqual(constancyRingTone(null), 'neutral', 'anel sem histórico');
assertEqual(constancyRingTone(0), 'red', 'anel 0% vermelho');
assertEqual(constancyRingTone(69), 'red', 'anel 69% vermelho');
assertEqual(constancyRingTone(70), 'green', 'anel 70% verde');
assertEqual(constancyRingTone(99), 'green', 'anel 99% verde');
assertEqual(constancyRingTone(100), 'gold', 'anel 100% ouro');

// Pré-entrada: série com rank real antes do ciclo aberto não vira prejoin
const prejoinUnits = buildConstancyUnits({
  kind: 'semana',
  buckets: [
    { key: '2026-10-26', label: 'SEG', asOf: '2026-10-26' },
    { key: '2026-10-27', label: 'TER', asOf: '2026-10-27' },
  ],
  series: [{ key: '2026-10-26', label: 'SEG', asOf: '2026-10-26', rank: 1, score: 80 }],
  today: '2026-12-03',
  joinedAt: '2026-10-30',
  periodStartDay: '2026-10-26',
});
assertEqual(prejoinUnits[0]?.state, 'podium', 'honor/trajetória pré-ciclo conta');
assertEqual(prejoinUnits[1]?.state, 'prejoin', 'sem dado antes do join = pré-entrada');

console.log('circle-trajectory-ok');
