import { createElement, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { circlePalette as palette } from '@/components/circle-palette';
import { fonts } from '@/constants/theme';
import { ordinalPlace } from '@/lib/circle-rank';
import { rankAxisMarks, rankToY, type TrajectoryPoint } from '@/lib/circle-trajectory';

const gold = '#E8C88E';
const goldHot = '#F2C56A';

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

function smoothAreaPath(run: { x: number; y: number }[], height: number, padY: number) {
  if (run.length === 0) {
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

function formatAsOf(asOf: string) {
  const parts = asOf.split('-');
  if (parts.length !== 3) {
    return asOf;
  }
  return `${Number(parts[2])}/${Number(parts[1])}`;
}

export function CircleTrajectoryChart({
  points,
  building,
}: {
  points: readonly TrajectoryPoint[];
  building?: boolean;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const width = 320;
  const height = 200;
  const padX = 36;
  const padY = 22;

  const deepest = Math.max(
    5,
    ...points.map((point) => (point.rank != null && point.rank >= 1 ? point.rank : 1)),
  );
  const axis = rankAxisMarks(deepest);
  const maxRank = axis[axis.length - 1] ?? 5;

  const plotted: (ChartPoint | null)[] = points.map((point, index) => {
    if (point.rank == null || point.rank < 1) {
      return null;
    }
    const count = points.length;
    const x = count === 1 ? padX + (width - padX * 2) / 2 : padX + (index * (width - padX * 2)) / (count - 1);
    const y = rankToY(point.rank, maxRank, height, padY);
    return { x, y, rank: point.rank, index, label: point.label, asOf: point.asOf };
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

  const active = selected != null ? plotted[selected] : last;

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
          { width: '100%', height, viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'xMidYMid meet' },
          ...axis.map((mark) => {
            const y = rankToY(mark, maxRank, height, padY);
            return node(
              'g',
              { key: `axis-${mark}` },
              node('line', {
                x1: padX,
                x2: width - 12,
                y1: y,
                y2: y,
                stroke: 'rgba(232, 200, 142, 0.12)',
                strokeWidth: 1,
                strokeDasharray: '4 6',
              }),
              node(
                'text',
                {
                  x: 4,
                  y: y + 3,
                  fill: 'rgba(232, 200, 142, 0.55)',
                  fontSize: 9,
                  fontFamily: 'Barlow Semi Condensed, sans-serif',
                },
                ordinalPlace(mark),
              ),
            );
          }),
          ...runs.map((run, runIndex) => {
            const area = smoothAreaPath(run, height, padY);
            const line = monotoneCubicPath(run);
            return node(
              'g',
              { key: `run-${runIndex}` },
              area
                ? node('path', {
                    d: area,
                    fill: 'rgba(232, 200, 142, 0.12)',
                  })
                : null,
              node('path', {
                d: line,
                fill: 'none',
                stroke: gold,
                strokeWidth: 2.4,
                strokeLinecap: 'round',
                strokeLinejoin: 'round',
                style: { filter: 'drop-shadow(0 0 6px rgba(242, 197, 106, 0.55))' },
              }),
            );
          }),
          ...plotted.map((point, index) => {
            if (!point) {
              return null;
            }
            const isLast = point === last;
            const isActive = active?.index === point.index;
            return node(
              'g',
              {
                key: `dot-${index}`,
                onClick: () => setSelected(point.index),
                style: { cursor: 'pointer' },
              },
              isLast || isActive
                ? node('line', {
                    x1: point.x,
                    x2: point.x,
                    y1: point.y,
                    y2: height - padY,
                    stroke: 'rgba(232, 200, 142, 0.35)',
                    strokeWidth: 1,
                  })
                : null,
              node('circle', {
                cx: point.x,
                cy: point.y,
                r: isLast ? 7 : isActive ? 5.5 : 4,
                fill: isLast || isActive ? goldHot : gold,
                stroke: '#050505',
                strokeWidth: 1.5,
                style: isLast ? { filter: 'drop-shadow(0 0 10px rgba(242, 197, 106, 0.9))' } : undefined,
              }),
            );
          }),
        )
      : (
          <View style={[styles.nativeFallback, { height }]}>
            <Text style={styles.nativeText}>
              {points
                .filter((point) => point.rank != null)
                .map((point) => `${point.label} ${ordinalPlace(point.rank!)}`)
                .join(' · ')}
            </Text>
          </View>
        );

  return (
    <View style={styles.wrap}>
      <View style={styles.chart}>{chartBody}</View>
      <View style={styles.xLabels}>
        {points.map((point, index) => (
          <Pressable key={point.key} onPress={() => setSelected(index)} style={styles.xHit}>
            <Text style={[styles.xLabel, selected === index && styles.xLabelOn]}>{point.label}</Text>
          </Pressable>
        ))}
      </View>
      {active ? (
        <Text style={styles.tip}>{`${ordinalPlace(active.rank)} · ${formatAsOf(active.asOf)}`}</Text>
      ) : null}
      {building ? <Text style={styles.building}>Histórico sendo construído</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%' },
  chart: { width: '100%', minHeight: 200 },
  xLabels: { marginTop: 4, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8 },
  xHit: { flex: 1, alignItems: 'center', minHeight: 22, justifyContent: 'center' },
  xLabel: { color: palette.faint, fontFamily: fonts.display, fontSize: 10, letterSpacing: 0.4 },
  xLabelOn: { color: palette.textChampagne },
  tip: {
    marginTop: 8,
    alignSelf: 'center',
    color: palette.textChampagne,
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 0.6,
  },
  building: {
    marginTop: 6,
    textAlign: 'center',
    color: palette.faint,
    fontFamily: fonts.text,
    fontSize: 11,
  },
  emptyWrap: { minHeight: 120, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  empty: { color: palette.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  nativeFallback: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  nativeText: { color: palette.textChampagne, fontFamily: fonts.text, fontSize: 12, lineHeight: 18, textAlign: 'center' },
});
