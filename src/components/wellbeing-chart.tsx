import { createElement, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts, ui } from '@/constants/theme';
import { progressBandColor } from '@/lib/progress-color';
import {
  cumulativeBucketX,
  formatHabitEndPercent,
  habitEndLabelTone,
  visualOriginX,
  type HabitEndLabelTone,
} from '@/lib/wellbeing-chart-visual';

export { cumulativeBucketX, formatHabitEndPercent, habitEndLabelTone, visualOriginX };
export type { HabitEndLabelTone };

const colors = {
  habits: '#39FF73',
  sleep: '#6EB6F2',
  mood: '#E6C14A',
  endNeutral: '#C9C4BC',
};

const yMarks = [100, 80, 60, 40, 20, 0] as const;
/** Meta oficial de desempenho (mesma regra da Constância / anéis). */
const goalPercent = 70;

type ChartPoint = { x: number; y: number; value: number; index: number };

function node(type: string, props: Record<string, unknown> | null, ...children: ReactNode[]) {
  return createElement(type, props, ...children);
}

/**
 * Buckets alinhados ao eixo clássico (DIA / fallback): primeiro em padX, último em width-padX.
 */
function linePoints(values: readonly (number | null)[], width: number, height: number, padX: number, padY: number) {
  const count = values.length;
  if (count === 0) {
    return [] as (ChartPoint | null)[];
  }
  return values.map((value, index) => {
    const x = count === 1 ? padX + (width - padX * 2) / 2 : padX + (index * (width - padX * 2)) / (count - 1);
    if (value == null || !Number.isFinite(value)) {
      return null;
    }
    const y = height - padY - (Math.max(0, Math.min(100, value)) / 100) * (height - padY * 2);
    return { x, y, value, index };
  });
}

function linePointsFromOrigin(
  values: readonly (number | null)[],
  width: number,
  height: number,
  padX: number,
  padY: number,
) {
  const count = values.length;
  if (count === 0) {
    return [] as (ChartPoint | null)[];
  }
  return values.map((value, index) => {
    const x = cumulativeBucketX(index, count, width, padX);
    if (value == null || !Number.isFinite(value)) {
      return null;
    }
    const y = height - padY - (Math.max(0, Math.min(100, value)) / 100) * (height - padY * 2);
    return { x, y, value, index };
  });
}

function fractionPoints(
  entries: readonly { fraction: number; value: number | null }[],
  width: number,
  height: number,
  padX: number,
  padY: number,
) {
  return entries.map((entry, index) => {
    if (entry.value == null || !Number.isFinite(entry.value)) {
      return null;
    }
    const fraction = Math.max(0, Math.min(1, entry.fraction));
    const x = padX + fraction * (width - padX * 2);
    const y = height - padY - (Math.max(0, Math.min(100, entry.value)) / 100) * (height - padY * 2);
    return { x, y, value: entry.value, index };
  });
}

function solidRuns(points: ({ x: number; y: number } | null)[]) {
  const runs: { x: number; y: number }[][] = [];
  let current: { x: number; y: number }[] = [];
  for (const point of points) {
    if (!point) {
      if (current.length) {
        runs.push(current);
        current = [];
      }
      continue;
    }
    current.push(point);
  }
  if (current.length) {
    runs.push(current);
  }
  return runs;
}

/** Degrau: mantém o valor até o próximo instante, depois sobe/desce. */
function stepPaths(points: ({ x: number; y: number } | null)[]) {
  return solidRuns(points).map((run) => {
    if (run.length === 1) {
      return `M ${run[0].x} ${run[0].y}`;
    }
    const parts = [`M ${run[0].x} ${run[0].y}`];
    for (let i = 1; i < run.length; i += 1) {
      parts.push(`L ${run[i].x} ${run[i - 1].y}`);
      parts.push(`L ${run[i].x} ${run[i].y}`);
    }
    return parts.join(' ');
  });
}

function stepAreaPath(points: ({ x: number; y: number } | null)[], height: number, padY: number) {
  const run = solidRuns(points)[0];
  if (!run || run.length === 0) {
    return null;
  }
  const base = height - padY;
  const parts = [`M ${run[0].x} ${base}`, `L ${run[0].x} ${run[0].y}`];
  for (let i = 1; i < run.length; i += 1) {
    parts.push(`L ${run[i].x} ${run[i - 1].y}`);
    parts.push(`L ${run[i].x} ${run[i].y}`);
  }
  parts.push(`L ${run[run.length - 1].x} ${base} Z`);
  return parts.join(' ');
}

/**
 * Cúbica monotônica (Fritsch–Carlson): mesma qualidade da SEMANA,
 * sem ultrapassar os valores reais nem gerar picos/quedas artificiais.
 */
function monotoneCubicPath(run: { x: number; y: number }[]) {
  const n = run.length;
  if (n === 1) {
    return `M ${run[0].x} ${run[0].y}`;
  }
  if (n === 2) {
    const midX = (run[0].x + run[1].x) / 2;
    return `M ${run[0].x} ${run[0].y} C ${midX} ${run[0].y}, ${midX} ${run[1].y}, ${run[1].x} ${run[1].y}`;
  }

  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    const deltaX = run[i + 1].x - run[i].x;
    dx.push(deltaX);
    slope.push(Math.abs(deltaX) < 1e-9 ? 0 : (run[i + 1].y - run[i].y) / deltaX);
  }

  const tangent = new Array<number>(n).fill(0);
  tangent[0] = slope[0];
  tangent[n - 1] = slope[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    if (slope[i - 1] * slope[i] <= 0) {
      tangent[i] = 0;
    } else {
      tangent[i] = (slope[i - 1] + slope[i]) / 2;
    }
  }

  for (let i = 0; i < n - 1; i += 1) {
    if (Math.abs(slope[i]) < 1e-12) {
      tangent[i] = 0;
      tangent[i + 1] = 0;
      continue;
    }
    const a = tangent[i] / slope[i];
    const b = tangent[i + 1] / slope[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      tangent[i] = t * a * slope[i];
      tangent[i + 1] = t * b * slope[i];
    }
  }

  let d = `M ${run[0].x} ${run[0].y}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = run[i];
    const p1 = run[i + 1];
    if (Math.abs(dx[i]) < 0.75) {
      d += ` L ${p1.x} ${p1.y}`;
      continue;
    }
    const cp1x = p0.x + dx[i] / 3;
    const cp1y = p0.y + (tangent[i] * dx[i]) / 3;
    const cp2x = p1.x - dx[i] / 3;
    const cp2y = p1.y - (tangent[i + 1] * dx[i]) / 3;
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

function smoothPaths(points: ({ x: number; y: number } | null)[]) {
  return solidRuns(points).map((run) => monotoneCubicPath(run));
}

function smoothAreaPath(points: ({ x: number; y: number } | null)[], height: number, padY: number) {
  const run = solidRuns(points)[0];
  if (!run || run.length === 0) {
    return null;
  }
  const base = height - padY;
  if (run.length === 1) {
    return `M ${run[0].x} ${base} L ${run[0].x} ${run[0].y} L ${run[0].x} ${base} Z`;
  }
  const full = monotoneCubicPath(run);
  const afterMove = full.replace(/^M\s+[-\d.]+ [-\d.]+/, '').trim();
  return `M ${run[0].x} ${base} L ${run[0].x} ${run[0].y} ${afterMove} L ${run[run.length - 1].x} ${base} Z`;
}

/** Remove platôs e funde pontos quase colados — só para o traçado SVG. */
function curveControlPoints(pts: ChartPoint[]): ChartPoint[] {
  if (pts.length <= 2) {
    return pts;
  }
  const out: ChartPoint[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i += 1) {
    const prev = out[out.length - 1]!;
    const cur = pts[i]!;
    if (Math.abs(cur.x - prev.x) < 1.25) {
      out[out.length - 1] = cur;
      continue;
    }
    if (Math.abs(cur.value - prev.value) < 0.001) {
      continue;
    }
    out.push(cur);
  }
  const last = pts[pts.length - 1]!;
  const prev = out[out.length - 1]!;
  if (Math.abs(last.x - prev.x) < 1.25) {
    out[out.length - 1] = last;
  } else {
    out.push(last);
  }
  return out;
}

/**
 * Origem visual 0% imediatamente antes do 1º registro real.
 * Não atravessa buckets vazios (ANO sem crescimento antes do início).
 * Apenas apresentação: não é check-in, não entra em médias/scores.
 */
function withVisualOrigin(
  pts: (ChartPoint | null)[],
  padX: number,
  height: number,
  padY: number,
  bucketCount: number,
  width: number,
): ChartPoint[] {
  const solid = pts.filter((point): point is ChartPoint => point != null);
  if (solid.length === 0) {
    return [];
  }
  const first = solid[0];
  const baseY = height - padY;
  if (first.x <= padX + 2 && Math.abs(first.value) < 0.05) {
    return solid;
  }
  const originX = visualOriginX(first.x, bucketCount, width, padX);
  return [{ x: originX, y: baseY, value: 0, index: -1 }, ...solid];
}

function formatPct(value: number) {
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(value)}%`;
}

function endLabelColor(tone: HabitEndLabelTone) {
  if (tone === 'up') {
    return colors.habits;
  }
  if (tone === 'down') {
    return progressBandColor.red;
  }
  return colors.endNeutral;
}

function fractionLabel(fraction: number) {
  const total = Math.round(Math.max(0, Math.min(1, fraction)) * 24 * 60);
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  if (hour >= 23 && minute >= 59) {
    return '23:59';
  }
  if (minute === 0) {
    return `${String(hour).padStart(2, '0')}h`;
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function lastSolid(pts: (ChartPoint | null)[]) {
  for (let i = pts.length - 1; i >= 0; i -= 1) {
    if (pts[i]) {
      return pts[i];
    }
  }
  return null;
}

/**
 * Pontos relevantes: mudanças reais de valor + último registro.
 * Em hábitos DIA, evita bolinha a cada conclusão do mesmo %.
 */
function relevantDots(pts: (ChartPoint | null)[], onlyValueChanges: boolean) {
  const out: ChartPoint[] = [];
  let lastValue: number | null = null;
  pts.forEach((point) => {
    if (!point) {
      return;
    }
    if (onlyValueChanges) {
      if (lastValue != null && Math.abs(point.value - lastValue) < 0.001) {
        return;
      }
      lastValue = point.value;
    }
    out.push(point);
  });
  return out;
}

type SeriesMode = 'habits' | 'sleep' | 'mood' | 'all';

/** Gráfico integrado: hábitos verde contínua, sono/humor pontilhados. Escala 0–100%. */
export function WellbeingChart({
  labels,
  habits,
  sleep,
  mood,
  highlight = 'all',
  timed,
  lineStyle = 'curve',
  habitEndLabel,
}: {
  labels: readonly string[];
  habits: readonly (number | null)[];
  sleep: readonly (number | null)[];
  mood: readonly (number | null)[];
  highlight?: SeriesMode;
  timed?: {
    habits?: readonly { fraction: number; value: number | null }[];
    sleep?: readonly { fraction: number; value: number | null }[];
    mood?: readonly { fraction: number; value: number | null }[];
  };
  lineStyle?: 'step' | 'curve' | 'linear';
  /** Etiqueta permanente só em hábitos (SEMANA/MÊS/ANO). Tom = comparação; valor = % atual. */
  habitEndLabel?: { percent: number; tone: HabitEndLabelTone } | null;
}) {
  const width = 340;
  const height = 168;
  const padX = 36;
  const padY = 14;
  const hasAny =
    [...habits, ...sleep, ...mood].some((value) => value != null) ||
    Boolean(timed?.habits?.some((entry) => entry.value != null)) ||
    Boolean(timed?.sleep?.some((entry) => entry.value != null)) ||
    Boolean(timed?.mood?.some((entry) => entry.value != null));

  const [tip, setTip] = useState<{ title: string; lines: string[] } | null>(null);

  if (!hasAny) {
    return <Text style={styles.empty}>Sem dados suficientes para o gráfico neste período.</Text>;
  }

  if (Platform.OS !== 'web') {
    return <Text style={styles.empty}>Gráfico disponível na versão web.</Text>;
  }

  // SEMANA/MÊS/ANO: buckets deslocados para caber origem visual 0%. DIA timed: eixo clássico.
  const useCumulativeOrigin = timed == null;
  const bucketCount = labels.length;
  const habitPtsRaw = timed?.habits
    ? fractionPoints(timed.habits, width, height, padX, padY)
    : useCumulativeOrigin
      ? linePointsFromOrigin(habits, width, height, padX, padY)
      : linePoints(habits, width, height, padX, padY);
  const sleepPts = timed?.sleep
    ? fractionPoints(timed.sleep, width, height, padX, padY)
    : useCumulativeOrigin
      ? linePointsFromOrigin(sleep, width, height, padX, padY)
      : linePoints(sleep, width, height, padX, padY);
  const moodPts = timed?.mood
    ? fractionPoints(timed.mood, width, height, padX, padY)
    : useCumulativeOrigin
      ? linePointsFromOrigin(mood, width, height, padX, padY)
      : linePoints(mood, width, height, padX, padY);

  const showHabits = highlight === 'all' || highlight === 'habits';
  const showSleep = highlight === 'all' || highlight === 'sleep';
  const showMood = highlight === 'all' || highlight === 'mood';

  // Degrau só quando lineStyle === 'step'. DIA timed: mesma cúbica monotônica da SEMANA.
  const habitIsStep = lineStyle === 'step';
  const habitSolid = habitPtsRaw.filter((point): point is ChartPoint => point != null);
  // SEMANA/MÊS/ANO + sono/humor DIA: origem visual 0% na mesma curva (sem path fantasma).
  const habitDrawPts = timed?.habits
    ? curveControlPoints(habitSolid)
    : useCumulativeOrigin
      ? withVisualOrigin(habitPtsRaw, padX, height, padY, bucketCount, width)
      : habitPtsRaw;
  const habitPts = habitPtsRaw;
  // Um <path> por indicador (subpaths unidos). DIA timed não empilha path fantasma + curva.
  const habitPathD = (habitIsStep ? stepPaths(habitPts) : smoothPaths(habitDrawPts)).filter(Boolean).join(' ') || null;
  // DIA timed: origem sempre em padX. SEMANA/MÊS/ANO: um passo antes do 1º sólido.
  const sleepDrawPts =
    timed != null && (timed.sleep?.length ?? 0) > 0
      ? withVisualOrigin(sleepPts, padX, height, padY, 0, width)
      : useCumulativeOrigin
        ? withVisualOrigin(sleepPts, padX, height, padY, bucketCount, width)
        : sleepPts;
  const moodDrawPts =
    timed != null && (timed.mood?.length ?? 0) > 0
      ? withVisualOrigin(moodPts, padX, height, padY, 0, width)
      : useCumulativeOrigin
        ? withVisualOrigin(moodPts, padX, height, padY, bucketCount, width)
        : moodPts;
  const sleepPathD = showSleep ? smoothPaths(sleepDrawPts).filter(Boolean).join(' ') || null : null;
  const moodPathD = showMood ? smoothPaths(moodDrawPts).filter(Boolean).join(' ') || null : null;
  const habitArea = showHabits
    ? habitIsStep
      ? stepAreaPath(habitPts, height, padY)
      : smoothAreaPath(habitDrawPts, height, padY)
    : null;
  const moodArea =
    showMood && highlight === 'mood' ? smoothAreaPath(moodDrawPts, height, padY) : null;

  type Hit = { key: string; x: number; y: number; color: string; title: string; lines: string[] };
  const hits: Hit[] = [];

  if (!timed) {
    for (let index = 0; index < labels.length; index += 1) {
      const lines: string[] = [];
      const hx = habitPts[index];
      const sx = sleepPts[index];
      const mx = moodPts[index];
      if (showHabits && hx) {
        lines.push(`Hábitos ${formatPct(hx.value)}`);
      }
      if (showSleep && sx) {
        lines.push(`Sono ${formatPct(sx.value)}`);
      }
      if (showMood && mx) {
        lines.push(`Humor ${formatPct(mx.value)}`);
      }
      if (!lines.length) {
        continue;
      }
      const anchor = hx ?? sx ?? mx;
      if (!anchor) {
        continue;
      }
      hits.push({
        key: `col-${index}`,
        x: anchor.x,
        y: anchor.y,
        color: hx ? colors.habits : sx ? colors.sleep : colors.mood,
        title: labels[index] ?? '',
        lines,
      });
    }
  } else {
    if (showHabits) {
      relevantDots(habitPts, true).forEach((point, index) => {
        hits.push({
          key: `h-${index}`,
          x: point.x,
          y: point.y,
          color: colors.habits,
          title: fractionLabel(timed.habits?.[point.index]?.fraction ?? 0),
          lines: [`Hábitos ${formatPct(point.value)}`],
        });
      });
    }
    if (showSleep) {
      sleepPts.forEach((point, index) => {
        if (!point) {
          return;
        }
        hits.push({
          key: `s-${index}`,
          x: point.x,
          y: point.y,
          color: colors.sleep,
          title: fractionLabel(timed.sleep?.[index]?.fraction ?? 0),
          lines: [`Sono ${formatPct(point.value)}`],
        });
      });
    }
    if (showMood) {
      moodPts.forEach((point, index) => {
        if (!point) {
          return;
        }
        hits.push({
          key: `m-${index}`,
          x: point.x,
          y: point.y,
          color: colors.mood,
          title: fractionLabel(timed.mood?.[index]?.fraction ?? 0),
          lines: [`Humor ${formatPct(point.value)}`],
        });
      });
    }
  }

  // DIA timed: somente ponta luminosa; SEMANA/MÊS/ANO mostram buckets.
  const tipOnlyHabitDots = habitIsStep || Boolean(timed?.habits?.length);
  const tipOnlySleepDots = Boolean(timed?.sleep?.length);
  const tipOnlyMoodDots = Boolean(timed?.mood?.length);
  const habitDots = showHabits ? relevantDots(habitPts, tipOnlyHabitDots) : [];
  const sleepDots = showSleep ? relevantDots(sleepPts, tipOnlySleepDots) : [];
  const moodDots = showMood ? relevantDots(moodPts, tipOnlyMoodDots) : [];
  const habitLast = showHabits ? lastSolid(habitPts) : null;
  const sleepLast = showSleep ? lastSolid(sleepPts) : null;
  const moodLast = showMood ? lastSolid(moodPts) : null;

  const goalY = height - padY - (goalPercent / 100) * (height - padY * 2);
  const habitGradientId = `habit-fill-${highlight}`;
  const moodGradientId = `mood-fill-${highlight}`;

  const endTone = habitEndLabel?.tone ?? 'neutral';
  const endColor = endLabelColor(endTone);
  const endPercent = habitEndLabel?.percent;
  const showEndLabel =
    showHabits && habitLast != null && endPercent != null && Number.isFinite(endPercent) && timed == null;

  // Etiqueta colada à ponta: centrada no X do último ponto, logo acima; anti-clipping sem saltar de bucket.
  let endLeftPct = habitLast ? (habitLast.x / width) * 100 : 0;
  let endTopPct = habitLast ? (habitLast.y / height) * 100 : 0;
  if (showEndLabel && habitLast) {
    const labelW = 56;
    const labelH = 18;
    // Âncora no centro do ponto (± leve viés à direita); só clamp nas bordas.
    let left = habitLast.x - labelW / 2 + 4;
    left = Math.max(2, Math.min(width - labelW - 2, left));
    let top = habitLast.y - labelH - 3;
    // Se colide com META 70%, sobe mais ou desce sob a ponta — sem afastar no eixo X.
    if (Math.abs(top + labelH / 2 - goalY) < 10 || Math.abs(habitLast.y - goalY) < 12) {
      const above = habitLast.y - labelH - 10;
      const below = habitLast.y + 5;
      top = above >= 2 ? above : below;
    }
    top = Math.max(2, Math.min(height - labelH - 2, top));
    endLeftPct = (left / width) * 100;
    endTopPct = (top / height) * 100;
  }

  // META à direita; se a ponta/etiqueta está perto, META desce para não sobrepor.
  const metaNearEnd =
    showEndLabel && habitLast != null && Math.abs(habitLast.y - goalY) < 16 && habitLast.x > width - 110;
  const metaLabelY = metaNearEnd ? goalY + 13 : goalY - 4;

  return (
    <View>
      <View style={styles.legend}>
        {showHabits ? (
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.habits }]} />
            <Text style={[styles.legendText, { color: colors.habits }]}>Hábitos</Text>
          </View>
        ) : null}
        {showSleep ? (
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.sleep }]} />
            <Text style={[styles.legendText, { color: colors.sleep }]}>Sono</Text>
          </View>
        ) : null}
        {showMood ? (
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.mood }]} />
            <Text style={[styles.legendText, { color: colors.mood }]}>Humor</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.figure}>
        {node(
          'svg',
          {
            viewBox: `0 0 ${width} ${height}`,
            width: '100%',
            height: '100%',
            // RN a11y prop — omit on web DOM to avoid React unknown-prop warning.
            ...(Platform.OS === 'web' ? {} : { accessibilityElementsHidden: true }),
            'aria-hidden': true,
          },
          createElement(
            'defs',
            null,
            createElement(
              'linearGradient',
              { id: habitGradientId, x1: '0', y1: '0', x2: '0', y2: '1' },
              createElement('stop', { offset: '0%', stopColor: colors.habits, stopOpacity: '0.42' }),
              createElement('stop', { offset: '45%', stopColor: colors.habits, stopOpacity: '0.16' }),
              createElement('stop', { offset: '100%', stopColor: colors.habits, stopOpacity: '0' }),
            ),
            createElement(
              'linearGradient',
              { id: moodGradientId, x1: '0', y1: '0', x2: '0', y2: '1' },
              createElement('stop', { offset: '0%', stopColor: colors.mood, stopOpacity: '0.22' }),
              createElement('stop', { offset: '55%', stopColor: colors.mood, stopOpacity: '0.08' }),
              createElement('stop', { offset: '100%', stopColor: colors.mood, stopOpacity: '0' }),
            ),
          ),
          ...yMarks.flatMap((mark) => {
            const y = height - padY - (mark / 100) * (height - padY * 2);
            return [
              node('line', {
                key: `grid-${mark}`,
                x1: padX,
                y1: y,
                x2: width - 8,
                y2: y,
                stroke: 'rgba(243, 239, 232, 0.12)',
                strokeWidth: 1,
                strokeDasharray: '3 4',
              }),
              node(
                'text',
                {
                  key: `ylab-${mark}`,
                  x: padX - 6,
                  y: y + 3,
                  fill: 'rgba(201,196,188,0.72)',
                  fontSize: 9,
                  fontFamily: 'Manrope, sans-serif',
                  textAnchor: 'end',
                },
                `${mark}%`,
              ),
            ];
          }),
          // Meta 70% — linha vermelha contínua
          node('line', {
            key: 'goal-70',
            x1: padX,
            y1: goalY,
            x2: width - 8,
            y2: goalY,
            stroke: progressBandColor.red,
            strokeWidth: 1.35,
            opacity: 0.92,
            style: { filter: 'drop-shadow(0 0 2px rgba(255,59,77,0.55))' },
          }),
          node(
            'text',
            {
              key: 'goal-70-label',
              x: width - 10,
              y: metaLabelY,
              fill: progressBandColor.red,
              fontSize: 8,
              fontFamily: 'Manrope, sans-serif',
              textAnchor: 'end',
              opacity: 0.95,
            },
            `META ${goalPercent}%`,
          ),
          // Sombra verde sob hábitos (atrás das demais curvas)
          habitArea
            ? node('path', {
                key: 'habit-area',
                d: habitArea,
                fill: `url(#${habitGradientId})`,
              })
            : null,
          moodArea
            ? node('path', {
                key: 'mood-area',
                d: moodArea,
                fill: `url(#${moodGradientId})`,
              })
            : null,
          showHabits && habitPathD
            ? node('path', {
                key: 'habit-line',
                d: habitPathD,
                fill: 'none',
                stroke: colors.habits,
                strokeWidth: 2.85,
                strokeLinejoin: 'round',
                strokeLinecap: 'round',
                style: { filter: 'drop-shadow(0 0 6px rgba(57,255,115,0.8))' },
              })
            : null,
          sleepPathD
            ? node('path', {
                key: 'sleep-line',
                d: sleepPathD,
                fill: 'none',
                stroke: colors.sleep,
                strokeWidth: 1.55,
                strokeDasharray: '5 5',
                strokeLinejoin: 'round',
                strokeLinecap: 'round',
                style: { filter: 'drop-shadow(0 0 3px rgba(110,182,242,0.5))' },
              })
            : null,
          moodPathD
            ? node('path', {
                key: 'mood-line',
                d: moodPathD,
                fill: 'none',
                stroke: colors.mood,
                strokeWidth: 1.55,
                strokeDasharray: '5 5',
                strokeLinejoin: 'round',
                strokeLinecap: 'round',
                style: { filter: 'drop-shadow(0 0 3px rgba(230,193,74,0.5))' },
              })
            : null,
          // DIA timed: só ponta; SEMANA/MÊS/ANO: pontos por bucket (padrão já aprovado).
          ...habitDots.map((point, index) => {
            const isLast = habitLast != null && point.x === habitLast.x && point.y === habitLast.y;
            if (tipOnlyHabitDots && !isLast) {
              return null;
            }
            return node('circle', {
              key: `hd-${index}`,
              cx: point.x,
              cy: point.y,
              r: isLast ? 3.6 : 2.3,
              fill: isLast ? colors.habits : '#0A0A0A',
              stroke: isLast ? 'none' : colors.habits,
              strokeWidth: isLast ? 0 : 1.4,
              style: isLast ? { filter: 'drop-shadow(0 0 5px rgba(57,255,115,0.9))' } : undefined,
            });
          }),
          ...sleepDots.map((point, index) => {
            const isLast = sleepLast != null && point.x === sleepLast.x && point.y === sleepLast.y;
            if (tipOnlySleepDots && !isLast) {
              return null;
            }
            return node('circle', {
              key: `sd-${index}`,
              cx: point.x,
              cy: point.y,
              r: isLast ? 2.4 : 1.9,
              fill: isLast ? colors.sleep : '#0A0A0A',
              stroke: isLast ? 'none' : colors.sleep,
              strokeWidth: isLast ? 0 : 1.2,
              style: isLast ? { filter: 'drop-shadow(0 0 3px rgba(110,182,242,0.75))' } : undefined,
            });
          }),
          ...moodDots.map((point, index) => {
            const isLast = moodLast != null && point.x === moodLast.x && point.y === moodLast.y;
            if (tipOnlyMoodDots && !isLast) {
              return null;
            }
            return node('circle', {
              key: `md-${index}`,
              cx: point.x,
              cy: point.y,
              r: isLast ? 2.4 : 1.9,
              fill: isLast ? colors.mood : '#0A0A0A',
              stroke: isLast ? 'none' : colors.mood,
              strokeWidth: isLast ? 0 : 1.2,
              style: isLast ? { filter: 'drop-shadow(0 0 3px rgba(230,193,74,0.75))' } : undefined,
            });
          }),
        )}
        {hits.map((hit) => (
          <Pressable
            key={`hit-${hit.key}`}
            accessibilityRole="button"
            accessibilityLabel={`${hit.title}. ${hit.lines.join('. ')}`}
            onPress={() => setTip({ title: hit.title, lines: hit.lines })}
            style={[
              styles.hit,
              {
                left: `${(hit.x / width) * 100}%`,
                top: `${(hit.y / height) * 100}%`,
              },
            ]}
          />
        ))}
        {showEndLabel ? (
          <View
            pointerEvents="none"
            accessibilityLabel={`Hábitos ${formatHabitEndPercent(endPercent!)}`}
            style={[
              styles.endLabel,
              {
                left: `${endLeftPct}%`,
                top: `${endTopPct}%`,
                borderColor: endColor,
                shadowColor: endColor,
              },
            ]}>
            <Text style={[styles.endLabelText, { color: endColor }]}>{formatHabitEndPercent(endPercent!)}</Text>
          </View>
        ) : null}
      </View>
      {(() => {
        // Default = médias acumuladas do período (último ponto = cards); toque troca o ponto.
        // Só aceita tip cujo título existe no período atual (evita DOM após SEMANA→MÊS).
        const tipValid = tip != null && hits.some((hit) => hit.title === tip.title);
        const shown = tipValid
          ? tip
          : hits.length > 0
            ? { title: hits[hits.length - 1]!.title, lines: hits[hits.length - 1]!.lines }
            : null;
        if (!shown) {
          return null;
        }
        return (
          <View style={styles.tipBox}>
            <Text style={styles.tipTitle}>{shown.title}</Text>
            {shown.lines.map((line) => (
              <Text key={line} style={styles.tipLine}>
                {line}
              </Text>
            ))}
          </View>
        );
      })()}
      <View style={styles.axis}>
        {labels.map((label, index) => {
          if (useCumulativeOrigin && bucketCount > 0) {
            const x = cumulativeBucketX(index, bucketCount, width, padX);
            return (
              <Text
                key={`${label}-${index}`}
                style={[
                  styles.tickAbs,
                  bucketCount === 12 && styles.tickYear,
                  {
                    left: `${(x / width) * 100}%`,
                  },
                ]}>
                {label}
              </Text>
            );
          }
          const show =
            labels.length <= 12 ||
            index === 0 ||
            index === labels.length - 1 ||
            index % Math.max(1, Math.ceil(labels.length / 6)) === 0;
          return (
            <Text
              key={`${label}-${index}`}
              style={[styles.tick, labels.length === 12 && styles.tickYear, !show && styles.tickHidden]}>
              {show ? label : ' '}
            </Text>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginBottom: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.8, textTransform: 'uppercase' },
  figure: { width: '100%', aspectRatio: 340 / 168, position: 'relative' },
  hit: {
    position: 'absolute',
    width: 18,
    height: 18,
    marginLeft: -9,
    marginTop: -9,
    borderRadius: 9,
  },
  endLabel: {
    position: 'absolute',
    minWidth: 58,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: 1.2,
    backgroundColor: 'rgba(8,8,8,0.94)',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 6,
    elevation: 4,
  },
  endLabelText: {
    fontFamily: fonts.display,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  tipBox: {
    marginTop: 6,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(243,239,232,0.16)',
    backgroundColor: 'rgba(8,8,8,0.92)',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  tipTitle: {
    color: ui.textChampagne,
    fontFamily: fonts.display,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  tipLine: {
    color: ui.text,
    fontFamily: fonts.text,
    fontSize: 12,
    lineHeight: 16,
  },
  axis: {
    marginTop: 6,
    minHeight: 16,
    position: 'relative',
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  tick: { color: ui.faint, fontFamily: fonts.text, fontSize: 10, flex: 1, textAlign: 'center' },
  tickAbs: {
    position: 'absolute',
    color: 'rgba(201,196,188,0.78)',
    fontFamily: fonts.text,
    fontSize: 10,
    lineHeight: 14,
    textAlign: 'center',
    width: 48,
    marginLeft: -24,
  },
  // Só redistribui o eixo ANO (12 meses) para caber Jan–Dez sem mudar o desenho.
  tickYear: { fontSize: 8.5, width: 26, marginLeft: -13, letterSpacing: -0.2 },
  tickHidden: { opacity: 0 },
  empty: { color: ui.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
});
