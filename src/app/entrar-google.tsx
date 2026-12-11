import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { AuthNotice, AuthScreen } from '@/components/auth-screen';
import { fonts } from '@/constants/theme';
import { signInWithGoogle } from '@/lib/accounts';
import { isOnboardingComplete } from '@/lib/profile';

/**
 * Entrada Google só para contas já existentes (transição Google-only → senha).
 * Não é cadastro novo; cadastro normal permanece e-mail+senha em /cadastro.
 */
export default function ExistingGoogleSignInScreen() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ message: string; positive: boolean } | null>(null);

  async function handleGoogle() {
    if (busy) {
      return;
    }
    setBusy(true);
    setNotice(null);
    const result = await signInWithGoogle();
    setBusy(false);
    if (!result.ok) {
      setNotice({ message: result.message, positive: false });
      return;
    }
    if (result.next === 'app') {
      router.replace((isOnboardingComplete() ? '/inicio' : '/boas-vindas') as Href);
    }
  }

  return (
    <AuthScreen
      title="Conta Google"
      subtitle="Para quem já tinha conta com Google. Depois de entrar, defina uma senha em Configurações."
      showBack>
      {notice ? <AuthNotice message={notice.message} positive={notice.positive} /> : null}

      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={handleGoogle}
        style={({ pressed }) => [styles.primary, pressed && styles.pressed, busy && styles.pressed]}>
        <Text style={styles.primaryLabel}>{busy ? 'ABRINDO GOOGLE…' : 'CONTINUAR COM GOOGLE'}</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/entrar')}
        style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
        <Text style={styles.linkLabel}>Entrar com e-mail e senha</Text>
      </Pressable>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  primary: {
    height: 56,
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
  link: {
    alignSelf: 'center',
    marginTop: 20,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  linkLabel: {
    color: '#FFFFFF',
    fontFamily: fonts.text,
    fontSize: 14,
    textDecorationLine: 'underline',
  },
  pressed: { opacity: 0.84 },
});
