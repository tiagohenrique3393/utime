import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { supabase } from '../../utils/supabase';
import { clearOwnAvatar } from '@/lib/avatar';
import {
  clearPendingConsent,
  consentToUserMetadata,
  readPendingConsent,
  shouldPersistConsentMetadata,
  stashPendingConsent,
  type LegalConsentRecord,
} from '@/lib/legal-consent';
import { establishSessionFromUrl } from '@/lib/session';
import { setHabitOwner } from '@/lib/habit-catalog';
import { clearAccountPlan } from '@/lib/account-plan';
import { setProfileOwner } from '@/lib/profile';
import { resetNextHabitEntry } from '@/lib/next-habit-entry';
import { setSessionUserId } from '@/lib/session-user';
import { hydrateAccount } from '@/lib/sync';
import { captchaFailedMessage, captchaSoftGateBlocksSubmit, captchaRequiredMessage } from '@/lib/auth-captcha';
import { authRateLimitUserMessage, isAuthRateLimitError } from '@/lib/auth-rate-limit';
import { MIN_PASSWORD_LENGTH, passwordShortMessage, passwordTooShort } from '@/lib/auth-password';
import { PASSWORD_RESET_GENERIC_OK, PASSWORD_RESET_REDIRECT } from '@/lib/auth-recovery';
import { setTaskOwner } from '@/lib/tasks';

export { PASSWORD_RESET_GENERIC_OK, PASSWORD_RESET_REDIRECT } from '@/lib/auth-recovery';

export { getSessionUserId, useSessionUserId } from '@/lib/session-user';

WebBrowser.maybeCompleteAuthSession();

export type AuthCaptchaOptions = {
  captchaToken?: string | null;
};

export type AuthResult = {
  ok: boolean;
  message: string;
  next?: 'app' | 'confirm' | 'success';
};

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function validateEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function authErrorMessage(message: string) {
  const text = message.toLowerCase();
  if (text.includes('already registered') || text.includes('already been registered')) {
    return 'Já existe uma conta com este e-mail.';
  }
  if (text.includes('invalid login') || text.includes('invalid credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (text.includes('email not confirmed')) {
    return 'Confirme seu e-mail antes de entrar.';
  }
  if (text.includes('password') && (text.includes('6') || text.includes(String(MIN_PASSWORD_LENGTH)))) {
    return passwordShortMessage();
  }
  if (isAuthRateLimitError(text)) {
    return authRateLimitUserMessage();
  }
  // Evidência prod (2026-12-12): POST /auth/v1/signup → 500 unexpected_failure
  // "Error sending confirmation email" enquanto Confirm Email está LIGADO + mailer Auth falha.
  if (
    text.includes('error sending confirmation email') ||
    text.includes('confirmation email') ||
    text.includes('error_id')
  ) {
    return 'Não foi possível enviar o e-mail de confirmação do Auth agora. Tente de novo em alguns minutos ou use outro e-mail de teste. (Confirm Email ainda está ligado no Dashboard.)';
  }
  if (text.includes('captcha') || text.includes('captcha verification')) {
    return captchaFailedMessage();
  }
  if (text.includes('email_address_not_authorized')) {
    return 'Este e-mail não está autorizado pelo mailer atual do Auth. Configure SMTP custom ou use um e-mail da equipe do projeto.';
  }
  return 'Não foi possível concluir agora. Tente novamente.';
}

function captchaOptions(token?: string | null) {
  const value = token?.trim();
  return value ? { captchaToken: value } : {};
}

/** Bloqueia submit local quando a site key está no build e o token falta (antes do Auth). */
function captchaSoftGateResult(token?: string | null): AuthResult | null {
  if (captchaSoftGateBlocksSubmit(token)) {
    return { ok: false, message: captchaRequiredMessage() };
  }
  return null;
}

export function appRedirect(path: string) {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${path}`;
  }
  return Linking.createURL(path, { scheme: 'youtime' });
}

export function oauthRedirectTo() {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/`;
  }
  return Linking.createURL('/', { scheme: 'youtime' });
}

export async function getSessionEmail() {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw error;
  }
  return data.session?.user.email ?? '';
}

export async function getSessionCreatedAt() {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    return null;
  }
  return data.session?.user.created_at ?? null;
}

let hydration: { userId: string; promise: Promise<void> } | null = null;

export function applySessionOwner(userId: string | null) {
  setSessionUserId(userId);
  setProfileOwner(userId);
  setTaskOwner(userId);
  setHabitOwner(userId);
  if (!userId) {
    hydration = null;
    clearAccountPlan();
    clearOwnAvatar();
    return Promise.resolve();
  }
  if (hydration?.userId === userId) {
    return hydration.promise;
  }
  clearOwnAvatar();
  const promise = hydrateAccount(userId);
  hydration = { userId, promise };
  return promise;
}

export async function persistLegalConsentIfMissing(consent: LegalConsentRecord): Promise<boolean> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return false;
  }
  if (!shouldPersistConsentMetadata(data.user.user_metadata as Record<string, unknown>)) {
    clearPendingConsent();
    return false;
  }
  const payload = consentToUserMetadata(consent);
  const { error: updateError } = await supabase.auth.updateUser({ data: payload });
  if (updateError) {
    return false;
  }
  clearPendingConsent();
  // Colunas opcionais em profiles (após legal-consent.sql). Update aditivo; ignora se colunas/ausência.
  await supabase
    .from('profiles')
    .update({
      terms_version: consent.termsVersion,
      privacy_version: consent.privacyVersion,
      terms_accepted_at: consent.acceptedAt,
      privacy_acknowledged_at: consent.acceptedAt,
    })
    .eq('user_id', data.user.id);
  return true;
}

export async function flushPendingLegalConsent(): Promise<void> {
  const pending = readPendingConsent();
  if (!pending) {
    return;
  }
  await persistLegalConsentIfMissing(pending);
}

export async function signUpWithEmail(
  email: string,
  password: string,
  consent?: LegalConsentRecord,
  captcha?: AuthCaptchaOptions,
): Promise<AuthResult> {
  const normalized = normalizeEmail(email);

  if (!validateEmail(normalized)) {
    return { ok: false, message: 'Informe um e-mail válido.' };
  }

  if (passwordTooShort(password)) {
    return { ok: false, message: passwordShortMessage() };
  }

  const captchaGate = captchaSoftGateResult(captcha?.captchaToken);
  if (captchaGate) {
    return captchaGate;
  }

  const { data, error } = await supabase.auth.signUp({
    email: normalized,
    password,
    options: {
      emailRedirectTo: appRedirect('/'),
      data: consent ? consentToUserMetadata(consent) : undefined,
      ...captchaOptions(captcha?.captchaToken),
    },
  });

  if (error) {
    return { ok: false, message: authErrorMessage(error.message) };
  }

  // Sem sessão: Confirm Email ainda LIGADO (mailer_autoconfirm=false).
  // NÃO instruímos desligar Confirm Email neste pacote — soft verification + Turnstile primeiro.
  if (!data.session) {
    return {
      ok: true,
      next: 'confirm',
      message:
        'Conta registrada. O Auth ainda exige confirmação de e-mail (Confirm Email ligado) antes da sessão. Abra o e-mail do Auth quando chegar, ou entre depois com e-mail e senha.',
    };
  }

  await applySessionOwner(data.user?.id ?? null);
  return { ok: true, next: 'success', message: 'Conta criada.' };
}

export async function signInWithEmail(
  email: string,
  password: string,
  captcha?: AuthCaptchaOptions,
): Promise<AuthResult> {
  const normalized = normalizeEmail(email);

  if (!validateEmail(normalized)) {
    return { ok: false, message: 'Informe um e-mail válido.' };
  }

  if (passwordTooShort(password)) {
    return { ok: false, message: passwordShortMessage() };
  }

  const captchaGate = captchaSoftGateResult(captcha?.captchaToken);
  if (captchaGate) {
    return captchaGate;
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalized,
    password,
    options: {
      ...captchaOptions(captcha?.captchaToken),
    },
  });

  if (error) {
    return { ok: false, message: authErrorMessage(error.message) };
  }

  if (!data.session) {
    return { ok: false, message: 'A entrada não criou uma sessão. Tente novamente.' };
  }

  await applySessionOwner(data.user?.id ?? null);
  return { ok: true, next: 'app', message: 'Entrada confirmada.' };
}

function supabaseErrorText(error: { message: string; code?: string }) {
  return error.code ? `${error.message} (${error.code})` : error.message;
}

export async function requestPasswordReset(
  email: string,
  captcha?: AuthCaptchaOptions,
): Promise<AuthResult> {
  const normalized = normalizeEmail(email);

  if (!validateEmail(normalized)) {
    return { ok: false, message: 'Informe um e-mail válido.' };
  }

  const captchaGate = captchaSoftGateResult(captcha?.captchaToken);
  if (captchaGate) {
    return captchaGate;
  }

  const { error } = await supabase.auth.resetPasswordForEmail(normalized, {
    redirectTo: PASSWORD_RESET_REDIRECT,
    ...captchaOptions(captcha?.captchaToken),
  });

  if (error) {
    const text = error.message.toLowerCase();
    if (isAuthRateLimitError(text)) {
      return { ok: false, message: authRateLimitUserMessage() };
    }
    if (text.includes('captcha')) {
      return { ok: false, message: captchaFailedMessage() };
    }
    if (text.includes('user not found') || text.includes('email not found') || text.includes('no user found')) {
      return { ok: true, message: PASSWORD_RESET_GENERIC_OK };
    }
    // Não revelar existência de conta; rate/captcha já tratados.
    return { ok: false, message: 'Não foi possível concluir o pedido agora. Tente novamente em instantes.' };
  }

  return {
    ok: true,
    message: PASSWORD_RESET_GENERIC_OK,
  };
}

export async function updatePassword(password: string): Promise<AuthResult> {
  if (passwordTooShort(password)) {
    return { ok: false, message: passwordShortMessage() };
  }

  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    return { ok: false, message: 'Abra o link recebido por e-mail neste aparelho.' };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { ok: false, message: passwordUpdateErrorMessage(error.message) };
  }

  return { ok: true, next: 'app', message: 'Nova senha salva com sucesso.' };
}

/**
 * Definir/alterar senha com sessão autenticada (Free + Premium).
 * Usa só Auth oficial (`updateUser`). Não exige senha atual — contas Google-first
 * que nunca criaram senha UTime não são bloqueadas. Sucesso só após confirmação Auth.
 */
export async function updateAccountPassword(password: string, confirmPassword: string): Promise<AuthResult> {
  if (passwordTooShort(password)) {
    return { ok: false, message: passwordShortMessage() };
  }
  if (password !== confirmPassword) {
    return { ok: false, message: 'As senhas não coincidem.' };
  }

  const { data } = await supabase.auth.getSession();
  if (!data.session?.user?.id) {
    return { ok: false, message: 'Entre na sua conta para alterar a senha.' };
  }

  const { data: updated, error } = await supabase.auth.updateUser({ password });
  if (error) {
    const text = error.message.toLowerCase();
    if (text.includes('reauth') || text.includes('reauthentication') || text.includes('session')) {
      return {
        ok: false,
        message:
          'Sua sessão precisa ser renovada. Saia e entre de novo, ou use Esqueci minha senha no login (não pedimos uma senha antiga que você nunca criou).',
      };
    }
    return { ok: false, message: passwordUpdateErrorMessage(error.message) };
  }
  if (!updated.user) {
    return { ok: false, message: 'Não foi possível confirmar a senha no servidor. Tente novamente.' };
  }

  // Encerra outras sessões quando a API permitir (não derruba a atual).
  try {
    await supabase.auth.signOut({ scope: 'others' });
  } catch {
    // Escopo opcional — ignore se o runtime não suportar.
  }

  return {
    ok: true,
    next: 'app',
    message: 'SENHA ATUALIZADA COM SUCESSO',
  };
}

function passwordUpdateErrorMessage(message: string) {
  const text = message.toLowerCase();
  if (text.includes('password') && (text.includes('6') || text.includes(String(MIN_PASSWORD_LENGTH)))) {
    return passwordShortMessage();
  }
  if (isAuthRateLimitError(text)) {
    return authRateLimitUserMessage();
  }
  return 'Não foi possível salvar a senha. Tente novamente.';
}

export async function signOut(): Promise<void> {
  resetNextHabitEntry();
  await supabase.auth.signOut();
  await applySessionOwner(null);
}

export async function signInWithGoogle(consent?: LegalConsentRecord): Promise<AuthResult> {
  if (consent) {
    stashPendingConsent(consent);
  }

  const redirectTo = oauthRedirectTo();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: Platform.OS !== 'web',
    },
  });

  if (error) {
    clearPendingConsent();
    return { ok: false, message: supabaseErrorText(error) };
  }

  if (Platform.OS === 'web') {
    return { ok: true, message: 'Redirecionando para o Google.' };
  }

  if (!data.url) {
    clearPendingConsent();
    return { ok: false, message: 'Não foi possível abrir o Google.' };
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') {
    clearPendingConsent();
    return { ok: false, message: 'A entrada com Google foi cancelada.' };
  }

  const established = await establishSessionFromUrl(result.url);
  if (!established) {
    clearPendingConsent();
    return { ok: false, message: 'Não foi possível concluir a entrada com Google.' };
  }

  if (consent) {
    await persistLegalConsentIfMissing(consent);
  } else {
    await flushPendingLegalConsent();
  }

  return { ok: true, next: 'app', message: 'Entrada com Google confirmada.' };
}
