# Paste package — Auth e-mails UTime
Gerado de src/lib/auth-email-templates.ts. Copiar Subject + Body no Dashboard.

## confirm_signup

**Subject:** `Confirme seu e-mail no UTime`

### HTML

```html
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Confirme seu e-mail</title>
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
              Confirme seu e-mail
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;color:#8C8882;text-align:center;padding-bottom:16px;">
              Confirm your email
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:22px;color:#C8C4BC;text-align:center;padding-bottom:10px;">
              Para ativar o acesso Auth da conta associada a {{ .Email }}, toque no botão abaixo. Este link é pessoal e expira.
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:21px;color:#8C8882;text-align:center;padding-bottom:22px;">
              To activate Auth access for the account linked to {{ .Email }}, tap the button below. This link is personal and expires.
            </td>
          </tr>
          <tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:#E8C99B;text-align:center;padding-bottom:18px;">Se você não criou uma conta no UTime, ignore este e-mail.<br/><span style="color:#8C8882;">If you did not create a UTime account, ignore this email.</span></td></tr>
          <tr>
            <td align="center" style="padding-bottom:22px;">
              <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#FFFFFF;color:#000000;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;letter-spacing:1px;padding:14px 28px;border-radius:10px;">
                CONFIRMAR E-MAIL
              </a>
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#8C8882;text-align:center;padding-top:8px;border-top:1px solid rgba(232,201,155,0.18);">
              UTime<br/>
              Sua evolução começa com você.<br/>
              Your growth starts with you.<br/>
              Support: utimesuporte@gmail.com
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:16px;color:#5C5852;text-align:center;padding-top:12px;">
              {{ .SiteURL }}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
```

### Text

```text
UTime

Confirme seu e-mail
Confirm your email

Para ativar o acesso Auth da conta associada a {{ .Email }}, abra o link abaixo.

To activate Auth access for the account linked to {{ .Email }}, open the link below.

CONFIRMAR E-MAIL: {{ .ConfirmationURL }}

Sua evolução começa com você.
Your growth starts with you.
Support: utimesuporte@gmail.com
```

## reset_password

**Subject:** `Redefina sua senha no UTime`

### HTML

```html
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Redefina sua senha</title>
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
              Redefina sua senha
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;color:#8C8882;text-align:center;padding-bottom:16px;">
              Reset your password
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:22px;color:#C8C4BC;text-align:center;padding-bottom:10px;">
              Recebemos um pedido para redefinir a senha da conta {{ .Email }}. Se foi você, continue no botão abaixo.
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:21px;color:#8C8882;text-align:center;padding-bottom:22px;">
              We received a request to reset the password for {{ .Email }}. If this was you, continue with the button below.
            </td>
          </tr>
          <tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:#E8C99B;text-align:center;padding-bottom:18px;">Se você não pediu isso, ignore este e-mail. Sua senha atual permanece igual.<br/><span style="color:#8C8882;">If you did not request this, ignore this email. Your current password stays the same.</span></td></tr>
          <tr>
            <td align="center" style="padding-bottom:22px;">
              <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#FFFFFF;color:#000000;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;letter-spacing:1px;padding:14px 28px;border-radius:10px;">
                REDEFINIR SENHA
              </a>
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#8C8882;text-align:center;padding-top:8px;border-top:1px solid rgba(232,201,155,0.18);">
              UTime<br/>
              Sua evolução começa com você.<br/>
              Your growth starts with you.<br/>
              Support: utimesuporte@gmail.com
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:16px;color:#5C5852;text-align:center;padding-top:12px;">
              {{ .SiteURL }}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
```

### Text

```text
UTime

Redefina sua senha
Reset your password

Pedido de redefinição para {{ .Email }}. Abra o link abaixo se foi você.

Password reset request for {{ .Email }}. Open the link below if this was you.

REDEFINIR SENHA: {{ .ConfirmationURL }}

Sua evolução começa com você.
Your growth starts with you.
Support: utimesuporte@gmail.com
```

## change_email

**Subject:** `Confirme a alteração do seu e-mail no UTime`

### HTML

```html
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Confirme a alteração do e-mail</title>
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
              Confirme a alteração do e-mail
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;color:#8C8882;text-align:center;padding-bottom:16px;">
              Confirm your email change
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:22px;color:#C8C4BC;text-align:center;padding-bottom:10px;">
              Para confirmar o novo endereço {{ .Email }} na sua conta UTime, toque no botão abaixo.
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:21px;color:#8C8882;text-align:center;padding-bottom:22px;">
              To confirm the new address {{ .Email }} on your UTime account, tap the button below.
            </td>
          </tr>
          <tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:#E8C99B;text-align:center;padding-bottom:18px;">Se você não pediu alterar o e-mail, ignore este aviso e fale com o suporte.<br/><span style="color:#8C8882;">If you did not request an email change, ignore this message and contact support.</span></td></tr>
          <tr>
            <td align="center" style="padding-bottom:22px;">
              <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#FFFFFF;color:#000000;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;letter-spacing:1px;padding:14px 28px;border-radius:10px;">
                CONFIRMAR ALTERAÇÃO
              </a>
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#8C8882;text-align:center;padding-top:8px;border-top:1px solid rgba(232,201,155,0.18);">
              UTime<br/>
              Sua evolução começa com você.<br/>
              Your growth starts with you.<br/>
              Support: utimesuporte@gmail.com
            </td>
          </tr>
          <tr>
            <td style="font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:16px;color:#5C5852;text-align:center;padding-top:12px;">
              {{ .SiteURL }}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
```

### Text

```text
UTime

Confirme a alteração do e-mail
Confirm your email change

Confirme o novo endereço {{ .Email }} abrindo o link abaixo.

Confirm the new address {{ .Email }} by opening the link below.

CONFIRMAR ALTERAÇÃO: {{ .ConfirmationURL }}

Sua evolução começa com você.
Your growth starts with you.
Support: utimesuporte@gmail.com
```
