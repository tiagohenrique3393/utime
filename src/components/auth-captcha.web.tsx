import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/constants/theme';
import {
  captchaRequiredMessage,
  isTurnstileConfigured,
  TURNSTILE_SITE_KEY,
} from '@/lib/auth-captcha';

export type AuthCaptchaHandle = {
  getToken: () => string | null;
  reset: () => void;
  isReady: () => boolean;
};

type Props = {
  onTokenChange?: (token: string | null) => void;
};

/**
 * Turnstile (interaction-only) — Expo web / utime.app.br.
 * Sem EXPO_PUBLIC_TURNSTILE_SITE_KEY: não renderiza.
 * Secret: só Supabase Dashboard. Nunca no app.
 */
export const AuthCaptcha = forwardRef<AuthCaptchaHandle, Props>(function AuthCaptcha(
  { onTokenChange },
  ref,
) {
  const [token, setToken] = useState<string | null>(null);
  const widgetRef = useRef<TurnstileInstance | null>(null);
  const configured = isTurnstileConfigured();

  useImperativeHandle(ref, () => ({
    getToken: () => token,
    reset: () => {
      setToken(null);
      onTokenChange?.(null);
      widgetRef.current?.reset();
    },
    isReady: () => (configured ? Boolean(token) : true),
  }));

  if (!configured) {
    return null;
  }

  return (
    <View style={styles.wrap} accessibilityLabel="Verificação de segurança">
      <Turnstile
        ref={widgetRef}
        siteKey={TURNSTILE_SITE_KEY}
        options={{
          theme: 'dark',
          size: 'flexible',
          appearance: 'interaction-only',
        }}
        onSuccess={(value) => {
          setToken(value);
          onTokenChange?.(value);
        }}
        onExpire={() => {
          setToken(null);
          onTokenChange?.(null);
        }}
        onError={() => {
          setToken(null);
          onTokenChange?.(null);
        }}
      />
      {!token ? <Text style={styles.hint}>{captchaRequiredMessage()}</Text> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    marginTop: 12,
    minHeight: 8,
    alignItems: 'center',
    width: '100%',
  },
  hint: {
    color: colors.muted,
    fontFamily: fonts.text,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
});
