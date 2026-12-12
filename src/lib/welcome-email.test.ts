import { welcomeEmailHtml, welcomeEmailPlainText } from '@/lib/welcome-email-content';
import {
  successBodyForEmailStatus,
  WELCOME_EMAIL_ACCESS_URL,
  WELCOME_EMAIL_SUBJECT,
} from '@/lib/welcome-email';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

assertEqual(WELCOME_EMAIL_SUBJECT, 'Sua conta no UTime foi criada com sucesso!', 'assunto');
assertEqual(WELCOME_EMAIL_ACCESS_URL, 'https://utime.app.br/', 'cta url');

const sent = successBodyForEmailStatus('sent');
assertEqual(sent.showNote, true, 'sent mostra spam note');
assertEqual(sent.body.includes('enviamos um e-mail informativo'), true, 'sent menciona e-mail informativo');
assertEqual(sent.body.includes('não é necessário abri-lo para ativar'), true, 'sent esclarece sem ativação');

const failed = successBodyForEmailStatus('failed');
assertEqual(failed.showNote, false, 'failed sem spam note falsa');
assertEqual(failed.body.includes('Não conseguimos enviar'), true, 'failed honesto');
assertEqual(failed.body.includes('já pode entrar'), true, 'failed ainda libera acesso');

const text = welcomeEmailPlainText();
assertEqual(text.includes('apenas informativo'), true, 'plain informativo');
assertEqual(text.includes(WELCOME_EMAIL_ACCESS_URL), true, 'plain url');
assertEqual(/access_token|refresh_token|apikey/i.test(text), false, 'plain sem tokens');

const html = welcomeEmailHtml();
assertEqual(html.includes('ACESSAR'), true, 'html botão');
assertEqual(html.includes(WELCOME_EMAIL_ACCESS_URL), true, 'html url');
assertEqual(html.includes('#000000'), true, 'html dark');
assertEqual(html.includes('#E8C99B') || html.includes('E8C99B'), true, 'html gold');
assertEqual(/access_token|refresh_token/i.test(html), false, 'html sem tokens');

console.log('welcome-email-ok');
