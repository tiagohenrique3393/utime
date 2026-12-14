import { forwardRef, useImperativeHandle } from 'react';
import { Text, View } from 'react-native';

import { colors, fonts } from '@/constants/theme';
import { isTurnstileConfigured } from '@/lib/auth-captcha';

export type AuthCaptchaHandle = {
  getToken: () => string | null;
  reset: () => void;
  isReady: () => boolean;
};

type Props = {
  onTokenChange?: (token: string | null) => void;
};

/**
 * Native stub — Turnstile só no web (`auth-captcha.web.tsx`).
 * Se a site key estiver configurada, NÃO fingimos ready: Auth com CAPTCHA ON
 * rejeitaria o submit; iOS/Android permanecem NOT APPROVED sem teste em device.
 */
export const AuthCaptcha = forwardRef<AuthCaptchaHandle, Props>(function AuthCaptcha(_props, ref) {
  const configured = isTurnstileConfigured();

  useImperativeHandle(ref, () => ({
    getToken: () => null,
    reset: () => undefined,
    isReady: () => !configured,
  }));

  if (!configured) {
    return null;
  }

  return (
    <View accessibilityLabel="Verificação de segurança indisponível neste app">
      <Text
        style={{
          color: colors.muted,
          fontFamily: fonts.text,
          fontSize: 11,
          lineHeight: 16,
          textAlign: 'center',
          marginTop: 12,
        }}>
        A verificação de segurança do UTime está disponível no site. Use utime.app.br neste aparelho.
      </Text>
    </View>
  );
});
