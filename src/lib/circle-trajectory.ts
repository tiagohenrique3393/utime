import { periodEnd, periodStart, shiftPeriod, type CirclePeriod } from '@/lib/circle';
import { shiftDateKey, weekdayIndex } from '@/lib/progress-view';

export type TrajectoryPoint = {
  key: string;
  label: string;
  asOf: string;
  rank: number | null;
};

export type PlaceCounts = {
  first: number;
  second: number;
  third: number;
  total: number;
};

export type PositionDeltaKind = 'up' | 'down' | 'same' | 'none';

export type PositionDelta = {
  kind: PositionDeltaKind;
  /** Positions gained (positive) or lost (negative). Null when no history. */
  amount: number | null;
  label: string;
};

/** Alinhado a `weekdayIndex` (UTC getUTCDay): 0=DOM … 6=SÁB. */
const weekLabelsByUtc = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'] as const;
const yearLabels = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'] as const;

/**
 * Delta de posição: número menor = melhor.
 * 4º → 1º = +3 (subiu). Sem histórico prévio = none.
 * evolução = posição_anterior − posição_selecionada.
 */
export function rankDelta(initial: number | null | undefined, final: number | null | undefined): PositionDelta {
  if (initial == null || final == null || !Number.isFinite(initial) || !Number.isFinite(final) || initial < 1 || final < 1) {
    return { kind: 'none', amount: null, label: 'SEM HISTÓRICO' };
  }
  const amount = Math.trunc(initial) - Math.trunc(final);
  if (amount > 0) {
    return {
      kind: 'up',
      amount,
      label: amount === 1 ? 'SUBIU +1 POSIÇÃO' : `SUBIU +${amount} POSIÇÕES`,
    };
  }
  if (amount < 0) {
    const lost = Math.abs(amount);
    return {
      kind: 'down',
      amount,
      label: lost === 1 ? 'DESCEU 1 POSIÇÃO' : `DESCEU ${lost} POSIÇÕES`,
    };
  }
  return { kind: 'same', amount: 0, label: 'MANTEVE' };
}

/**
 * Fonte do rank do período anterior no board (Geral vs Amigos separados no fetch).
 * - found: board anterior carregou e o usuário apareceu
 * - absent: board anterior carregou e o usuário não estava (estreia)
 * - unavailable: board anterior falhou / não há comparativo confiável
 */
export type PriorRankSource = 'found' | 'absent' | 'unavailable';

/**
 * Evolução compacta do strip do Ranking.
 * Mesma matemática de `rankDelta` (anterior − atual); rótulos da UI do board.
 */
export function boardEvolution(
  previous: number | null | undefined,
  current: number | null | undefined,
  priorSource: PriorRankSource,
): PositionDelta {
  if (current == null || !Number.isFinite(current) || current < 1) {
    return { kind: 'none', amount: null, label: 'SEM COMPARATIVO' };
  }
  if (priorSource === 'unavailable') {
    return { kind: 'none', amount: null, label: 'SEM COMPARATIVO' };
  }
  if (priorSource === 'absent' || previous == null || !Number.isFinite(previous) || previous < 1) {
    return { kind: 'none', amount: null, label: 'ESTREIA NO RANKING' };
  }
  const amount = Math.trunc(previous) - Math.trunc(current);
  if (amount > 0) {
    return {
      kind: 'up',
      amount,
      label: amount === 1 ? '↑ +1 POSIÇÃO' : `↑ +${amount} POSIÇÕES`,
    };
  }
  if (amount < 0) {
    const lost = Math.abs(amount);
    return {
      kind: 'down',
      amount,
      label: lost === 1 ? '↓ −1 POSIÇÃO' : `↓ −${lost} POSIÇÕES`,
    };
  }
  return { kind: 'same', amount: 0, label: 'MANTEVE' };
}

/** Hint secundário do strip: relação ao período anterior (semana/mês/ano). */
export function evolutionRelationHint(kind: CirclePeriod) {
  if (kind === 'semana') {
    return 'EM RELAÇÃO À SEMANA ANTERIOR';
  }
  if (kind === 'mes') {
    return 'EM RELAÇÃO AO MÊS ANTERIOR';
  }
  return 'EM RELAÇÃO AO ANO ANTERIOR';
}

export function shortDeltaLabel(delta: PositionDelta) {
  if (delta.kind === 'none') {
    return 'SEM HISTÓRICO';
  }
  if (delta.kind === 'same') {
    return 'MANTEVE';
  }
  if (delta.kind === 'up') {
    return `+${delta.amount}`;
  }
  return String(delta.amount);
}

/** Título gramatical: evolução DENTRO do período selecionado (não vs anterior). */
export function evolutionPeriodTitle(kind: CirclePeriod) {
  if (kind === 'semana') {
    return 'NESTA SEMANA';
  }
  if (kind === 'mes') {
    return 'NESTE MÊS';
  }
  return 'NESTE ANO';
}

/** Última corrida contígua de ranks válidos (para no primeiro buraco ao andar para trás). */
export function lastContiguousValidRun(points: readonly TrajectoryPoint[]): TrajectoryPoint[] {
  let end = -1;
  for (let index = points.length - 1; index >= 0; index -= 1) {
    const rank = points[index]?.rank;
    if (rank != null && Number.isFinite(rank) && rank >= 1) {
      end = index;
      break;
    }
  }
  if (end < 0) {
    return [];
  }
  let start = end;
  while (start > 0) {
    const prev = points[start - 1]?.rank;
    if (prev == null || !Number.isFinite(prev) || prev < 1) {
      break;
    }
    start -= 1;
  }
  return points.slice(start, end + 1);
}

/**
 * Evolução intra-período (primeiro ponto válido → atual).
 * Exige ≥2 ranks reais — ponto único ou sync do board sozinho ≠ MANTEVE.
 * MANTEVE só com corrida contígua ≥2 no fim (não “manteve” saltando buracos).
 * Distinto do delta vs período anterior fechado (`periodDeltas`).
 */
export function intraPeriodEvolution(points: readonly TrajectoryPoint[], liveRank: number | null | undefined) {
  const valid = points.filter((point) => point.rank != null && Number.isFinite(point.rank) && point.rank >= 1);
  if (valid.length < 2) {
    return rankDelta(null, liveRank);
  }
  const initial = valid[0]?.rank ?? null;
  const final =
    liveRank != null && Number.isFinite(liveRank) && liveRank >= 1
      ? Math.trunc(liveRank)
      : (valid[valid.length - 1]?.rank ?? null);
  const delta = rankDelta(initial, final);
  if (delta.kind !== 'same') {
    return delta;
  }
  const run = lastContiguousValidRun(points);
  if (run.length < 2) {
    return rankDelta(null, liveRank);
  }
  return rankDelta(run[0]?.rank ?? null, final);
}

/** Rank só conta com pontuação real — score 0 / ausente não vira 1º entre zeros. */
export function verifiedRank(rank: number | null | undefined, score?: number | null) {
  if (rank == null || !Number.isFinite(rank) || rank < 1) {
    return null;
  }
  if (score != null && !(score > 0)) {
    return null;
  }
  return Math.trunc(rank);
}

/** Hint do card de delta: evita repetir o mesmo texto do valor curto. */
export function deltaCardHint(delta: PositionDelta) {
  if (delta.kind === 'none') {
    return 'Vs período anterior fechado';
  }
  if (delta.kind === 'same') {
    return 'Posição estável vs anterior';
  }
  return delta.label;
}

/** Hint do header de evolução — copy clara, sem critério interno de debug. */
export function evolutionDeltaHint(delta: PositionDelta) {
  if (delta.kind === 'none') {
    return 'Ainda sem comparação neste período';
  }
  if (delta.kind === 'same') {
    return 'Estável na trajetória atual';
  }
  return 'Comparado ao início do período';
}

/** Concordância PT: semanas encerradas / meses|anos encerrados. */
export function closedPeriodsPhrase(kind: CirclePeriod) {
  if (kind === 'semana') {
    return 'semanas encerradas';
  }
  if (kind === 'mes') {
    return 'meses encerrados';
  }
  return 'anos encerrados';
}

/** Concordância PT: semanas fechadas / meses|anos fechados. */
export function closedPeriodsCountedPhrase(kind: CirclePeriod, onPodium: number, closed: number) {
  if (kind === 'semana') {
    return `Taxa real: ${onPodium} de ${closed} semanas fechadas no pódio. Período em andamento não entra.`;
  }
  if (kind === 'mes') {
    return `Taxa real: ${onPodium} de ${closed} meses fechados no pódio. Período em andamento não entra.`;
  }
  return `Taxa real: ${onPodium} de ${closed} anos fechados no pódio. Período em andamento não entra.`;
}

/** Contagens reais de pódio por lugar (score > 0). */
export function placeCounts(results: readonly { position: number; score: number }[]): PlaceCounts {
  let first = 0;
  let second = 0;
  let third = 0;
  for (const row of results) {
    if (!(row.score > 0)) {
      continue;
    }
    if (row.position === 1) {
      first += 1;
    } else if (row.position === 2) {
      second += 1;
    } else if (row.position === 3) {
      third += 1;
    }
  }
  return { first, second, third, total: first + second + third };
}

/** Melhor (menor) posição com pontuação. */
export function bestRank(ranks: readonly (number | null | undefined)[]) {
  let best: number | null = null;
  for (const rank of ranks) {
    if (rank == null || !Number.isFinite(rank) || rank < 1) {
      continue;
    }
    const value = Math.trunc(rank);
    if (best == null || value < best) {
      best = value;
    }
  }
  return best;
}

/**
 * Sequência atual de períodos no pódio (do mais recente para trás).
 * results devem estar ordenados do mais recente ao mais antigo.
 */
export function currentPodiumStreak(results: readonly { position: number; score: number }[]) {
  let streak = 0;
  for (const row of results) {
    if (row.score > 0 && row.position >= 1 && row.position <= 3) {
      streak += 1;
      continue;
    }
    break;
  }
  return streak;
}

/** Melhor sequência consecutiva no pódio (ordem cronológica ou inversa indiferente após scan). */
export function bestPodiumStreak(results: readonly { position: number; score: number }[]) {
  let best = 0;
  let run = 0;
  for (const row of results) {
    if (row.score > 0 && row.position >= 1 && row.position <= 3) {
      run += 1;
      if (run > best) {
        best = run;
      }
    } else {
      run = 0;
    }
  }
  return best;
}

export function totalPodiumWeeks(results: readonly { position: number; score: number }[]) {
  return results.filter((row) => row.score > 0 && row.position >= 1 && row.position <= 3).length;
}

/**
 * Taxa real de constância competitiva: semanas (ou períodos) no pódio ÷ períodos fechados.
 * Sem inventar denominador — 0% quando ainda não há períodos encerrados.
 */
export function podiumRatePercent(results: readonly { position: number; score: number }[]) {
  const closed = results.length;
  if (closed <= 0) {
    return 0;
  }
  return Math.round((100 * totalPodiumWeeks(results)) / closed);
}

/**
 * Escala Y invertida: 1º no topo.
 * Adapta aos ranks reais — não força eixo até 5 quando o pior é 2º/3º.
 */
export function rankAxisMarks(deepest: number) {
  const floor = Math.max(1, Math.ceil(deepest));
  if (floor <= 1) {
    return [1];
  }
  if (floor <= 3) {
    return Array.from({ length: floor }, (_, index) => index + 1);
  }
  if (floor <= 5) {
    return [1, 2, 3, 4, 5];
  }
  if (floor <= 10) {
    return [1, 3, 5, 7, 10];
  }
  if (floor <= 25) {
    return [1, 5, 10, 15, 25];
  }
  if (floor <= 50) {
    return [1, 10, 20, 35, 50];
  }
  if (floor <= 100) {
    return [1, 25, 50, 75, 100];
  }
  const top = Math.ceil(floor / 10) * 10;
  return [1, Math.round(top / 4), Math.round(top / 2), Math.round((top * 3) / 4), top];
}

/** Padding X do gráfico conforme profundidade do eixo (compartilhado com rótulos). */
export function chartPadX(maxRank: number) {
  if (maxRank >= 1000) {
    return 48;
  }
  if (maxRank >= 100) {
    return 42;
  }
  if (maxRank >= 10) {
    return 36;
  }
  return 32;
}

/** Pior (maior) rank válido da série — base da escala Y. */
export function deepestRank(points: readonly Pick<TrajectoryPoint, 'rank'>[]) {
  let deepest = 1;
  let found = false;
  for (const point of points) {
    if (point.rank == null || !Number.isFinite(point.rank) || point.rank < 1) {
      continue;
    }
    found = true;
    deepest = Math.max(deepest, Math.trunc(point.rank));
  }
  return found ? deepest : 1;
}

/** Y pixel: rank 1 → topo; rank max → base. */
export function rankToY(rank: number, maxRank: number, height: number, padY: number) {
  const span = Math.max(1, maxRank - 1);
  const t = (Math.max(1, Math.min(maxRank, rank)) - 1) / span;
  return padY + t * (height - padY * 2);
}

/** Rank válido imediatamente anterior (ignora buracos / null). */
export function previousValidRank(points: readonly TrajectoryPoint[], index: number) {
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const rank = points[cursor]?.rank;
    if (rank != null && Number.isFinite(rank) && rank >= 1) {
      return Math.trunc(rank);
    }
  }
  return null;
}

/**
 * Rótulo do eixo X: semana SEG–DOM; mês SEM 1–4; ano JAN–DEZ.
 * Sem inventar posição 0.
 */
export function trajectoryAxisLabel(kind: CirclePeriod, point: Pick<TrajectoryPoint, 'label' | 'asOf'>) {
  if (kind === 'mes') {
    const match = /^SEM\s*(\d+)$/i.exec(point.label.trim());
    if (match) {
      return `SEM ${match[1]}`;
    }
    // Fallback se a série vier só com dia civil no label.
    const day = Number(point.asOf.slice(8, 10));
    if (Number.isFinite(day) && day >= 1) {
      if (day <= 7) {
        return 'SEM 1';
      }
      if (day <= 14) {
        return 'SEM 2';
      }
      if (day <= 21) {
        return 'SEM 3';
      }
      return 'SEM 4';
    }
  }
  return point.label;
}

/** Texto discreto do tip: posição · data · delta vs ponto válido anterior. */
export function trajectoryTipCopy(
  points: readonly TrajectoryPoint[],
  index: number,
): { place: string; when: string; delta: PositionDelta } | null {
  const point = points[index];
  if (!point || point.rank == null || point.rank < 1) {
    return null;
  }
  const parts = point.asOf.split('-');
  const when =
    parts.length === 3 ? `${Number(parts[2])}/${Number(parts[1])}` : point.asOf;
  const adjacent = points[index - 1];
  const adjacentRank =
    adjacent && adjacent.rank != null && Number.isFinite(adjacent.rank) && adjacent.rank >= 1
      ? Math.trunc(adjacent.rank)
      : null;
  const skipped = previousValidRank(points, index);
  let delta: PositionDelta;
  if (adjacentRank != null) {
    delta = rankDelta(adjacentRank, point.rank);
  } else if (skipped != null) {
    const across = rankDelta(skipped, point.rank);
    // Sobe/desce através de buraco ok; MANTEVE saltando buraco ≠ claim válido.
    delta = across.kind === 'same' ? rankDelta(null, point.rank) : across;
  } else {
    delta = rankDelta(null, point.rank);
  }
  return {
    place: `${Math.trunc(point.rank)}º`,
    when,
    delta,
  };
}

/**
 * Último ponto da trajetória = rank oficial do mesmo período/modo
 * (filosofia PR #20: último ponto sincronizado com o board).
 */
export function syncTrajectoryLastPoint(points: readonly TrajectoryPoint[], officialRank: number | null | undefined): TrajectoryPoint[] {
  if (points.length === 0) {
    return [];
  }
  const next = points.map((point) => ({ ...point }));
  const last = next[next.length - 1];
  if (!last) {
    return next;
  }
  if (officialRank != null && Number.isFinite(officialRank) && officialRank >= 1) {
    last.rank = Math.trunc(officialRank);
  }
  return next;
}

export type TrajectoryBucket = {
  key: string;
  label: string;
  /** Inclusive end date (America/Sao_Paulo civil day) for cumulative ranking. */
  asOf: string;
};

/** Buckets SEMANA/MÊS/ANO alinhados ao ranking oficial acumulado. */
export function trajectoryBuckets(kind: CirclePeriod, periodStartDay: string, today: string): TrajectoryBucket[] {
  const start = periodStart(kind, periodStartDay);
  const finish = shiftDateKey(periodEnd(kind, start), -1);

  if (kind === 'semana') {
    // Sempre SEG–DOM no eixo (futuro = buraco vazio, sem ponto inventado).
    const buckets: TrajectoryBucket[] = [];
    for (let offset = 0; offset < 7; offset += 1) {
      const day = shiftDateKey(start, offset);
      buckets.push({
        key: day,
        label: weekLabelsByUtc[weekdayIndex(day)] ?? `D${offset + 1}`,
        asOf: day,
      });
    }
    return buckets;
  }

  if (kind === 'mes') {
    const year = Number(start.slice(0, 4));
    const month = Number(start.slice(5, 7));
    const lastDay = Number(finish.slice(8, 10));
    const ranges: { start: number; end: number }[] = [
      { start: 1, end: 7 },
      { start: 8, end: 14 },
      { start: 15, end: 21 },
      { start: 22, end: lastDay },
    ];
    const buckets: TrajectoryBucket[] = [];
    for (let index = 0; index < ranges.length; index += 1) {
      const range = ranges[index]!;
      if (range.start > lastDay) {
        continue;
      }
      const endDay = Math.min(range.end, lastDay);
      const plannedAsOf = `${year}-${String(month).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`;
      if (plannedAsOf < start) {
        continue;
      }
      let asOf = plannedAsOf;
      if (plannedAsOf > today) {
        const todayDay = Number(today.slice(8, 10));
        if (today.slice(0, 7) === start.slice(0, 7) && todayDay >= range.start && todayDay <= endDay) {
          asOf = today;
        } else {
          // Bucket futuro: mantém no eixo com asOf planejado (rank fica null).
          asOf = plannedAsOf;
        }
      }
      buckets.push({
        key: `${start.slice(0, 7)}-w${range.start}`,
        label: `SEM ${index + 1}`,
        asOf,
      });
    }
    return buckets;
  }

  // ANO: sempre JAN–DEZ no eixo (meses futuros = buracos vazios).
  const year = Number(start.slice(0, 4));
  const buckets: TrajectoryBucket[] = [];
  for (let month = 1; month <= 12; month += 1) {
    const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
    const monthFinish = shiftDateKey(periodEnd('mes', monthStart), -1);
    const asOf = monthStart > today ? monthFinish : monthFinish > today ? today : monthFinish;
    buckets.push({
      key: monthStart,
      label: yearLabels[month - 1] ?? String(month),
      asOf,
    });
  }
  return buckets;
}

/** Monta pontos a partir de ranks por asOf (mapa asOf → rank). */
export function buildTrajectoryPoints(
  buckets: readonly TrajectoryBucket[],
  ranksByAsOf: ReadonlyMap<string, number | null>,
): TrajectoryPoint[] {
  return buckets.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    asOf: bucket.asOf,
    rank: ranksByAsOf.has(bucket.asOf) ? (ranksByAsOf.get(bucket.asOf) ?? null) : null,
  }));
}

export type TrajectorySeriesInput = {
  key: string;
  label: string;
  asOf: string;
  rank: number | null;
  score?: number | null;
};

/**
 * Alinha série RPC ao eixo completo (7 dias / buckets mês / 12 meses).
 * Datas futuras e score≤0 → rank null (sem inventar 1º entre zeros).
 */
export function alignTrajectoryToAxis(
  buckets: readonly TrajectoryBucket[],
  series: readonly TrajectorySeriesInput[],
  today: string,
): TrajectoryPoint[] {
  const byKey = new Map(series.map((row) => [row.key, row]));
  const byAsOf = new Map(series.map((row) => [row.asOf, row]));
  return buckets.map((bucket) => {
    if (bucket.asOf > today) {
      return { key: bucket.key, label: bucket.label, asOf: bucket.asOf, rank: null };
    }
    const row = byKey.get(bucket.key) ?? byAsOf.get(bucket.asOf);
    return {
      key: bucket.key,
      label: bucket.label,
      asOf: bucket.asOf,
      rank: verifiedRank(row?.rank, row?.score),
    };
  });
}

export function trajectorySeriesAvailable(points: readonly TrajectoryPoint[]) {
  return points.some((point) => point.rank != null);
}

export type RecentAchievement = {
  id: string;
  title: string;
  subtitle: string;
  occurredOn: string;
  provisional: boolean;
  kind: 'podium' | 'streak' | 'gain';
};

export function recentFromHistory(
  closed: readonly { kind: CirclePeriod; start: string; position: number; score: number; closedAt: string }[],
  live?: { kind: CirclePeriod; start: string; position: number; score: number } | null,
): RecentAchievement[] {
  const items: RecentAchievement[] = [];
  for (const row of closed) {
    if (!(row.score > 0) || row.position < 1 || row.position > 3) {
      continue;
    }
    const periodWord = row.kind === 'semana' ? 'Semanal' : row.kind === 'mes' ? 'Mensal' : 'Anual';
    items.push({
      id: `${row.kind}|${row.start}|${row.position}`,
      title: `${row.position}º LUGAR ${row.kind === 'semana' ? 'GERAL' : periodWord.toUpperCase()}`,
      subtitle: `Ranking ${periodWord}`,
      occurredOn: row.closedAt.slice(0, 10) || row.start,
      provisional: false,
      kind: 'podium',
    });
  }
  if (live && live.score > 0 && live.position >= 1 && live.position <= 3) {
    items.unshift({
      id: `live|${live.kind}|${live.start}`,
      title: `${live.position}º LUGAR (EM ANDAMENTO)`,
      subtitle: 'Período provisório',
      occurredOn: live.start,
      provisional: true,
      kind: 'podium',
    });
  }
  return items.sort((left, right) => (left.occurredOn < right.occurredOn ? 1 : left.occurredOn > right.occurredOn ? -1 : 0));
}

export function previousPeriodStart(kind: CirclePeriod, start: string) {
  return shiftPeriod(kind, start, -1);
}

export function onPodium(position: number, score: number) {
  return score > 0 && position >= 1 && position <= 3;
}

/** Estados da sequência de constância competitiva (não é constância de hábitos). */
export type ConstancyUnitState = 'podium' | 'miss' | 'future' | 'prejoin' | 'provisional' | 'unknown';

export type ConstancyUnit = {
  key: string;
  label: string;
  asOf: string;
  state: ConstancyUnitState;
  rank: number | null;
  score: number | null;
};

export type ConstancyRate = {
  percent: number | null;
  onPodium: number;
  eligible: number;
};

/** Rótulo curto do eixo de constância: S1–S4 no mês; SEG–DOM / JAN–DEZ intactos. */
export function constancyAxisLabel(kind: CirclePeriod, point: Pick<TrajectoryPoint, 'label' | 'asOf'>) {
  if (kind === 'mes') {
    const full = trajectoryAxisLabel(kind, point);
    const match = /^SEM\s*(\d+)$/i.exec(full.trim());
    if (match) {
      return `S${match[1]}`;
    }
  }
  return trajectoryAxisLabel(kind, point);
}

/**
 * Unidade em andamento do período: contém `today` no intervalo do bucket.
 * Semana/ano: asOf === today (corte acumulado). Mês: SEM N cobre faixa de dias.
 */
export function isConstancyBucketInProgress(
  kind: CirclePeriod,
  bucket: Pick<TrajectoryBucket, 'label' | 'asOf' | 'key'>,
  periodStartDay: string,
  today: string,
) {
  if (bucket.asOf > today) {
    return false;
  }
  if (kind === 'semana' || kind === 'ano') {
    return bucket.asOf === today;
  }
  const start = periodStart(kind, periodStartDay);
  if (today.slice(0, 7) !== start.slice(0, 7)) {
    return false;
  }
  const day = Number(today.slice(8, 10));
  const lastDay = Number(shiftDateKey(periodEnd('mes', start), -1).slice(8, 10));
  const ranges: { start: number; end: number }[] = [
    { start: 1, end: 7 },
    { start: 8, end: 14 },
    { start: 15, end: 21 },
    { start: 22, end: lastDay },
  ];
  const match = /w(\d+)$/.exec(bucket.key);
  const rangeStart = match ? Number(match[1]) : NaN;
  const range = ranges.find((item) => item.start === rangeStart);
  if (!range) {
    return bucket.asOf === today;
  }
  return day >= range.start && day <= Math.min(range.end, lastDay);
}

function joinDay(joinedAt: string | null | undefined) {
  if (!joinedAt) {
    return null;
  }
  return joinedAt.slice(0, 10);
}

/**
 * Sequência no pódio a partir da trajetória do período (SEG–DOM / S1–S4 / JAN–DEZ).
 * Nunca marca vermelho por falta de dado — só miss com participação real fora do pódio.
 * `joinedAt` deve ser o início efetivo da participação (ciclo + honors), não só o ciclo aberto.
 */
export function buildConstancyUnits(input: {
  kind: CirclePeriod;
  buckets: readonly TrajectoryBucket[];
  series: readonly TrajectorySeriesInput[];
  today: string;
  joinedAt?: string | null;
  periodStartDay: string;
}): ConstancyUnit[] {
  const joined = joinDay(input.joinedAt);
  const byKey = new Map(input.series.map((row) => [row.key, row]));
  const byAsOf = new Map(input.series.map((row) => [row.asOf, row]));

  return input.buckets.map((bucket) => {
    const label = constancyAxisLabel(input.kind, bucket);
    if (bucket.asOf > input.today) {
      return { key: bucket.key, label, asOf: bucket.asOf, state: 'future' as const, rank: null, score: null };
    }
    const provisional = isConstancyBucketInProgress(input.kind, bucket, input.periodStartDay, input.today);
    const row = byKey.get(bucket.key) ?? byAsOf.get(bucket.asOf);
    const rank = verifiedRank(row?.rank, row?.score);
    const score = row?.score == null ? null : Number(row.score);
    // Pré-entrada só quando não há rank/score real (honors/trajetória de ciclos anteriores contam).
    if (joined && bucket.asOf < joined && rank == null && (score == null || score <= 0)) {
      return { key: bucket.key, label, asOf: bucket.asOf, state: 'prejoin' as const, rank: null, score: null };
    }
    if (provisional) {
      return { key: bucket.key, label, asOf: bucket.asOf, state: 'provisional' as const, rank, score };
    }
    if (rank != null && score != null && score > 0 && rank >= 1 && rank <= 3) {
      return { key: bucket.key, label, asOf: bucket.asOf, state: 'podium' as const, rank, score };
    }
    if (score != null && score > 0 && rank != null && rank > 3) {
      return { key: bucket.key, label, asOf: bucket.asOf, state: 'miss' as const, rank, score };
    }
    return { key: bucket.key, label, asOf: bucket.asOf, state: 'unknown' as const, rank, score };
  });
}

/**
 * Taxa real: unidades no pódio ÷ unidades elegíveis fechadas (podium|miss).
 * Denominador 0 → null (UI: SEM HISTÓRICO). Não pune future/prejoin/unknown/provisional.
 */
export function constancyRateFromUnits(units: readonly ConstancyUnit[]): ConstancyRate {
  let on = 0;
  let eligible = 0;
  for (const unit of units) {
    if (unit.state === 'podium') {
      on += 1;
      eligible += 1;
    } else if (unit.state === 'miss') {
      eligible += 1;
    }
  }
  if (eligible <= 0) {
    return { percent: null, onPodium: on, eligible: 0 };
  }
  return { percent: Math.round((100 * on) / eligible), onPodium: on, eligible };
}

/** Concordância da taxa: "4 de 4 semanas no pódio". */
export function constancyRatePhrase(kind: CirclePeriod, rate: ConstancyRate) {
  if (rate.percent == null || rate.eligible <= 0) {
    return 'SEM HISTÓRICO';
  }
  if (kind === 'semana') {
    const unit = rate.eligible === 1 ? 'dia' : 'dias';
    return `${rate.onPodium} de ${rate.eligible} ${unit} no pódio`;
  }
  if (kind === 'mes') {
    const unit = rate.eligible === 1 ? 'semana' : 'semanas';
    return `${rate.onPodium} de ${rate.eligible} ${unit} no pódio`;
  }
  const unit = rate.eligible === 1 ? 'mês' : 'meses';
  return `${rate.onPodium} de ${rate.eligible} ${unit} no pódio`;
}

/**
 * Unidade gramatical da sequência do período selecionado (anel/eixo):
 * semana → dias na frase de taxa; mês → semanas (S1–S4); ano → meses.
 * Para cartões de carreira (honors), use `careerStreakUnitWord`.
 */
export function constancyUnitWord(kind: CirclePeriod, count: number, form: 'short' | 'long' = 'long') {
  if (kind === 'semana') {
    if (form === 'short') {
      return count === 1 ? 'semana' : 'semanas';
    }
    return count === 1 ? '1 semana' : `${count} semanas`;
  }
  if (kind === 'mes') {
    if (form === 'short') {
      return count === 1 ? 'semana' : 'semanas';
    }
    return count === 1 ? '1 semana' : `${count} semanas`;
  }
  if (form === 'short') {
    return count === 1 ? 'mês' : 'meses';
  }
  return count === 1 ? '1 mês' : `${count} meses`;
}

/**
 * Unidade dos cartões Sequência/Tempo no pódio conforme o grain dos honors.
 * `constancyHistoryKind(ano)` → mes → meses; semana → semanas.
 */
export function careerStreakUnitWord(honorKind: CirclePeriod, count: number) {
  if (honorKind === 'mes') {
    return count === 1 ? '1 mês' : `${count} meses`;
  }
  if (honorKind === 'ano') {
    return count === 1 ? '1 ano' : `${count} anos`;
  }
  return count === 1 ? '1 semana' : `${count} semanas`;
}

/**
 * Fonte dos cards de sequência/tempo no pódio (histórico fechado).
 * Semana/mês: honors semanais; ano: honors mensais.
 */
export function constancyHistoryKind(kind: CirclePeriod): CirclePeriod {
  if (kind === 'ano') {
    return 'mes';
  }
  return 'semana';
}

/** Data ISO YYYY-MM-DD → DD/MM/YYYY (exibição BR). */
export function formatCircleDateBr(isoDay: string | null | undefined) {
  if (!isoDay) {
    return null;
  }
  const day = isoDay.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) {
    return day;
  }
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/** Rótulo dos cards VS período anterior (conceito: ↑ +2 POSIÇÕES / = MANTEVE / ↓ −2 POSIÇÕES). */
export function comparativeDeltaLabel(delta: PositionDelta) {
  if (delta.kind === 'none') {
    return 'SEM HISTÓRICO';
  }
  if (delta.kind === 'same') {
    return '= MANTEVE';
  }
  if (delta.kind === 'up') {
    return delta.amount === 1 ? '↑ +1 POSIÇÃO' : `↑ +${delta.amount} POSIÇÕES`;
  }
  const lost = Math.abs(delta.amount ?? 0);
  return lost === 1 ? '↓ −1 POSIÇÃO' : `↓ −${lost} POSIÇÕES`;
}

/** Subtítulo dos cards comparativos (conceito: Mesma posição). */
export function comparativeDeltaHint(delta: PositionDelta) {
  if (delta.kind === 'same') {
    return 'Mesma posição';
  }
  if (delta.kind === 'up') {
    return 'Melhor que o anterior';
  }
  if (delta.kind === 'down') {
    return 'Abaixo do anterior';
  }
  return 'Sem comparativo';
}

/** Legenda da sequência S1–S4 / SEG–DOM / JAN–DEZ. */
export function constancySequenceCaption(kind: CirclePeriod) {
  if (kind === 'semana') {
    return 'Dias da semana selecionada (SEG–DOM)';
  }
  if (kind === 'mes') {
    return 'Semanas do mês selecionado (S1–S4)';
  }
  return 'Meses do ano selecionado (JAN–DEZ)';
}

/** Copy secundária do strip de evolução (conceito). */
export function evolutionStoryHint(delta: PositionDelta) {
  if (delta.kind === 'none') {
    return 'Ainda sem comparação neste período.';
  }
  if (delta.kind === 'same') {
    return 'Você manteve a posição no ranking.';
  }
  if (delta.kind === 'up') {
    const n = delta.amount ?? 0;
    return n === 1 ? 'Você subiu 1 posição no ranking.' : `Você subiu ${n} posições no ranking.`;
  }
  const n = Math.abs(delta.amount ?? 0);
  return n === 1 ? 'Você desceu 1 posição no ranking.' : `Você desceu ${n} posições no ranking.`;
}

/**
 * Menor period_start entre honors (carreira). null se vazio.
 * Distinto de joinedAt do ciclo aberto — honors podem preceder o ciclo atual.
 */
export function earliestHonorStart(rows: readonly { start: string }[]) {
  let earliest: string | null = null;
  for (const row of rows) {
    if (!row.start) {
      continue;
    }
    const day = row.start.slice(0, 10);
    if (earliest == null || day < earliest) {
      earliest = day;
    }
  }
  return earliest;
}

/**
 * Início efetivo da participação competitiva: o mais antigo entre o ciclo aberto
 * e o primeiro honor. Evita tratar conquistas de ciclos anteriores como “pré-entrada”.
 */
export function effectiveParticipationStart(
  joinedAt: string | null | undefined,
  earliestHonor: string | null | undefined,
) {
  const join = joinedAt ? joinedAt.slice(0, 10) : null;
  const honor = earliestHonor ? earliestHonor.slice(0, 10) : null;
  if (join && honor) {
    return join < honor ? join : honor;
  }
  return join ?? honor;
}

/** Interpretação honestas: ciclo atual vs carreira com honors anteriores. */
export function circleTenureCopy(joinedAt: string | null | undefined, earliestHonor: string | null) {
  const joinDay = joinedAt ? joinedAt.slice(0, 10) : null;
  const joinBr = formatCircleDateBr(joinDay);
  const honorBr = formatCircleDateBr(earliestHonor);
  if (!joinDay && !earliestHonor) {
    return { primary: null as string | null, detail: null as string | null };
  }
  if (earliestHonor && joinDay && earliestHonor < joinDay) {
    return {
      primary: `Participação desde ${honorBr}`,
      detail: `Ciclo atual desde ${joinBr} · conquistas anteriores ao retorno continuam válidas`,
    };
  }
  if (joinDay) {
    return {
      primary: `Participação desde ${joinBr}`,
      detail: 'Sequência e tempo no pódio acumulam toda a participação',
    };
  }
  return {
    primary: honorBr ? `Participação desde ${honorBr}` : null,
    detail: 'Sequência e tempo no pódio acumulam toda a participação',
  };
}

/** Tom do anel de constância: vermelho / verde / ouro / neutro. */
export function constancyRingTone(percent: number | null): 'neutral' | 'red' | 'green' | 'gold' {
  if (percent == null || !Number.isFinite(percent)) {
    return 'neutral';
  }
  if (percent >= 100) {
    return 'gold';
  }
  if (percent >= 70) {
    return 'green';
  }
  if (percent >= 0) {
    return 'red';
  }
  return 'neutral';
}

/** Resumo ao tocar um círculo da sequência. */
export function constancyUnitSummary(unit: ConstancyUnit) {
  if (unit.state === 'podium' && unit.rank != null) {
    return `${unit.label}: ${Math.trunc(unit.rank)}º no pódio`;
  }
  if (unit.state === 'miss' && unit.rank != null) {
    return `${unit.label}: ${Math.trunc(unit.rank)}º — fora do pódio`;
  }
  if (unit.state === 'provisional') {
    if (unit.rank != null) {
      return `${unit.label}: ${Math.trunc(unit.rank)}º (em andamento)`;
    }
    return `${unit.label}: período em andamento`;
  }
  if (unit.state === 'future') {
    return `${unit.label}: ainda não chegou`;
  }
  if (unit.state === 'prejoin') {
    return `${unit.label}: antes da sua entrada`;
  }
  return `${unit.label}: sem histórico confiável`;
}
