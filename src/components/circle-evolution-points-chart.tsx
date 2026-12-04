import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { fonts } from '@/constants/theme';
import type { CirclePeriod } from '@/lib/circle';
import {
  evolutionComparisonState,
  evolutionPointHeadline,
  formatEvolutionDelta,
  formatEvolutionScore,
  type EvolutionComparison,
  type EvolutionPoint,
} from '@/lib/circle-evolution';

const width = 332;
const height = 184;
const padLeft = 22;
const padRight = 16;
const padTop = 22;
const padBottom = 34;
const bubbleWidth = 140;
const bubbleHeight = 48;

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
    // Áreas de 1 ponto: faixa estreita sob o marcador, sem inventar curva.
    return `M ${point.x - 10} ${point.y} L ${point.x + 10} ${point.y} L ${point.x + 10} ${baseline} L ${point.x - 10} ${baseline} Z`;
  }
  const baseline = height - padBottom;
  return `${monotonePath(points)} L ${points[points.length - 1]!.x} ${baseline} L ${points[0]!.x} ${baseline} Z`;
}

function yTicks(maxValue: number) {
  const top = Math.max(10, Math.ceil(maxValue / 20) * 20);
  return [0, top * 0.33, top * 0.66, top].map((value) => Math.round(value * 10) / 10);
}

function placeEndBubble(last: { x: number; y: number }, realCount: number) {
  const gap = 12;
  const maxLeft = width - bubbleWidth - 6;
  const maxTop = height - padBottom - bubbleHeight - 4;

  if (realCount === 1) {
    // Ponto único costuma ficar à esquerda (S1 / início): bolha à direita, sem cobrir o brilho.
    const rightLeft = Math.min(last.x + gap + 10, maxLeft);
    if (rightLeft >= last.x + 16) {
      return {
        left: Math.max(6, rightLeft),
        top: Math.max(6, Math.min(last.y - bubbleHeight / 2, maxTop)),
      };
    }
    const below = last.y + gap + 6;
    if (below <= maxTop) {
      return {
        left: Math.max(6, Math.min(last.x - bubbleWidth / 2, maxLeft)),
        top: below,
      };
    }
    return {
      left: Math.max(6, Math.min(last.x - bubbleWidth / 2, maxLeft)),
      top: Math.max(6, last.y - bubbleHeight - gap),
    };
  }

  // Série com N pontos: preferir acima-esquerda do último ponto; se colidir, desce ou empurra.
  let left = Math.max(6, Math.min(last.x - bubbleWidth - gap, maxLeft));
  let top = Math.max(6, last.y - bubbleHeight - gap);

  const overlapsPoint = left < last.x + 10 && left + bubbleWidth > last.x - 10 && top < last.y + 10 && top + bubbleHeight > last.y - 10;
  if (overlapsPoint || top + bubbleHeight > last.y - 8) {
    const below = last.y + gap;
    if (below <= maxTop) {
      top = below;
      left = Math.max(6, Math.min(last.x - bubbleWidth - gap, maxLeft));
    } else {
      left = Math.max(6, Math.min(last.x - bubbleWidth - gap, maxLeft));
      top = Math.max(6, Math.min(last.y - bubbleHeight - gap, maxTop));
      if (left + bubbleWidth > last.x - 8) {
        left = Math.max(6, last.x - bubbleWidth - gap);
      }
    }
  }

  return { left, top };
}

export function CircleEvolutionPointsChart({
  comparison,
  period,
  points,
}: {
  comparison?: EvolutionComparison;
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
  const selectedIndex =
    userSelected != null && selectable[userSelected] ? userSelected : latestValidIndex;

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
  const comparisonState = comparison ? evolutionComparisonState(comparison) : 'missing';
  const bubble = placeEndBubble(lastPoint, realPoints.length);
  const singlePoint = realPoints.length === 1;

  return (
    <View style={styles.wrap}>
      <Svg width="100%" viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id="utimeEvolutionFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#FFD765" stopOpacity="0.62" />
            <Stop offset="50%" stopColor="#D7A83A" stopOpacity="0.2" />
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
        {realPoints.length > 1 ? (
          <>
            <Path d={line} stroke="rgba(255,210,96,0.18)" strokeWidth={11} fill="none" strokeLinecap="round" />
            <Path d={line} stroke="rgba(255,235,152,0.28)" strokeWidth={6} fill="none" strokeLinecap="round" />
            <Path d={line} stroke="url(#utimeEvolutionLine)" strokeWidth={2.4} fill="none" strokeLinecap="round" />
          </>
        ) : null}

        {realPoints.map(({ x, y, index }) => {
          const activePoint = active?.index === index;
          const finalPoint = index === lastPoint.index;
          const radius = finalPoint ? (singlePoint ? 7.4 : 5.8) : activePoint ? 4.8 : 3.6;
          return (
            <G key={`wrap-${index}`}>
              {finalPoint ? <Circle cx={x} cy={y} r={singlePoint ? 16 : 10} fill="rgba(255,223,124,0.16)" /> : null}
              {finalPoint ? <Circle cx={x} cy={y} r={singlePoint ? 11 : 7} fill="rgba(255,223,124,0.28)" /> : null}
              <Circle
                cx={x}
                cy={y}
                r={radius}
                fill={finalPoint || activePoint ? '#FFF2BA' : '#FFD765'}
                stroke="#1A1206"
                strokeWidth={1.3}
              />
              {finalPoint ? <Circle cx={x} cy={y} r={Math.max(2.2, radius * 0.35)} fill="#FFE9A0" /> : null}
            </G>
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
              {period === 'mes' ? `S${String(index + 1)}` : point.label}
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

      <View
        pointerEvents="none"
        style={[styles.endBubble, { left: `${(bubble.left / width) * 100}%`, top: bubble.top }]}>
        <Text style={styles.endBubbleTitle}>
          {comparisonState === 'valid' ? formatEvolutionDelta(comparison?.delta ?? 0) : 'Sem comparação'}
        </Text>
        <Text style={styles.endBubbleCopy}>
          {comparisonState === 'valid'
            ? `${comparison?.percent! > 0 ? '+' : ''}${new Intl.NumberFormat('pt-BR', {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              }).format(comparison?.percent ?? 0)}% no período`
            : comparisonState === 'zero-base'
              ? 'Sem pontuação anterior'
              : 'Sem histórico equivalente'}
        </Text>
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
  wrap: { width: '100%', position: 'relative' },
  emptyCard: { minHeight: 180, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#BEB6A4', fontFamily: fonts.text, fontSize: 13, textAlign: 'center' },
  hitRow: {
    position: 'absolute',
    inset: 0,
    flexDirection: 'row',
    paddingBottom: 18,
  },
  hitArea: { flex: 1 },
  endBubble: {
    position: 'absolute',
    width: bubbleWidth,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,215,101,0.48)',
    backgroundColor: 'rgba(12,10,8,0.94)',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  endBubbleTitle: {
    color: '#FFE089',
    fontFamily: fonts.display,
    fontSize: 14,
    letterSpacing: 0.4,
  },
  endBubbleCopy: {
    color: '#EEE4CD',
    fontFamily: fonts.text,
    fontSize: 10,
    lineHeight: 13,
  },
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
