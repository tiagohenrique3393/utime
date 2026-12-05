import type { CirclePeriod } from '@/lib/circle';
import type { CircleTrajectoryRow } from '@/lib/circle-api';
import type { TrajectoryBucket } from '@/lib/circle-trajectory';
import { periodEnd, shiftPeriod } from '@/lib/circle';
import { shiftDateKey } from '@/lib/progress-view';

export type EvolutionPoint = {
  key: string;
  label: string;
  asOf: string;
  rangeLabel: string;
  /** Total acumulado até o bucket (eixo Y do gráfico). */
  score: number | null;
  /**
   * Pontos conquistados neste intervalo (= score − score do bucket anterior).
   * No 1º bucket válido, gain = score (partida do zero no período).
   */
  gain: number | null;
  /**
   * Etiqueta interna do gráfico: gain atual − gain do intervalo anterior.
   * null no 1º bucket (sem comparação) ou quando falta vizinho válido.
   * NÃO confundir com o card superior (período × período).
   */
  delta: number | null;
};

export type EvolutionComparison = {
  current: number;
  previous: number | null;
  delta: number;
  percent: number | null;
  trend: 'up' | 'down' | 'same' | 'none';
};

export type EvolutionComparisonWindow = {
  currentStart: string;
  currentEndExclusive: string;
  previousStart: string;
  previousEndExclusive: string | null;
  hasEquivalentHistory: boolean;
  inProgress: boolean;
};

function monthRangeLabel(kind: CirclePeriod, bucket: TrajectoryBucket) {
  if (kind !== 'mes') {
    return bucket.label;
  }
  const match = /w(\d+)$/i.exec(bucket.key);
  const startDay = match ? Number(match[1]) : NaN;
  const endDay = Number(bucket.asOf.slice(8, 10));
  if (!Number.isFinite(startDay) || !Number.isFinite(endDay)) {
    return bucket.label;
  }
  return `${startDay}–${endDay}`;
}

function rowScore(row: CircleTrajectoryRow | undefined) {
  if (!row) {
    return null;
  }
  const score = Number(row.score);
  return Number.isFinite(score) ? Math.round(score * 10) / 10 : null;
}

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

/** Preenche gain (conquistados) e delta (variação entre conquistas consecutivas). */
function applySubdivisionMetrics(points: EvolutionPoint[], priorSubdivisionGain?: number | null) {
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    if (!point) {
      continue;
    }
    if (point.score == null) {
      point.gain = null;
      point.delta = null;
      continue;
    }
    if (index === 0) {
      point.gain = point.score;
      // 1ª subdivisão: compara com ganho anterior externo (ex.: última semana do mês passado).
      // Âncora visual 0 do gráfico NÃO entra aqui.
      if (priorSubdivisionGain != null && Number.isFinite(priorSubdivisionGain)) {
        point.delta = round1(point.gain - priorSubdivisionGain);
      } else {
        point.delta = null;
      }
      continue;
    }
    const previous = points[index - 1];
    if (!previous || previous.score == null) {
      point.gain = point.score;
      point.delta = null;
      continue;
    }
    point.gain = round1(point.score - previous.score);
    if (previous.gain == null) {
      point.delta = null;
    } else {
      // Etiqueta = conquistados(atual) − conquistados(anterior) — NÃO acumulado−acumulado.
      point.delta = round1(point.gain - previous.gain);
    }
  }
}

export function buildEvolutionPoints(input: {
  kind: CirclePeriod;
  buckets: readonly TrajectoryBucket[];
  series: readonly CircleTrajectoryRow[];
  today: string;
  officialScore: number;
  /**
   * Só para MÊS (1ª semana): pontos conquistados na última semana do mês anterior.
   * Não altera scores/acumulados; só a etiqueta interna. Semana/ano ignoram.
   */
  priorSubdivisionGain?: number | null;
}) {
  const byKey = new Map(input.series.map((row) => [row.key, row]));
  const byAsOf = new Map(input.series.map((row) => [row.asOf, row]));
  const priorGain = input.kind === 'mes' ? input.priorSubdivisionGain : undefined;

  const aligned: EvolutionPoint[] = input.buckets.map((bucket) => {
    if (bucket.asOf > input.today) {
      return {
        key: bucket.key,
        label: bucket.label,
        asOf: bucket.asOf,
        rangeLabel: monthRangeLabel(input.kind, bucket),
        score: null,
        gain: null,
        delta: null,
      } satisfies EvolutionPoint;
    }
    const row = byKey.get(bucket.key) ?? byAsOf.get(bucket.asOf);
    return {
      key: bucket.key,
      label: bucket.label,
      asOf: bucket.asOf,
      rangeLabel: monthRangeLabel(input.kind, bucket),
      score: rowScore(row) ?? 0,
      gain: null,
      delta: null,
    } satisfies EvolutionPoint;
  });

  applySubdivisionMetrics(aligned, priorGain);

  // Último ponto acumulado = mesma fonte oficial do board (sem score local paralelo).
  for (let index = aligned.length - 1; index >= 0; index -= 1) {
    const point = aligned[index];
    if (!point || point.score == null) {
      continue;
    }
    point.score = round1(input.officialScore);
    applySubdivisionMetrics(aligned, priorGain);
    break;
  }

  return aligned;
}

/** Score do último ponto acumulado válido — deve espelhar o card superior. */
export function lastAccumulatedEvolutionScore(points: readonly EvolutionPoint[]) {
  for (let index = points.length - 1; index >= 0; index -= 1) {
    const score = points[index]?.score;
    if (score != null && Number.isFinite(score)) {
      return Math.round(score * 10) / 10;
    }
  }
  return null;
}

/** Último ganho de subdivisão válido (ex.: S4 do mês anterior para etiqueta da S1). */
export function lastEvolutionSubdivisionGain(points: readonly EvolutionPoint[]) {
  for (let index = points.length - 1; index >= 0; index -= 1) {
    const gain = points[index]?.gain;
    if (gain != null && Number.isFinite(gain)) {
      return Math.round(gain * 10) / 10;
    }
  }
  return null;
}

/**
 * Layout do eixo mensal: origem visual 0 à esquerda ≠ Semana 1.
 * Retorna X da âncora e das semanas 1..N (não persiste ponto zero).
 */
export function monthEvolutionAxisX(input: {
  weekCount: number;
  chartWidth: number;
  padLeft: number;
  padRight: number;
}) {
  const { weekCount, chartWidth, padLeft, padRight } = input;
  const span = Math.max(0, chartWidth - padLeft - padRight);
  const stepX = weekCount <= 0 ? 0 : span / weekCount;
  return {
    originX: padLeft,
    stepX,
    weekX(index: number) {
      return padLeft + stepX * (index + 1);
    },
  };
}

function daySpan(start: string, endExclusive: string) {
  const [startYear, startMonth, startDay] = start.split('-').map(Number);
  const [endYear, endMonth, endDay] = endExclusive.split('-').map(Number);
  const from = Date.UTC(startYear, startMonth - 1, startDay);
  const to = Date.UTC(endYear, endMonth - 1, endDay);
  return Math.max(0, Math.round((to - from) / 86_400_000));
}

function isValidMonthDay(year: number, month: number, day: number) {
  const probe = new Date(Date.UTC(year, month - 1, day));
  return probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
}

export function buildEquivalentComparisonWindow(kind: CirclePeriod, start: string, today: string): EvolutionComparisonWindow {
  const endExclusive = periodEnd(kind, start);
  const todayExclusive = shiftDateKey(today, 1);
  const currentEndExclusive = today < start ? start : todayExclusive < endExclusive ? todayExclusive : endExclusive;
  const previousStart = shiftPeriod(kind, start, -1);
  const previousPeriodEnd = periodEnd(kind, previousStart);
  const inProgress = currentEndExclusive < endExclusive;
  if (!inProgress) {
    return {
      currentStart: start,
      currentEndExclusive,
      previousStart,
      previousEndExclusive: previousPeriodEnd,
      hasEquivalentHistory: true,
      inProgress: false,
    };
  }

  if (kind === 'semana') {
    const elapsedDays = daySpan(start, currentEndExclusive);
    const previousDays = daySpan(previousStart, previousPeriodEnd);
    if (previousDays < elapsedDays) {
      return {
        currentStart: start,
        currentEndExclusive,
        previousStart,
        previousEndExclusive: null,
        hasEquivalentHistory: false,
        inProgress: true,
      };
    }
    return {
      currentStart: start,
      currentEndExclusive,
      previousStart,
      previousEndExclusive: shiftDateKey(previousStart, elapsedDays),
      hasEquivalentHistory: true,
      inProgress: true,
    };
  }

  const previousYear = Number(previousStart.slice(0, 4));
  const previousMonth = Number(previousStart.slice(5, 7));
  const currentEndMonth = Number(currentEndExclusive.slice(5, 7));
  const currentEndDay = Number(currentEndExclusive.slice(8, 10));
  const includedDate = shiftDateKey(currentEndExclusive, -1);
  const includedMonth = Number(includedDate.slice(5, 7));
  const includedDay = Number(includedDate.slice(8, 10));
  const equivalentIncludedMonth = kind === 'mes' ? previousMonth : includedMonth;
  const equivalentEndMonth = kind === 'mes' ? previousMonth : currentEndMonth;

  if (!isValidMonthDay(previousYear, equivalentIncludedMonth, includedDay) || !isValidMonthDay(previousYear, equivalentEndMonth, currentEndDay)) {
    return {
      currentStart: start,
      currentEndExclusive,
      previousStart,
      previousEndExclusive: null,
      hasEquivalentHistory: false,
      inProgress: true,
    };
  }

  const previousEndExclusive =
    kind === 'mes'
      ? `${previousStart.slice(0, 8)}${String(currentEndDay).padStart(2, '0')}`
      : `${String(previousYear)}-${String(currentEndMonth).padStart(2, '0')}-${String(currentEndDay).padStart(2, '0')}`;

  return {
    currentStart: start,
    currentEndExclusive,
    previousStart,
    previousEndExclusive,
    hasEquivalentHistory: true,
    inProgress: true,
  };
}

export function compareEvolutionPeriods(current: number, previous: number | null | undefined): EvolutionComparison {
  const safeCurrent = Number.isFinite(current) ? Math.round(current * 10) / 10 : 0;
  const safePrevious = previous != null && Number.isFinite(previous) ? Math.round(previous * 10) / 10 : null;
  const delta = Math.round((safeCurrent - (safePrevious ?? 0)) * 10) / 10;
  let trend: EvolutionComparison['trend'] = 'none';
  if (safePrevious != null) {
    trend = delta > 0 ? 'up' : delta < 0 ? 'down' : 'same';
  }
  const percent =
    safePrevious != null && safePrevious > 0
      ? Math.round(((safeCurrent - safePrevious) / safePrevious) * 1000) / 10
      : null;
  return { current: safeCurrent, previous: safePrevious, delta, percent, trend };
}

export function evolutionComparisonState(comparison: EvolutionComparison) {
  if (comparison.previous == null) {
    return 'missing';
  }
  if (comparison.previous <= 0) {
    return 'zero-base';
  }
  return 'valid';
}

export function evolutionPointHeadline(kind: CirclePeriod, point: EvolutionPoint) {
  if (kind === 'semana') {
    const [year, month, day] = point.asOf.split('-').map(Number);
    return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
  }
  if (kind === 'mes') {
    const week = point.label.replace(/\D+/g, '') || point.rangeLabel;
    return `Semana ${week}`;
  }
  return point.label;
}

/** Rótulo do eixo X: Semana 1–4 no mês; SEG–DOM / JAN–DEZ intactos. */
export function evolutionAxisLabel(kind: CirclePeriod, point: EvolutionPoint, index: number) {
  if (kind === 'mes') {
    const week = point.label.replace(/\D+/g, '') || String(index + 1);
    return `Semana ${week}`;
  }
  return point.label;
}

export function evolutionChartSubtitle(kind: CirclePeriod) {
  if (kind === 'mes') {
    return 'Total acumulado ao longo do mês';
  }
  return 'Total acumulado no período';
}

export function evolutionChartFooter(kind: CirclePeriod) {
  if (kind === 'semana') {
    return 'Pontos por dia · Acumulado da semana';
  }
  if (kind === 'mes') {
    return 'Pontos por semana · Acumulado do mês';
  }
  return 'Pontos por mês · Acumulado do ano';
}

/** Comparativo interno do gráfico (subdivisão), distinto do card período×período. */
export function evolutionSubdivisionVersusLabel(kind: CirclePeriod) {
  if (kind === 'semana') {
    return 'vs. dia anterior';
  }
  if (kind === 'mes') {
    return 'vs. semana anterior';
  }
  return 'vs. mês anterior';
}

export function evolutionInitialBucketLabel(kind: CirclePeriod) {
  if (kind === 'semana') {
    return 'Dia inicial';
  }
  if (kind === 'mes') {
    return 'Semana inicial';
  }
  return 'Mês inicial';
}

/**
 * Escala Y com 4 ticks uniformes e passo “bonito” (0 / 150 / 300 / 450, 0 / 6 mil…).
 * Garante que maxValue caiba no topo.
 */
export function evolutionYAxisTicks(maxValue: number) {
  const target = Math.max(10, maxValue);
  const rough = target / 3;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
  const niches = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const candidates = [...niches.map((n) => n * magnitude), ...niches.map((n) => n * magnitude * 10), ...niches.map((n) => n * (magnitude / 10 || 1))].filter(
    (step) => Number.isFinite(step) && step > 0,
  );
  candidates.sort((a, b) => a - b);
  const step = candidates.find((candidate) => candidate * 3 >= target) ?? Math.ceil(target / 3);
  const top = step * 3;
  return [0, round1(step), round1(step * 2), round1(top)];
}

export function formatEvolutionDelta(value: number) {
  const rounded = Math.round(value * 10) / 10;
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  const absolute = Math.abs(rounded);
  if (Number.isInteger(absolute)) {
    return `${sign}${new Intl.NumberFormat('pt-BR').format(absolute)}`;
  }
  return `${sign}${new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(absolute)}`;
}

export function formatEvolutionScore(value: number | null | undefined) {
  const score = value != null && Number.isFinite(value) ? Math.round(value * 10) / 10 : 0;
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: Number.isInteger(score) ? 0 : 1,
    maximumFractionDigits: 1,
  }).format(score);
}

/** Eixo Y do gráfico anual: abrevia milhares (ex.: 6 mil). */
export function formatEvolutionAxisTick(value: number, kind: CirclePeriod) {
  const score = Number.isFinite(value) ? Math.round(value * 10) / 10 : 0;
  if (kind === 'ano' && Math.abs(score) >= 1000) {
    const thousands = score / 1000;
    const rounded = Math.round(thousands * 10) / 10;
    const label = Number.isInteger(rounded)
      ? new Intl.NumberFormat('pt-BR').format(rounded)
      : new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(rounded);
    return `${label} mil`;
  }
  return formatEvolutionScore(score);
}

export function evolutionPeriodHeadline(kind: CirclePeriod) {
  if (kind === 'semana') {
    return 'EVOLUÇÃO NA SEMANA';
  }
  if (kind === 'mes') {
    return 'EVOLUÇÃO NO MÊS';
  }
  return 'EVOLUÇÃO NO ANO';
}

export function evolutionVersusLabel(kind: CirclePeriod) {
  if (kind === 'semana') {
    return 'versus semana anterior';
  }
  if (kind === 'mes') {
    return 'versus mês anterior';
  }
  return 'versus ano anterior';
}

export function evolutionPeriodNoun(kind: CirclePeriod) {
  if (kind === 'semana') {
    return 'semana';
  }
  if (kind === 'mes') {
    return 'mês';
  }
  return 'ano';
}

export function formatEvolutionPercent(value: number) {
  const rounded = Math.round(value * 10) / 10;
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  const absolute = Math.abs(rounded);
  return `${sign}${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(absolute)}%`;
}

export function evolutionStoryCopy(kind: CirclePeriod, comparison: EvolutionComparison) {
  const state = evolutionComparisonState(comparison);
  const noun = evolutionPeriodNoun(kind);
  if (state === 'missing') {
    return 'O comparativo só aparece quando existe um período equivalente confiável.';
  }
  if (state === 'zero-base') {
    return `O ${noun} equivalente anterior não teve pontos; a variação percentual fica indisponível.`;
  }
  if (comparison.trend === 'same') {
    return `Você manteve a mesma pontuação versus ${noun} anterior.`;
  }
  const amount = formatEvolutionDelta(Math.abs(comparison.delta)).replace(/^[-+−]/, '');
  if (comparison.trend === 'up') {
    return `Você somou ${amount} pontos a mais do que n${kind === 'ano' ? 'o' : 'a'} ${noun} anterior.`;
  }
  return `Você somou ${amount} pontos a menos do que n${kind === 'ano' ? 'o' : 'a'} ${noun} anterior.`;
}

export function evolutionGrowthCapsuleLabel(comparison: EvolutionComparison) {
  const state = evolutionComparisonState(comparison);
  if (state !== 'valid' || comparison.percent == null) {
    return null;
  }
  if (comparison.trend === 'same') {
    return 'ESTÁVEL · 0,0%';
  }
  if (comparison.trend === 'up') {
    return `ALTA DE ${formatEvolutionPercent(comparison.percent)}`;
  }
  return `QUEDA DE ${formatEvolutionPercent(comparison.percent)}`;
}
