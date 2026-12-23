import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { fonts } from '@/constants/theme';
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
  const bars = [18, 26, 22, 34, 42, 52];
  return (
    <View style={styles.progressWrap}>
      <View style={styles.progressGlow} />
      <Svg width={118} height={72} viewBox="0 0 118 72">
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
          const x = 8 + index * 14;
          return <Rect key={index} x={x} y={62 - height} width={8} height={height} rx={1.5} fill="url(#premBar)" />;
        })}
        <Path
          d="M10 50 C 28 46, 40 40, 54 34 C 70 27, 84 22, 98 14"
          fill="none"
          stroke="url(#premCurve)"
          strokeWidth={2.1}
          strokeLinecap="round"
        />
        <Path d="M92 12 L104 8 L100 20" fill="none" stroke="#F6E2B0" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx="104" cy="8" r="1.6" fill="#F8E7C0" />
      </Svg>
    </View>
  );
}

export function PremiumPodiumArt() {
  return (
    <View style={styles.podiumWrap}>
      <View style={styles.podiumGlow} />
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

export function PremiumPillarsArt({ journey }: { journey: JourneyId | null }) {
  const items = [
    { id: 'corpo' as const, label: 'CORPO' },
    { id: 'mente' as const, label: 'MENTE' },
    { id: 'espirito' as const, label: 'ESPÍRITO' },
  ];
  return (
    <View style={styles.pillars}>
      {items.map((item) => (
        <View key={item.id} style={styles.pillarItem}>
          <View style={styles.pillarFrame}>
            <Image source={pillarSource(journey, item.id)} contentFit="cover" style={styles.pillarImage} />
          </View>
          <Text style={styles.pillarName}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  progressWrap: {
    width: 118,
    height: 72,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
  },
  progressGlow: {
    position: 'absolute',
    right: 8,
    bottom: 2,
    width: 92,
    height: 18,
    borderRadius: 20,
    backgroundColor: 'rgba(232, 168, 64, 0.22)',
  },
  podiumWrap: {
    width: 118,
    height: 86,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  podiumGlow: {
    position: 'absolute',
    bottom: 0,
    width: 96,
    height: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(232, 176, 72, 0.28)',
  },
  trophy: {
    position: 'absolute',
    top: -6,
    width: 62,
    height: 52,
  },
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    marginBottom: 2,
  },
  step: {
    width: 28,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 3,
    backgroundColor: '#6A4A18',
    borderWidth: 1,
    borderColor: 'rgba(246, 210, 122, 0.72)',
  },
  stepFirst: {
    height: 28,
    backgroundColor: '#8A5E1C',
    borderColor: goldHot,
  },
  stepSecond: {
    height: 22,
  },
  stepThird: {
    height: 18,
  },
  stepLabel: {
    color: gold,
    fontFamily: fonts.display,
    fontSize: 10,
    letterSpacing: 0.2,
  },
  pillars: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
  },
  pillarItem: {
    alignItems: 'center',
    width: 86,
  },
  pillarFrame: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 1.5,
    borderColor: gold,
    overflow: 'hidden',
    backgroundColor: '#050505',
    shadowColor: goldHot,
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  pillarImage: {
    width: '100%',
    height: '100%',
  },
  pillarName: {
    marginTop: 6,
    color: gold,
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 0.8,
  },
});
