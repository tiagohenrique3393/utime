# Investigação — erros Auth (400 / 500 / captcha)

## Evidência 2026-12-12 (agente)

```http
POST /auth/v1/signup
→ HTTP 500 unexpected_failure "Error sending confirmation email"
```

Causa: Confirm Email **ON** (`mailer_autoconfirm=false`) + falha do mailer Auth ao enviar confirmation.

## Evidência 2026-12-14 (re-audit)

| Probe | HTTP | Interpretação |
|---|---|---|
| `POST /auth/v1/token` (senha errada, sem captcha) | **400** `invalid_credentials` | Credencial inválida — **não** é mailer |
| `POST /auth/v1/recover` (sem captcha) | **200** | CAPTCHA Auth ainda **OFF** no Dashboard |
| `POST /auth/v1/signup` senha curta | **422** `weak_password` | Validação local Auth |
| `GET /auth/v1/settings` | 200 | `mailer_autoconfirm=false`; Google ainda `true` |

O “400” do login legítimo com senha errada é **esperado**. O problema histórico de cadastro era **500 mailer**, não 400 de formulário.

Último cadastro real do owner **sem** 400/500 aparente → SMTP pode ter melhorado ou foi intermitente; **não** fechar SMTP só por isso (`docs/auth-smtp-dns.md`).

## Mensagens PT no app

| Condição | UX |
|---|---|
| invalid credentials | `E-mail ou senha incorretos.` |
| confirmation mailer fail | texto explícito de falha de e-mail de confirmação Auth |
| captcha | `Verificação de segurança falhou…` / aguardar token |
| rate limit | cooldown PT |

Erros reais **não** são mascarados como sucesso.

## Owner

1. SMTP custom Resend estável (`docs/auth-smtp-dns.md`).  
2. Smoke signup descartável → confirmation chega.  
3. Só então avaliar Confirm Email OFF + soft-verify residual (`docs/auth-confirm-email-procedure.md`).  
4. CAPTCHA Dashboard **depois** do bundle com Turnstile (já em prod).
