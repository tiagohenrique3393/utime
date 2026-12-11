# UTime — Cadastro simplificado + visual + e-mail informativo

Branch: `cursor/cadastro-simplificado-7c64` · base `main` @ `7e11ae8` (#69 merge)  
**NÃO mergeado.** Exclusão de conta (#69) intocada. Sem RevenueCat. Sem APPLY/ROLLBACK Auth/Resend.

## Entrega

| Item | Status |
|---|---|
| `/cadastro` e-mail+senha, confirmar senha, show/hide, checkboxes legais | **PASS** |
| Sem Google / “ou” na UI cadastro+login | **PASS** |
| `/conta-criada` visual + copy honesta (sent/failed) | **PASS** |
| `/entrar` e-mail+senha, ENTRAR branco, esqueci senha | **PASS** |
| Welcome email (HTML+text+assunto+CTA sem token) no pacote | **PASS** (código) |
| Edge Function + SQL ledger 1× | **PASS** (pacote; deploy **PENDING** owner) |
| Confirm Email OFF prod | **BLOCKED** owner (`mailer_autoconfirm=false`) |
| Google identities audit | **PENDING** owner SQL |
| E2E auth secrets | **BLOCKED** (`UTIME_E2E_*` ausentes) |
| tsc / lint / unit | **PASS** |
| Screenshots criar/sucesso/login | ver `artifacts/cadastro_*.png` |
| Preview URL | Workers Builds pós-merge / tip preview — ver final |

## Matriz owner §23 (agente)

| # | Critério | Veredito | Nota |
|---|---|---|---|
| 1 | Visual criar conta = oficial | **PASS** | Logo, Barlow/Manrope, inputs escuros, CTA branco/preto, glow planeta |
| 2 | Visual sucesso = oficial | **PASS** | Card glow, check gold, CTA branco, VOLTAR AO INÍCIO |
| 3 | Login sem Google, ENTRAR branco | **PASS** | |
| 4 | Google removido da UI normal | **PASS** | OAuth code só exclusão |
| 5 | Aceite termos/privacidade preservado | **PASS** | Checkboxes + versões metadata |
| 6 | Senha min = Auth real (6) + confirm | **PASS** | `MIN_PASSWORD_LENGTH=6` |
| 7 | Sucesso só com sessão; acesso imediato | **PENDING** | Código OK; Confirm Email ainda ON em prod |
| 8 | E-mail informativo ≠ ativação | **PASS** | Copy + docs |
| 9 | “E-mail enviado” só se aceito | **PASS** | `email=sent\|failed` |
| 10 | Resend key fora do frontend | **PASS** | |
| 11 | Destinatário confiável (JWT) | **PASS** | Function `getUser()` |
| 12 | 1× por conta | **PASS** | `welcome_emails` PK |
| 13 | Assunto/CTA corretos | **PASS** | |
| 14 | Reset senha distinto | **PASS** | Auth mailer intacto |
| 15 | Não alterar exclusão (#69) | **PASS** | |
| 16 | Não auto-change Auth/Resend | **PASS** | Pacote SIM/VERIFY/APPLY |
| 17 | Google-only transition plan | **PASS** docs / **PENDING** SQL owner |
| 18 | Investigar Confirm Email / SMTP / redirects | **PASS** | `docs/auth-config-cadastro.md` |
| 19 | tsc/lint/unit | **PASS** | |
| 20 | Screenshots | **PASS** | |
| 21 | E2E | **BLOCKED** | secrets |
| 22 | PR base main sem merge | **BLOCKED** `gh`/ManagePullRequest RO — abrir em https://github.com/tiagohenrique3393/utime/pull/new/cursor/cadastro-simplificado-7c64 |
| 23 | Preview URL | **PENDING** — tip local `http://127.0.0.1:8081/{cadastro,entrar,conta-criada}`; prod `https://utime.app.br` após merge+CF SUCCESS |

## Auth prod (leitura)

- Google provider: **ON**  
- Confirm Email (`mailer_autoconfirm`): **false** → sessão imediata **bloqueada** até owner desligar  
- Instruções: `docs/auth-config-cadastro.md`  
- Welcome APPLY: `docs/welcome-email-owner-package.md`  
- Google audit: `supabase/AUDIT-PROD-google-identities-READ-ONLY.sql`

## Owner — próximos passos

1. `SIM` → Confirm Email OFF.  
2. Rodar audit Google; só desligar provider se `google_only=0` (e reauth exclusão ok).  
3. `SIM` → APPLY `welcome-email.sql` + deploy function + secrets Resend.  
4. Provisionar `UTIME_E2E_*` → `npm run e2e:auth`.  
5. Abrir PR (link acima) — **não mergear** até revisão; depois CF Workers Builds → smoke `utime.app.br`.

## Links

- Branch: `cursor/cadastro-simplificado-7c64` @ `dc99ede`
- Abrir PR: https://github.com/tiagohenrique3393/utime/pull/new/cursor/cadastro-simplificado-7c64
- Screenshots: `artifacts/cadastro_criar_conta.png`, `cadastro_sucesso.png`, `cadastro_entrar.png`
