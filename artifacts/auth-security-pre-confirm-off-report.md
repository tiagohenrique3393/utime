# Auth security pré–Confirm Email OFF

Branch: `cursor/auth-security-captcha-7c64` · base `main` `eec1373`  
**Confirm Email: permanece ON — NÃO desligar ainda.**

## Matrix

| Item | Status |
|---|---|
| Turnstile wire (signup/login/recover) + site key env | **PASS** código; enforcement Dashboard **PENDING_OWNER** |
| Rate limit UX + docs Supabase vs app | **PASS** |
| Soft verification (`email_confirmed_at` ≠ posse) | **PASS** |
| Welcome VERIFY/APPLY/VERIFY + client invoke | **PASS** código; APPLY/secrets/deploy **PENDING_OWNER** |
| Recovery anti-enum + redirect + tests | **PASS** |
| Investigação “400” → 500 confirmation email | **PASS** evidência + UX |
| tsc / lint / unit | **PASS** |
| E2E `UTIME_E2E_*` | **BLOCKED** (secrets) |
| Confirm Email OFF | **BLOCKED** até greenlight + aceitação residual |
| Exclusão #69 / lifetimes / visual / RC | **PRESERVADOS** / sem RC |

## Evidência 500 signup

`POST /auth/v1/signup` → `500 Error sending confirmation email` com Confirm ON.  
Docs: `docs/auth-400-investigation.md`.
