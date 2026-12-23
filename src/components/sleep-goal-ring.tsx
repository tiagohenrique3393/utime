import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { fonts } from '@/constants/theme';

export function SleepGoalRing({
  percent,
  size = 118,
}: {
  percent: number;
  size?: number;
}) {
  const stroke = Math.max(7, Math.round(size * 0.07));
  const radius = (size - stroke) / 2;
  const turn = 2 * Math.PI * radius;
  const safe = Math.max(0, Math.min(100, percent));
  const dash = (safe / 100) * turn;
  const label = `${Math.round(percent)}%`;

  return (
    <View style={[styles.wrap, { width: size, height: size }]} accessibilityLabel={`Meta de sono ${label}`}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke="rgba(232,201,155,0.16)" strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#E8C99B"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${turn}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <Text style={[styles.value, { fontSize: Math.round(size * 0.24) }]}>{label}</Text>
        <Text style={styles.caption}>META{'\n'}DE SONO</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingTop: 4 },
  value: { color: '#F4E4C4', fontFamily: fonts.display, lineHeight: 30 },
  caption: {
    marginTop: 1,
    color: '#C9B48A',
    fontFamily: fonts.display,
    fontSize: 9,
    letterSpacing: 0.8,
    textAlign: 'center',
    lineHeight: 11,
  },
});
