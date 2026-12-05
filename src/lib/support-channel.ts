/**
 * Canal oficial de suporte.
 * O e-mail só é ativado quando o proprietário define EXPO_PUBLIC_SUPPORT_EMAIL
 * (sem inventar endereço). Sem essa variável, a UI explica que o canal aguarda configuração.
 */

export function configuredSupportEmail() {
  const raw = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() ?? '';
  if (!raw || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
    return null;
  }
  return raw;
}

export function supportMailto(email: string, category: string) {
  const subject = encodeURIComponent(`UTime Suporte — ${category}`);
  const body = encodeURIComponent(
    `Categoria: ${category}\n\nDescreva sua solicitação:\n\n—\nNão inclua senhas neste e-mail.`,
  );
  return `mailto:${email}?subject=${subject}&body=${body}`;
}

export function supportUnavailableMessage() {
  return 'O canal oficial de atendimento ainda não foi publicado pelo responsável do UTime. Assim que o e-mail de suporte for configurado, esta tela abrirá o envio automaticamente.';
}
