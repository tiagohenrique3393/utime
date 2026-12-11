import { supabase } from '../../utils/supabase';

export type WelcomeEmailStatus = 'sent' | 'failed' | 'skipped';

export type WelcomeEmailResult = {
  status: WelcomeEmailStatus;
  message: string;
};

export const WELCOME_EMAIL_SUBJECT = 'Sua conta no UTime foi criada com sucesso!';
export const WELCOME_EMAIL_ACCESS_URL = 'https://utime.app.br/';

/** Textos da tela de sucesso — e-mail informativo (não ativação). */
export function successBodyForEmailStatus(status: WelcomeEmailStatus) {
  if (status === 'sent') {
    return {
      body: 'Sua conta foi criada com sucesso. Você já pode entrar no UTime. Também enviamos um e-mail informativo para o endereço cadastrado — não é necessário abri-lo para ativar a conta.',
      note: 'Se não encontrar o e-mail, verifique a caixa de spam.',
      showNote: true,
    };
  }
  if (status === 'failed') {
    return {
      body: 'Sua conta foi criada com sucesso. Você já pode entrar no UTime. Não conseguimos enviar o e-mail informativo agora — isso não impede o acesso.',
      note: null as string | null,
      showNote: false,
    };
  }
  return {
    body: 'Sua conta foi criada com sucesso. Você já pode entrar no UTime.',
    note: null as string | null,
    showNote: false,
  };
}

/**
 * Pede ao backend o e-mail de boas-vindas (informativo).
 * Destinatário e chave Resend ficam só no servidor; o cliente só autentica a chamada.
 */
export async function requestWelcomeEmail(): Promise<WelcomeEmailResult> {
  try {
    const { data, error } = await supabase.functions.invoke('send-welcome-email', {
      body: { purpose: 'signup_welcome' },
    });

    if (error) {
      return {
        status: 'failed',
        message: 'Não foi possível enviar o e-mail informativo agora.',
      };
    }

    const payload = (data ?? {}) as { ok?: boolean; alreadySent?: boolean; message?: string };
    if (payload.ok || payload.alreadySent) {
      return {
        status: 'sent',
        message: payload.message ?? 'E-mail informativo enviado.',
      };
    }

    return {
      status: 'failed',
      message: payload.message ?? 'Não foi possível enviar o e-mail informativo agora.',
    };
  } catch {
    return {
      status: 'failed',
      message: 'Não foi possível enviar o e-mail informativo agora.',
    };
  }
}
