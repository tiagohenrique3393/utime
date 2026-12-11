import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AuthPasswordToggle, AuthScreen } from '@/components/auth-screen';
import { colors, fonts } from '@/constants/theme';
import { MIN_PASSWORD_LENGTH } from '@/lib/auth-password';
import { areDevPreviewsAllowed } from '@/lib/dev-preview';

/** Preview visual (dev only) — não altera Auth. */
export default function ChangePasswordPreview() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  if (!areDevPreviewsAllowed()) {
    return <Redirect href="/" />;
  }

  return (
    <AuthScreen title="Definir / alterar senha" subtitle="Preview visual — sem salvar." showBack>
      <Text style={styles.label}>Nova senha</Text>
      <View style={styles.inputRow}>
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          placeholder={`Mínimo de ${MIN_PASSWORD_LENGTH} caracteres`}
          placeholderTextColor={colors.muted}
          style={styles.inputFlex}
        />
        <AuthPasswordToggle visible={showPassword} onPress={() => setShowPassword((v) => !v)} />
      </View>
      <Text style={[styles.label, styles.gap]}>Confirmar nova senha</Text>
      <View style={styles.inputRow}>
        <TextInput
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry={!showConfirm}
          placeholder="Repita a nova senha"
          placeholderTextColor={colors.muted}
          style={styles.inputFlex}
        />
        <AuthPasswordToggle visible={showConfirm} onPress={() => setShowConfirm((v) => !v)} />
      </View>
      <Text style={styles.hint}>Dicas de segurança (preview).</Text>
      <Pressable style={styles.primary}>
        <Text style={styles.primaryLabel}>SALVAR SENHA</Text>
      </Pressable>
      <Text style={styles.cancel}>Cancelar</Text>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: 8, color: colors.ivory, fontFamily: fonts.text, fontSize: 13 },
  gap: { marginTop: 16 },
  inputRow: {
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: '#0A0A0A',
    paddingLeft: 16,
    paddingRight: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputFlex: { flex: 1, height: 50, color: colors.ivory, fontFamily: fonts.text, fontSize: 16 },
  hint: { marginTop: 16, color: colors.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 18 },
  primary: {
    height: 56,
    marginTop: 22,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLabel: { color: '#000000', fontFamily: fonts.displayBold, fontSize: 15, letterSpacing: 1.1 },
  cancel: {
    marginTop: 16,
    textAlign: 'center',
    color: colors.ivory,
    fontFamily: fonts.text,
    fontSize: 14,
    textDecorationLine: 'underline',
  },
});
