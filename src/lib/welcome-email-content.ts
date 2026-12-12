import { WELCOME_EMAIL_ACCESS_URL, WELCOME_EMAIL_SUBJECT } from '@/lib/welcome-email';

/** Corpo plain-text do e-mail informativo de conta criada (sem token de auth). */
export function welcomeEmailPlainText() {
  return [
    'Sua conta no UTime foi criada com sucesso.',
    '',
    'Este e-mail é apenas informativo. Você já pode acessar o UTime — não é necessário abrir este e-mail para ativar a conta.',
    '',
    `Acesse: ${WELCOME_EMAIL_ACCESS_URL}`,
    '',
    'Se não encontrar este e-mail, verifique a caixa de spam.',
    '',
    'Dúvidas: utimesuporte@gmail.com',
    '',
    '— Equipe UTime',
  ].join('\n');
}

/** HTML escuro/dourado; botão ACESSAR sem tokens. */
export function welcomeEmailHtml() {
  const url = WELCOME_EMAIL_ACCESS_URL;
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${WELCOME_EMAIL_SUBJECT}</title>
</head>
<body style="margin:0;padding:0;background:#000000;color:#F3EFE8;font-family:Georgia,'Times New Roman',serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#000000;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:520px;background:#0B0B0B;border:1px solid rgba(232,201,155,0.28);border-radius:16px;padding:28px 24px;">
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:2px;color:#E8C99B;text-align:center;padding-bottom:18px;">UTIME</td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:22px;line-height:28px;font-weight:700;color:#FFFFFF;text-align:center;padding-bottom:14px;">
              Conta criada com sucesso
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:22px;color:#C8C4BC;text-align:center;padding-bottom:12px;">
              Este e-mail é apenas informativo. Você já pode acessar o UTime — não é necessário abrir este e-mail para ativar a conta.
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:#E8C99B;text-align:center;padding-bottom:22px;">
              Se não encontrar este e-mail, verifique a caixa de spam.
            </td>
          </tr>
          <tr>
            <td align="center" style="padding-bottom:18px;">
              <a href="${url}" style="display:inline-block;background:#FFFFFF;color:#000000;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;letter-spacing:1px;padding:14px 28px;border-radius:10px;">
                ACESSAR
              </a>
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#8C8882;text-align:center;">
              Dúvidas: utimesuporte@gmail.com
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
