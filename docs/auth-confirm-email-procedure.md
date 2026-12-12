# Procedimento exato — desligar Confirm Email (acesso imediato)

**Estado prod (leitura 2026-12-11 via `GET /auth/v1/settings`):**  
`mailer_autoconfirm` = **false** → **Confirm Email LIGADO**.  
Signup cria usuário **sem** `session` até o link de ativação do Auth.  
**Nenhum agente deve alterar isso sem `SIM` do owner.**

## Caminho no Dashboard

1. Abrir [Supabase Dashboard](https://supabase.com/dashboard) → projeto **utime** (`svsxqpejzqejcvlshost`).  
2. Menu esquerdo: **Authentication**.  
3. Submenu: **Sign In / Providers** (ou **Providers**).  
4. Abrir o provedor **Email**.  
5. Localizar o toggle **Confirm email** (às vezes “Confirm email” / “Enable email confirmations”).  
6. **Desligar** o toggle (OFF).  
7. **Save** / salvar.  
8. Opcional: Authentication → **URL Configuration** — confirmar Site URL `https://utime.app.br` e redirect de recovery já usados pelo app.

## Efeito esperado

| Antes (atual) | Depois (Confirm OFF) |
|---|---|
| `mailer_autoconfirm=false` | `mailer_autoconfirm=true` |
| `signUp` → user sem `session` | `signUp` → `session` imediata |
| App mostra aviso “confirm” | App abre `/conta-criada` |
| Auth pode enviar e-mail de **ativação** | Sem ativação obrigatória; welcome UTime é **só aviso** |

## Validação rápida (owner)

1. Criar conta teste descartável em `/cadastro`.  
2. Deve cair em `/conta-criada` **sem** abrir e-mail.  
3. `GET /auth/v1/settings` → `mailer_autoconfirm: true`.

## Não confundir

- **Confirm Email (Auth)** = ativação obrigatória (o que desligamos).  
- **Welcome Resend** = e-mail informativo do app (pacote separado, SIM gated).  
- **Recuperar senha** = link seguro Auth (permanece distinto).
