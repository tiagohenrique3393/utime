import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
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
  sliceSegments,
} from '@/lib/trajectory-visual';
import { levelIds, levelLabel, levelLockedForPlan, levelName, type LevelId } from '@/lib/xp-rules';

const DRAW = 800;
const LABEL_W = 72;
const ROW = 50;
const SPARKS = [
  { x: 0.22, y: 0.86, r: 1.1 },
  { x: 0.38, y: 0.74, r: 0.8 },
  { x: 0.48, y: 0.62, r: 1.2 },
  { x: 0.58, y: 0.5, r: 0.9 },
  { x: 0.66, y: 0.38, r: 1.1 },
  { x: 0.54, y: 0.3, r: 0.8 },
  { x: 0.74, y: 0.2, r: 1 },
  { x: 0.84, y: 0.1, r: 0.9 },
];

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
  const reducedMotion = useReducedMotion();
  const reduced =
    reducedMotion ||
    (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [draw, setDraw] = useState(reduced ? 1 : 0);
  const started = useRef(false);
  const progress = pathProgress(balance, premium);
  const height = ROW * 10 + 22;
  const fitted = width > 0 ? Math.min(width, Math.max(0, windowWidth - 68)) : 0;
  const plotW = Math.max(0, fitted - LABEL_W - 4);
  const insight = badgeInsight(selected, balance, premium);
  const badgePad = compact ? 20 : 24;

  const layout = useMemo(() => {
    if (plotW <= 0) {
      return null;
    }
    const top = 22;
    const usable = height - 44;
    const step = usable / 9;
    const points = levelIds.map((level) => ({
      level,
      x: Math.min(plotW - badgePad, Math.max(badgePad, PATH_X[level - 1] * plotW)),
      y: top + (10 - level) * step,
    }));
    const earned = progress.completed + progress.frac;
    const shown = progress.hasLine ? earned * draw : 0;
    const completed = Math.min(9, Math.floor(shown + 1e-6));
    const frac = Math.max(0, shown - completed);
    const sliced = sliceSegments(
      points.map(({ x, y }) => ({ x, y })),
      completed,
      frac,
      18,
    );
    return { points, sliced };
  }, [badgePad, draw, height, plotW, progress.completed, progress.frac, progress.hasLine]);

  useEffect(() => {
    if (plotW <= 0) {
      return;
    }
    if (reduced || started.current) {
      setDraw(1);
      started.current = true;
      return;
    }
    started.current = true;
    setDraw(0);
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
    const done = setTimeout(() => setDraw(1), DRAW + 80);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(done);
    };
  }, [plotW, reduced]);

  const bronze = layout?.points.find((item) => item.level === 2);
  const lockBottom = bronze ? Math.max(96, height - (bronze.y - 36)) : 0;

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ minHeight: height + 78, width: '100%', overflow: 'hidden' }}>
      <View style={[styles.plot, { height }]}>
        {layout
          ? levelIds.map((level) => {
              const point = layout.points[level - 1];
              const locked = levelLockedForPlan(level, premium);
              if (locked) {
                return null;
              }
              return (
                <View key={`guide-${level}`} pointerEvents="none" style={[styles.guideRow, { top: point.y - 8 }]}>
                  <Text style={styles.xpLabel}>{chartXpLabel(level)}</Text>
                </View>
              );
            })
          : null}
        {layout && !premium ? (
          <View pointerEvents="none" style={[styles.lockedBlur, { height: Math.max(0, height - lockBottom) }, Platform.OS === 'web' ? styles.lockedBlurWeb : null]}>
            {levelIds.map((level) => {
              if (!levelLockedForPlan(level, premium)) {
                return null;
              }
              const point = layout.points[level - 1];
              return (
                <View key={`locked-guide-${level}`} style={[styles.guideRow, { top: point.y - 8 }]}>
                  <Text style={[styles.xpLabel, styles.lockedXp]}>{chartXpLabel(level)}</Text>
                </View>
              );
            })}
            <View style={[styles.canvas, { left: LABEL_W, width: plotW, height }]}>
              {layout.points.map((point) => {
                if (!levelLockedForPlan(point.level, premium)) {
                  return null;
                }
                return <LockedMark key={`locked-${point.level}`} point={point} plotW={plotW} compact={compact} />;
              })}
            </View>
            <View pointerEvents="none" style={styles.lockVeil} />
          </View>
        ) : null}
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
                  stroke={levelLockedForPlan(point.level, premium) ? 'rgba(235, 209, 163, 0.06)' : 'rgba(235, 209, 163, 0.16)'}
                  strokeDasharray="2 6"
                />
              ))}
              {SPARKS.map((spark, index) => (
                <Circle
                  key={`spark-${index}`}
                  cx={spark.x * plotW}
                  cy={spark.y * height}
                  r={spark.r}
                  fill="rgba(240, 215, 162, 0.55)"
                />
              ))}
              {layout.sliced.path.length > 1 ? (
                <>
                  <Path d={svgPathSafe(layout.sliced.path)} fill="none" stroke="rgba(240, 208, 144, 0.38)" strokeWidth={8} strokeLinecap="round" />
                  <Path d={svgPathSafe(layout.sliced.path)} fill="none" stroke="#F0D090" strokeWidth={3.2} strokeLinecap="round" />
                  {layout.sliced.tip ? <Circle cx={layout.sliced.tip.x} cy={layout.sliced.tip.y} r={4.5} fill="#F6E2B3" /> : null}
                </>
              ) : null}
            </Svg>
            {layout.points.map((point) => {
              const locked = levelLockedForPlan(point.level, premium);
              if (locked) {
                return null;
              }
              const isCurrent = point.level === current;
              const size = isCurrent ? (compact ? 32 : 36) : compact ? 26 : 30;
              return (
                <LevelMark
                  key={point.level}
                  point={point}
                  plotW={plotW}
                  compact={compact}
                  size={size}
                  current={isCurrent}
                  onPress={() => onSelect(point.level)}
                />
              );
            })}
          </View>
        ) : null}
        {!premium && layout ? (
          <View pointerEvents="box-none" style={[styles.lockLayer, { height: Math.max(180, height - lockBottom) }]}>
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
      <View style={styles.insight}>
        <Image source={levelArt[insight.level]} contentFit="contain" style={styles.insightArt} />
        <View style={styles.insightCopy}>
          <Text style={styles.insightTitle}>{insight.title}</Text>
          <Text numberOfLines={compact ? 2 : 1} style={styles.insightDetail}>
            {insight.tone === 'current' ? 'Toque nas insígnias para ver as metas.' : insight.detail}
          </Text>
        </View>
        <Text numberOfLines={1} style={[styles.insightStatus, insight.tone === 'current' && styles.insightAtual]}>
          {insight.tone === 'current' ? 'Atual' : insight.status}
        </Text>
      </View>
    </View>
  );
}

function svgPathSafe(points: readonly { x: number; y: number }[]) {
  if (points.length === 0) {
    return '';
  }
  return points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(' ');
}

function LevelMark({
  point,
  plotW,
  compact,
  size,
  current,
  onPress,
}: {
  point: { level: LevelId; x: number; y: number };
  plotW: number;
  compact: boolean;
  size: number;
  current: boolean;
  onPress: () => void;
}) {
  const right = nameOnRight(point.level);
  const nameWidth = Math.max(point.level === 7 ? 92 : 64, right ? plotW - point.x - 22 : point.x - 22);
  return (
    <View pointerEvents="box-none" style={[styles.levelSlot, { top: point.y - 22, width: plotW }]}>
      {right ? null : (
        <Text
          numberOfLines={1}
          style={[
            styles.levelName,
            styles.nameBeside,
            current && styles.levelNameCurrent,
            point.level === 10 && styles.levelNameZenith,
            compact && styles.levelNameCompact,
            { right: plotW - point.x + 20, width: nameWidth, textAlign: 'right' },
          ]}>
          {levelName(point.level)}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${levelLabel(point.level)}${current ? ', nível atual' : ''}`}
        onPress={onPress}
        style={[styles.hit, { left: point.x - 22, top: 0 }]}>
        <View style={styles.mark}>
          {current ? <View style={styles.currentGlow} /> : null}
          {point.level === 10 ? <View style={styles.zenithGlow} /> : null}
          <Image source={levelArt[point.level]} contentFit="contain" style={{ width: size, height: size }} />
        </View>
      </Pressable>
      {right ? (
        <Text
          numberOfLines={1}
          style={[
            styles.levelName,
            styles.nameBeside,
            current && styles.levelNameCurrent,
            compact && styles.levelNameCompact,
            { left: point.x + 20, width: nameWidth, textAlign: 'left' },
          ]}>
          {levelName(point.level)}
        </Text>
      ) : null}
    </View>
  );
}

function LockedMark({
  point,
  plotW,
  compact,
}: {
  point: { level: LevelId; x: number; y: number };
  plotW: number;
  compact: boolean;
}) {
  const size = compact ? 26 : 30;
  const right = nameOnRight(point.level);
  const nameWidth = Math.max(point.level === 7 ? 92 : 64, right ? plotW - point.x - 22 : point.x - 22);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.levelSlot, { top: point.y - 22, width: plotW }]}>
      {right ? null : (
        <Text
          numberOfLines={1}
          style={[
            styles.levelName,
            styles.nameBeside,
            styles.lockedName,
            point.level === 10 && styles.levelNameZenith,
            compact && styles.levelNameCompact,
            { right: plotW - point.x + 20, width: nameWidth, textAlign: 'right' },
          ]}>
          {levelName(point.level)}
        </Text>
      )}
      <View style={[styles.badgeSlotStatic, { left: point.x - 22 }]}>
        <Image source={levelArt[point.level]} blurRadius={8} contentFit="contain" style={{ width: size, height: size, opacity: 1 }} />
      </View>
      {right ? (
        <Text numberOfLines={1} style={[styles.levelName, styles.nameBeside, styles.lockedName, compact && styles.levelNameCompact, { left: point.x + 20, width: nameWidth }]}>
          {levelName(point.level)}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { width: '100%', position: 'relative' },
  guideRow: { position: 'absolute', left: 0, right: 0, height: 16, justifyContent: 'center' },
  xpLabel: { width: LABEL_W - 6, color: evo.green, fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.2 },
  lockedXp: { opacity: 0.62, color: 'rgba(102, 239, 170, 0.95)' },
  canvas: { position: 'absolute', top: 0, overflow: 'visible' },
  lockedBlur: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden', opacity: 1 },
  lockedBlurWeb: { filter: 'blur(7px)' } as const,
  lockVeil: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(6, 6, 8, 0.05)' },
  lockedName: { opacity: 0.34, color: 'rgba(246, 243, 234, 0.9)' },
  levelSlot: { position: 'absolute', left: 0, height: 44 },
  nameBeside: { position: 'absolute', top: 13 },
  badgeSlotStatic: { position: 'absolute', top: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  hit: { position: 'absolute', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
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
  zenithGlow: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    boxShadow: '0 0 12px rgba(235, 209, 163, 0.45)',
  },
  levelName: { color: evo.text, fontFamily: fonts.display, fontSize: 13, lineHeight: 16 },
  levelNameCompact: { fontSize: 11, lineHeight: 14 },
  levelNameCurrent: { color: evo.green, fontSize: 14 },
  levelNameZenith: { color: evo.gold },
  lockLayer: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  lockFrost: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(6, 6, 8, 0.02)' },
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
    gap: 8,
  },
  insightArt: { width: 28, height: 28 },
  insightCopy: { flex: 1, minWidth: 0 },
  insightTitle: { color: evo.gold, fontFamily: fonts.display, fontSize: 13, letterSpacing: 0.4 },
  insightDetail: { color: evo.muted, fontFamily: fonts.text, fontSize: 11, lineHeight: 15 },
  insightStatus: { color: evo.gold, fontFamily: fonts.display, fontSize: 13, flexShrink: 0, textAlign: 'right' },
  insightAtual: { color: evo.green },
});
