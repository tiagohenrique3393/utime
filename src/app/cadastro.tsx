import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AuthCaptcha, type AuthCaptchaHandle } from '@/components/auth-captcha';
import { AuthNotice, AuthPasswordToggle, AuthScreen } from '@/components/auth-screen';
import { colors, fonts, ui } from '@/constants/theme';
import { signUpWithEmail } from '@/lib/accounts';
import { captchaRequiredMessage, dismissCaptchaWaitNotice, isTurnstileConfigured } from '@/lib/auth-captcha';
import {
  MIN_PASSWORD_LENGTH,
  passwordMismatchMessage,
  passwordsMatch,
  passwordShortMessage,
  passwordTooShort,
} from '@/lib/auth-password';
import {
  authCooldownMessage,
  authCooldownRemainingMs,
  markAuthAttempt,
} from '@/lib/auth-rate-limit';
import {
  buildConsentMetadata,
  canSubmitSignup,
  consentMissingMessage,
  SENSITIVE_DATA_CONSENT_NOTE,
} from '@/lib/legal-consent';
import { requestWelcomeEmail, type WelcomeEmailStatus } from '@/lib/welcome-email';

const gold = ui.champagne;

export default function SignUpScreen() {
  const captchaRef = useRef<AuthCaptchaHandle>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ message: string; positive: boolean } | null>(null);

  function requireConsent() {
    const gate = { termsAccepted, privacyAcknowledged };
    if (!canSubmitSignup(gate)) {
      setNotice({ message: consentMissingMessage(gate), positive: false });
      return false;
    }
    return true;
  }

  async function handleSubmit() {
    if (submitting) {
      return;
    }
    setNotice(null);
    if (!requireConsent()) {
      return;
    }
    if (passwordTooShort(password)) {
      setNotice({ message: passwordShortMessage(), positive: false });
      return;
    }
    if (!passwordsMatch(password, confirmPassword)) {
      setNotice({ message: passwordMismatchMessage(), positive: false });
      return;
    }

    const wait = authCooldownRemainingMs('signup');
    if (wait > 0) {
      setNotice({ message: authCooldownMessage(wait), positive: false });
      return;
    }
    if (isTurnstileConfigured() && !captchaRef.current?.isReady()) {
      setNotice({ message: captchaRequiredMessage(), positive: false });
      return;
    }

    setSubmitting(true);
    markAuthAttempt('signup');
    try {
      const consent = buildConsentMetadata();
      const captchaToken = captchaRef.current?.getToken() ?? null;
      const result = await signUpWithEmail(email, password, consent, { captchaToken });
      captchaRef.current?.reset();
      if (!result.ok) {
        setNotice({ message: result.message, positive: false });
        return;
      }
      if (result.next === 'confirm') {
        setNotice({ message: result.message, positive: true });
        return;
      }
      if (result.next !== 'success' && result.next !== 'app') {
        setNotice({ message: result.message, positive: false });
        return;
      }

      let emailStatus: WelcomeEmailStatus = 'failed';
      try {
        const welcome = await requestWelcomeEmail();
        emailStatus = welcome.status;
      } catch {
        emailStatus = 'failed';
      }

      router.replace(`/conta-criada?email=${emailStatus}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthScreen title="Criar conta" subtitle="Use seu e-mail para começar.">
      {notice ? <AuthNotice message={notice.message} positive={notice.positive} /> : null}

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

      <Text style={[styles.label, styles.fieldGap]}>Senha</Text>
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

      <Text style={[styles.label, styles.fieldGap]}>Confirmar senha</Text>
      <View style={styles.inputRow}>
        <TextInput
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry={!showConfirm}
          textContentType="newPassword"
          autoComplete="new-password"
          placeholder="Repita sua senha"
          placeholderTextColor={colors.muted}
          onSubmitEditing={handleSubmit}
          style={styles.inputFlex}
        />
        <AuthPasswordToggle visible={showConfirm} onPress={() => setShowConfirm((value) => !value)} />
      </View>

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

      <Text style={styles.acceptLine}>
        Ao criar sua conta, você aceita os{' '}
        <Text style={styles.legalLink} onPress={() => router.push('/termos')}>
          Termos de uso
        </Text>{' '}
        e a{' '}
        <Text style={styles.legalLink} onPress={() => router.push('/privacidade')}>
          Política de privacidade
        </Text>
        .
      </Text>

      <Text style={styles.sensitiveNote}>{SENSITIVE_DATA_CONSENT_NOTE}</Text>

      <AuthCaptcha
        ref={captchaRef}
        onTokenChange={(token) => {
          setNotice((current) => dismissCaptchaWaitNotice(current, token));
        }}
      />

      <Pressable
        accessibilityRole="button"
        disabled={submitting}
        onPress={handleSubmit}
        style={({ pressed }) => [styles.primary, pressed && styles.pressed, submitting && styles.pressed]}>
        <Text style={styles.primaryLabel}>{submitting ? 'CRIANDO…' : 'CRIAR CONTA'}</Text>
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
  label: {
    marginBottom: 8,
    color: colors.ivory,
    fontFamily: fonts.text,
    fontSize: 13,
    letterSpacing: 0.3,
  },
  fieldGap: {
    marginTop: 16,
  },
  input: {
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: '#0A0A0A',
    paddingHorizontal: 16,
    color: colors.ivory,
    fontFamily: fonts.text,
    fontSize: 16,
  },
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
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: '#0A0A0A',
  },
  boxOn: {
    borderColor: gold,
    backgroundColor: gold,
  },
  checkText: {
    flex: 1,
    color: colors.muted,
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 19,
  },
  acceptLine: {
    marginTop: 14,
    color: colors.muted,
    fontFamily: fonts.text,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  sensitiveNote: {
    marginTop: 10,
    color: colors.muted,
    fontFamily: fonts.text,
    fontSize: 11,
    lineHeight: 16,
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
    fontSize: 16,
    letterSpacing: 1.2,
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
    marginTop: 14,
    color: colors.muted,
    fontFamily: fonts.text,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  legalLink: {
    color: colors.ivory,
    fontFamily: fonts.text,
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.84,
  },
});
