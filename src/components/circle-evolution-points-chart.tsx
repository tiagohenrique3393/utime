import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { fonts } from '@/constants/theme';
import type { CirclePeriod } from '@/lib/circle';
import { evolutionPointHeadline, formatEvolutionDelta, formatEvolutionScore, type EvolutionPoint } from '@/lib/circle-evolution';

const width = 332;
const height = 184;
const padLeft = 18;
const padRight = 16;
const padTop = 18;
const padBottom = 34;

function monotonePath(points: { x: number; y: number }[]) {
  if (points.length === 0) {
    return '';
  }
  if (points.length === 1) {
    return `M ${points[0]!.x} ${points[0]!.y}`;
  }
  let path = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const point = points[index]!;
    const next = points[index + 1]!;
    const midX = (point.x + next.x) / 2;
    path += ` C ${midX} ${point.y}, ${midX} ${next.y}, ${next.x} ${next.y}`;
  }
  return path;
}

function areaPath(points: { x: number; y: number }[]) {
  if (points.length === 0) {
    return '';
  }
  const baseline = height - padBottom;
  return `${monotonePath(points)} L ${points[points.length - 1]!.x} ${baseline} L ${points[0]!.x} ${baseline} Z`;
}

function yTicks(maxValue: number) {
  const top = Math.max(10, Math.ceil(maxValue / 20) * 20);
  return [0, top * 0.33, top * 0.66, top].map((value) => Math.round(value * 10) / 10);
}

export function CircleEvolutionPointsChart({
  period,
  points,
}: {
  period: CirclePeriod;
  points: readonly EvolutionPoint[];
}) {
  const selectable = useMemo(() => points.map((point) => point.score != null), [points]);
  const initial = useMemo(() => {
    for (let index = points.length - 1; index >= 0; index -= 1) {
      if (points[index]?.score != null) {
        return index;
      }
    }
    return 0;
  }, [points]);
  const [selectedIndex, setSelectedIndex] = useState(initial);

  const plotted = useMemo(() => {
    const maxValue = Math.max(10, ...points.map((point) => point.score ?? 0));
    const ticks = yTicks(maxValue);
    const topValue = ticks[ticks.length - 1] ?? maxValue;
    const stepX = points.length <= 1 ? 0 : (width - padLeft - padRight) / (points.length - 1);
    const coords = points.map((point, index) => {
      if (point.score == null) {
        return null;
      }
      const x = padLeft + stepX * index;
      const ratio = topValue <= 0 ? 0 : point.score / topValue;
      const y = height - padBottom - ratio * (height - padTop - padBottom);
      return { x, y, point, index };
    });
    return { coords, ticks, topValue };
  }, [points]);

  const active =
    plotted.coords[selectedIndex] ??
    (() => {
      for (let index = plotted.coords.length - 1; index >= 0; index -= 1) {
        if (plotted.coords[index] != null) {
          return plotted.coords[index];
        }
      }
      return null;
    })();
  const realPoints = plotted.coords.filter((item): item is NonNullable<typeof item> => item != null);

  if (realPoints.length === 0) {
    return (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyText}>Sem pontos acumulados neste período ainda.</Text>
      </View>
    );
  }

  const line = monotonePath(realPoints);
  const area = areaPath(realPoints);
  return (
    <View style={styles.wrap}>
      <Svg width="100%" viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id="utimeEvolutionFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#FFD765" stopOpacity="0.56" />
            <Stop offset="55%" stopColor="#D7A83A" stopOpacity="0.16" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </LinearGradient>
        </Defs>

        {plotted.ticks.map((tick) => {
          const ratio = plotted.topValue <= 0 ? 0 : tick / plotted.topValue;
          const y = height - padBottom - ratio * (height - padTop - padBottom);
          return (
            <Line
              key={`tick-${tick}`}
              x1={padLeft}
              x2={width - padRight}
              y1={y}
              y2={y}
              stroke="rgba(255,239,192,0.12)"
              strokeDasharray="5 7"
              strokeWidth={1}
            />
          );
        })}

        <Path d={area} fill="url(#utimeEvolutionFill)" />
        <Path d={line} stroke="rgba(255,210,96,0.34)" strokeWidth={5} fill="none" strokeLinecap="round" />
        <Path d={line} stroke="#FFD765" strokeWidth={2} fill="none" strokeLinecap="round" />

        {realPoints.map(({ x, y, index }) => {
          const activePoint = active?.index === index;
          const lastPoint = index === realPoints[realPoints.length - 1]!.index;
          return (
            <Circle
              key={`point-${index}`}
              cx={x}
              cy={y}
              r={lastPoint ? 5.6 : activePoint ? 4.8 : 3.8}
              fill={lastPoint || activePoint ? '#FFF2BA' : '#FFD765'}
              stroke="#1A1206"
              strokeWidth={1.3}
            />
          );
        })}

        {points.map((point, index) => {
          const x = points.length <= 1 ? width / 2 : padLeft + ((width - padLeft - padRight) / (points.length - 1)) * index;
          return (
            <SvgText
              key={`label-${point.key}`}
              x={x}
              y={height - 10}
              fontSize={period === 'ano' ? 8.5 : 10}
              fill={active?.index === index ? '#FFF2BA' : '#C9C2B0'}
              fontFamily={fonts.display}
              textAnchor="middle">
              {point.label}
            </SvgText>
          );
        })}
      </Svg>

      <View style={styles.hitRow} pointerEvents="box-none">
        {points.map((point, index) => (
          <Pressable
            key={`hit-${point.key}`}
            accessibilityRole="button"
            disabled={!selectable[index]}
            onPress={() => selectable[index] && setSelectedIndex(index)}
            style={styles.hitArea}
          />
        ))}
      </View>

      {active ? (
        <View style={styles.tooltip}>
          <Text style={styles.tooltipHeadline}>{evolutionPointHeadline(period, active.point)}</Text>
          <Text style={styles.tooltipValue}>{`${formatEvolutionScore(active.point.score)} pontos`}</Text>
          <Text style={styles.tooltipMeta}>
            {`${active.point.rangeLabel} · ganho ${formatEvolutionDelta(active.point.gain ?? 0)} · acumulado ${formatEvolutionScore(active.point.score)}`}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%' },
  emptyCard: { minHeight: 180, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#BEB6A4', fontFamily: fonts.text, fontSize: 13, textAlign: 'center' },
  hitRow: {
    position: 'absolute',
    inset: 0,
    flexDirection: 'row',
    paddingBottom: 18,
  },
  hitArea: { flex: 1 },
  tooltip: {
    marginTop: 8,
    alignItems: 'center',
    gap: 2,
  },
  tooltipHeadline: {
    color: '#FFE089',
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  tooltipValue: {
    color: '#FFFFFF',
    fontFamily: fonts.display,
    fontSize: 18,
  },
  tooltipMeta: {
    color: '#CFC7B6',
    fontFamily: fonts.text,
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
  },
});
