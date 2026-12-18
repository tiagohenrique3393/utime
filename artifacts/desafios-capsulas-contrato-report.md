# UTime — Cápsulas do banner de contrato (DESAFIOS)

## Escopo
Apenas os dois overlays do banner de contrato ativo (Woman + Man): tipografia, cápsulas e posicionamento imediato.

## Arquivos
- `src/components/desafios-experience.tsx` — `ContractHeroOverlays` (cápsulas); remove outline preto
- `src/app/_layout.tsx` — carrega `Montserrat_600SemiBold` / `Montserrat_800ExtraBold`
- `src/constants/theme.ts` — `fonts.montserratSemiBold` / `montserratExtraBold`
- `src/app/desafios-visual-preview.tsx` — harness QA com `?day=` / chips D1/D2/D{N}
- `package.json` / `package-lock.json` — `@expo-google-fonts/montserrat`

## Verificações
- `npx tsc --noEmit` OK
- `npx expo lint` OK
- `npm test` OK
- Preview web: Woman DIA 1 DE 7, Man DIA 2 DE 7, Woman/Man DIA 28 DE 28, narrow 320, tablet 768
- Screenshots: `/opt/cursor/artifacts/capsulas-*.png`

## Limites de fidelidade
- Glow do dia via `boxShadow` CSS (web); intensidade nativa pode variar levemente
- Gradiente via `experimental_backgroundImage` (padrão já usado no app)
- Proporções calibradas no preview web vs referência; não aumenta `minHeight` do banner

## Git
- Branch: `cursor/desafios-capsulas-contrato-7c64` (pushed)
- Commit: `f170a20`
- Compare: https://github.com/tiagohenrique3393/utime/compare/main...cursor/desafios-capsulas-contrato-7c64
- **PR create bloqueado** (`gh` integration 403; ferramenta `ManagePullRequest` indisponível neste ambiente)
