import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { fonts } from '@/constants/theme';
import { levelArt } from '@/lib/evolution-assets';
import type { JourneyId } from '@/lib/profile';

const trophy = require('@/assets/desafios/trophy-laurels.png');
const corpoWoman = require('@/assets/pillars/corpo-womantime.png');
const corpoMan = require('@/assets/pillars/corpo-mantime.png');
const mente = require('@/assets/pillars/mente.png');
const espirito = require('@/assets/pillars/espirito.png');

const gold = '#E8C99B';
const goldHot = '#F2C56A';

export function PremiumBackMark({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M15.2 5.2 8.6 12l6.6 6.8"
        fill="none"
        stroke="#F3EFE8"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function PremiumCrownMark({ size = 13 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M3.8 9.2 7.2 12l4.8-6.4L16.8 12l3.4-2.8-.8 8.6H4.6z"
        fill={goldHot}
        stroke={goldHot}
        strokeWidth={1.1}
        strokeLinejoin="round"
      />
      <Path d="M5 19.2h14" stroke={goldHot} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

export function PremiumProgressArt() {
  const bars = [16, 24, 21, 32, 40, 50];
  return (
    <View style={styles.progressWrap}>
      <Svg width={112} height={68} viewBox="0 0 112 68">
        <Defs>
          <LinearGradient id="premBar" x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0%" stopColor="#8A5A18" />
            <Stop offset="55%" stopColor="#E0A03A" />
            <Stop offset="100%" stopColor="#F6D27A" />
          </LinearGradient>
          <LinearGradient id="premCurve" x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0%" stopColor="#C4892A" />
            <Stop offset="100%" stopColor="#F6E2B0" />
          </LinearGradient>
        </Defs>
        {bars.map((height, index) => {
          const x = 6 + index * 14;
          return <Rect key={index} x={x} y={58 - height} width={8} height={height} rx={1.5} fill="url(#premBar)" />;
        })}
        <Path
          d="M8 46 C 26 42, 38 36, 52 30 C 68 23, 80 18, 94 12"
          fill="none"
          stroke="url(#premCurve)"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <Path d="M88 10 L102 6 L96 18" fill="none" stroke="#F6E2B0" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

export function PremiumPodiumArt() {
  return (
    <View style={styles.podiumWrap}>
      <Image source={trophy} contentFit="contain" style={styles.trophy} />
      <View style={styles.podiumRow}>
        <View style={[styles.step, styles.stepSecond]}>
          <Text style={styles.stepLabel}>2</Text>
        </View>
        <View style={[styles.step, styles.stepFirst]}>
          <Text style={styles.stepLabel}>1</Text>
        </View>
        <View style={[styles.step, styles.stepThird]}>
          <Text style={styles.stepLabel}>3</Text>
        </View>
      </View>
    </View>
  );
}

function pillarSource(journey: JourneyId | null, pillar: 'corpo' | 'mente' | 'espirito') {
  if (pillar === 'mente') {
    return mente;
  }
  if (pillar === 'espirito') {
    return espirito;
  }
  return journey === 'womantime' ? corpoWoman : corpoMan;
}

export function PremiumPillarsArt({ journey, compact = false }: { journey: JourneyId | null; compact?: boolean }) {
  const items = [
    { id: 'corpo' as const, label: 'CORPO' },
    { id: 'mente' as const, label: 'MENTE' },
    { id: 'espirito' as const, label: 'ESPÍRITO' },
  ];
  const size = compact ? 46 : 52;
  return (
    <View style={styles.pillars}>
      {items.map((item) => (
        <View key={item.id} style={[styles.pillarItem, compact && styles.pillarItemCompact]}>
          <View style={[styles.pillarFrame, { width: size, height: size, borderRadius: size / 2 }]}>
            <Image source={pillarSource(journey, item.id)} contentFit="cover" style={styles.pillarImage} />
          </View>
          <Text style={styles.pillarName}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

function MysteryBadge({ size }: { size: number }) {
  return (
    <View style={[styles.mysteryWrap, { width: size, height: size }]}>
      <View style={[styles.mysteryClip, { width: size, height: size, borderRadius: size / 2 }]}>
        <Image source={levelArt[3]} contentFit="cover" blurRadius={80} style={styles.mysteryArt} />
        <View style={styles.mysteryVeil} />
        <View style={styles.mysteryWash} />
        <Text style={[styles.mysteryMark, { fontSize: size * 0.42 }]}>?</Text>
      </View>
      <View style={styles.mysteryLock}>
        <Svg width={12} height={13} viewBox="0 0 18 20">
          <Path d="M5 8.2V6.1a4 4 0 0 1 8 0v2.1" fill="none" stroke="#F0D7A2" strokeWidth={1.6} strokeLinecap="round" />
          <Rect x={2.4} y={8} width={13.2} height={9.4} rx={2.2} fill="#C9A15A" />
          <Rect x={3.2} y={8.7} width={11.6} height={3.2} rx={1.4} fill="#F3D7A0" opacity={0.55} />
          <Path d="M9 11.2v3.1" stroke="#3A2A12" strokeWidth={1.3} strokeLinecap="round" />
        </Svg>
      </View>
    </View>
  );
}

export function PremiumLevelsArt({ compact = false }: { compact?: boolean }) {
  const size = compact ? 46 : 52;
  const items = [
    { key: 'iniciante', label: 'INICIANTE', source: levelArt[1] },
    { key: 'bronze', label: 'BRONZE', source: levelArt[2] },
  ] as const;
  return (
    <View style={styles.levels}>
      {items.map((item) => (
        <View key={item.key} style={[styles.levelItem, compact && styles.levelItemCompact]}>
          <Image source={item.source} contentFit="contain" style={{ width: size, height: size }} />
          <Text style={styles.levelName}>{item.label}</Text>
        </View>
      ))}
      <View style={[styles.levelItem, compact && styles.levelItemCompact]}>
        <MysteryBadge size={size} />
        <Text style={styles.levelName}>???</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  progressWrap: {
    width: 112,
    height: 68,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  podiumWrap: {
    width: 108,
    height: 78,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  trophy: {
    position: 'absolute',
    top: -4,
    width: 58,
    height: 48,
  },
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    marginBottom: 1,
  },
  step: {
    width: 26,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 2,
    backgroundColor: '#6A4A18',
    borderWidth: 1,
    borderColor: 'rgba(246, 210, 122, 0.72)',
  },
  stepFirst: {
    height: 26,
    backgroundColor: '#8A5E1C',
    borderColor: goldHot,
  },
  stepSecond: {
    height: 20,
  },
  stepThird: {
    height: 16,
  },
  stepLabel: {
    color: gold,
    fontFamily: fonts.display,
    fontSize: 10,
    letterSpacing: 0.2,
  },
  pillars: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    gap: 6,
  },
  pillarItem: {
    alignItems: 'center',
    width: 54,
  },
  pillarItemCompact: {
    width: 48,
  },
  pillarFrame: {
    borderWidth: 1,
    borderColor: 'rgba(232, 201, 155, 0.78)',
    overflow: 'hidden',
    backgroundColor: '#050505',
  },
  pillarImage: {
    width: '100%',
    height: '100%',
  },
  pillarName: {
    marginTop: 4,
    color: gold,
    fontFamily: fonts.display,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  levels: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    gap: 4,
  },
  levelItem: {
    alignItems: 'center',
    width: 56,
  },
  levelItemCompact: {
    width: 50,
  },
  levelName: {
    marginTop: 3,
    color: gold,
    fontFamily: fonts.display,
    fontSize: 9,
    letterSpacing: 0.5,
  },
  mysteryWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mysteryClip: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A140C',
    borderWidth: 1,
    borderColor: 'rgba(232, 201, 155, 0.35)',
  },
  mysteryArt: {
    ...StyleSheet.absoluteFill,
    opacity: 0.16,
    transform: [{ scale: 1.55 }],
  },
  mysteryVeil: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(12, 9, 6, 0.9)',
  },
  mysteryWash: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(58, 40, 16, 0.42)',
  },
  mysteryMark: {
    color: '#F2C56A',
    fontFamily: fonts.displayBold,
    lineHeight: undefined,
  },
  mysteryLock: {
    position: 'absolute',
    right: -1,
    bottom: -1,
  },
});
