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
  const snapshot = useMemo(() => getSubscriptionSnapshot(), []);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const reduced = useReducedMotion();
  const frameWidth = Math.min(width, width >= 760 ? 430 : width);
  const modality = journeyTitle(journey);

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
            { maxWidth: frameWidth, paddingHorizontal: compact ? 16 : 20 },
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

          <Text accessibilityRole="header" style={[styles.title, compact && styles.titleCompact]}>
            EVOLUA SEUS HÁBITOS
            {'\n'}TODOS OS DIAS
          </Text>
          <Text style={[styles.lead, compact && styles.leadCompact]}>
            Acompanhe seus hábitos e evolua com mais foco.
          </Text>

          <View style={[styles.cards, compact && styles.cardsCompact]}>
            <View style={styles.card}>
              <View style={styles.cardCopy}>
                <Text style={styles.cardTitle}>PROGRESSO COMPLETO</Text>
                <Text style={styles.cardText}>Acompanhe seus hábitos na semana, no mês e no ano.</Text>
              </View>
              <PremiumProgressArt />
            </View>

            <View style={styles.card}>
              <View style={styles.cardCopy}>
                <Text style={styles.cardTitle}>CÍRCULO</Text>
                <Text style={styles.cardText}>Veja seu ranking geral e entre amigos.</Text>
              </View>
              <PremiumPodiumArt />
            </View>

            <View style={[styles.card, styles.challengesCard]}>
              <Text style={styles.cardTitle}>DESAFIOS</Text>
              <Text style={styles.cardText}>Crie desafios nos 3 pilares.</Text>
              <PremiumPillarsArt journey={journey} />
            </View>
          </View>

          <View style={[styles.priceCard, compact && styles.priceCardCompact]}>
            <Text style={styles.priceLeft}>PLANO ANUAL</Text>
            <View style={styles.priceRule} />
            <Text style={[styles.priceValue, compact && styles.priceValueCompact]}>{snapshot.product.priceLabel}</Text>
            <View style={styles.priceRule} />
            <Text style={styles.priceRight}>{`UMA\nCOBRANÇA\nPOR ANO`}</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tornar-me Premium"
            disabled={pending}
            onPress={() => {
              void onPurchase();
            }}
            style={({ pressed }) => [
              styles.cta,
              !reduced && styles.ctaGlow,
              (pressed || pending) && styles.ctaPressed,
            ]}>
            <Text style={styles.ctaLabel}>{pending ? 'AGUARDE…' : 'TORNAR-ME PREMIUM'}</Text>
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
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backHit: { width: 40, height: 40, alignItems: 'flex-start', justifyContent: 'center' },
  modality: {
    color: '#F7F1E6',
    fontFamily: fonts.display,
    fontSize: 15,
    letterSpacing: 1.6,
  },
  badgeWrap: { alignItems: 'center', marginTop: 2 },
  badge: {
    minHeight: 26,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: ui.champagne,
    paddingHorizontal: 12,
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
    marginTop: 12,
    textAlign: 'center',
    color: titleGold,
    fontFamily: fonts.displayBold,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: 0.5,
  },
  titleCompact: { marginTop: 10, fontSize: 25, lineHeight: 29 },
  lead: {
    marginTop: 8,
    textAlign: 'center',
    color: '#D8D2C8',
    fontFamily: fonts.text,
    fontSize: 14,
    lineHeight: 20,
    paddingHorizontal: 12,
  },
  leadCompact: { marginTop: 6, fontSize: 13, lineHeight: 18 },
  cards: { marginTop: 12, gap: 8 },
  cardsCompact: { marginTop: 10, gap: 8 },
  card: {
    minHeight: 80,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: goldLine,
    backgroundColor: card,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  challengesCard: {
    flexDirection: 'column',
    alignItems: 'stretch',
    paddingBottom: 12,
  },
  cardCopy: { flex: 1, paddingRight: 4 },
  cardTitle: {
    color: ui.champagne,
    fontFamily: fonts.displayBold,
    fontSize: 15,
    letterSpacing: 0.7,
  },
  cardText: {
    marginTop: 4,
    color: '#E8E2D8',
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 18,
  },
  priceCard: {
    marginTop: 10,
    minHeight: 54,
    borderRadius: 14,
    borderWidth: 1.4,
    borderColor: ui.champagne,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(8,8,8,0.9)',
  },
  priceCardCompact: { marginTop: 12, minHeight: 54 },
  priceLeft: {
    width: 78,
    color: '#F3EFE8',
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 0.7,
  },
  priceRule: { width: 1, height: 30, backgroundColor: 'rgba(232,201,155,0.45)' },
  priceValue: {
    flex: 1,
    textAlign: 'center',
    color: ui.champagne,
    fontFamily: fonts.displayBold,
    fontSize: 24,
    letterSpacing: 0.3,
  },
  priceValueCompact: { fontSize: 22 },
  priceRight: {
    width: 78,
    textAlign: 'center',
    color: '#F3EFE8',
    fontFamily: fonts.text,
    fontSize: 9,
    lineHeight: 12,
    letterSpacing: 0.5,
  },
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
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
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
    marginTop: 6,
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
