# Riscos — cadastro sem Confirm Email + e-mail informativo

## Veredito de release

**CONDITIONAL — não BLOCKED por vulnerabilidade de código não tratada.**  
Há **risco residual de produto** (email squatting / registro com e-mail alheio) inerente a Confirm Email OFF. O owner deve **aceitar** esse trade-off para liberar acesso imediato. Sem essa aceitação explícita → **não greenlight** de go-live Auth.

## Ameaças

### 1) Signup com e-mail não verificado (email squatting)

- Atacante registra `vitima@dominio` + senha própria → com Confirm OFF obtém sessão imediata em conta vazia.  
- Vítima recebe welcome informativo; ao tentar cadastrar vê “já existe conta”.  
- **PII inicial:** baixa (conta nova, sem hábitos). Risco cresce se a vítima depois usa o app logada por engano / se dados forem gravados na conta errada.  
- **Mitigações já no app/Auth:** rate limit Auth; senha mín. 6; recovery/reset vai ao e-mail registrado (dono da caixa pode resetar e retomar); exclusão de conta (#69); welcome **sem** tokens.  
- **Residual:** squatting permanece possível. Tratamentos futuros (fora deste PR): CAPTCHA, verificação soft assíncrona, limitar features sensíveis até `email_confirmed_at`, denylist.  
- **Não** reativar Confirm Email no código — é decisão Dashboard.

### 2) Abuse de recuperação de senha

- Flood de `resetPasswordForEmail`.  
- **Mitigações:** rate limit Supabase Auth; mensagem genérica no app; link de reset com token de curta duração; redirect fixo `https://utime.app.br/redefinir-senha`.  
- **Residual:** spam na caixa da vítima (baixo; Auth).

### 3) Exposição PII via takeover de e-mail pré-registrado

- Se alguém já “prendeu” o e-mail da vítima e a vítima depois usa reset → assume a conta (pode estar vazia ou com dados).  
- **Mitigações:** suporte (`utimesuporte@gmail.com`); exclusão; lifetime Premium pinido por UUID no SQL (não por e-mail solto) — contas vitalícias Tiago/Francine não dependem deste fluxo de signup.  
- **Residual:** processo manual de suporte.

### 4) Vazamento via welcome email

- Destinatário só do JWT (`getUser()`); sem `to` no body do cliente; ledger 1×; sem API key no frontend.  
- CTA sem auth tokens.  
- **Residual:** se sessão for roubada, invoke pode reenviar só se ledger falhou (já sent → `alreadySent`).

## O que NÃO bloqueia merge de código

- Pacote Resend ainda não APPLY (esperado; SIM gated).  
- Google provider ainda ON (intencional).  
- E2E secrets ausentes.

## O que pediria BLOCKED

- Chave Resend no frontend → **não há**.  
- Welcome com link de ativação/token → **não há**.  
- Diff tocando exclusão/lifetime → **não há**.  
Se no futuro Confirm OFF + dados sensíveis sem qualquer freio adicional, reavaliar antes de lojas.
