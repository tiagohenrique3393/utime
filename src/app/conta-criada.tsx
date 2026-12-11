import { router, useLocalSearchParams, type Href } from 'expo-router';
import { createElement, useMemo, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthScreen } from '@/components/auth-screen';
import { fonts, ui } from '@/constants/theme';
import { getSessionUserId } from '@/lib/accounts';
import { isOnboardingComplete } from '@/lib/profile';
import { successBodyForEmailStatus, type WelcomeEmailStatus } from '@/lib/welcome-email';

const gold = ui.champagne;

function node(type: string, props: Record<string, unknown> | null, ...children: ReactNode[]) {
  return createElement(type, props, ...children);
}

function parseEmailStatus(raw: string | string[] | undefined): WelcomeEmailStatus {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === 'sent' || value === 'failed' || value === 'skipped') {
    return value;
  }
  return 'failed';
}

function SuccessCheck() {
  if (Platform.OS === 'web') {
    return (
      <View style={styles.checkWrap}>
        {node(
          'div',
          {
            style: {
              width: 56,
              height: 56,
              borderRadius: 28,
              background: 'linear-gradient(180deg, #F2C56A 0%, #E08A28 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 24px rgba(224, 138, 40, 0.45)',
            },
          },
          node(
            'svg',
            { width: 28, height: 28, viewBox: '0 0 24 24', fill: 'none' },
            node('path', {
              d: 'M5 12.5 L10 17.5 L19 7.5',
              stroke: '#FFFFFF',
              strokeWidth: 2.6,
              strokeLinecap: 'round',
              strokeLinejoin: 'round',
            }),
          ),
        )}
      </View>
    );
  }

  return (
    <View style={styles.checkNative}>
      <Text style={styles.checkMark}>✓</Text>
    </View>
  );
}

export default function AccountCreatedScreen() {
  const params = useLocalSearchParams<{ email?: string | string[] }>();
  const emailStatus = useMemo(() => parseEmailStatus(params.email), [params.email]);
  const copy = successBodyForEmailStatus(emailStatus);

  function enterApp() {
    if (!getSessionUserId()) {
      router.replace('/entrar');
      return;
    }
    router.replace((isOnboardingComplete() ? '/inicio' : '/boas-vindas') as Href);
  }

  return (
    <AuthScreen>
      <View style={styles.card}>
        {Platform.OS === 'web'
          ? node('div', {
              style: {
                position: 'absolute',
                inset: -1,
                borderRadius: 18,
                pointerEvents: 'none',
                boxShadow: '0 0 0 1px rgba(232,201,155,0.28), 0 0 36px rgba(224,138,40,0.22)',
              },
            })
          : null}
        <SuccessCheck />
        <Text accessibilityRole="header" style={styles.title}>
          CONTA CRIADA COM SUCESSO
        </Text>
        <Text style={styles.body}>{copy.body}</Text>
        {copy.showNote && copy.note ? <Text style={styles.note}>{copy.note}</Text> : null}

        <Pressable
          accessibilityRole="button"
          onPress={enterApp}
          style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
          <Text style={styles.primaryLabel}>ENTRAR NO UTIME</Text>
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace('/')}
        style={({ pressed }) => [styles.homeLink, pressed && styles.pressed]}>
        <Text style={styles.homeLabel}>VOLTAR AO INÍCIO</Text>
      </Pressable>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(232, 201, 155, 0.28)',
    backgroundColor: 'rgba(12, 12, 12, 0.92)',
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 24,
    alignItems: 'center',
    overflow: 'hidden',
  },
  checkWrap: {
    marginBottom: 18,
  },
  checkNative: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginBottom: 18,
    backgroundColor: '#E08A28',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 32,
  },
  title: {
    color: '#FFFFFF',
    fontFamily: fonts.displayBold,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: 0.6,
    textAlign: 'center',
    marginBottom: 14,
  },
  body: {
    color: '#A3A3A3',
    fontFamily: fonts.text,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  note: {
    marginTop: 12,
    color: gold,
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  primary: {
    alignSelf: 'stretch',
    height: 56,
    marginTop: 22,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLabel: {
    color: '#000000',
    fontFamily: fonts.displayBold,
    fontSize: 15,
    letterSpacing: 1.1,
  },
  homeLink: {
    alignSelf: 'center',
    marginTop: 22,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  homeLabel: {
    color: '#FFFFFF',
    fontFamily: fonts.displayBold,
    fontSize: 13,
    letterSpacing: 1.4,
  },
  pressed: {
    opacity: 0.84,
  },
});
