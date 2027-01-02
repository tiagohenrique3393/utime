import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { evo } from '@/components/evolution-palette';
import { useReducedMotion } from '@/components/motion';
import { fonts } from '@/constants/theme';
import { levelArt } from '@/lib/evolution-assets';
import {
  PATH_X,
  badgeInsight,
  chartXpLabel,
  nameOnRight,
  pathProgress,
  sampleCurve,
  slicePolyline,
  svgPath,
} from '@/lib/trajectory-visual';
import { levelIds, levelLabel, levelLockedForPlan, levelName, type LevelId } from '@/lib/xp-rules';

const DRAW = 800;
const LABEL_W = 74;
const ROW = 46;
function GoldLock({ size = 26 }: { size?: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.lockOrb, { width: size + 30, height: size + 30, borderRadius: 40 }]}>
      <Svg width={size} height={size} viewBox="0 0 18 20">
        <Path d="M5 8.2V6.1a4 4 0 0 1 8 0v2.1" fill="none" stroke="#F0D7A2" strokeWidth={1.6} strokeLinecap="round" />
        <Path d="M2.4 8h13.2c1.2 0 2.2 1 2.2 2.2v5.2c0 1.2-1 2.2-2.2 2.2H2.4C1.2 17.6.2 16.6.2 15.4v-5.2C.2 9 1.2 8 2.4 8z" fill="#C9A15A" />
        <Path d="M9 11.2v3.1" stroke="#3A2A12" strokeWidth={1.3} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

export function ZenithPath({
  balance,
  premium,
  current,
  selected,
  onSelect,
  onPremium,
}: {
  balance: number;
  premium: boolean;
  current: LevelId;
  selected: LevelId;
  onSelect: (level: LevelId) => void;
  onPremium: () => void;
}) {
  const [width, setWidth] = useState(0);
  const windowWidth = useWindowDimensions().width;
  const compact = windowWidth < 360;
  const reduced = useReducedMotion();
  const [draw, setDraw] = useState(0);
  const started = useRef(false);
  const progress = pathProgress(balance, premium);
  const height = ROW * 10 + 18;
  const fitted = width > 0 ? Math.min(width, Math.max(0, windowWidth - 68)) : 0;
  const plotW = Math.max(0, fitted - LABEL_W - 4);
  const insight = badgeInsight(selected, balance, premium);

  const layout = useMemo(() => {
    if (plotW <= 0) {
      return null;
    }
    const top = 16;
    const usable = height - 32;
    const step = usable / 9;
    const points = levelIds.map((level) => ({
      level,
      x: Math.min(plotW - 30, Math.max(22, PATH_X[level - 1] * plotW)),
      y: top + (10 - level) * step,
    }));
    const curve = sampleCurve(
      points.map(({ x, y }) => ({ x, y })),
      16,
    );
    const shown = progress.hasLine ? progress.t * draw : 0;
    const sliced = slicePolyline(curve, shown);
    return { points, curve, sliced };
  }, [draw, height, plotW, progress.hasLine, progress.t]);

  useEffect(() => {
    if (plotW <= 0) {
      return;
    }
    if (reduced || started.current) {
      const frame = requestAnimationFrame(() => setDraw(1));
      started.current = true;
      return () => cancelAnimationFrame(frame);
    }
    started.current = true;
    const begin = Date.now();
    let frame = 0;
    const step = () => {
      const next = Math.min(1, (Date.now() - begin) / DRAW);
      setDraw(next);
      if (next < 1) {
        frame = requestAnimationFrame(step);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [plotW, reduced]);

  const lockedTop = layout ? (layout.points.find((item) => item.level === 3)?.y ?? 0) + 18 : 0;

  return (
      <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ minHeight: height + 78, width: '100%', overflow: 'hidden' }}>
      <View style={[styles.plot, { height }]}>
        {layout
          ? levelIds.map((level) => {
              const point = layout.points[level - 1];
              return (
                <View key={`guide-${level}`} pointerEvents="none" style={[styles.guideRow, { top: point.y - 8 }]}>
                  <Text style={styles.xpLabel}>{chartXpLabel(level)}</Text>
                </View>
              );
            })
          : null}
        {layout ? (
          <View style={[styles.canvas, { left: LABEL_W, width: plotW, height }]}>
            <Svg width={plotW} height={height}>
              {layout.points.map((point) => (
                <Line
                  key={`dash-${point.level}`}
                  x1={0}
                  x2={plotW}
                  y1={point.y}
                  y2={point.y}
                  stroke="rgba(235, 209, 163, 0.16)"
                  strokeDasharray="2 6"
                />
              ))}
              {layout.sliced.path.length > 1 ? (
                <>
                  <Path d={svgPath(layout.sliced.path)} fill="none" stroke="rgba(232, 196, 120, 0.28)" strokeWidth={6} strokeLinecap="round" />
                  <Path d={svgPath(layout.sliced.path)} fill="none" stroke="#E8C478" strokeWidth={2.2} strokeLinecap="round" />
                  {layout.sliced.tip ? <Circle cx={layout.sliced.tip.x} cy={layout.sliced.tip.y} r={3.4} fill="#F6E2B3" /> : null}
                </>
              ) : null}
            </Svg>
            {layout.points.map((point) => {
              const locked = levelLockedForPlan(point.level, premium);
              const isCurrent = point.level === current;
              const size = isCurrent ? (compact ? 30 : 36) : compact ? 24 : 30;
              const right = nameOnRight(point.level);
              const name = (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.levelName,
                    isCurrent && styles.levelNameCurrent,
                    point.level === 10 && styles.levelNameZenith,
                    locked && styles.levelNameLocked,
                    compact && styles.levelNameCompact,
                    right ? styles.nameRight : styles.nameLeft,
                  ]}>
                  {levelName(point.level)}
                </Text>
              );
              const art = (
                <View style={styles.mark}>
                  {isCurrent ? <View style={styles.currentGlow} /> : null}
                  {point.level === 10 && premium ? <View style={styles.zenithRing} /> : null}
                  <Image
                    source={levelArt[point.level]}
                    blurRadius={locked ? 10 : 0}
                    contentFit="contain"
                    style={{ width: size, height: size, opacity: locked ? 0.55 : 1 }}
                  />
                </View>
              );
              return (
                <View
                  key={point.level}
                  style={[styles.levelRow, { top: point.y - 22, pointerEvents: locked ? 'none' : 'box-none' }]}
                  {...(locked ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true } : null)}>
                  <View style={[styles.nameCol, { width: Math.max(0, point.x - 22) }]}>{right ? null : name}</View>
                  {locked ? (
                    <View style={styles.badgeSlotStatic}>{art}</View>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${levelLabel(point.level)}${isCurrent ? ', nível atual' : ''}`}
                      onPress={() => onSelect(point.level)}
                      style={styles.hit}>
                      {art}
                    </Pressable>
                  )}
                  <View style={styles.nameColGrow}>{right ? name : null}</View>
                </View>
              );
            })}
            {!premium ? (
              <View pointerEvents="box-none" style={[styles.lockLayer, { height: Math.max(148, lockedTop) }]}>
                <View pointerEvents="none" style={styles.lockFrost} />
                <View style={styles.lockCopy}>
                  <GoldLock />
                  <Text style={styles.lockTitle}>CONTINUE ATÉ O ZÊNITE</Text>
                  <Text style={styles.lockText}>O Premium libera mais 8 níveis.</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel="Ver Premium" onPress={onPremium} style={styles.lockButton}>
                    <Text style={styles.lockButtonLabel}>VER PREMIUM</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
      <View style={styles.insight}>
        <Image source={levelArt[insight.level]} contentFit="contain" style={styles.insightArt} />
        <View style={styles.insightCopy}>
          <Text style={styles.insightTitle}>{insight.title}</Text>
          <Text style={styles.insightDetail}>
            {insight.tone === 'current' ? `${insight.detail} · Toque nas insígnias para ver as metas.` : insight.detail}
          </Text>
        </View>
        <Text style={[styles.insightStatus, insight.tone === 'current' && styles.insightAtual]}>{insight.tone === 'current' ? 'Atual' : insight.status}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { width: '100%', position: 'relative' },
  guideRow: { position: 'absolute', left: 0, right: 0, height: 16, justifyContent: 'center' },
  xpLabel: { width: LABEL_W - 6, color: evo.green, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.2 },
  canvas: { position: 'absolute', top: 0, overflow: 'hidden' },
  levelRow: { position: 'absolute', left: 0, right: 0, height: 44, flexDirection: 'row', alignItems: 'center' },
  nameCol: { justifyContent: 'center', paddingRight: 6, overflow: 'hidden' },
  nameColGrow: { flex: 1, minWidth: 0, justifyContent: 'center', paddingLeft: 6, overflow: 'hidden' },
  badgeSlotStatic: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  hit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  nameRight: { textAlign: 'left' },
  nameLeft: { textAlign: 'right' },
  mark: { alignItems: 'center', justifyContent: 'center' },
  currentGlow: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(102, 239, 170, 0.16)',
    boxShadow: '0 0 16px rgba(102, 239, 170, 0.45)',
  },
  zenithRing: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(235, 209, 163, 0.7)',
  },
  levelName: { color: evo.text, fontFamily: fonts.display, fontSize: 13, lineHeight: 16 },
  levelNameCompact: { fontSize: 11, lineHeight: 14 },
  levelNameCurrent: { color: evo.green, fontSize: 14 },
  levelNameZenith: { color: evo.gold },
  levelNameLocked: { opacity: 0.28 },
  lockLayer: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  lockFrost: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(6, 6, 8, 0.42)' },
  lockCopy: { alignItems: 'center', gap: 8, paddingHorizontal: 16, zIndex: 2 },
  lockOrb: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(232, 196, 120, 0.7)',
    backgroundColor: 'rgba(18, 14, 10, 0.72)',
  },
  lockTitle: { color: evo.text, fontFamily: fonts.display, fontSize: 18, letterSpacing: 0.8, textAlign: 'center' },
  lockText: { color: evo.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  lockButton: {
    marginTop: 4,
    minHeight: 44,
    minWidth: 168,
    borderRadius: 999,
    backgroundColor: '#E8D3A4',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  lockButtonLabel: { color: evo.ink, fontFamily: fonts.display, fontSize: 14, letterSpacing: 1 },
  insight: {
    marginTop: 8,
    minHeight: 56,
    borderTopWidth: 1,
    borderTopColor: evo.lineSoft,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  insightArt: { width: 28, height: 28 },
  insightCopy: { flex: 1, minWidth: 0 },
  insightTitle: { color: evo.gold, fontFamily: fonts.display, fontSize: 13, letterSpacing: 0.6 },
  insightDetail: { color: evo.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 16 },
  insightStatus: { color: evo.gold, fontFamily: fonts.display, fontSize: 13, maxWidth: 110, textAlign: 'right' },
  insightAtual: { color: evo.green },
});
