import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AuthCaptcha, type AuthCaptchaHandle } from '@/components/auth-captcha';
import { AuthNotice, AuthPasswordToggle, AuthScreen } from '@/components/auth-screen';
import { colors, fonts } from '@/constants/theme';
import { signInWithEmail } from '@/lib/accounts';
import { captchaRequiredMessage, dismissCaptchaWaitNotice, isTurnstileConfigured } from '@/lib/auth-captcha';
import {
  authCooldownMessage,
  authCooldownRemainingMs,
  markAuthAttempt,
} from '@/lib/auth-rate-limit';
import { isOnboardingComplete } from '@/lib/profile';

export default function SignInScreen() {
  const params = useLocalSearchParams<{ retorno?: string | string[] }>();
  const retorno = Array.isArray(params.retorno) ? params.retorno[0] : params.retorno;
  const captchaRef = useRef<AuthCaptchaHandle>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [notice, setNotice] = useState<{ message: string; positive: boolean } | null>(null);

  async function handleSubmit() {
    if (submittingRef.current) {
      return;
    }
    const wait = authCooldownRemainingMs('login');
    if (wait > 0) {
      setNotice({ message: authCooldownMessage(wait), positive: false });
      return;
    }
    if (isTurnstileConfigured() && !captchaRef.current?.isReady()) {
      setNotice({ message: captchaRequiredMessage(), positive: false });
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    markAuthAttempt('login');
    try {
      const captchaToken = captchaRef.current?.getToken() ?? null;
      const result = await signInWithEmail(email, password, { captchaToken });
      captchaRef.current?.reset();
      if (!result.ok || result.next !== 'app') {
        setNotice({ message: result.message, positive: false });
        return;
      }
      router.replace(retorno === 'excluir' ? ('/excluir-conta' as Href) : isOnboardingComplete() ? '/inicio' : '/boas-vindas');
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : 'Não foi possível concluir agora. Tente novamente.';
      setNotice({ message, positive: false });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <AuthScreen title="Entrar" subtitle="Acesse sua conta com e-mail e senha.">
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
          textContentType="password"
          autoComplete="current-password"
          placeholder="Sua senha"
          placeholderTextColor={colors.muted}
          onSubmitEditing={handleSubmit}
          style={styles.inputFlex}
        />
        <AuthPasswordToggle visible={showPassword} onPress={() => setShowPassword((value) => !value)} />
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/recuperar')}
        style={({ pressed }) => [styles.forgot, pressed && styles.pressed]}>
        <Text style={styles.forgotLabel}>Esqueci minha senha</Text>
      </Pressable>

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
        <Text style={styles.primaryLabel}>{submitting ? 'ENTRANDO…' : 'ENTRAR'}</Text>
      </Pressable>

      <View style={styles.switchBlock}>
        <Text style={styles.switchHint}>Ainda não tem uma conta?</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/cadastro')}
          style={({ pressed }) => [styles.switchLink, pressed && styles.pressed]}>
          <Text style={styles.switchLabel}>CRIAR UMA CONTA</Text>
        </Pressable>
      </View>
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
  forgot: {
    alignSelf: 'center',
    marginTop: 14,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  forgotLabel: {
    color: colors.ivory,
    fontFamily: fonts.text,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  primary: {
    height: 56,
    marginTop: 8,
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
  switchBlock: {
    alignItems: 'center',
    marginTop: 22,
  },
  switchHint: {
    color: colors.muted,
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 18,
  },
  switchLink: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  switchLabel: {
    color: colors.ivory,
    fontFamily: fonts.displayBold,
    fontSize: 13,
    letterSpacing: 1.2,
  },
  pressed: {
    opacity: 0.84,
  },
});
