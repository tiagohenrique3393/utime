import { Image } from 'expo-image';
import { router } from 'expo-router';
import { createElement, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthAtmosphere } from '@/components/auth-atmosphere';
import { colors, fonts, ui } from '@/constants/theme';

const LOGO_ASPECT = 685 / 243;
const gold = ui.champagne;

type AuthScreenProps = {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  showBack?: boolean;
};

export function AuthScreen({ title, subtitle, children, showBack = false }: AuthScreenProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 700;
  const logoWidth = isWide ? 65 : 54;

  return (
    <View style={styles.screen}>
      <AuthAtmosphere />
      <SafeAreaView style={styles.safe}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.column}>
            {showBack ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
                style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
                <Text style={styles.backLabel}>Voltar</Text>
              </Pressable>
            ) : (
              <View style={styles.backSpacer} />
            )}

            <Image
              accessibilityLabel="UTime"
              source={require('@/assets/youtime-logo.png')}
              style={{ width: logoWidth, height: logoWidth * LOGO_ASPECT, alignSelf: 'center' }}
              contentFit="contain"
            />

            {title ? (
              <Text accessibilityRole="header" style={styles.title}>
                {title}
              </Text>
            ) : null}
            {subtitle ? (
              <Text style={[styles.subtitle, title ? null : styles.subtitleUnderLogo]}>{subtitle}</Text>
            ) : (
              <View style={styles.subtitleSpacer} />
            )}
            {children}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

export function AuthNotice({ message, positive }: { message: string; positive: boolean }) {
  return (
    <Text accessibilityLiveRegion="polite" style={[styles.notice, positive ? styles.noticePositive : styles.noticeError]}>
      {message}
    </Text>
  );
}

export function AuthPasswordToggle({ visible, onPress }: { visible: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={visible ? 'Ocultar senha' : 'Mostrar senha'}
      hitSlop={10}
      onPress={onPress}
      style={({ pressed }) => [styles.eyeHit, pressed && styles.pressed]}>
      {Platform.OS === 'web' ? (
        createElement(
          'svg',
          {
            width: 22,
            height: 22,
            viewBox: '0 0 24 24',
            fill: 'none',
            'aria-hidden': true,
          },
          createElement('path', {
            d: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z',
            stroke: gold,
            strokeWidth: 1.6,
            strokeLinejoin: 'round',
          }),
          createElement('circle', {
            cx: 12,
            cy: 12,
            r: 2.4,
            stroke: gold,
            strokeWidth: 1.6,
          }),
          visible
            ? null
            : createElement('path', {
                d: 'M4 4 L20 20',
                stroke: gold,
                strokeWidth: 1.6,
                strokeLinecap: 'round',
              }),
        )
      ) : (
        <Text style={styles.eyeGlyph}>{visible ? '👁' : '◌'}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  safe: {
    flex: 1,
    paddingHorizontal: 24,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 36,
  },
  column: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    paddingTop: 8,
  },
  back: {
    alignSelf: 'flex-start',
    marginBottom: 8,
    paddingVertical: 8,
  },
  backSpacer: {
    height: 12,
  },
  backLabel: {
    color: colors.muted,
    fontFamily: fonts.text,
    fontSize: 14,
    letterSpacing: 0.3,
  },
  title: {
    marginTop: 18,
    color: colors.ivory,
    fontFamily: fonts.displayBold,
    fontSize: 34,
    lineHeight: 38,
    textAlign: 'center',
  },
  subtitleUnderLogo: {
    marginTop: 18,
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 28,
    color: colors.muted,
    fontFamily: fonts.text,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  subtitleSpacer: {
    height: 24,
  },
  notice: {
    marginBottom: 16,
    fontFamily: fonts.text,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  noticePositive: {
    color: colors.ivory,
  },
  noticeError: {
    color: colors.danger,
  },
  eyeHit: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeGlyph: {
    color: gold,
    fontSize: 16,
    lineHeight: 18,
  },
  pressed: {
    opacity: 0.7,
  },
});
