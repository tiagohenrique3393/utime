import { router, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { evo } from '@/components/evolution-palette';
import { useReducedMotion } from '@/components/motion';
import { fonts } from '@/constants/theme';
import { useModalGate } from '@/lib/modal-gate';
import type { JourneyId } from '@/lib/profile';
import { formatGain, formatNumber, formatXp } from '@/lib/xp-rules';

export const trajectoryHref = '/minha-trajetoria' as Href;
export const levelsHref = '/niveis' as Href;
export const rulesHref = '/como-ganhar-xp' as Href;

export function modalityLabel(journey: JourneyId | null) {
  return journey === 'womantime' ? 'WOMAN TIME' : journey === 'metime' ? 'MAN TIME' : 'JORNADA';
}

export function Glyph({ name, size = 16, color = evo.gold }: { name: 'back' | 'next' | 'down' | 'up' | 'close' | 'check'; size?: number; color?: string }) {
  const paths = {
    back: 'M14.5 5.5 8 12l6.5 6.5',
    next: 'M9.5 5.5 16 12l-6.5 6.5',
    down: 'M5.5 9 12 15.5 18.5 9',
    up: 'M5.5 15 12 8.5 18.5 15',
    close: 'M6 6l12 12M18 6 6 18',
    check: 'M5 12.5 9.8 17.2 19 7.4',
  };
  return (
    <View aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d={paths[name]} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

export function XpBar({ percent, label, thick = false }: { percent: number; label: string; thick?: boolean }) {
  const value = Math.max(0, Math.min(100, percent));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.floor(value) }}
      style={[styles.track, thick && styles.trackThick]}>
      <View style={[styles.fill, { width: `${value}%` }]} />
    </View>
  );
}

/** Contador que termina exatamente no valor recebido. */
export function useCount(target: number, from = 0) {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(from);
  useEffect(() => {
    if (reduced) {
      return;
    }
    const start = Date.now();
    let frame = 0;
    const step = () => {
      const progress = Math.min(1, (Date.now() - start) / 700);
      setValue(progress >= 1 ? target : Math.round(from + (target - from) * (1 - (1 - progress) ** 3)));
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, from, reduced]);
  return reduced ? target : value;
}

/** Ganho confirmado: verde e com sinal de mais. Zero nunca aparece. */
export function XpGain({ xp, size = 15, animated = false }: { xp: number; size?: number; animated?: boolean }) {
  if (xp <= 0) {
    return null;
  }
  return animated ? <AnimatedGain xp={xp} size={size} /> : <Text style={[styles.gain, { fontSize: size, lineHeight: size * 1.25 }]}>{formatGain(xp)}</Text>;
}

function AnimatedGain({ xp, size }: { xp: number; size: number }) {
  const reduced = useReducedMotion();
  const shown = useCount(xp);
  const [progress] = useState(() => new Animated.Value(0));
  const [glow] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }
    const run = Animated.parallel([
      Animated.timing(progress, { toValue: 1, duration: 200, useNativeDriver: false }),
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 220, useNativeDriver: false }),
        Animated.timing(glow, { toValue: 0, duration: 620, useNativeDriver: false }),
      ]),
    ]);
    run.start();
    return () => run.stop();
  }, [glow, progress, reduced]);
  return (
    <Animated.View
      accessible
      accessibilityLabel={`${formatXp(xp)} recebidos`}
      style={{ opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
      <Animated.View style={[styles.gainGlow, { opacity: glow }]} />
      <Text style={[styles.gain, { fontSize: size, lineHeight: size * 1.25 }]}>{`+${formatXp(shown)}`}</Text>
    </Animated.View>
  );
}

export function EvoButton({ label, onPress, tone = 'gold', style }: { label: string; onPress: () => void; tone?: 'gold' | 'outline'; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, tone === 'gold' ? styles.buttonGold : styles.buttonOutline, pressed && styles.pressed, style]}>
      <Text style={[styles.buttonLabel, tone === 'gold' && styles.buttonLabelInk]}>{label}</Text>
    </Pressable>
  );
}

export function EvoCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function DataRow({ label, value, tone = 'gold', last = false }: { label: string; value: string; tone?: 'gold' | 'green' | 'text'; last?: boolean }) {
  return (
    <View style={[styles.dataRow, last && styles.dataRowLast]}>
      <Text style={styles.dataLabel}>{label}</Text>
      <Text style={[styles.dataValue, tone === 'green' && styles.green, tone === 'text' && styles.textTone]}>{value}</Text>
    </View>
  );
}

export function EvoHeader({ journey, pill, onBack }: { journey: JourneyId | null; pill?: string; onBack: () => void }) {
  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={onBack} style={styles.back}>
        <Glyph name="back" size={20} />
      </Pressable>
      <Text style={styles.modality}>{modalityLabel(journey)}</Text>
      <View style={styles.pillSlot}>
        {pill ? (
          <View style={styles.pill}>
            <Text style={styles.pillLabel}>{pill}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function EvoTitle({ title, subtitle, align = 'left' }: { title: string; subtitle?: string; align?: 'left' | 'center' }) {
  return (
    <View style={styles.titleBlock}>
      <Text accessibilityRole="header" style={[styles.title, align === 'center' && styles.titleCenter]}>
        {title}
      </Text>
      {subtitle ? <Text style={[styles.subtitle, align === 'center' && styles.titleCenter]}>{subtitle}</Text> : null}
    </View>
  );
}

export function goBack() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/perfil');
  }
}

export function EvolutionUnavailable({ onRetry }: { onRetry?: () => void }) {
  return (
    <EvoCard>
      <Text style={styles.note}>Sua evolução não está disponível agora. Nada do que você já conquistou foi perdido.</Text>
      {onRetry ? <EvoButton label="TENTAR DE NOVO" tone="outline" onPress={onRetry} /> : null}
    </EvoCard>
  );
}

/** Cartão das telas existentes. `gain` é crédito confirmado; `expected` nunca usa verde. */
export function XpInfoCard({
  title,
  caption,
  gain,
  expected,
  detail,
  percent,
  hint,
  onPress,
  children,
}: {
  title: string;
  caption?: string;
  gain?: number | null;
  expected?: string;
  detail?: string;
  percent?: number;
  hint: string;
  onPress: () => void;
  children?: ReactNode;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [styles.card, styles.infoCard, pressed && styles.pressed]}>
      <View style={styles.infoHead}>
        <View style={styles.flex}>
          <Text style={styles.infoTitle}>{title}</Text>
          {caption ? <Text style={styles.infoCaption}>{caption}</Text> : null}
        </View>
        <View style={styles.infoValue}>
          {gain ? <XpGain xp={gain} size={18} /> : null}
          {expected ? <Text style={styles.expected}>{expected}</Text> : null}
        </View>
        <Glyph name="next" size={16} />
      </View>
      {percent == null ? null : <XpBar percent={percent} label={title} />}
      {detail ? <Text style={styles.infoCaption}>{detail}</Text> : null}
      {children}
    </Pressable>
  );
}

export function EvoDialog({ title, onClose, children, wide = false }: { title?: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  useModalGate(true);
  return (
    <Modal transparent visible animationType={reduced ? 'none' : 'fade'} onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.overlay, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
        <Pressable accessible={false} tabIndex={-1} aria-hidden onPress={onClose} style={StyleSheet.absoluteFill} />
        <View accessibilityLabel={title} style={[styles.dialog, wide && styles.dialogWide]}>
          <View style={styles.dialogHead}>
            <Text accessibilityRole="header" style={styles.dialogTitle}>
              {title ?? ''}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={onClose} style={styles.close}>
              <Glyph name="close" size={18} />
            </Pressable>
          </View>
          <ScrollView style={styles.dialogScroll} contentContainerStyle={styles.dialogBody} showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function balanceLine(balance: number, target: number | null) {
  return target == null ? `${formatXp(balance)} · NÍVEL MÁXIMO` : `${formatNumber(balance)} / ${formatXp(target)}`;
}

export const evoText = StyleSheet.create({
  body: { color: evo.muted, fontFamily: fonts.text, fontSize: 14, lineHeight: 21 },
  section: { color: evo.gold, fontFamily: fonts.display, fontSize: 14, letterSpacing: 1 },
});

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.8 },
  track: { height: 3, borderRadius: 2, backgroundColor: evo.track, overflow: 'hidden' },
  trackThick: { height: 4 },
  fill: { height: '100%', borderRadius: 2, backgroundColor: evo.gold, experimental_backgroundImage: 'linear-gradient(90deg, #A9824A 0%, #F4DDB0 100%)' },
  gain: { color: evo.green, fontFamily: fonts.display, letterSpacing: 0.4 },
  gainGlow: { position: 'absolute', top: 6, bottom: 6, left: 6, right: 6, borderRadius: 20, boxShadow: '0 0 26px rgba(102, 239, 170, 0.6)' },
  green: { color: evo.green },
  textTone: { color: evo.text },
  button: { minHeight: 48, borderRadius: 999, borderWidth: 1, borderColor: evo.gold, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  buttonGold: { backgroundColor: evo.gold },
  buttonOutline: { borderColor: evo.line, backgroundColor: 'rgba(11, 11, 13, 0.8)' },
  buttonLabel: { color: evo.gold, fontFamily: fonts.display, fontSize: 15, letterSpacing: 1.1, textAlign: 'center' },
  buttonLabelInk: { color: evo.ink },
  card: {
    marginTop: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: evo.line,
    backgroundColor: evo.card,
    padding: 16,
    gap: 12,
    boxShadow: '0 10px 26px rgba(0, 0, 0, 0.32)',
  },
  infoCard: { minHeight: 64 },
  infoHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  infoTitle: { color: evo.gold, fontFamily: fonts.display, fontSize: 15, letterSpacing: 0.9 },
  infoCaption: { marginTop: 2, color: evo.muted, fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
  infoValue: { alignItems: 'flex-end', flexShrink: 0 },
  expected: { color: evo.gold, fontFamily: fonts.display, fontSize: 17, letterSpacing: 0.4 },
  dataRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: evo.lineSoft },
  dataRowLast: { borderBottomWidth: 0 },
  dataLabel: { flex: 1, color: evo.text, fontFamily: fonts.text, fontSize: 14, lineHeight: 19 },
  dataValue: { flexShrink: 1, maxWidth: '62%', textAlign: 'right', color: evo.gold, fontFamily: fonts.display, fontSize: 16, lineHeight: 20, letterSpacing: 0.3 },
  header: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 84, height: 44, alignItems: 'flex-start', justifyContent: 'center' },
  modality: { flex: 1, textAlign: 'center', color: evo.text, fontFamily: fonts.display, fontSize: 14, letterSpacing: 1.2 },
  pillSlot: { width: 84, alignItems: 'flex-end' },
  pill: { borderRadius: 999, borderWidth: 1, borderColor: evo.line, backgroundColor: 'rgba(11, 11, 13, 0.7)', paddingHorizontal: 11, paddingVertical: 5 },
  pillLabel: { color: evo.gold, fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.9 },
  titleBlock: { marginTop: 10, gap: 4 },
  title: { color: evo.text, fontFamily: fonts.display, fontSize: 32, lineHeight: 37, letterSpacing: 0.4 },
  titleCenter: { textAlign: 'center' },
  subtitle: { color: evo.muted, fontFamily: fonts.text, fontSize: 14, lineHeight: 21 },
  note: { color: evo.muted, fontFamily: fonts.text, fontSize: 14, lineHeight: 21 },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, backgroundColor: 'rgba(0, 0, 0, 0.8)' },
  dialog: { width: '100%', maxWidth: 420, maxHeight: '100%', borderRadius: 20, borderWidth: 1, borderColor: evo.line, backgroundColor: '#0B0B0D', ...(Platform.OS === 'web' ? { overflow: 'hidden' } : null) },
  dialogWide: { maxWidth: 520 },
  dialogHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, paddingTop: 8 },
  dialogTitle: { flex: 1, color: evo.gold, fontFamily: fonts.display, fontSize: 18, letterSpacing: 0.8 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dialogScroll: { flexGrow: 0 },
  dialogBody: { paddingHorizontal: 20, paddingBottom: 20, paddingTop: 4, gap: 12 },
});
