/**
 * Comprimento mínimo alinhado ao padrão do Supabase Auth (não enfraquecer por mock).
 * Settings públicos do projeto: e-mail habilitado; erros Auth citam 6 caracteres.
 */
export const MIN_PASSWORD_LENGTH = 6;

export function passwordTooShort(password: string) {
  return password.length < MIN_PASSWORD_LENGTH;
}

export function passwordsMatch(password: string, confirm: string) {
  return password === confirm;
}

export function passwordShortMessage() {
  return `A senha precisa ter ao menos ${MIN_PASSWORD_LENGTH} caracteres.`;
}

export function passwordMismatchMessage() {
  return 'As senhas não coincidem.';
}
