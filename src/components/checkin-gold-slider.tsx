import { useRef, useState } from 'react';
import {
  GestureResponderEvent,
  LayoutChangeEvent,
  Platform,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';

import { fonts, ui } from '@/constants/theme';

/** Slider dourado 0–max com passo discreto (web + native). */
export function CheckinGoldSlider({
  value,
  min = 0,
  max,
  step,
  marks,
  formatMark,
  formatValue,
  onChange,
  accessibilityLabel,
}: {
  value: number;
  min?: number;
  max: number;
  step: number;
  marks?: readonly number[];
  formatMark?: (value: number) => string;
  formatValue?: (value: number) => string;
  onChange: (value: number) => void;
  accessibilityLabel: string;
}) {
  const [trackWidth, setTrackWidth] = useState(1);
  const lastValue = useRef(value);
  const span = Math.max(0.0001, max - min);
  const ratio = Math.max(0, Math.min(1, (value - min) / span));

  function emit(next: number) {
    if (next !== lastValue.current) {
      lastValue.current = next;
      if (Platform.OS !== 'web') {
        try {
          Vibration.vibrate(8);
        } catch {
          // vibração opcional
        }
      }
    }
    onChange(next);
  }

  function valueFromEvent(event: GestureResponderEvent) {
    const local = Math.max(0, Math.min(trackWidth, event.nativeEvent.locationX));
    const raw = min + (local / trackWidth) * span;
    const snapped = Math.round(raw / step) * step;
    return Math.max(min, Math.min(max, Math.round(snapped * 1000) / 1000));
  }

  function onLayout(event: LayoutChangeEvent) {
    setTrackWidth(Math.max(1, event.nativeEvent.layout.width));
  }

  const sourceMarks = marks ?? [min, max];
  const ticks =
    sourceMarks.length <= 8
      ? sourceMarks
      : sourceMarks.filter(
          (_, index, all) => index === 0 || index === all.length - 1 || index % Math.ceil(all.length / 7) === 0,
        );

  return (
    <View style={styles.wrap} accessibilityLabel={accessibilityLabel}>
      <View
        style={styles.hit}
        onLayout={onLayout}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(event) => emit(valueFromEvent(event))}
        onResponderMove={(event) => emit(valueFromEvent(event))}>
        {formatValue ? (
          <View style={[styles.bubble, { left: Math.max(0, Math.min(trackWidth - 66, ratio * trackWidth - 33)) }]}>
            <Text style={styles.bubbleText}>{formatValue(value)}</Text>
          </View>
        ) : null}
        <View style={styles.rail}>
          <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
        </View>
        <View style={[styles.thumb, { left: Math.max(0, ratio * trackWidth - 11) }]} />
      </View>
      <View style={styles.marks}>
        {ticks.map((mark) => (
          <Text key={mark} style={styles.mark}>
            {formatMark ? formatMark(mark) : String(mark)}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 10, width: '100%' },
  hit: { height: 58, justifyContent: 'flex-end' },
  bubble: {
    position: 'absolute',
    top: 0,
    width: 66,
    minHeight: 24,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(230,193,74,0.68)',
    backgroundColor: '#17120C',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  bubbleText: { color: '#FFF0B0', fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.4 },
  rail: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#1A1917',
    borderWidth: 1,
    borderColor: 'rgba(230,193,74,0.28)',
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 999, backgroundColor: '#E6C14A' },
  thumb: {
    position: 'absolute',
    top: 3,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F5E6B8',
    borderWidth: 2,
    borderColor: '#E6C14A',
  },
  marks: { marginTop: 6, flexDirection: 'row', justifyContent: 'space-between' },
  mark: { color: ui.muted, fontFamily: fonts.text, fontSize: 11 },
});
