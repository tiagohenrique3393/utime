import { createElement, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { circlePalette as palette } from '@/components/circle-palette';
import { fonts } from '@/constants/theme';
import type { CirclePeriod } from '@/lib/circle';
import { ordinalPlace } from '@/lib/circle-rank';
import {
  chartPadX,
  deepestRank,
  rankAxisMarks,
  rankToY,
  shortDeltaLabel,
  trajectoryAxisLabel,
  trajectoryTipCopy,
  type TrajectoryPoint,
} from '@/lib/circle-trajectory';

const gold = '#E8C88E';
const goldHot = '#F2C56A';
const upTone = '#3DDC84';
const downTone = '#E07A7A';
const chartWidth = 336;
/** Altura maior para trajetória legível e fill sem bloco retangular. */
const chartHeight = 156;
const padY = 16;
const labelBand = 20;

function node(type: string, props: Record<string, unknown> | null, ...children: ReactNode[]) {
  return createElement(type, props, ...children);
}

type ChartPoint = { x: number; y: number; rank: number; index: number; label: string; asOf: string };

function solidRuns(points: (ChartPoint | null)[]) {
  const runs: ChartPoint[][] = [];
  let current: ChartPoint[] = [];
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

/** Cúbica monotônica (Fritsch–Carlson) — curva suave sem ultrapassar ranks inteiros nos nós. */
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
    const cp2y = p1.y + (-tangent[i + 1] * dx[i]) / 3;
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

function pointX(index: number, count: number, padX: number) {
  if (count <= 1) {
    return padX + (chartWidth - padX * 2) / 2;
  }
  return padX + (index * (chartWidth - padX * 2)) / (count - 1);
}

function areaPath(run: { x: number; y: number }[], baseline: number) {
  if (run.length === 0) {
    return '';
  }
  const line = monotoneCubicPath(run);
  const first = run[0]!;
  const last = run[run.length - 1]!;
  return `${line} L ${last.x} ${baseline} L ${first.x} ${baseline} Z`;
}

export function CircleTrajectoryChart({
  points,
  building,
  period = 'semana',
  fillArea = false,
}: {
  points: readonly TrajectoryPoint[];
  building?: boolean;
  period?: CirclePeriod;
  /** Conceito Evolução: fill dourado sob a linha (não usar no Ranking orbital). */
  fillArea?: boolean;
}) {
  const [selected, setSelected] = useState<number | null>(null);

  const deepest = deepestRank(points);
  // Piso visual 3º: 1º no topo com guias discretas — não é teto artificial (milhares ainda expandem).
  const axisDeepest = Math.max(deepest, 3);
  const axis = rankAxisMarks(axisDeepest);
  const maxRank = axis[axis.length - 1] ?? axisDeepest;
  const padX = chartPadX(maxRank);

  const plotted: (ChartPoint | null)[] = points.map((point, index) => {
    if (point.rank == null || point.rank < 1) {
      return null;
    }
    const x = pointX(index, points.length, padX);
    const y = rankToY(point.rank, maxRank, chartHeight, padY);
    return {
      x,
      y,
      rank: point.rank,
      index,
      label: trajectoryAxisLabel(period, point),
      asOf: point.asOf,
    };
  });

  const runs = solidRuns(plotted);
  const last = (() => {
    for (let i = plotted.length - 1; i >= 0; i -= 1) {
      if (plotted[i]) {
        return plotted[i];
      }
    }
    return null;
  })();

  // Tip no último ponto por padrão; seleção explícita sob toque (sem linha vertical permanente).
  const activeIndex = selected != null && plotted[selected] ? selected : last?.index ?? null;
  const tip = activeIndex != null ? trajectoryTipCopy(points, activeIndex) : null;
  const tapped = selected != null && plotted[selected] ? selected : null;

  if (points.length === 0 || runs.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.empty}>
          {building ? 'Histórico sendo construído. Os pontos aparecem conforme o ranking avança.' : 'Sem posições registradas neste período.'}
        </Text>
      </View>
    );
  }

  const svgHeight = chartHeight + labelBand;
  const axisLabels = points.map((point, index) => ({
    key: point.key,
    index,
    label: trajectoryAxisLabel(period, point),
    x: pointX(index, points.length, padX),
    selectable: point.rank != null && point.rank >= 1,
  }));

  const chartBody =
    Platform.OS === 'web'
      ? node(
          'svg',
          {
            width: '100%',
            height: svgHeight,
            viewBox: `0 0 ${chartWidth} ${svgHeight}`,
            preserveAspectRatio: 'xMidYMid meet',
            style: { display: 'block', overflow: 'visible' },
          },
          ...axis.map((mark) => {
            const y = rankToY(mark, maxRank, chartHeight, padY);
            return node(
              'g',
              { key: `axis-${mark}` },
              node('line', {
                x1: padX,
                x2: chartWidth - 10,
                y1: y,
                y2: y,
                stroke: 'rgba(232, 200, 142, 0.10)',
                strokeWidth: 1,
                strokeDasharray: '3 7',
              }),
              node(
                'text',
                {
                  x: padX - 6,
                  y: y + 3,
                  fill: 'rgba(232, 200, 142, 0.58)',
                  fontSize: 9,
                  fontFamily: 'Barlow Semi Condensed, BarlowSemiCondensed_500Medium, sans-serif',
                  textAnchor: 'end',
                },
                ordinalPlace(mark),
              ),
            );
          }),
          fillArea
            ? node(
                'defs',
                { key: 'fill-defs' },
                node(
                  'linearGradient',
                  { id: 'utimeEvoFill', x1: '0', y1: '0', x2: '0', y2: '1' },
                  node('stop', { offset: '0%', stopColor: '#F0D78C', stopOpacity: 0.34 }),
                  node('stop', { offset: '48%', stopColor: '#E8C88E', stopOpacity: 0.12 }),
                  node('stop', { offset: '100%', stopColor: '#050505', stopOpacity: 0 }),
                ),
              )
            : null,
          ...runs.map((run, runIndex) => {
            const line = monotoneCubicPath(run);
            const baseline = chartHeight - padY + 4;
            return node(
              'g',
              { key: `run-${runIndex}` },
              fillArea
                ? node('path', {
                    d: areaPath(run, baseline),
                    fill: 'url(#utimeEvoFill)',
                    stroke: 'none',
                  })
                : null,
              // Glow sutil sob a linha (sem fill retangular até a base no Ranking).
              node('path', {
                d: line,
                fill: 'none',
                stroke: 'rgba(242, 197, 106, 0.28)',
                strokeWidth: 4.5,
                strokeLinecap: 'round',
                strokeLinejoin: 'round',
              }),
              node('path', {
                d: line,
                fill: 'none',
                stroke: gold,
                strokeWidth: 1.75,
                strokeLinecap: 'round',
                strokeLinejoin: 'round',
              }),
            );
          }),
          ...plotted.map((point, index) => {
            if (!point) {
              return null;
            }
            const isLast = point === last;
            const isActive = activeIndex === point.index;
            const showDot = true;
            const showPeakBadge = fillArea && isLast && point.rank === 1;
            return node(
              'g',
              {
                key: `dot-${index}`,
                onClick: () => setSelected(point.index),
                style: { cursor: 'pointer' },
              },
              node('circle', {
                cx: point.x,
                cy: point.y,
                r: 12,
                fill: 'transparent',
              }),
              showPeakBadge
                ? node(
                    'g',
                    { key: `peak-${index}` },
                    node('rect', {
                      x: point.x - 14,
                      y: point.y - 22,
                      width: 28,
                      height: 14,
                      rx: 4,
                      fill: 'rgba(10,10,12,0.92)',
                      stroke: goldHot,
                      strokeWidth: 1,
                    }),
                    node(
                      'text',
                      {
                        x: point.x,
                        y: point.y - 12,
                        fill: goldHot,
                        fontSize: 9,
                        fontFamily: 'Barlow Semi Condensed, BarlowSemiCondensed_500Medium, sans-serif',
                        textAnchor: 'middle',
                      },
                      '1º',
                    ),
                  )
                : null,
              showDot
                ? node('circle', {
                    cx: point.x,
                    cy: point.y,
                    r: isLast ? 4.5 : isActive ? 3.8 : 2.8,
                    fill: isLast || isActive ? goldHot : gold,
                    stroke: '#050505',
                    strokeWidth: isLast ? 1.35 : 1,
                    opacity: isLast || isActive ? 1 : 0.88,
                  })
                : null,
            );
          }),
          // Rótulos X no SVG — alinhados aos pontos; evita clip do width:0 no RN Web.
          ...axisLabels.map((item) =>
            node(
              'text',
              {
                key: `xlabel-${item.key}`,
                x: item.x,
                y: chartHeight + 14,
                fill: activeIndex === item.index ? '#E8C88E' : '#C4BEB6',
                fontSize: period === 'ano' ? 8.5 : 9.5,
                fontFamily: 'Barlow Semi Condensed, BarlowSemiCondensed_500Medium, sans-serif',
                textAnchor: 'middle',
                onClick: item.selectable ? () => setSelected(item.index) : undefined,
                style: item.selectable ? { cursor: 'pointer' } : undefined,
              },
              item.label,
            ),
          ),
        )
      : (
          <View style={[styles.nativeFallback, { height: chartHeight }]}>
            <Text style={styles.nativeText}>
              {points
                .filter((point) => point.rank != null)
                .map((point) => `${trajectoryAxisLabel(period, point)} ${ordinalPlace(point.rank!)}`)
                .join(' · ')}
            </Text>
          </View>
        );

  const deltaTone =
    tip?.delta.kind === 'up' ? upTone : tip?.delta.kind === 'down' ? downTone : palette.textChampagne;

  return (
    <View style={styles.wrap}>
      <View style={styles.chart}>{chartBody}</View>
      {Platform.OS !== 'web' ? (
        <View style={styles.xLabels}>
          {axisLabels.map((item) => {
            const leftPct = (item.x / chartWidth) * 100;
            return (
              <Pressable
                key={item.key}
                onPress={() => (item.selectable ? setSelected(item.index) : undefined)}
                style={[styles.xHit, { left: `${leftPct}%` }]}
                disabled={!item.selectable}>
                <Text style={[styles.xLabel, (tapped === item.index || activeIndex === item.index) && styles.xLabelOn]} numberOfLines={1}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {tip ? (
        <Text style={styles.tip}>
          <Text style={styles.tipPlace}>{`${tip.place} · ${tip.when}`}</Text>
          {tip.delta.kind !== 'none' ? (
            <Text style={[styles.tipDelta, { color: deltaTone }]}>{`  ${shortDeltaLabel(tip.delta)}`}</Text>
          ) : null}
        </Text>
      ) : null}
      {building ? <Text style={styles.building}>Histórico sendo construído</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%' },
  chart: { width: '100%', minHeight: chartHeight, overflow: 'visible' },
  // Posicionamento absoluto pelo mesmo x% dos pontos SVG (nativo).
  xLabels: { position: 'relative', height: 22, marginTop: 2, width: '100%' },
  xHit: {
    position: 'absolute',
    top: 0,
    width: 40,
    marginLeft: -20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 22,
  },
  xLabel: {
    color: '#C4BEB6',
    fontFamily: fonts.display,
    fontSize: 10,
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  xLabelOn: { color: palette.textChampagne },
  tip: {
    marginTop: 6,
    alignSelf: 'center',
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 0.5,
  },
  tipPlace: { color: palette.textChampagne },
  tipDelta: { fontFamily: fonts.display },
  building: {
    marginTop: 6,
    textAlign: 'center',
    color: '#C4BEB6',
    fontFamily: fonts.text,
    fontSize: 11,
  },
  emptyWrap: { minHeight: 96, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  empty: { color: palette.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  nativeFallback: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  nativeText: { color: palette.textChampagne, fontFamily: fonts.text, fontSize: 12, lineHeight: 18, textAlign: 'center' },
});
