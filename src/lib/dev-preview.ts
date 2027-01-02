/**
 * Rotas de harness visual / QA. Em produção o layout redireciona para `/`.
 * Em `__DEV__` (ou quando `EXPO_PUBLIC_ALLOW_PREVIEWS=1`) permanecem acessíveis.
 */

const previewPaths = new Set([
  '/preview-premium',
  '/desafios-visual-preview',
  '/desafios-historico-preview',
  '/ranking-visual-preview',
  '/circulo-evolucao-preview',
  '/circulo-historico-preview',
  '/sleep-checkin-preview',
  '/progresso-charts-preview',
  '/niveis-preview',
  '/minha-trajetoria-preview',
  '/alterar-senha-preview',
]);

export function isDevPreviewPath(pathname: string) {
  const path = pathname.split('?')[0].split('#')[0];
  return previewPaths.has(path);
}

export function areDevPreviewsAllowed() {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    return true;
  }
  return process.env.EXPO_PUBLIC_ALLOW_PREVIEWS === '1';
}

export function listDevPreviewPaths() {
  return [...previewPaths];
}
