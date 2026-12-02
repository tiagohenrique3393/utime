import { periodStart } from '@/lib/circle';
import {
  bestPodiumStreak,
  bestRank,
  buildTrajectoryPoints,
  currentPodiumStreak,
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

// --- Buckets semana (SEG–DOM acumulado) ---
const weekStart = periodStart('semana', '2026-11-25'); // quarta
assertEqual(weekStart, '2026-11-23', 'segunda da semana');
const weekBuckets = trajectoryBuckets('semana', '2026-11-23', '2026-11-26');
assertEqual(weekBuckets.length, 4, 'SEG–QUI até hoje');
assertEqual(weekBuckets[0]?.label, 'SEG', 'primeiro rótulo');
assertEqual(weekBuckets[0]?.asOf, '2026-11-23', 'asOf SEG');
assertEqual(weekBuckets[3]?.label, 'QUI', 'último rótulo parcial');

const fullWeek = trajectoryBuckets('semana', '2026-11-23', '2026-11-29');
assertEqual(fullWeek.length, 7, 'semana completa');
assertEqual(fullWeek[6]?.label, 'DOM', 'domingo');

// --- Buckets mês (eixo cronológico = dia civil do asOf) ---
const novBuckets = trajectoryBuckets('mes', '2026-11-01', '2026-11-29');
assertEqual(novBuckets.length, 4, 'novembro com 4 buckets');
assertEqual(novBuckets[0]?.label, '7', '1º bucket termina dia 7');
assertEqual(novBuckets[3]?.label, '29', '4º bucket = dia 29');
assertEqual(novBuckets[3]?.asOf, '2026-11-29', '4º bucket até 29');
assertEqual(trajectoryAxisLabel('mes', { label: '1ª SEM', asOf: '2026-11-14' }), '14', 'mês ignora label SQL');

const febBuckets = trajectoryBuckets('mes', '2026-02-01', '2026-02-28');
assertEqual(febBuckets[3]?.asOf, '2026-02-28', 'fevereiro 28');
assertEqual(febBuckets[3]?.label, '28', 'fevereiro rótulo dia');

// --- Buckets ano (sem meses futuros) ---
const yearBuckets = trajectoryBuckets('ano', '2026-01-01', '2026-11-29');
assertEqual(yearBuckets.length, 11, 'JAN–NOV sem dezembro futuro');
assertEqual(yearBuckets[0]?.label, 'JAN', 'janeiro');
assertEqual(yearBuckets[10]?.label, 'NOV', 'novembro');
assertEqual(yearBuckets[10]?.asOf, '2026-11-29', 'mês corrente corta em hoje');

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

// --- Escala Y ---
assertDeep(rankAxisMarks(5), [1, 2, 3, 4, 5], 'escala rasa');
assertEqual(rankAxisMarks(50)[0], 1, 'escala 50 começa em 1');
assertEqual(rankAxisMarks(100)[4], 100, 'escala 100');
assertEqual(rankToY(1, 5, 100, 10) < rankToY(5, 5, 100, 10), true, '1º acima de 5º');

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
assertEqual(tipSame?.delta.kind, 'same', 'empate de posição = manteve');
assertEqual(trajectoryTipCopy(tipSeries, 1), null, 'buraco não gera tip');
assertEqual(trajectoryTipCopy([{ key: 'x', label: 'SEG', asOf: '2026-11-23', rank: 7 }], 0)?.delta.kind, 'none', 'ponto único sem histórico');
assertEqual(trajectoryAxisLabel('semana', { label: 'SEG', asOf: '2026-11-23' }), 'SEG', 'semana mantém rótulo');
assertEqual(trajectoryAxisLabel('ano', { label: 'NOV', asOf: '2026-11-30' }), 'NOV', 'ano mantém mês');

console.log('circle-trajectory-ok');
