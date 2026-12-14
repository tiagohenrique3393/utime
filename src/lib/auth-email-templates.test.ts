import {
  AUTH_EMAIL_FOOTER_EN,
  AUTH_EMAIL_FOOTER_PT,
  AUTH_EMAIL_SUPPORT,
  AUTH_EMAIL_TEMPLATES,
  authEmailTemplateUsesSupabaseVars,
  listAuthEmailTemplates,
} from '@/lib/auth-email-templates';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

function assertTrue(value: boolean, label: string) {
  if (!value) {
    throw new Error(label);
  }
}

const templates = listAuthEmailTemplates();
assertEqual(templates.length, 3, 'três templates obrigatórios');
assertEqual(AUTH_EMAIL_TEMPLATES.confirm_signup.subject.includes('Confirme'), true, 'assunto confirm PT');
assertEqual(AUTH_EMAIL_TEMPLATES.reset_password.subject.includes('Redefina'), true, 'assunto reset PT');
assertEqual(AUTH_EMAIL_TEMPLATES.change_email.subject.includes('alteração'), true, 'assunto change PT');

for (const template of templates) {
  assertTrue(authEmailTemplateUsesSupabaseVars(template.html), `${template.id} vars`);
  assertTrue(template.html.includes(AUTH_EMAIL_FOOTER_PT), `${template.id} footer PT`);
  assertTrue(template.html.includes(AUTH_EMAIL_FOOTER_EN), `${template.id} footer EN`);
  assertTrue(template.html.includes(AUTH_EMAIL_SUPPORT), `${template.id} support`);
  assertTrue(template.html.includes('UTIME'), `${template.id} brand`);
  assertTrue(template.html.includes('#000000') || template.html.includes('background:#000'), `${template.id} dark`);
  assertTrue(template.text.includes(AUTH_EMAIL_FOOTER_PT), `${template.id} text footer`);
  assertTrue(!template.html.toLowerCase().includes('cnpj'), `${template.id} sem CNPJ inventado`);
  assertTrue(!template.html.includes('localhost'), `${template.id} sem localhost`);
}

console.log('auth-email-templates-ok');
