import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts } from '@/constants/theme';

/** Aparece em todas as telas quando o banco não é o de produção. Não recebe toques. */
export function TestDatabaseLabel() {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.holder, { top: top + 2 }]}>
      <Text style={styles.label}>VERSÃO DE TESTE · DADOS FICTÍCIOS</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  holder: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    pointerEvents: 'none',
    zIndex: 1000,
  },
  label: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#8E1B2B',
    color: '#FFFFFF',
    fontFamily: fonts.text,
    fontSize: 10,
    letterSpacing: 0.8,
  },
});
