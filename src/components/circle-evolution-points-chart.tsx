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
  evolutionYAxisTicks,
  formatEvolutionAxisTick,
  formatEvolutionDelta,
  formatEvolutionScore,
  monthEvolutionAxisX,
  type EvolutionPoint,
} from '@/lib/circle-evolution';

const width = 332;
const height = 210;
const padLeft = 40;
const padRight = 18;
const padTop = 56;
const padBottom = 36;

const tone = {
  up: '#5CFF9A',
  down: '#FF6B6B',
  missing: '#E8D4AA',
  neutral: '#A8A29A',
  gold: '#FFD765',
  goldHot: '#FFECA8',
  white: '#FFF8EA',
  ink: '#0B0B0B',
} as const;

/** Segmentos estritamente lineares (sem curvas monotone/bézier). */
function linearPath(points: { x: number; y: number }[]) {
  if (points.length === 0) {
    return '';
  }
  if (points.length === 1) {
    return `M ${points[0]!.x} ${points[0]!.y}`;
  }
  let path = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let index = 1; index < points.length; index += 1) {
    const point = points[index]!;
    path += ` L ${point.x} ${point.y}`;
  }
  return path;
}

/** Area fill apenas com ≥2 pontos — sem barra vertical sob ponto único. */
function areaPath(points: { x: number; y: number }[]) {
  if (points.length < 2) {
    return '';
  }
  const baseline = height - padBottom;
  return `${linearPath(points)} L ${points[points.length - 1]!.x} ${baseline} L ${points[0]!.x} ${baseline} Z`;
}

function placeCallout(point: { x: number; y: number }, index: number, total: number) {
  const labelWidth = 112;
  const preferAbove = point.y > padTop + 48;
  const top = preferAbove ? Math.max(2, point.y - 62) : Math.min(height - padBottom - 58, point.y + 10);
  let left = point.x - labelWidth / 2;
  if (index === 0) {
    left = Math.max(padLeft - 8, point.x - 16);
  } else if (index >= total - 1) {
    left = Math.min(width - labelWidth - 2, point.x - labelWidth + 20);
  } else {
    left = Math.max(4, Math.min(left, width - labelWidth - 4));
  }
  return { left, top, width: labelWidth };
}

function scoreY(score: number, topValue: number) {
  const ratio = topValue <= 0 ? 0 : score / topValue;
  return height - padBottom - ratio * (height - padTop - padBottom);
}

export function CircleEvolutionPointsChart({
  period,
  points,
}: {
  /** Mantido por compatibilidade; o gráfico usa só deltas de subdivisão. */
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
    const ticks = evolutionYAxisTicks(maxValue);
    const topValue = ticks[ticks.length - 1] ?? maxValue;
    const monthAxis =
      period === 'mes'
        ? monthEvolutionAxisX({ weekCount: points.length, chartWidth: width, padLeft, padRight })
        : null;
    const stepX = points.length <= 1 ? 0 : (width - padLeft - padRight) / (points.length - 1);

    const coords = points.map((point, index) => {
      if (point.score == null) {
        return null;
      }
      const x = monthAxis
        ? monthAxis.weekX(index)
        : points.length <= 1
          ? width / 2
          : padLeft + stepX * index;
      const y = scoreY(point.score, topValue);
      return { x, y, point, index };
    });

    // Mês: âncora visual 0 à esquerda de Semana 1 — só apresentação, sem marcador/cálculo.
    const hasRealScore = coords.some((item) => item != null && (item.point.score ?? 0) > 0);
    const visualOrigin =
      monthAxis && hasRealScore
        ? { x: monthAxis.originX, y: scoreY(0, topValue), isOrigin: true as const }
        : null;

    return { coords, ticks, topValue, monthAxis, stepX, visualOrigin };
  }, [period, points]);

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

  // Trajetória desenhada: origem visual (mês) + pontos reais — nunca ponto isolado com score>0.
  const drawPoints: { x: number; y: number }[] = plotted.visualOrigin
    ? [plotted.visualOrigin, ...realPoints]
    : realPoints;
  const line = linearPath(drawPoints);
  const area = areaPath(drawPoints);
  const lastPoint = realPoints[realPoints.length - 1]!;
  const versusLabel = evolutionSubdivisionVersusLabel(period);
  const calloutPlacement = active ? placeCallout(active, active.index, points.length) : null;
  const activeDelta = active?.point.delta;
  const showDelta = activeDelta != null;

  return (
    <View style={styles.wrap}>
      <Text style={styles.subtitle}>{evolutionChartSubtitle(period)}</Text>

      <View style={styles.chartStage}>
        <Svg width="100%" viewBox={`0 0 ${width} ${height}`}>
          <Defs>
            <LinearGradient id="utimeEvolutionFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#FFD765" stopOpacity="0.38" />
              <Stop offset="55%" stopColor="#D7A83A" stopOpacity="0.12" />
              <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </LinearGradient>
          </Defs>

          {plotted.ticks.map((tick) => {
            const y = scoreY(tick, plotted.topValue);
            return (
              <G key={`tick-${tick}`}>
                <Line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  stroke="rgba(255,239,192,0.12)"
                  strokeDasharray="3 6"
                  strokeWidth={1}
                />
                <SvgText
                  x={padLeft - 8}
                  y={y + 3}
                  fontSize={9}
                  fill="rgba(232,224,210,0.68)"
                  fontFamily={fonts.display}
                  textAnchor="end">
                  {formatEvolutionAxisTick(tick, period)}
                </SvgText>
              </G>
            );
          })}

          {drawPoints.length >= 2 ? <Path d={area} fill="url(#utimeEvolutionFill)" /> : null}
          {drawPoints.length > 1 ? (
            <>
              {/* Brilho discreto — sem neon intenso */}
              <Path d={line} stroke="rgba(255,215,101,0.18)" strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <Path d={line} stroke={tone.gold} strokeWidth={1.85} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : null}

          {/* Marcadores só nos pontos registrados — âncora 0 sem bolinha. */}
          {realPoints.map(({ x, y, index }) => {
            const activePoint = active?.index === index;
            const finalPoint = index === lastPoint.index;
            const radius = finalPoint || activePoint ? 4.4 : 3.2;
            return (
              <G key={`wrap-${index}`}>
                {finalPoint ? (
                  <Circle cx={x} cy={y} r={radius + 5} fill="rgba(255, 215, 101, 0.16)" />
                ) : null}
                <Circle
                  cx={x}
                  cy={y}
                  r={radius}
                  fill={tone.white}
                  stroke={tone.gold}
                  strokeWidth={finalPoint || activePoint ? 1.7 : 1.35}
                />
              </G>
            );
          })}

          {points.map((point, index) => {
            const x = plotted.monthAxis
              ? plotted.monthAxis.weekX(index)
              : points.length <= 1
                ? width / 2
                : padLeft + plotted.stepX * index;
            const activeLabel = active?.index === index;
            return (
              <SvgText
                key={`label-${point.key}`}
                x={x}
                y={height - 12}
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

        {/* Callout vertical no padrão semanal: score + pill +/- + versus — sem caixa/borda externa. */}
        {active && calloutPlacement ? (
          <View
            pointerEvents="none"
            style={[
              styles.callout,
              {
                left: `${(calloutPlacement.left / width) * 100}%`,
                top: calloutPlacement.top,
                width: calloutPlacement.width,
              },
            ]}>
            <Text style={styles.calloutScore}>{`${formatEvolutionScore(active.point.score)} pts`}</Text>
            {showDelta ? (
              <>
                <View
                  style={[
                    styles.deltaPill,
                    {
                      backgroundColor:
                        activeDelta! > 0 ? tone.up : activeDelta! < 0 ? tone.down : 'rgba(168,162,154,0.92)',
                    },
                  ]}>
                  <Text style={styles.deltaPillText}>
                    {`${activeDelta! > 0 ? '↗' : activeDelta! < 0 ? '↘' : '→'} ${formatEvolutionDelta(activeDelta!)} pts`}
                  </Text>
                </View>
                <Text style={styles.calloutVersus}>{versusLabel}</Text>
              </>
            ) : (
              <Text style={styles.calloutInitial}>{evolutionInitialBucketLabel(period)}</Text>
            )}
          </View>
        ) : null}
      </View>

      <View style={styles.footerRule} />
      <Text style={styles.footer}>{evolutionChartFooter(period)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', gap: 6 },
  emptyCard: { minHeight: 180, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#BEB6A4', fontFamily: fonts.text, fontSize: 13, textAlign: 'center' },
  subtitle: {
    color: '#D8D0C4',
    fontFamily: fonts.text,
    fontSize: 11,
    fontStyle: 'italic',
    lineHeight: 14,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  chartStage: { width: '100%', position: 'relative' },
  hitRow: {
    position: 'absolute',
    inset: 0,
    flexDirection: 'row',
    paddingBottom: 18,
  },
  hitArea: { flex: 1 },
  callout: {
    position: 'absolute',
    alignItems: 'center',
    gap: 3,
  },
  calloutScore: {
    color: '#FFE089',
    fontFamily: fonts.display,
    fontSize: 14,
    lineHeight: 16,
    letterSpacing: 0.2,
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowRadius: 5,
  },
  deltaPill: {
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  deltaPillText: {
    color: tone.ink,
    fontFamily: fonts.display,
    fontSize: 11,
    lineHeight: 13,
    letterSpacing: 0.2,
  },
  calloutVersus: {
    color: '#E8E2D8',
    fontFamily: fonts.text,
    fontSize: 9,
    fontStyle: 'italic',
    lineHeight: 11,
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowRadius: 4,
  },
  calloutInitial: {
    color: '#E8D4AA',
    fontFamily: fonts.text,
    fontSize: 10,
    fontStyle: 'italic',
    lineHeight: 12,
  },
  footerRule: {
    alignSelf: 'center',
    width: '88%',
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(232,200,142,0.55)',
    marginTop: 2,
  },
  footer: {
    color: '#C9B88A',
    fontFamily: fonts.text,
    fontSize: 11,
    fontStyle: 'italic',
    lineHeight: 14,
    textAlign: 'center',
    paddingHorizontal: 6,
  },
});
