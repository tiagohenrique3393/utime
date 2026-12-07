# UTime — Desafios Premium: duração 30 → 28

## Escopo
Substituição pontual da opção **30 dias** por **28 dias** (4×7). Visual intacto.

## Arquivos
- `src/lib/desafios.ts` — `CHALLENGE_DURATIONS=[7,14,21,28]`; `StoredChallengeDuration` inclui legado 30; `durationChoices` / `isStoredChallengeDuration`
- `src/lib/desafios-api.ts` — leitura de ativo/histórico via `isStoredChallengeDuration`; draft/sign só novas
- `src/components/desafios-experience.tsx` — chips/track 7/14/21/28; ativo 30 mantém 4 chips com 30
- `src/app/desafios.tsx` — replace com legado 30 força nova escolha de duração
- `src/lib/desafios.test.ts` — 28 (bolinhas, D1→D28, conclude); 30 legado; rejeição de assinatura 30
- `supabase/desafios.sql` — fonte; contracts `(7,14,21,28,30)`; drafts `(7,14,21,28)`; build só 28
- `supabase/APPLY-PROD-desafios-duracao-28.sql` — migração não destrutiva
- `supabase/VERIFY-PROD-desafios-duracao-28-READ-ONLY.sql`

## Validações
| Camada | Novo | Legado 30 |
|--------|------|-----------|
| UI seleção | 7/14/21/28 | chips 7/14/21/30 se ativo legado |
| `buildObligations` / RPC | só 7/14/21/28 | rejeita 30 em assinatura nova |
| Parse ativo/histórico | 28 ok | 30 ok |
| Bolinhas | N = duração | 30 bolinhas preservadas |
| `ends_on` | starts + duration−1 (SP) | intacto |
| Drafts DB | 7/14/21/28 | `duration_days` 30 → NULL |

## SQL
Justificativa: constraint atual rejeita 28; sem APPLY, assinatura 28 falha em prod.
Impacto: sem UPDATE/DELETE em contratos; só limpa rascunho 30; constraints ampliadas de forma segura.
ISO local: `ISO_OK` (preserva contrato 30, aceita insert 28, RPC rejeita 30 novo).

## Testes locais
- `npx tsx --test src/lib/desafios.test.ts` pass
- `npm test` pass
- `npx tsc --noEmit` pass
- `npx expo lint` pass

## Publicação
- Branch: `cursor/desafios-duracao-28-7c64` (pushed)
- Commits: `39301c6`, `4876773`
- **PR create bloqueado** (gh token read-only / integration 403)
- URL para o parent abrir: https://github.com/tiagohenrique3393/utime/pull/new/cursor/desafios-duracao-28-7c64
- Após PR: `gh pr merge` + CF Workers Builds + confirmar https://utime.app.br
- **SQL prod (obrigatório antes/com deploy):** colar `supabase/APPLY-PROD-desafios-duracao-28.sql` no SQL Editor; VERIFY com `VERIFY-PROD-desafios-duracao-28-READ-ONLY.sql`

## Limitações
- Sem credencial DB/Supabase nesta VM: APPLY em produção exige SQL Editor (owner) ou secret.
- Sem permissão de criar/merge PR nesta integração GitHub.
- Sem login Premium em prod: validação autenticada Man/Woman Time não executada aqui.
