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
 * Para ranks profundos (50º, 100º) o máximo cresce dinamicamente.
 */
export function rankAxisMarks(deepest: number) {
  const floor = Math.max(1, Math.ceil(deepest));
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
 * Rótulo do eixo X: semana SEG–DOM; mês dia civil (cronológico);
 * ano JAN–DEZ abreviado. Sem inventar posição 0.
 */
export function trajectoryAxisLabel(kind: CirclePeriod, point: Pick<TrajectoryPoint, 'label' | 'asOf'>) {
  if (kind === 'mes') {
    const day = Number(point.asOf.slice(8, 10));
    if (Number.isFinite(day) && day >= 1) {
      return String(day);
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
  return {
    place: `${Math.trunc(point.rank)}º`,
    when,
    delta: rankDelta(previousValidRank(points, index), point.rank),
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
    const buckets: TrajectoryBucket[] = [];
    for (let offset = 0; offset < 7; offset += 1) {
      const day = shiftDateKey(start, offset);
      if (day > today) {
        break;
      }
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
    for (const range of ranges) {
      if (range.start > lastDay) {
        continue;
      }
      const endDay = Math.min(range.end, lastDay);
      const asOf = `${year}-${String(month).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`;
      if (asOf < start || shiftDateKey(start, 0) > today) {
        continue;
      }
      if (asOf > today) {
        // Bucket started but not finished: use today if inside range.
        const todayDay = Number(today.slice(8, 10));
        if (today.slice(0, 7) === start.slice(0, 7) && todayDay >= range.start && todayDay <= endDay) {
          buckets.push({
            key: `${start.slice(0, 7)}-w${range.start}`,
            label: String(todayDay),
            asOf: today,
          });
        }
        break;
      }
      buckets.push({
        key: `${start.slice(0, 7)}-w${range.start}`,
        label: String(endDay),
        asOf,
      });
    }
    return buckets;
  }

  // ANO: JAN–DEZ, rank anual acumulado até o fim do mês (sem meses futuros).
  const year = Number(start.slice(0, 4));
  const buckets: TrajectoryBucket[] = [];
  for (let month = 1; month <= 12; month += 1) {
    const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
    if (monthStart > today) {
      break;
    }
    const monthFinish = shiftDateKey(periodEnd('mes', monthStart), -1);
    const asOf = monthFinish > today ? today : monthFinish;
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
