import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AuthNotice, AuthScreen } from '@/components/auth-screen';
import { colors, fonts } from '@/constants/theme';
import { signInWithGoogle, signUpWithEmail } from '@/lib/accounts';
import {
  buildConsentMetadata,
  canSubmitSignup,
  consentMissingMessage,
  SENSITIVE_DATA_CONSENT_NOTE,
} from '@/lib/legal-consent';
import { isOnboardingComplete } from '@/lib/profile';

export default function SignUpScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [notice, setNotice] = useState<{ message: string; positive: boolean } | null>(null);

  function requireConsent() {
    const gate = { termsAccepted, privacyAcknowledged };
    if (!canSubmitSignup(gate)) {
      setNotice({ message: consentMissingMessage(gate), positive: false });
      return false;
    }
    return true;
  }

  async function handleGoogle() {
    if (!requireConsent()) {
      return;
    }
    const consent = buildConsentMetadata();
    const result = await signInWithGoogle(consent);
    if (!result.ok) {
      setNotice({ message: result.message, positive: false });
      return;
    }
    if (result.next === 'app') {
      router.push(isOnboardingComplete() ? '/inicio' : '/boas-vindas');
    }
  }

  async function handleSubmit() {
    if (!requireConsent()) {
      return;
    }
    const consent = buildConsentMetadata();
    const result = await signUpWithEmail(email, password, consent);
    if (!result.ok) {
      setNotice({ message: result.message, positive: false });
      return;
    }
    if (result.next === 'confirm') {
      setNotice({ message: result.message, positive: true });
      return;
    }
    router.push('/boas-vindas');
  }

  return (
    <AuthScreen title="Criar conta" subtitle="Comece com o Google ou com seu e-mail.">
      {notice ? <AuthNotice message={notice.message} positive={notice.positive} /> : null}

      <Pressable
        accessibilityRole="button"
        onPress={handleGoogle}
        style={({ pressed }) => [styles.google, pressed && styles.pressed]}>
        <Text style={styles.googleLabel}>Continuar com Google</Text>
      </Pressable>

      <View style={styles.divider}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerLabel}>ou</Text>
        <View style={styles.dividerLine} />
      </View>

      <Text style={styles.label}>E-mail</Text>
      <TextInput
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        inputMode="email"
        textContentType="emailAddress"
        autoComplete="email"
        placeholder="voce@email.com"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />

      <View style={styles.passwordHeader}>
        <Text style={styles.label}>Senha</Text>
        <Pressable accessibilityRole="button" onPress={() => setShowPassword((current) => !current)}>
          <Text style={styles.toggle}>{showPassword ? 'Ocultar' : 'Mostrar'}</Text>
        </Pressable>
      </View>
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!showPassword}
        textContentType="newPassword"
        autoComplete="new-password"
        placeholder="Mínimo de 6 caracteres"
        placeholderTextColor={colors.muted}
        onSubmitEditing={handleSubmit}
        style={styles.input}
      />

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: termsAccepted }}
        onPress={() => setTermsAccepted((value) => !value)}
        style={styles.checkRow}>
        <View style={[styles.box, termsAccepted && styles.boxOn]} />
        <Text style={styles.checkText}>
          Li e aceito os{' '}
          <Text style={styles.legalLink} onPress={() => router.push('/termos')}>
            Termos de uso
          </Text>
          .
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: privacyAcknowledged }}
        onPress={() => setPrivacyAcknowledged((value) => !value)}
        style={styles.checkRow}>
        <View style={[styles.box, privacyAcknowledged && styles.boxOn]} />
        <Text style={styles.checkText}>
          Li e tenho ciência da{' '}
          <Text style={styles.legalLink} onPress={() => router.push('/privacidade')}>
            Política de privacidade
          </Text>
          .
        </Text>
      </Pressable>

      <Text style={styles.sensitiveNote}>{SENSITIVE_DATA_CONSENT_NOTE}</Text>

      <Pressable
        accessibilityRole="button"
        onPress={handleSubmit}
        style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
        <Text style={styles.primaryLabel}>Criar conta</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/entrar')}
        style={({ pressed }) => [styles.switchLink, pressed && styles.pressed]}>
        <Text style={styles.switchLabel}>Já tenho uma conta</Text>
      </Pressable>

      <Text style={styles.legalNote}>
        Dúvidas:{' '}
        <Text style={styles.legalLink} onPress={() => router.push('/suporte')}>
          Central de suporte
        </Text>
        .
      </Text>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  google: {
    height: 54,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleLabel: {
    color: colors.ivory,
    fontFamily: fonts.text,
    fontSize: 16,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 22,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.cardBorder,
  },
  dividerLabel: {
    color: colors.muted,
    fontFamily: fonts.text,
    fontSize: 13,
  },
  label: {
    marginBottom: 8,
    color: colors.ivory,
    fontFamily: fonts.text,
    fontSize: 13,
    letterSpacing: 0.3,
  },
  passwordHeader: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggle: {
    marginBottom: 8,
    color: colors.gold,
    fontFamily: fonts.text,
    fontSize: 13,
  },
  input: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
    paddingHorizontal: 16,
    color: colors.ivory,
    fontFamily: fonts.text,
    fontSize: 16,
  },
  checkRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  box: {
    width: 20,
    height: 20,
    marginTop: 1,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
  },
  boxOn: {
    borderColor: colors.gold,
    backgroundColor: colors.gold,
  },
  checkText: {
    flex: 1,
    color: colors.muted,
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 19,
  },
  sensitiveNote: {
    marginTop: 12,
    color: colors.muted,
    fontFamily: fonts.text,
    fontSize: 11,
    lineHeight: 16,
  },
  primary: {
    height: 58,
    marginTop: 22,
    borderRadius: 16,
    backgroundColor: colors.ivory,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLabel: {
    color: colors.onPrimary,
    fontFamily: fonts.textMedium,
    fontSize: 16,
  },
  switchLink: {
    alignSelf: 'center',
    marginTop: 18,
    paddingVertical: 8,
  },
  switchLabel: {
    color: colors.ivory,
    fontFamily: fonts.text,
    fontSize: 15,
  },
  legalNote: {
    marginTop: 18,
    color: colors.muted,
    fontFamily: fonts.text,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  legalLink: {
    color: colors.gold,
    fontFamily: fonts.text,
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.84,
  },
});
