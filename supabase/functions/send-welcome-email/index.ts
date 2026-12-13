/**
 * Edge Function — e-mail informativo pós-cadastro (NÃO ativação).
 *
 * Secrets (Dashboard → Edge Functions → Secrets):
 *   RESEND_API_KEY
 *   WELCOME_EMAIL_FROM  (ex.: UTime <onboarding@seu-dominio-verificado>)
 *
 * Deploy só após SIM + VERIFY/APPLY do pacote owner (docs/welcome-email-owner-package.md).
 * Não contém service_role no frontend; recipient = auth.getUser() do JWT.
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const SUBJECT = 'Sua conta no UTime foi criada com sucesso!';
const ACCESS_URL = 'https://utime.app.br/';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

function plainText() {
  return [
    'Sua conta no UTime foi criada com sucesso.',
    '',
    'Este e-mail é apenas informativo. Você já pode acessar o UTime — não é necessário abrir este e-mail para ativar a conta.',
    '',
    `Acesse: ${ACCESS_URL}`,
    '',
    'Se não encontrar este e-mail, verifique a caixa de spam.',
    '',
    'Dúvidas: utimesuporte@gmail.com',
    '',
    '— Equipe UTime',
  ].join('\n');
}

function htmlBody() {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#000000;color:#F3EFE8;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#000000;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:520px;background:#0B0B0B;border:1px solid rgba(232,201,155,0.28);border-radius:16px;padding:28px 24px;">
        <tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:2px;color:#E8C99B;text-align:center;padding-bottom:18px;">UTIME</td></tr>
        <tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:22px;line-height:28px;font-weight:700;color:#FFFFFF;text-align:center;padding-bottom:14px;">Conta criada com sucesso</td></tr>
        <tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:22px;color:#C8C4BC;text-align:center;padding-bottom:12px;">Este e-mail é apenas informativo. Você já pode acessar o UTime — não é necessário abrir este e-mail para ativar a conta.</td></tr>
        <tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:#E8C99B;text-align:center;padding-bottom:22px;">Se não encontrar este e-mail, verifique a caixa de spam.</td></tr>
        <tr><td align="center" style="padding-bottom:18px;">
          <a href="${ACCESS_URL}" style="display:inline-block;background:#FFFFFF;color:#000000;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;letter-spacing:1px;padding:14px 28px;border-radius:10px;">ACESSAR</a>
        </td></tr>
        <tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#8C8882;text-align:center;">Dúvidas: utimesuporte@gmail.com</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const resendKey = Deno.env.get('RESEND_API_KEY') ?? '';
    const from = Deno.env.get('WELCOME_EMAIL_FROM') ?? '';

    if (!supabaseUrl || !anonKey || !serviceKey) {
      return json(500, { ok: false, message: 'Supabase env ausente na function.' });
    }
    if (!resendKey || !from) {
      return json(503, { ok: false, message: 'Resend ainda não configurado (RESEND_API_KEY / WELCOME_EMAIL_FROM).' });
    }

    const authHeader = req.headers.get('Authorization') ?? '';
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user?.id || !userData.user.email) {
      return json(401, { ok: false, message: 'Sessão inválida.' });
    }

    const userId = userData.user.id;
    const email = userData.user.email;
    const admin = createClient(supabaseUrl, serviceKey);

    const existing = await admin
      .from('welcome_emails')
      .select('user_id, message_id')
      .eq('user_id', userId)
      .maybeSingle();
    if (existing.data?.user_id && existing.data.message_id) {
      return json(200, { ok: true, alreadySent: true, message: 'E-mail informativo já enviado para esta conta.' });
    }

    if (!existing.data?.user_id) {
      const claim = await admin.from('welcome_emails').insert({
        user_id: userId,
        provider: 'resend',
      });
      if (claim.error) {
        const code = claim.error.code ?? '';
        const claimText = (claim.error.message ?? '').toLowerCase();
        if (code === '23505' || claimText.includes('duplicate')) {
          return json(200, {
            ok: true,
            alreadySent: true,
            message: 'E-mail informativo já enviado para esta conta.',
          });
        }
        return json(503, { ok: false, message: 'E-mail informativo indisponível agora.' });
      }
    }

    const resend = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: SUBJECT,
        text: plainText(),
        html: htmlBody(),
      }),
    });

    const resendBody = (await resend.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!resend.ok) {
      await admin.from('welcome_emails').delete().eq('user_id', userId).is('message_id', null);
      return json(502, { ok: false, message: 'Não foi possível enviar o e-mail informativo agora.' });
    }

    const marked = await admin
      .from('welcome_emails')
      .update({ message_id: resendBody.id ?? 'accepted' })
      .eq('user_id', userId);
    if (marked.error) {
      return json(200, {
        ok: true,
        alreadySent: false,
        message: 'E-mail informativo aceito. O registro interno falhou; não reenviamos.',
        messageId: resendBody.id ?? null,
      });
    }

    return json(200, {
      ok: true,
      alreadySent: false,
      message: 'E-mail informativo enviado.',
      messageId: resendBody.id ?? null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Falha interna.';
    return json(500, { ok: false, message });
  }
});
