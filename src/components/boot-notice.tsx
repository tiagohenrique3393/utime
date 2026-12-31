import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, ui } from '@/constants/theme';

/** A abertura espera a leitura da conta. Com a rede normal nada aparece; se demorar, a tela deixa de ficar preta. */
const SLOW_BOOT = 1500;

export function BootNotice() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_BOOT);
    return () => clearTimeout(timer);
  }, []);
  if (!slow) {
    return null;
  }
  return (
    <View accessibilityLiveRegion="polite" style={styles.screen}>
      <ActivityIndicator color={ui.champagne} />
      <Text style={styles.title}>Abrindo o UTime</Text>
      <Text style={styles.copy}>A conexão está lenta ou indisponível. Tentando carregar sua conta.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: '100%', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 28, backgroundColor: colors.background },
  title: { marginTop: 6, color: ui.text, fontFamily: fonts.display, fontSize: 20, letterSpacing: 0.6 },
  copy: { maxWidth: 300, color: ui.textChampagne, fontFamily: fonts.text, fontSize: 14, lineHeight: 21, textAlign: 'center' },
});
