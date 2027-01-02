import { areDevPreviewsAllowed, isDevPreviewPath, listDevPreviewPaths } from '@/lib/dev-preview';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

const paths = listDevPreviewPaths();
assertEqual(paths.includes('/preview-premium'), true, 'lista preview-premium');
assertEqual(paths.includes('/desafios-visual-preview'), true, 'lista desafios preview');
assertEqual(paths.includes('/desafios-historico-preview'), true, 'lista desafios historico preview');
assertEqual(paths.includes('/ranking-visual-preview'), true, 'lista ranking preview');
assertEqual(paths.includes('/circulo-evolucao-preview'), true, 'lista evolucao preview');
assertEqual(paths.includes('/circulo-historico-preview'), true, 'lista historico preview');
assertEqual(paths.includes('/sleep-checkin-preview'), true, 'lista sleep preview');
assertEqual(paths.includes('/progresso-charts-preview'), true, 'lista progresso charts preview');
assertEqual(paths.includes('/minha-trajetoria-preview'), true, 'lista trajetoria preview');
assertEqual(isDevPreviewPath('/minha-trajetoria-preview?cena=b'), true, 'detecta trajetoria preview');
assertEqual(isDevPreviewPath('/minha-trajetoria'), false, 'trajetoria real nao e preview');
assertEqual(paths.includes('/alterar-senha-preview'), true, 'lista alterar-senha preview');
assertEqual(isDevPreviewPath('/preview-premium'), true, 'detecta preview');
assertEqual(isDevPreviewPath('/preview-premium?journey=metime'), true, 'detecta preview com query');
assertEqual(isDevPreviewPath('/desafios'), false, 'desafios real nao e preview');
assertEqual(isDevPreviewPath('/'), false, 'home nao e preview');

const previous = process.env.EXPO_PUBLIC_ALLOW_PREVIEWS;
delete process.env.EXPO_PUBLIC_ALLOW_PREVIEWS;
assertEqual(areDevPreviewsAllowed(), false, 'producao sem flag bloqueia');
process.env.EXPO_PUBLIC_ALLOW_PREVIEWS = '1';
assertEqual(areDevPreviewsAllowed(), true, 'flag libera previews');
if (previous === undefined) {
  delete process.env.EXPO_PUBLIC_ALLOW_PREVIEWS;
} else {
  process.env.EXPO_PUBLIC_ALLOW_PREVIEWS = previous;
}

console.log('dev-preview-ok');
