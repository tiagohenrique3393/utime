import { isPrivatePath, listPrivatePaths } from '@/lib/private-paths';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

assertEqual(isPrivatePath('/progresso-sono'), true, 'progresso-sono privado');
assertEqual(isPrivatePath('/progresso-humor'), true, 'progresso-humor privado');
assertEqual(isPrivatePath('/adicionar-habito'), true, 'adicionar-habito privado');
assertEqual(isPrivatePath('/progresso-sono?x=1'), true, 'query nao abre gate');
assertEqual(listPrivatePaths().includes('/progresso-sono'), true, 'lista progresso-sono');
assertEqual(listPrivatePaths().includes('/progresso-humor'), true, 'lista progresso-humor');
assertEqual(listPrivatePaths().includes('/adicionar-habito'), true, 'lista adicionar-habito');
assertEqual(isPrivatePath('/inicio'), true, 'inicio privado');
assertEqual(isPrivatePath('/premium'), true, 'premium privado');
assertEqual(isPrivatePath('/definir-senha-conta'), true, 'definir-senha-conta privado');
assertEqual(isPrivatePath('/circulo-amigos'), true, 'circulo privado');
assertEqual(isPrivatePath('/pilar/corpo'), true, 'pilar privado');
assertEqual(isPrivatePath('/'), false, 'landing publica');
assertEqual(isPrivatePath('/entrar'), false, 'entrar publico');
assertEqual(isPrivatePath('/entrar-google'), false, 'entrar-google publico');
assertEqual(isPrivatePath('/cadastro'), false, 'cadastro publico');
assertEqual(isPrivatePath('/termos'), false, 'termos publico');
assertEqual(isPrivatePath('/privacidade'), false, 'privacidade publica');
assertEqual(isPrivatePath('/suporte'), false, 'suporte publico');
assertEqual(isPrivatePath('/assinatura'), false, 'assinatura publica');
assertEqual(isPrivatePath('/excluir-conta'), false, 'excluir-conta publico');
assertEqual(isPrivatePath('/preview-premium'), false, 'preview nao e privatePath');

console.log('require-session-ok');
