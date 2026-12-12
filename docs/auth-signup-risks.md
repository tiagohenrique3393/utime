# Riscos — cadastro / Confirm Email / soft verification

## Veredito atual (pré–Confirm OFF)

**Confirm Email permanece LIGADO.**  
Pacote de segurança (Turnstile + rate UX + soft verify + recovery) reduz bots; **não** elimina squatting se Confirm Email for desligado no futuro.

**CONDITIONAL** para um futuro Confirm Email OFF: só com aceitação explícita do residual pelo owner (não aceitar em nome dele).

## Ameaças

### 1) Signup com e-mail não verificado (email squatting)

- Só se Confirm Email **OFF**: atacante registra e-mail alheio + senha → sessão imediata (conta vazia).  
- Com Confirm Email **ON** (agora): sessão bloqueada até confirmação; residual = spam/abuse no mailer Auth.  
- Mitigações: Turnstile (após SIM Dashboard), rate limits Auth, senha mín. 6, recovery pelo dono da caixa, exclusão #69, welcome **sem** tokens.  
- **Não** usar `email_confirmed_at` como prova de posse.

### 2) Falha do mailer de confirmação (evidência)

- Signup → 500 `Error sending confirmation email` se SMTP Auth falha.  
- Mitigação operacional: custom SMTP. Ver `docs/auth-400-investigation.md`.

### 3) Abuse de recuperação de senha

- Flood de `resetPasswordForEmail`.  
- Mitigações: rate Auth; mensagem genérica anti-enumeração; redirect fixo; captchaToken quando Turnstile ON.

### 4) Takeover via reset

- Quem controla a caixa de e-mail controla o reset.  
- Lifetime Premium: whitelist + UUID pin — não concede Premium a e-mail aleatório novo.  
- Residual: suporte manual (`utimesuporte@gmail.com`).

### 5) Welcome email

- Destinatário do JWT; sem API key no frontend; ledger 1×.  
- APPLY / secrets / deploy: **PENDING_OWNER** (`docs/welcome-email-owner-package.md`).

## O que pediria BLOCKED

- Resend secret no frontend → **não há**.  
- Welcome com token de ativação → **não há**.  
- Diff tocando exclusão/lifetime → **fora de escopo**.
