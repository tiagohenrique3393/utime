import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { fonts } from '@/constants/theme';
import type { CirclePeriod } from '@/lib/circle';
import {
  evolutionAxisLabel,
  evolutionChartFooter,
  evolutionChartSubtitle,
  evolutionInitialBucketLabel,
  evolutionSubdivisionVersusLabel,
  formatEvolutionAxisTick,
  formatEvolutionDelta,
  formatEvolutionScore,
  type EvolutionPoint,
} from '@/lib/circle-evolution';

const width = 332;
const height = 196;
const padLeft = 40;
const padRight = 16;
const padTop = 28;
const padBottom = 34;

const tone = {
  up: '#5CFF9A',
  down: '#FF6B6B',
  missing: '#E8D4AA',
  neutral: '#A8A29A',
  gold: '#FFD765',
  goldHot: '#FFECA8',
  white: '#FFF8EA',
} as const;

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
  if (points.length === 1) {
    const point = points[0]!;
    const baseline = height - padBottom;
    return `M ${point.x - 10} ${point.y} L ${point.x + 10} ${point.y} L ${point.x + 10} ${baseline} L ${point.x - 10} ${baseline} Z`;
  }
  const baseline = height - padBottom;
  return `${monotonePath(points)} L ${points[points.length - 1]!.x} ${baseline} L ${points[0]!.x} ${baseline} Z`;
}

function yTicks(maxValue: number) {
  const top = Math.max(10, Math.ceil(maxValue / 20) * 20);
  const midLow = Math.round(top / 3);
  const midHigh = Math.round((top * 2) / 3);
  return [0, midLow, midHigh, top];
}

function gainTone(gain: number | null | undefined) {
  if (gain == null || !Number.isFinite(gain)) {
    return tone.missing;
  }
  if (gain > 0) {
    return tone.up;
  }
  if (gain < 0) {
    return tone.down;
  }
  return tone.neutral;
}

function placePointLabel(point: { x: number; y: number }, index: number, total: number) {
  const labelWidth = 108;
  const preferAbove = point.y > padTop + 56;
  const top = preferAbove ? Math.max(4, point.y - 58) : Math.min(height - padBottom - 52, point.y + 12);
  let left = point.x - labelWidth / 2;
  if (index === 0) {
    left = Math.max(4, point.x - 8);
  } else if (index >= total - 1) {
    left = Math.min(width - labelWidth - 4, point.x - labelWidth + 8);
  } else {
    left = Math.max(4, Math.min(left, width - labelWidth - 4));
  }
  return { left, top };
}

export function CircleEvolutionPointsChart({
  period,
  points,
}: {
  /** Mantido por compatibilidade com callers; o gráfico usa só deltas de subdivisão (gain). */
  comparison?: unknown;
  period: CirclePeriod;
  points: readonly EvolutionPoint[];
}) {
  const selectable = useMemo(() => points.map((point) => point.score != null), [points]);
  const latestValidIndex = useMemo(() => {
    for (let index = points.length - 1; index >= 0; index -= 1) {
      if (points[index]?.score != null) {
        return index;
      }
    }
    return 0;
  }, [points]);
  const [userSelected, setUserSelected] = useState<number | null>(null);
  const selectedIndex = userSelected != null && selectable[userSelected] ? userSelected : latestValidIndex;

  const plotted = useMemo(() => {
    const maxValue = Math.max(10, ...points.map((point) => point.score ?? 0));
    const ticks = yTicks(maxValue);
    const topValue = ticks[ticks.length - 1] ?? maxValue;
    const stepX = points.length <= 1 ? 0 : (width - padLeft - padRight) / (points.length - 1);
    const coords = points.map((point, index) => {
      if (point.score == null) {
        return null;
      }
      const x = points.length <= 1 ? width / 2 : padLeft + stepX * index;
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
  const lastPoint = realPoints[realPoints.length - 1]!;
  const singlePoint = realPoints.length === 1;
  const latestScore = lastPoint.point.score ?? 0;
  const latestGain = lastPoint.point.gain;
  const latestGainColor = gainTone(latestGain);
  const showLatestGain = lastPoint.index > 0 && latestGain != null;
  const versusLabel = evolutionSubdivisionVersusLabel(period);
  const labelPlacement = active ? placePointLabel(active, active.index, points.length) : null;
  const activeIsFirst = active?.index === 0;
  const activeGain = active?.point.gain;
  const activeGainColor = gainTone(activeGain);
  const showFloatingLabels = period !== 'ano' || userSelected != null;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.headerSubtitle}>{evolutionChartSubtitle(period)}</Text>
          <Text style={styles.headerTotal}>{`${formatEvolutionScore(latestScore)} pts`}</Text>
        </View>
        <View style={styles.headerTrend}>
          {showLatestGain ? (
            <View
              style={[
                styles.trendPill,
                {
                  borderColor: `${latestGainColor}88`,
                  backgroundColor:
                    latestGain! > 0
                      ? 'rgba(20,48,32,0.92)'
                      : latestGain! < 0
                        ? 'rgba(48,20,20,0.92)'
                        : 'rgba(28,28,28,0.92)',
                },
              ]}>
              <Text style={[styles.trendPillText, { color: latestGainColor }]}>
                {`${latestGain! > 0 ? '↗' : latestGain! < 0 ? '↘' : '→'} ${formatEvolutionDelta(latestGain!)} pts`}
              </Text>
            </View>
          ) : (
            <View style={[styles.trendPill, styles.trendPillNeutral]}>
              <Text style={[styles.trendPillText, { color: tone.missing }]}>{evolutionInitialBucketLabel(period)}</Text>
            </View>
          )}
          <Text style={styles.headerVersus}>{showLatestGain ? versusLabel : 'Sem comparação'}</Text>
        </View>
      </View>

      <View style={styles.chartStage}>
        <Svg width="100%" viewBox={`0 0 ${width} ${height}`}>
          <Defs>
            <LinearGradient id="utimeEvolutionFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#FFD765" stopOpacity="0.55" />
              <Stop offset="45%" stopColor="#D7A83A" stopOpacity="0.18" />
              <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </LinearGradient>
            <LinearGradient id="utimeEvolutionLine" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#F4C75F" />
              <Stop offset="100%" stopColor="#FFECA8" />
            </LinearGradient>
          </Defs>

          {plotted.ticks.map((tick) => {
            const ratio = plotted.topValue <= 0 ? 0 : tick / plotted.topValue;
            const y = height - padBottom - ratio * (height - padTop - padBottom);
            return (
              <G key={`tick-${tick}`}>
                <Line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  stroke="rgba(255,239,192,0.14)"
                  strokeDasharray="4 7"
                  strokeWidth={1}
                />
                <SvgText
                  x={padLeft - 8}
                  y={y + 3}
                  fontSize={9}
                  fill="rgba(232,224,210,0.72)"
                  fontFamily={fonts.display}
                  textAnchor="end">
                  {formatEvolutionAxisTick(tick, period)}
                </SvgText>
              </G>
            );
          })}

          <Path d={area} fill="url(#utimeEvolutionFill)" />
          {realPoints.length > 1 ? (
            <>
              <Path d={line} stroke="rgba(255,210,96,0.16)" strokeWidth={10} fill="none" strokeLinecap="round" />
              <Path d={line} stroke="rgba(255,235,152,0.28)" strokeWidth={5.5} fill="none" strokeLinecap="round" />
              <Path d={line} stroke="url(#utimeEvolutionLine)" strokeWidth={2.35} fill="none" strokeLinecap="round" />
            </>
          ) : null}

          {realPoints.map(({ x, y, index }) => {
            const activePoint = active?.index === index;
            const finalPoint = index === lastPoint.index;
            const radius = finalPoint ? (singlePoint ? 6.8 : 5.6) : activePoint ? 4.6 : 3.4;
            return (
              <G key={`wrap-${index}`}>
                {finalPoint ? <Circle cx={x} cy={y} r={singlePoint ? 14 : 11} fill="rgba(255,223,124,0.14)" /> : null}
                <Circle
                  cx={x}
                  cy={y}
                  r={radius}
                  fill={tone.white}
                  stroke={tone.gold}
                  strokeWidth={finalPoint || activePoint ? 2 : 1.5}
                />
              </G>
            );
          })}

          {points.map((point, index) => {
            const x = points.length <= 1 ? width / 2 : padLeft + ((width - padLeft - padRight) / (points.length - 1)) * index;
            const activeLabel = active?.index === index;
            return (
              <SvgText
                key={`label-${point.key}`}
                x={x}
                y={height - 10}
                fontSize={period === 'mes' ? 8.5 : period === 'ano' ? 8.5 : 10}
                fill={activeLabel ? '#FFF2BA' : '#C9C2B0'}
                fontFamily={fonts.display}
                textAnchor="middle">
                {evolutionAxisLabel(period, point, index)}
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
              onPress={() => selectable[index] && setUserSelected(index)}
              style={styles.hitArea}
            />
          ))}
        </View>

        {active && labelPlacement && showFloatingLabels ? (
          <View
            pointerEvents="none"
            style={[
              styles.pointLabel,
              {
                left: `${(labelPlacement.left / width) * 100}%`,
                top: labelPlacement.top,
              },
            ]}>
            <Text style={styles.pointScore}>{formatEvolutionScore(active.point.score)}</Text>
            {activeIsFirst ? (
              <Text style={styles.pointInitial}>{evolutionInitialBucketLabel(period)}</Text>
            ) : (
              <>
                <Text style={[styles.pointDelta, { color: activeGainColor }]}>
                  {`${(activeGain ?? 0) > 0 ? '↗' : (activeGain ?? 0) < 0 ? '↘' : '→'} ${formatEvolutionDelta(activeGain ?? 0)}`}
                </Text>
                <Text style={styles.pointVersus}>{versusLabel}</Text>
              </>
            )}
          </View>
        ) : null}
      </View>

      <Text style={styles.footer}>{evolutionChartFooter(period)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', gap: 8 },
  emptyCard: { minHeight: 180, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#BEB6A4', fontFamily: fonts.text, fontSize: 13, textAlign: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 4,
  },
  headerCopy: { flex: 1, gap: 2 },
  headerSubtitle: {
    color: '#D8D0C4',
    fontFamily: fonts.text,
    fontSize: 11,
    fontStyle: 'italic',
    lineHeight: 14,
  },
  headerTotal: {
    color: '#FFE089',
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: 0.3,
  },
  headerTrend: { alignItems: 'flex-end', gap: 3, maxWidth: '46%' },
  trendPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  trendPillNeutral: {
    borderColor: 'rgba(232,212,170,0.45)',
    backgroundColor: 'rgba(18,16,12,0.92)',
  },
  trendPillText: {
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 0.3,
    lineHeight: 13,
  },
  headerVersus: {
    color: '#A8A29A',
    fontFamily: fonts.text,
    fontSize: 10,
    lineHeight: 12,
    textAlign: 'right',
  },
  chartStage: { width: '100%', position: 'relative' },
  hitRow: {
    position: 'absolute',
    inset: 0,
    flexDirection: 'row',
    paddingBottom: 18,
  },
  hitArea: { flex: 1 },
  pointLabel: {
    position: 'absolute',
    width: 108,
    alignItems: 'center',
    gap: 1,
  },
  pointScore: {
    color: '#FFFFFF',
    fontFamily: fonts.display,
    fontSize: 15,
    lineHeight: 17,
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowRadius: 6,
  },
  pointDelta: {
    fontFamily: fonts.display,
    fontSize: 12,
    lineHeight: 14,
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowRadius: 6,
  },
  pointVersus: {
    color: '#B8B0A4',
    fontFamily: fonts.text,
    fontSize: 9,
    lineHeight: 11,
  },
  pointInitial: {
    color: '#E8D4AA',
    fontFamily: fonts.text,
    fontSize: 10,
    lineHeight: 12,
  },
  footer: {
    color: '#A8A29A',
    fontFamily: fonts.text,
    fontSize: 11,
    fontStyle: 'italic',
    lineHeight: 14,
    textAlign: 'center',
    paddingHorizontal: 6,
  },
});
