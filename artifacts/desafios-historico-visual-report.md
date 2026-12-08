# UTime — Atualização visual definitiva: Histórico de Desafios + Modal Rescisão

## 1. Escopo executado
Exclusivo (visual):
1. Tela Histórico de Desafios
2. Tela Desafios Conquistados
3. Tela Contratos Rescindidos
4. Modal CONTRATO RESCINDIDO (papel rasgado + selo de cera)

Fora de escopo (preservado): sistema operacional de desafios, RPCs, SQL, Premium/RLS, outras telas.

## 2. Análise prévia (mapa)
| Camada | Local | Papel |
|--------|-------|-------|
| Rota | `src/app/desafios.tsx` | Estado/view stack; `loadChallengeState`; acknowledge/hide notice |
| UI | `src/components/desafios-experience.tsx` | Views `history` / `history-concluded` / `history-rescinded` + modal |
| API | `src/lib/desafios-api.ts` | `ChallengeSnapshot.counts` + `history` via RPC `challenge_state` |
| Domínio | `src/lib/desafios.ts` | Datas/durações; legado 30 em `StoredChallengeDuration` |
| SQL | `supabase/desafios.sql` | `challenge_state` ordena histórico por closedAt desc; counts concluded/rescinded |
| Preview QA | `src/app/desafios-historico-preview.tsx` | Dev-only; dados de amostra **não** vão a prod |

## 3. Branch / commits
- Branch: `cursor/desafios-historico-visual-7c64` (from `main`)
- Commits: `868f2e6`, `8a828c5`
- Push: `origin/cursor/desafios-historico-visual-7c64`

## 4. Arquivos
- `src/components/desafios-experience.tsx` — UI Histórico/listas/modal
- `src/app/desafios-historico-preview.tsx` — harness visual
- `src/lib/dev-preview.ts` + `.test.ts` — allowlist preview
- `assets/desafios/trophy-laurels.png` (+ `-sm`)
- `assets/desafios/torn-contract.png` (+ `-sm`)
- `assets/desafios/wax-seal.png`
- `assets/desafios/torn-paper-modal.jpg`

## 5. Preservado 100%
- Sem alterações em `desafios-api.ts`, `desafios.ts` (regras), SQL/migrações
- Contagens reais (`snapshot.counts`), datas via `formatChallengeDate`, histórico RPC
- Conquista = só `status === 'concluded'` (não Encerrado/Rescindido/em andamento)
- Rescisão = só `status === 'rescinded'` (inclui legado 30 dias quando presente)
- Modal: critérios de abertura existentes; X → `onHideNotice` (sem side effect); ENTENDI → `onAcknowledge`
- Header Man/Woman Time + PREMIUM; nav inferior intacta
- Sem dados fictícios em produção (amostra só no preview harness)

## 6. Fluxo de navegação
`DESAFIOS` → `history` → `history-concluded` | `history-rescinded`; back via stack retorna ao Histórico.

## 7. Identidade / assets
- Fontes: Barlow Semi Condensed (títulos/números/botões), Manrope (descrições/datas)
- Ouro conquistas / vermelho rescisões; sem roxo/azul novo
- Assets 3D gerados a partir das refs (fundo preto → PNG com alpha; modal JPG otimizado)
- Limitação de fidelidade: modal usa textura de papel + overlay de rasgo + selo 3D; o rasgo físico do papel da ref não é um mesh interativo — composição 2D. Troféu/contrato aproximam a ref com boa leitura mobile, sem WebGL.

## 8. Empty states
- Histórico (últimos): “Seu histórico de desafios aparecerá aqui.”
- Conquistados: “Você ainda não conquistou nenhum desafio.”
- Rescindidos: “Você não possui contratos rescindidos.”

## 9. Testes locais
| Check | Resultado |
|-------|-----------|
| `npx tsc --noEmit` | pass |
| `npx expo lint` | pass |
| `npm test` | pass |

## 10. Screenshots vs refs
Refs:
- `ref_desafios_historico_tres_telas.jpg`
- `ref_desafios_modal_rescindido.jpg`

Implementação (preview harness, Man Time; Woman Time no histórico):
- `screenshot_desafios_historico_home.png`
- `screenshot_desafios_conquistados.png`
- `screenshot_desafios_rescindidos.png` (inclui legado 30)
- `screenshot_desafios_modal_rescindido.png`
- `screenshot_desafios_historico_woman.png`

Números 5/4 das refs são exemplos; preview usa counts reais da amostra (3/2).

## 11. Publicação
- **PR create bloqueado** (gh token read-only / `createPullRequest` 403)
- URL para o parent abrir: https://github.com/tiagohenrique3393/utime/pull/new/cursor/desafios-historico-visual-7c64
- ManagePullRequest: **indisponível** nesta sessão
- Após PR + merge: aguardar Cloudflare Workers Builds SUCCESS e confirmar https://utime.app.br
- Sem SQL APPLY necessário

## 12. Pendências do parent
1. Abrir PR pela URL acima → review → merge em `main`
2. Aguardar Workers Builds SUCCESS
3. Validar em https://utime.app.br (Premium Man/Woman Time): Histórico → listas → modal se houver notice
4. Confirmar que Encerrado/replaced não entra em Conquistados
