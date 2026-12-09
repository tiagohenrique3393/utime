import { StyleSheet, Text, View } from 'react-native';

import { LegalScreen, LegalSection } from '@/components/legal-screen';
import { fonts, ui } from '@/constants/theme';
import { LEGAL_DOC_UPDATED_AT, LEGAL_DOC_VERSION, LEGAL_REVIEW_DISCLAIMER, TERMS_BLOCKS } from '@/lib/legal-docs';

export default function TermosScreen() {
  return (
    <LegalScreen title="TERMOS DE USO">
      <View style={styles.banner}>
        <Text style={styles.bannerTitle}>RASCUNHO REVISÁVEL</Text>
        <Text style={styles.bannerBody}>{LEGAL_REVIEW_DISCLAIMER}</Text>
      </View>
      <Text style={styles.meta}>
        Versão {LEGAL_DOC_VERSION} · Atualizado em {LEGAL_DOC_UPDATED_AT} · Site: utime.app.br · Contato: utimesuporte@gmail.com
      </Text>

      {TERMS_BLOCKS.map((block) => (
        <LegalSection key={block.title} title={block.title}>
          {block.body}
        </LegalSection>
      ))}
    </LegalScreen>
  );
}

const styles = StyleSheet.create({
  banner: {
    marginTop: 6,
    marginBottom: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(232, 201, 155, 0.35)',
    backgroundColor: 'rgba(232, 201, 155, 0.08)',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  bannerTitle: {
    color: ui.champagne,
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 1,
  },
  bannerBody: {
    marginTop: 6,
    color: ui.muted,
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 19,
  },
  meta: {
    marginTop: 10,
    color: ui.champagne,
    fontFamily: fonts.text,
    fontSize: 12,
    lineHeight: 18,
  },
});
