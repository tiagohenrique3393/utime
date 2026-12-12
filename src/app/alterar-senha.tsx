import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AuthNotice, AuthPasswordToggle, AuthScreen } from '@/components/auth-screen';
import { colors, fonts } from '@/constants/theme';
import { updateAccountPassword } from '@/lib/accounts';
import {
  MIN_PASSWORD_LENGTH,
  passwordMismatchMessage,
  passwordsMatch,
  passwordShortMessage,
  passwordTooShort,
} from '@/lib/auth-password';
import { useRequireSession } from '@/lib/require-session';

/**
 * Definir / alterar senha — permanente para qualquer conta autenticada.
 * Sem campo de senha atual (contas Google-first sem senha UTime não são bloqueadas).
 */
export default function ChangePasswordScreen() {
  const signedIn = useRequireSession();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [notice, setNotice] = useState<{ message: string; positive: boolean } | null>(null);

  async function handleSubmit() {
    if (saving || done) {
      return;
    }
    if (passwordTooShort(password)) {
      setNotice({ message: passwordShortMessage(), positive: false });
      return;
    }
    if (!passwordsMatch(password, confirm)) {
      setNotice({ message: passwordMismatchMessage(), positive: false });
      return;
    }
    setSaving(true);
    setNotice(null);
    const result = await updateAccountPassword(password, confirm);
    setSaving(false);
    setNotice({ message: result.message, positive: result.ok });
    if (result.ok) {
      setDone(true);
      setPassword('');
      setConfirm('');
    }
  }

  if (!signedIn) {
    return <View style={styles.blank} />;
  }

  return (
    <AuthScreen
      title="Definir / alterar senha"
      subtitle="Atualize a senha desta conta. Use uma senha só sua e não compartilhe com ninguém."
      showBack>
      {notice ? <AuthNotice message={notice.message} positive={notice.positive} /> : null}

      {done ? (
        <>
          <Text style={styles.successBody}>
            Sua senha foi confirmada pelo servidor. Nas próximas entradas, use e-mail e a nova senha.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/perfil' as Href)}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
            <Text style={styles.primaryLabel}>VOLTAR AO PERFIL</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.label}>Nova senha</Text>
          <View style={styles.inputRow}>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              textContentType="newPassword"
              autoComplete="new-password"
              placeholder={`Mínimo de ${MIN_PASSWORD_LENGTH} caracteres`}
              placeholderTextColor={colors.muted}
              style={styles.inputFlex}
            />
            <AuthPasswordToggle visible={showPassword} onPress={() => setShowPassword((value) => !value)} />
          </View>

          <Text style={[styles.label, styles.fieldGap]}>Confirmar nova senha</Text>
          <View style={styles.inputRow}>
            <TextInput
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry={!showConfirm}
              textContentType="newPassword"
              autoComplete="new-password"
              placeholder="Repita a nova senha"
              placeholderTextColor={colors.muted}
              onSubmitEditing={handleSubmit}
              style={styles.inputFlex}
            />
            <AuthPasswordToggle visible={showConfirm} onPress={() => setShowConfirm((value) => !value)} />
          </View>

          <Text style={styles.hint}>
            Dicas: evite senhas óbvias; não reutilize a senha do e-mail; não envie a senha no chat ou por
            mensagem. Se a sessão expirar, use Esqueci minha senha no login — não pedimos uma senha antiga
            que você nunca criou no UTime.
          </Text>

          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={handleSubmit}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed, saving && styles.pressed]}>
            <Text style={styles.primaryLabel}>{saving ? 'SALVANDO…' : 'SALVAR SENHA'}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/perfil' as Href))}
            style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}>
            <Text style={styles.cancelLabel}>Cancelar</Text>
          </Pressable>
        </>
      )}
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: colors.background },
  label: {
    marginBottom: 8,
    color: colors.ivory,
    fontFamily: fonts.text,
    fontSize: 13,
    letterSpacing: 0.3,
  },
  fieldGap: { marginTop: 16 },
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
  inputFlex: {
    flex: 1,
    height: 50,
    color: colors.ivory,
    fontFamily: fonts.text,
    fontSize: 16,
    paddingVertical: 0,
  },
  hint: {
    marginTop: 16,
    color: colors.muted,
    fontFamily: fonts.text,
    fontSize: 12,
    lineHeight: 18,
  },
  successBody: {
    color: colors.muted,
    fontFamily: fonts.text,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 8,
  },
  primary: {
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
  cancel: {
    alignSelf: 'center',
    marginTop: 16,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  cancelLabel: {
    color: colors.ivory,
    fontFamily: fonts.text,
    fontSize: 14,
    textDecorationLine: 'underline',
  },
  pressed: { opacity: 0.84 },
});
