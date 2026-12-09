import { filterSupportFaq, SUPPORT_FAQ, SUPPORT_FAQ_CATEGORIES } from '@/lib/support-faq';
import { matchesSearch, normalizeSearchText } from '@/lib/support-search';
import { configuredSupportEmail, OFFICIAL_SUPPORT_EMAIL, SUPPORT_SUBJECTS, supportMailto } from '@/lib/support-channel';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

assertEqual(SUPPORT_FAQ.length, 45, '45 perguntas oficiais');
assertEqual(SUPPORT_FAQ_CATEGORIES.length, 9, '9 categorias');
assertEqual(SUPPORT_SUBJECTS.length, 8, '8 assuntos de contato');
assertEqual(OFFICIAL_SUPPORT_EMAIL, 'utimesuporte@gmail.com', 'email oficial');
assertEqual(configuredSupportEmail(), OFFICIAL_SUPPORT_EMAIL, 'email configurado');

assertEqual(normalizeSearchText('Hábitos'), 'habitos', 'remove acento');
assertEqual(matchesSearch('Como funciona a porcentagem de progresso?', 'porcentagem'), true, 'busca direta');
assertEqual(matchesSearch('Como funciona a porcentagem de progresso?', 'porcentagem progresso'), true, 'tokens');
assertEqual(matchesSearch('Circulo', 'círculo'), true, 'sem acento na query');

const ranking = filterSupportFaq(SUPPORT_FAQ, 'sair do ranking', null);
assertEqual(ranking.some((item) => item.id === 23), true, 'encontra saída do ranking');
assertEqual(ranking[0]?.answer.includes('zerada'), true, 'explica zeragem');

const progress = SUPPORT_FAQ.find((item) => item.id === 12);
if (!progress?.answer.includes('hábitos concluídos ÷ hábitos programados')) {
  throw new Error('FAQ 12 deve refletir fórmula real sem peso de relevância');
}

const score = SUPPORT_FAQ.find((item) => item.id === 20);
if (!score?.answer.includes('teto 110')) {
  throw new Error('FAQ 20 deve mencionar teto 110');
}

const mood = SUPPORT_FAQ.find((item) => item.id === 30);
if (!mood?.answer.includes('não entram como zero')) {
  throw new Error('FAQ 30 deve explicar humor incompleto');
}

const price = SUPPORT_FAQ.find((item) => item.id === 33);
if (!price?.answer.includes('R$ 139,90') || !price.answer.includes('ainda não estão ativas')) {
  throw new Error('FAQ 33 deve ter preço de referência e status não ativo');
}

const mail = supportMailto(OFFICIAL_SUPPORT_EMAIL, 'Assinatura ou pagamento');
assertEqual(mail.startsWith(`mailto:${OFFICIAL_SUPPORT_EMAIL}?`), true, 'mailto');

console.log('support-faq-ok');
