/**
 * Templates bilíngues (PT primeiro, EN abaixo) para colar no Supabase Auth.
 * Variáveis Go preservadas: {{ .ConfirmationURL }}, {{ .SiteURL }}, {{ .Email }}, etc.
 * Sem dados jurídicos inventados. Footer fixo UTime.
 */

export const AUTH_EMAIL_FOOTER_PT = 'Sua evolução começa com você.';
export const AUTH_EMAIL_FOOTER_EN = 'Your growth starts with you.';
export const AUTH_EMAIL_SUPPORT = 'utimesuporte@gmail.com';
export const AUTH_EMAIL_BRAND = 'UTime';

export type AuthEmailTemplateId = 'confirm_signup' | 'reset_password' | 'change_email';

export type AuthEmailTemplate = {
  id: AuthEmailTemplateId;
  /** Assunto no Dashboard (PT; EN no corpo). */
  subject: string;
  /** HTML completo para colar em Auth → Email Templates. */
  html: string;
  /** Texto alternativo. */
  text: string;
};

const CONFIRM_URL = '{{ .ConfirmationURL }}';
const SITE_URL = '{{ .SiteURL }}';
const EMAIL = '{{ .Email }}';

function shell(options: {
  titlePt: string;
  titleEn: string;
  bodyPt: string;
  bodyEn: string;
  ctaLabel: string;
  ctaUrl: string;
  notePt?: string;
  noteEn?: string;
}) {
  const note = options.notePt
    ? `<tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:#E8C99B;text-align:center;padding-bottom:18px;">${options.notePt}<br/><span style="color:#8C8882;">${options.noteEn ?? ''}</span></td></tr>`
    : '';
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${options.titlePt}</title>
</head>
<body style="margin:0;padding:0;background:#000000;color:#F3EFE8;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#000000;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:520px;background:#0B0B0B;border:1px solid rgba(232,201,155,0.28);border-radius:16px;padding:28px 24px;">
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:2px;color:#E8C99B;text-align:center;padding-bottom:18px;">UTIME</td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:22px;line-height:28px;font-weight:700;color:#FFFFFF;text-align:center;padding-bottom:8px;">
              ${options.titlePt}
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;color:#8C8882;text-align:center;padding-bottom:16px;">
              ${options.titleEn}
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:22px;color:#C8C4BC;text-align:center;padding-bottom:10px;">
              ${options.bodyPt}
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:21px;color:#8C8882;text-align:center;padding-bottom:22px;">
              ${options.bodyEn}
            </td>
          </tr>
          ${note}
          <tr>
            <td align="center" style="padding-bottom:22px;">
              <a href="${options.ctaUrl}" style="display:inline-block;background:#FFFFFF;color:#000000;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;letter-spacing:1px;padding:14px 28px;border-radius:10px;">
                ${options.ctaLabel}
              </a>
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#8C8882;text-align:center;padding-top:8px;border-top:1px solid rgba(232,201,155,0.18);">
              ${AUTH_EMAIL_BRAND}<br/>
              ${AUTH_EMAIL_FOOTER_PT}<br/>
              ${AUTH_EMAIL_FOOTER_EN}<br/>
              Support: ${AUTH_EMAIL_SUPPORT}
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:16px;color:#5C5852;text-align:center;padding-top:12px;">
              ${SITE_URL}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function plain(options: {
  titlePt: string;
  titleEn: string;
  bodyPt: string;
  bodyEn: string;
  ctaLabel: string;
  ctaUrl: string;
}) {
  return [
    AUTH_EMAIL_BRAND,
    '',
    options.titlePt,
    options.titleEn,
    '',
    options.bodyPt,
    '',
    options.bodyEn,
    '',
    `${options.ctaLabel}: ${options.ctaUrl}`,
    '',
    AUTH_EMAIL_FOOTER_PT,
    AUTH_EMAIL_FOOTER_EN,
    `Support: ${AUTH_EMAIL_SUPPORT}`,
  ].join('\n');
}

export const AUTH_EMAIL_TEMPLATES: Record<AuthEmailTemplateId, AuthEmailTemplate> = {
  confirm_signup: {
    id: 'confirm_signup',
    subject: 'Confirme seu e-mail no UTime',
    html: shell({
      titlePt: 'Confirme seu e-mail',
      titleEn: 'Confirm your email',
      bodyPt: `Para ativar o acesso Auth da conta associada a ${EMAIL}, toque no botão abaixo. Este link é pessoal e expira.`,
      bodyEn: `To activate Auth access for the account linked to ${EMAIL}, tap the button below. This link is personal and expires.`,
      ctaLabel: 'CONFIRMAR E-MAIL',
      ctaUrl: CONFIRM_URL,
      notePt: 'Se você não criou uma conta no UTime, ignore este e-mail.',
      noteEn: 'If you did not create a UTime account, ignore this email.',
    }),
    text: plain({
      titlePt: 'Confirme seu e-mail',
      titleEn: 'Confirm your email',
      bodyPt: `Para ativar o acesso Auth da conta associada a ${EMAIL}, abra o link abaixo.`,
      bodyEn: `To activate Auth access for the account linked to ${EMAIL}, open the link below.`,
      ctaLabel: 'CONFIRMAR E-MAIL',
      ctaUrl: CONFIRM_URL,
    }),
  },
  reset_password: {
    id: 'reset_password',
    subject: 'Redefina sua senha no UTime',
    html: shell({
      titlePt: 'Redefina sua senha',
      titleEn: 'Reset your password',
      bodyPt: `Recebemos um pedido para redefinir a senha da conta ${EMAIL}. Se foi você, continue no botão abaixo.`,
      bodyEn: `We received a request to reset the password for ${EMAIL}. If this was you, continue with the button below.`,
      ctaLabel: 'REDEFINIR SENHA',
      ctaUrl: CONFIRM_URL,
      notePt: 'Se você não pediu isso, ignore este e-mail. Sua senha atual permanece igual.',
      noteEn: 'If you did not request this, ignore this email. Your current password stays the same.',
    }),
    text: plain({
      titlePt: 'Redefina sua senha',
      titleEn: 'Reset your password',
      bodyPt: `Pedido de redefinição para ${EMAIL}. Abra o link abaixo se foi você.`,
      bodyEn: `Password reset request for ${EMAIL}. Open the link below if this was you.`,
      ctaLabel: 'REDEFINIR SENHA',
      ctaUrl: CONFIRM_URL,
    }),
  },
  change_email: {
    id: 'change_email',
    subject: 'Confirme a alteração do seu e-mail no UTime',
    html: shell({
      titlePt: 'Confirme a alteração do e-mail',
      titleEn: 'Confirm your email change',
      bodyPt: `Para confirmar o novo endereço ${EMAIL} na sua conta UTime, toque no botão abaixo.`,
      bodyEn: `To confirm the new address ${EMAIL} on your UTime account, tap the button below.`,
      ctaLabel: 'CONFIRMAR ALTERAÇÃO',
      ctaUrl: CONFIRM_URL,
      notePt: 'Se você não pediu alterar o e-mail, ignore este aviso e fale com o suporte.',
      noteEn: 'If you did not request an email change, ignore this message and contact support.',
    }),
    text: plain({
      titlePt: 'Confirme a alteração do e-mail',
      titleEn: 'Confirm your email change',
      bodyPt: `Confirme o novo endereço ${EMAIL} abrindo o link abaixo.`,
      bodyEn: `Confirm the new address ${EMAIL} by opening the link below.`,
      ctaLabel: 'CONFIRMAR ALTERAÇÃO',
      ctaUrl: CONFIRM_URL,
    }),
  },
};

export function listAuthEmailTemplates(): AuthEmailTemplate[] {
  return [
    AUTH_EMAIL_TEMPLATES.confirm_signup,
    AUTH_EMAIL_TEMPLATES.reset_password,
    AUTH_EMAIL_TEMPLATES.change_email,
  ];
}

/** Templates opcionais: só revisar se o produto passar a usá-los. Magic link / invite não estão no fluxo web atual. */
export const AUTH_EMAIL_OPTIONAL_UNUSED = ['magic_link', 'invite', 'reauthentication'] as const;

export function authEmailTemplateUsesSupabaseVars(html: string) {
  return html.includes('{{ .ConfirmationURL }}') && html.includes('{{ .SiteURL }}');
}
