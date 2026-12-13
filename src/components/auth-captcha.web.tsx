import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/constants/theme';
import {
  captchaHintForPhase,
  type CaptchaPhase,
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
  const tokenRef = useRef<string | null>(null);
  const [phase, setPhase] = useState<CaptchaPhase>('checking');
  const widgetRef = useRef<TurnstileInstance | null>(null);
  const configured = isTurnstileConfigured();

  function publish(value: string | null, next: CaptchaPhase) {
    tokenRef.current = value;
    setPhase(next);
    onTokenChange?.(value);
  }

  useImperativeHandle(ref, () => ({
    getToken: () => tokenRef.current,
    reset: () => {
      publish(null, 'checking');
      widgetRef.current?.reset();
    },
    isReady: () => (configured ? Boolean(tokenRef.current) : true),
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
          refreshExpired: 'auto',
          retry: 'auto',
          responseField: false,
        }}
        onBeforeInteractive={() => {
          if (!tokenRef.current) {
            setPhase('interactive');
          }
        }}
        onSuccess={(value) => {
          publish(value, 'passed');
        }}
        onExpire={() => {
          publish(null, 'expired');
        }}
        onTimeout={() => {
          publish(null, 'error');
        }}
        onError={() => {
          publish(null, 'error');
        }}
        onUnsupported={() => {
          publish(null, 'error');
        }}
      />
      {captchaHintForPhase(phase) ? <Text style={styles.hint}>{captchaHintForPhase(phase)}</Text> : null}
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
