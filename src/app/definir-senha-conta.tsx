import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AuthNotice, AuthPasswordToggle, AuthScreen } from '@/components/auth-screen';
import { colors, fonts } from '@/constants/theme';
import { getAccountAccess } from '@/lib/account-deletion-api';
import { setLoggedInPassword } from '@/lib/accounts';
import {
  MIN_PASSWORD_LENGTH,
  passwordMismatchMessage,
  passwordsMatch,
  passwordShortMessage,
  passwordTooShort,
} from '@/lib/auth-password';
import { useRequireSession } from '@/lib/require-session';

/**
 * Fluxo autenticado para contas Google-only (ex.: Francine) definirem senha
 * no mesmo UUID via updateUser — sem segunda conta, sem PII extra na tela.
 */
export default function SetAccountPasswordScreen() {
  const signedIn = useRequireSession();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [needsPassword, setNeedsPassword] = useState<boolean | null>(null);
  const [notice, setNotice] = useState<{ message: string; positive: boolean } | null>(null);

  useEffect(() => {
    if (!signedIn) {
      return;
    }
    let active = true;
    void getAccountAccess().then((access) => {
      if (!active) {
        return;
      }
      const needs = Boolean(access.needsPassword ?? (access.google && !access.password));
      setNeedsPassword(needs);
      if (!needs) {
        setNotice({
          message: 'Esta conta já tem senha. Você pode entrar com e-mail e senha.',
          positive: true,
        });
      }
    });
    return () => {
      active = false;
    };
  }, [signedIn]);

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
    const result = await setLoggedInPassword(password, confirm);
    setSaving(false);
    setNotice({ message: result.message, positive: result.ok });
    if (result.ok) {
      setDone(true);
      setPassword('');
      setConfirm('');
      setNeedsPassword(false);
    }
  }

  if (!signedIn) {
    return <View style={styles.blank} />;
  }

  return (
    <AuthScreen
      title="Definir senha"
      subtitle="Crie uma senha para esta mesma conta. O Google continua funcionando até o provedor ser desligado."
      showBack>
      {notice ? <AuthNotice message={notice.message} positive={notice.positive} /> : null}

      {needsPassword === false && done ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace('/perfil' as Href)}
          style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
          <Text style={styles.primaryLabel}>VOLTAR AO PERFIL</Text>
        </Pressable>
      ) : null}

      {needsPassword !== false || !done ? (
        <>
          <Text style={styles.label}>Nova senha</Text>
          <View style={styles.inputRow}>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              textContentType="newPassword"
              autoComplete="new-password"
              editable={!done && needsPassword !== false}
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
              editable={!done && needsPassword !== false}
              placeholder="Repita a senha"
              placeholderTextColor={colors.muted}
              onSubmitEditing={handleSubmit}
              style={styles.inputFlex}
            />
            <AuthPasswordToggle visible={showConfirm} onPress={() => setShowConfirm((value) => !value)} />
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={saving || done || needsPassword === false}
            onPress={handleSubmit}
            style={({ pressed }) => [
              styles.primary,
              pressed && styles.pressed,
              (saving || done || needsPassword === false) && styles.pressed,
            ]}>
            <Text style={styles.primaryLabel}>{saving ? 'SALVANDO…' : done ? 'SENHA DEFINIDA' : 'SALVAR SENHA'}</Text>
          </Pressable>
        </>
      ) : null}

      <Text style={styles.hint}>
        A senha fica só na sua conta UTime (mesmo e-mail e dados). Nunca compartilhe a senha no chat ou com suporte por mensagem.
      </Text>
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
  hint: {
    marginTop: 18,
    color: colors.muted,
    fontFamily: fonts.text,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  pressed: { opacity: 0.84 },
});
