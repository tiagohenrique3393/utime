import { forwardRef, useImperativeHandle } from 'react';

export type AuthCaptchaHandle = {
  getToken: () => string | null;
  reset: () => void;
  isReady: () => boolean;
};

type Props = {
  onTokenChange?: (token: string | null) => void;
};

/** Native stub — Turnstile só no web (`auth-captcha.web.tsx`). */
export const AuthCaptcha = forwardRef<AuthCaptchaHandle, Props>(function AuthCaptcha(_props, ref) {
  useImperativeHandle(ref, () => ({
    getToken: () => null,
    reset: () => undefined,
    isReady: () => true,
  }));
  return null;
});
