/**
 * Rotas autenticadas cobertas pelo gate do `_layout.tsx` e por `useRequireSession`.
 * Módulo puro (sem React) para testes e inspeção.
 */
const privatePaths = new Set([
  '/inicio',
  '/jornada',
  '/trinta-dias',
  '/progresso',
  '/progresso-sono',
  '/progresso-humor',
  '/pilares',
  '/constancia',
  '/ranking',
  '/perfil',
  '/meu-dia',
  '/personalizar-habitos',
  '/adicionar-habito',
  '/desafios',
  '/boas-vindas',
  '/consulta-dia',
  '/circulo-amigos',
  '/circulo-conquistas',
  '/nome-usuario',
  '/configuracoes',
  '/definir-senha-conta',
  '/perfil-publico',
  '/premium',
]);

export function isPrivatePath(pathname: string) {
  const path = pathname.split('?')[0].split('#')[0];
  if (path.startsWith('/pilar/')) {
    return true;
  }
  return privatePaths.has(path);
}

export function listPrivatePaths() {
  return [...privatePaths];
}
