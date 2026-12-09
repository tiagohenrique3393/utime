import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { LegalScreen } from '@/components/legal-screen';
import { PremiumChevronIcon, PremiumSupportIcon } from '@/components/premium-icons';
import { fonts, goldFill, ui } from '@/constants/theme';
import {
  configuredSupportEmail,
  copySupportEmail,
  SUPPORT_SUBJECTS,
  supportMailto,
  supportUnavailableMessage,
} from '@/lib/support-channel';
import { filterSupportFaq, SUPPORT_FAQ, SUPPORT_FAQ_CATEGORIES } from '@/lib/support-faq';

export default function SuporteScreen() {
  const email = configuredSupportEmail();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [notice, setNotice] = useState('');

  const items = useMemo(() => filterSupportFaq(SUPPORT_FAQ, query, category), [query, category]);

  async function openMail(subject: string) {
    const url = supportMailto(email, subject);
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        setNotice(supportUnavailableMessage());
        return;
      }
      await Linking.openURL(url);
      setNotice(`Abrindo seu aplicativo de e-mail para ${email}.`);
    } catch {
      setNotice(supportUnavailableMessage());
    }
  }

  async function onCopyEmail() {
    const ok = await copySupportEmail(email);
    setNotice(ok ? `E-mail copiado: ${email}` : `Copie manualmente: ${email}`);
  }

  return (
    <LegalScreen
      title="CENTRAL DE SUPORTE"
      eyebrow={
        <View style={styles.hero}>
          <PremiumSupportIcon size={22} />
          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>Como podemos ajudar você?</Text>
            <Text style={styles.heroText}>Pesquise perguntas frequentes ou fale conosco por e-mail.</Text>
          </View>
        </View>
      }>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Buscar nas perguntas frequentes"
        placeholderTextColor={ui.muted}
        accessibilityLabel="Buscar nas perguntas frequentes"
        style={styles.search}
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
      />

      <View style={styles.chips}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: category === null }}
          onPress={() => setCategory(null)}
          style={[styles.chip, category === null && styles.chipOn]}>
          <Text style={[styles.chipLabel, category === null && styles.chipLabelOn]}>Todas</Text>
        </Pressable>
        {SUPPORT_FAQ_CATEGORIES.map((name) => (
          <Pressable
            key={name}
            accessibilityRole="button"
            accessibilityState={{ selected: category === name }}
            onPress={() => setCategory((current) => (current === name ? null : name))}
            style={[styles.chip, category === name && styles.chipOn]}>
            <Text style={[styles.chipLabel, category === name && styles.chipLabelOn]}>{name}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.sectionLabel}>PERGUNTAS FREQUENTES ({items.length})</Text>
      <View style={styles.list}>
        {items.map((item) => {
          const open = openId === item.id;
          return (
            <View key={item.id} style={[styles.row, open && styles.rowOn]}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                onPress={() => setOpenId(open ? null : item.id)}
                style={styles.rowHeader}>
                <View style={styles.rowCopy}>
                  <Text style={styles.rowCategory}>{item.category}</Text>
                  <Text style={styles.rowLabel}>{item.question}</Text>
                </View>
                <View style={[styles.chevron, open && styles.chevronOpen]}>
                  <PremiumChevronIcon />
                </View>
              </Pressable>
              {open ? <Text style={styles.answer}>{item.answer}</Text> : null}
            </View>
          );
        })}
        {items.length === 0 ? <Text style={styles.empty}>Nenhuma pergunta encontrada para essa busca.</Text> : null}
      </View>

      <View style={styles.contact}>
        <Text style={styles.contactTitle}>Não encontrou sua resposta?</Text>
        <Text style={styles.contactText}>Entre em contato com nosso suporte. Estamos aqui para ajudar você.</Text>
        <Text selectable style={styles.email}>
          {email}
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fale conosco"
          onPress={() => void openMail('Dúvida sobre o UTime')}
          style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}>
          <Text style={styles.ctaLabel}>FALE CONOSCO</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => void openMail('Sugestão ou reclamação')}
          style={({ pressed }) => [styles.secondary, pressed && styles.ctaPressed]}>
          <Text style={styles.secondaryLabel}>RELATAR UM PROBLEMA</Text>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={() => void onCopyEmail()} style={styles.copyBtn}>
          <Text style={styles.copyLabel}>Copiar e-mail de suporte</Text>
        </Pressable>

        <Text style={styles.subjectsTitle}>Assuntos</Text>
        <View style={styles.subjects}>
          {SUPPORT_SUBJECTS.map((subject) => (
            <Pressable key={subject} accessibilityRole="button" onPress={() => void openMail(subject)} style={styles.subjectRow}>
              <Text style={styles.subjectLabel}>{subject}</Text>
              <PremiumChevronIcon />
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.links}>
        {(
          [
            ['Termos de uso', '/termos'],
            ['Política de privacidade', '/privacidade'],
          ] as const
        ).map(([label, href]) => (
          <Pressable key={href} accessibilityRole="link" onPress={() => router.push(href as Href)}>
            <Text style={styles.link}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
    </LegalScreen>
  );
}

const styles = StyleSheet.create({
  hero: {
    marginTop: 8,
    marginBottom: 8,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  heroCopy: { flex: 1 },
  heroTitle: {
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 20,
    letterSpacing: 0.4,
  },
  heroText: {
    marginTop: 4,
    color: ui.muted,
    fontFamily: fonts.text,
    fontSize: 14,
    lineHeight: 20,
  },
  search: {
    marginTop: 10,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: ui.lineSoft,
    backgroundColor: '#101010',
    paddingHorizontal: 14,
    color: ui.text,
    fontFamily: fonts.text,
    fontSize: 15,
  },
  chips: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: ui.lineSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#0c0c0c',
  },
  chipOn: {
    borderColor: ui.champagne,
    backgroundColor: 'rgba(232, 201, 155, 0.12)',
  },
  chipLabel: {
    color: ui.muted,
    fontFamily: fonts.textMedium,
    fontSize: 12,
  },
  chipLabelOn: { color: ui.champagne },
  sectionLabel: {
    marginTop: 18,
    color: ui.champagne,
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 1,
  },
  list: { marginTop: 10, gap: 8 },
  row: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: ui.lineSoft,
    backgroundColor: '#101010',
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  rowOn: { borderColor: ui.line },
  rowHeader: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
  },
  rowCopy: { flex: 1 },
  rowCategory: {
    color: ui.muted,
    fontFamily: fonts.text,
    fontSize: 11,
    marginBottom: 2,
  },
  rowLabel: {
    color: ui.text,
    fontFamily: fonts.textMedium,
    fontSize: 14,
    lineHeight: 20,
  },
  chevron: { transform: [{ rotate: '0deg' }] },
  chevronOpen: { transform: [{ rotate: '90deg' }] },
  answer: {
    paddingBottom: 14,
    color: ui.muted,
    fontFamily: fonts.text,
    fontSize: 14,
    lineHeight: 21,
  },
  empty: {
    color: ui.muted,
    fontFamily: fonts.text,
    fontSize: 14,
    paddingVertical: 12,
  },
  contact: {
    marginTop: 28,
    paddingTop: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ui.line,
  },
  contactTitle: {
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 18,
    letterSpacing: 0.4,
  },
  contactText: {
    marginTop: 8,
    color: ui.muted,
    fontFamily: fonts.text,
    fontSize: 14,
    lineHeight: 20,
  },
  email: {
    marginTop: 12,
    color: ui.champagne,
    fontFamily: fonts.textMedium,
    fontSize: 15,
  },
  cta: {
    marginTop: 16,
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    ...goldFill,
  },
  ctaPressed: { opacity: 0.9 },
  ctaLabel: {
    color: ui.ink,
    fontFamily: fonts.display,
    fontSize: 15,
    letterSpacing: 1,
  },
  secondary: {
    marginTop: 10,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: ui.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#101010',
  },
  secondaryLabel: {
    color: ui.champagne,
    fontFamily: fonts.display,
    fontSize: 14,
    letterSpacing: 0.8,
  },
  copyBtn: {
    marginTop: 12,
    alignSelf: 'center',
    paddingVertical: 8,
  },
  copyLabel: {
    color: ui.muted,
    fontFamily: fonts.text,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  subjectsTitle: {
    marginTop: 18,
    color: ui.champagne,
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 1,
  },
  subjects: { marginTop: 8, gap: 8 },
  subjectRow: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: ui.lineSoft,
    backgroundColor: '#0c0c0c',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subjectLabel: {
    color: ui.text,
    fontFamily: fonts.textMedium,
    fontSize: 13,
    flex: 1,
    paddingRight: 8,
  },
  links: {
    marginTop: 22,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  link: {
    color: ui.champagne,
    fontFamily: fonts.text,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  notice: {
    marginTop: 14,
    color: ui.champagne,
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 19,
  },
});
