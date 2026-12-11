# UTime — Exclusão de conta (redesenho + correção definitiva)

**Branch:** `cursor/excluir-conta-definitiva-7c64`  
**Base:** `main` @ `ef1d09a`  
**Data:** 2026-12-11

## Causa raiz

A falha “Confirme sua identidade novamente. Nenhum arquivo foi removido e sua conta permanece.” vinha do **fluxo cliente**, não do RPC `delete_own_account`.

1. O backend exige JWT com `iat` ≤ 10 minutos (`auth required` / `28000`) — correto e mantido.
2. O app **forçava** no caminho normal: digitar `EXCLUIR` + senha permanente **ou** “Confirmar com Google” (`googleFresh` + `last_sign_in_at` ≤ 5 min), mesmo com sessão já autenticada e JWT renovável.
3. `assertFreshOwnSession` / RPC `denied` geravam a mensagem de identidade; o caminho normal raramente chegava a usar só o JWT fresco + `refreshSession`.

**Correção:** caminho normal = sessão autenticada + JWT fresco (getSession → refresh se preciso) → limpa avatars → `delete_own_account`. Reauth (senha/Google) só quando a sessão **não** satisfaz o requisito — UX excepcional, clara.

Sem enfraquecer: `auth.uid()`, JWT 10 min, RLS, storage próprio, SECURITY DEFINER, sem `service_role` no frontend. Sem SQL APPLY em prod.

## Fluxo UI (referência oficial)

Perfil → Excluir conta → motivo opcional → **EXCLUIR MINHA CONTA** → modal **VOCÊ TEM CERTEZA?** → **NÃO** (fecha, mantém motivo) | **SIM** (exclui) → **CONTA EXCLUÍDA** → **VOLTAR AO INÍCIO** (limpa sessão/cache; bloqueia retorno ao fluxo).

Removido: digitar EXCLUIR, senha permanente, Google obrigatório, confirmação de e-mail mandatória, passos duplicados.

Mantido: seletor **QUAL O MOTIVO DA SUA SAÍDA?** (motivos existentes + Prefiro não informar + Outro opcional). Motivo/comentário **não** bloqueiam exclusão.

## Arquivos

| Arquivo | Mudança |
|---|---|
| `src/app/excluir-conta.tsx` | UI fidelidade + modal + sucesso + preview gated |
| `src/lib/account-deletion-api.ts` | delete session-first; reauth excepcional; mensagens denied |
| `src/lib/account-deletion.test.ts` | asserts denied/unavailable |
| `artifacts/excluir-*.png` | evidências visuais |
| `artifacts/excluir-conta-definitiva-report.md` | este relatório |

SQL / Premium R$139,90 / vitalícios / RevenueCat / outras features: **não alterados**.

## Evidências

- `excluir_tela_completa.png` — tela + motivos + CTA  
- `excluir_modal.png` — VOCÊ TEM CERTEZA? (NÃO / SIM)  
- `excluir_sucesso.png` — CONTA EXCLUÍDA  
- `excluir_publica.png` — página pública  
- `excluir_nao_volta.png` — estado após NÃO (= tela com motivo preservado)

Preview visual gated: `?preview=1&estado=motivo|modal|sucesso` só com `__DEV__` / `EXPO_PUBLIC_ALLOW_PREVIEWS=1`.

## Qualidade

| Check | Resultado |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npx expo lint` | PASS |
| `npm test` | PASS (58) |
| E2E `UTIME_E2E_*` | **BLOCKED** — secrets ausentes |

### E2E (owner)

```bash
export UTIME_E2E_FREE_EMAIL='…'   # conta disposable Free
export UTIME_E2E_FREE_PASSWORD='…'
npm run e2e:auth
# Depois: fluxo real Perfil → Excluir (não usar contas vitalícias)
```

## Pendências owner

1. Merge PR (não mergeado por este agente).  
2. E2E delete com conta disposable.  
3. Sem SQL APPLY necessário para esta correção (RPC já em prod).  
4. Deploy Cloudflare após merge.

## PR

- Branch pushed: `cursor/excluir-conta-definitiva-7c64`
- Commits: `9f96154` (fix), `661d44f` (evidências)
- Abrir PR (base `main`): https://github.com/tiagohenrique3393/utime/compare/main...cursor/excluir-conta-definitiva-7c64?expand=1
- `gh pr create` / integração: **403** neste agente; `ManagePullRequest` não exposto ao subagente — parent deve abrir o PR (não mergear).
