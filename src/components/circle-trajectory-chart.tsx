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
const chartWidth = 320;
const chartHeight = 200;
const padY = 22;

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

function smoothAreaPath(run: { x: number; y: number }[], height: number, pad: number) {
  if (run.length === 0) {
    return null;
  }
  const base = height - pad;
  if (run.length === 1) {
    return `M ${run[0].x} ${base} L ${run[0].x} ${run[0].y} L ${run[0].x} ${base} Z`;
  }
  const full = monotoneCubicPath(run);
  const afterMove = full.replace(/^M\s+[-\d.]+ [-\d.]+/, '').trim();
  return `M ${run[0].x} ${base} L ${run[0].x} ${run[0].y} ${afterMove} L ${run[run.length - 1].x} ${base} Z`;
}

function pointX(index: number, count: number, padX: number) {
  if (count <= 1) {
    return padX + (chartWidth - padX * 2) / 2;
  }
  return padX + (index * (chartWidth - padX * 2)) / (count - 1);
}

export function CircleTrajectoryChart({
  points,
  building,
  period = 'semana',
}: {
  points: readonly TrajectoryPoint[];
  building?: boolean;
  period?: CirclePeriod;
}) {
  const [selected, setSelected] = useState<number | null>(null);

  const deepest = deepestRank(points);
  const axis = rankAxisMarks(deepest);
  const maxRank = axis[axis.length - 1] ?? deepest;
  const padX = chartPadX(maxRank);
  const padRatio = padX / chartWidth;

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

  const activeIndex = selected != null && plotted[selected] ? selected : last?.index ?? null;
  const tip = activeIndex != null ? trajectoryTipCopy(points, activeIndex) : null;

  if (points.length === 0 || runs.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.empty}>
          {building ? 'Histórico sendo construído. Os pontos aparecem conforme o ranking avança.' : 'Sem posições registradas neste período.'}
        </Text>
      </View>
    );
  }

  const chartBody =
    Platform.OS === 'web'
      ? node(
          'svg',
          {
            width: '100%',
            height: chartHeight,
            viewBox: `0 0 ${chartWidth} ${chartHeight}`,
            preserveAspectRatio: 'xMidYMid meet',
            style: { overflow: 'visible' },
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
                stroke: 'rgba(232, 200, 142, 0.12)',
                strokeWidth: 1,
                strokeDasharray: '4 6',
              }),
              node(
                'text',
                {
                  x: padX - 6,
                  y: y + 3,
                  fill: 'rgba(232, 200, 142, 0.55)',
                  fontSize: 9,
                  fontFamily: 'Barlow Semi Condensed, sans-serif',
                  textAnchor: 'end',
                },
                ordinalPlace(mark),
              ),
            );
          }),
          ...runs.map((run, runIndex) => {
            const area = smoothAreaPath(run, chartHeight, padY);
            const line = monotoneCubicPath(run);
            return node(
              'g',
              { key: `run-${runIndex}` },
              area
                ? node('path', {
                    d: area,
                    fill: 'rgba(232, 200, 142, 0.04)',
                  })
                : null,
              node('path', {
                d: line,
                fill: 'none',
                stroke: gold,
                strokeWidth: 2.35,
                strokeLinecap: 'round',
                strokeLinejoin: 'round',
                style: { filter: 'drop-shadow(0 0 5px rgba(242, 197, 106, 0.55))' },
              }),
            );
          }),
          ...plotted.map((point, index) => {
            if (!point) {
              return null;
            }
            const isLast = point === last;
            const isActive = activeIndex === point.index;
            // Marcadores fixos só no último; ativos sob toque; demais = hit area invisível.
            const showDot = isLast || isActive;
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
                r: 14,
                fill: 'transparent',
              }),
              isActive
                ? node('line', {
                    x1: point.x,
                    x2: point.x,
                    y1: point.y,
                    y2: chartHeight - padY,
                    stroke: 'rgba(232, 200, 142, 0.28)',
                    strokeWidth: 1,
                  })
                : null,
              showDot
                ? node('circle', {
                    cx: point.x,
                    cy: point.y,
                    r: isLast ? 5 : 4.25,
                    fill: isLast || isActive ? goldHot : gold,
                    stroke: '#050505',
                    strokeWidth: 1.35,
                    style: isLast ? { filter: 'drop-shadow(0 0 8px rgba(242, 197, 106, 0.85))' } : undefined,
                  })
                : null,
            );
          }),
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
      <View style={[styles.xLabels, { paddingLeft: `${padRatio * 100}%`, paddingRight: `${padRatio * 100}%` }]}>
        {points.map((point, index) => (
          <Pressable
            key={point.key}
            onPress={() => setSelected(point.rank != null && point.rank >= 1 ? index : selected)}
            style={styles.xHit}
            disabled={point.rank == null || point.rank < 1}>
            <Text style={[styles.xLabel, activeIndex === index && styles.xLabelOn]} numberOfLines={1}>
              {trajectoryAxisLabel(period, point)}
            </Text>
          </Pressable>
        ))}
      </View>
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
  chart: { width: '100%', minHeight: 200, overflow: 'visible' },
  // width:0 + textAlign center + space-between → centros no mesmo i/(n-1) dos pontos SVG
  xLabels: { marginTop: 6, flexDirection: 'row', justifyContent: 'space-between' },
  xHit: { width: 0, alignItems: 'center', minHeight: 22, justifyContent: 'center', overflow: 'visible' },
  xLabel: {
    color: '#C4BEB6',
    fontFamily: fonts.display,
    fontSize: 10,
    letterSpacing: 0.3,
    width: 36,
    marginLeft: -18,
    textAlign: 'center',
  },
  xLabelOn: { color: palette.textChampagne },
  tip: {
    marginTop: 8,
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
  emptyWrap: { minHeight: 120, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  empty: { color: palette.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  nativeFallback: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  nativeText: { color: palette.textChampagne, fontFamily: fonts.text, fontSize: 12, lineHeight: 18, textAlign: 'center' },
});
