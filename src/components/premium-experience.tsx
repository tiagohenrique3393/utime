import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { useReducedMotion } from '@/components/motion';
import { PremiumSky } from '@/components/premium-sky';
import {
  PremiumBackMark,
  PremiumCrownMark,
  PremiumLevelsArt,
  PremiumPillarsArt,
  PremiumPodiumArt,
  PremiumProgressArt,
} from '@/components/premium-visuals';
import { fonts, goldFill, ui } from '@/constants/theme';
import type { JourneyId } from '@/lib/profile';
import { getSubscriptionSnapshot, restorePremiumPurchases, startPremiumPurchase } from '@/lib/subscription';

const page = '#050505';
const card = 'rgba(10, 10, 10, 0.88)';
const goldLine = 'rgba(232, 201, 155, 0.72)';
const titleGold = '#F3E4C4';

type Props = {
  journey: JourneyId | null;
  onBack: () => void;
};

function journeyTitle(journey: JourneyId | null) {
  if (journey === 'womantime') {
    return 'WOMAN TIME';
  }
  if (journey === 'metime') {
    return 'MAN TIME';
  }
  return 'UTIME';
}

export function PremiumExperience({ journey, onBack }: Props) {
  const { width, height } = useWindowDimensions();
  const compact = height < 740 || width < 360;
  const narrow = width < 340;
  const stacked = width < 380;
  const snapshot = useMemo(() => getSubscriptionSnapshot(), []);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const reduced = useReducedMotion();
  const frameWidth = Math.min(width, width >= 760 ? 430 : width);
  const modality = journeyTitle(journey);
  const titleSize = narrow ? 20 : Math.max(16, Math.min(22, Math.floor((frameWidth - 36) / 18.6)));

  async function onPurchase() {
    if (pending) {
      return;
    }
    setPending(true);
    const result = await startPremiumPurchase();
    setMessage(result.message);
    setPending(false);
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <PremiumSky />
      <SafeAreaView edges={['top', 'right', 'bottom', 'left']} style={styles.safe}>
        <ScrollView
          contentContainerStyle={[
            styles.frame,
            { maxWidth: frameWidth, paddingHorizontal: compact ? 14 : 18 },
          ]}
          showsVerticalScrollIndicator={false}
          bounces={false}>
          <View style={styles.topBar}>
            <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={onBack} style={styles.backHit}>
              <PremiumBackMark size={22} />
            </Pressable>
            <Text style={styles.modality}>{modality}</Text>
            <View style={styles.backHit} />
          </View>

          <View style={styles.badgeWrap}>
            <View style={styles.badge}>
              <PremiumCrownMark size={12} />
              <Text style={styles.badgeText}>PREMIUM</Text>
            </View>
          </View>

          <Text
            accessibilityRole="header"
            style={[styles.title, { fontSize: titleSize, lineHeight: titleSize + 4 }]}>
            EVOLUA SEUS HÁBITOS TODOS OS DIAS
          </Text>
          <Text style={[styles.lead, compact && styles.leadCompact]}>
            Acompanhe seus hábitos e evolua com mais foco.
          </Text>

          <View style={[styles.cards, compact && styles.cardsCompact]}>
            <View style={styles.card}>
              <View style={styles.cardCopy}>
                <Text style={styles.cardTitle}>GRÁFICOS DE DESEMPENHO</Text>
                <Text style={styles.cardText}>Seu desempenho na semana, no mês e no ano.</Text>
              </View>
              <PremiumProgressArt />
            </View>

            <View style={styles.card}>
              <View style={styles.cardCopy}>
                <Text style={styles.cardTitle}>CÍRCULO · RANKING</Text>
                <Text style={styles.cardText}>Sua posição no ranking geral e entre amigos.</Text>
              </View>
              <PremiumPodiumArt />
            </View>

            <View style={[styles.card, stacked && styles.cardStacked]}>
              <View style={styles.cardCopy}>
                <Text style={styles.cardTitle}>DESAFIOS PESSOAIS</Text>
                <Text style={styles.cardText}>Desafie-se em Corpo, Mente e Espírito.</Text>
              </View>
              <PremiumPillarsArt journey={journey} compact={compact || stacked} />
            </View>

            <View style={[styles.card, stacked && styles.cardStacked]}>
              <View style={styles.cardCopy}>
                <Text style={styles.cardTitle}>NÍVEIS DE EVOLUÇÃO</Text>
                <Text style={styles.cardText}>Veja até onde seus hábitos podem levar você.</Text>
              </View>
              <PremiumLevelsArt compact={compact || stacked} />
            </View>
          </View>

          <View style={styles.priceCard}>
            <Text style={styles.priceLeft}>PLANO ANUAL</Text>
            <Text style={[styles.priceValue, compact && styles.priceValueCompact]}>{snapshot.product.priceLabel}</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Seja Premium"
            disabled={pending}
            onPress={() => {
              void onPurchase();
            }}
            style={({ pressed }) => [
              styles.cta,
              !reduced && styles.ctaGlow,
              (pressed || pending) && styles.ctaPressed,
            ]}>
            <Text style={styles.ctaLabel}>{pending ? 'AGUARDE…' : 'SEJA PREMIUM'}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void restorePremiumPurchases().then((result) => setMessage(result.message));
            }}
            style={styles.restoreHit}>
            <Text style={styles.restoreLabel}>Restaurar compras</Text>
          </Pressable>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <Text style={styles.renewal}>Renovação anual. Cancele quando quiser.</Text>

          <View style={styles.footerSpacer} />
          <View style={styles.footer}>
            {(
              [
                ['Termos de uso', '/termos'],
                ['Política de privacidade', '/privacidade'],
                ['Suporte', '/suporte'],
              ] as const
            ).map(([label, href], index) => (
              <View key={href} style={styles.footerItem}>
                {index > 0 ? <Text style={styles.footerSep}>·</Text> : null}
                <Pressable accessibilityRole="link" onPress={() => router.push(href as Href)}>
                  <Text style={styles.footerLink}>{label}</Text>
                </Pressable>
              </View>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: page },
  safe: { flex: 1 },
  frame: { flexGrow: 1, alignSelf: 'center', width: '100%', paddingBottom: 8 },
  topBar: {
    marginTop: 2,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backHit: { width: 40, height: 36, alignItems: 'flex-start', justifyContent: 'center' },
  modality: {
    color: '#F7F1E6',
    fontFamily: fonts.display,
    fontSize: 14,
    letterSpacing: 1.8,
  },
  badgeWrap: { alignItems: 'center', marginTop: 2 },
  badge: {
    minHeight: 24,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: ui.champagne,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  badgeText: {
    color: ui.champagne,
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 1.5,
  },
  title: {
    marginTop: 10,
    textAlign: 'center',
    color: titleGold,
    fontFamily: fonts.displayBold,
    letterSpacing: 0.3,
  },
  lead: {
    marginTop: 6,
    textAlign: 'center',
    color: '#D8D2C8',
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: 8,
  },
  leadCompact: { marginTop: 5, fontSize: 12, lineHeight: 17 },
  cards: { marginTop: 12, gap: 8 },
  cardsCompact: { marginTop: 10, gap: 7 },
  card: {
    minHeight: 84,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: goldLine,
    backgroundColor: card,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 8,
  },
  cardCopy: { flex: 1, paddingRight: 2 },
  cardTitle: {
    color: ui.champagne,
    fontFamily: fonts.displayBold,
    fontSize: 15,
    letterSpacing: 0.6,
  },
  cardText: {
    marginTop: 3,
    color: '#F3EFE8',
    fontFamily: fonts.text,
    fontSize: 12,
    lineHeight: 16,
    flexShrink: 1,
  },
  priceCard: {
    marginTop: 10,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: ui.champagne,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(8,8,8,0.92)',
    experimental_backgroundImage: 'linear-gradient(90deg, rgba(232,201,155,0.05) 0%, rgba(8,8,8,0.92) 42%, rgba(232,201,155,0.08) 100%)',
  },
  priceLeft: {
    color: ui.champagne,
    fontFamily: fonts.display,
    fontSize: 14,
    letterSpacing: 1.1,
  },
  priceValue: {
    color: ui.champagne,
    fontFamily: fonts.displayBold,
    fontSize: 26,
    letterSpacing: 0.3,
  },
  priceValueCompact: { fontSize: 24 },
  cta: {
    marginTop: 10,
    minHeight: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    ...goldFill,
  },
  ctaGlow: {
    shadowColor: '#E8A33A',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  ctaPressed: { opacity: 0.88 },
  ctaLabel: {
    color: '#141210',
    fontFamily: fonts.displayBold,
    fontSize: 16,
    letterSpacing: 1.1,
  },
  restoreHit: {
    marginTop: 8,
    alignSelf: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  restoreLabel: {
    color: '#F3EFE8',
    fontFamily: fonts.text,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  message: {
    marginTop: 6,
    textAlign: 'center',
    color: ui.champagne,
    fontFamily: fonts.text,
    fontSize: 12,
    lineHeight: 17,
    paddingHorizontal: 10,
  },
  renewal: {
    marginTop: 4,
    textAlign: 'center',
    color: '#D8D2C8',
    fontFamily: fonts.text,
    fontSize: 12,
    lineHeight: 17,
  },
  footerSpacer: { flexGrow: 1, minHeight: 8 },
  footer: {
    paddingTop: 10,
    paddingBottom: 6,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerItem: { flexDirection: 'row', alignItems: 'center' },
  footerSep: { marginHorizontal: 8, color: '#C8C2B8', fontFamily: fonts.text, fontSize: 12 },
  footerLink: {
    color: '#E8E2D8',
    fontFamily: fonts.text,
    fontSize: 12,
    textDecorationLine: 'underline',
  },
});
