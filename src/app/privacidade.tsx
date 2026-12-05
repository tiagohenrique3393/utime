import { StyleSheet, Text, View } from 'react-native';

import { LegalScreen, LegalSection } from '@/components/legal-screen';
import { PremiumShieldIcon } from '@/components/premium-icons';
import { fonts, ui } from '@/constants/theme';

export default function PrivacidadeScreen() {
  return (
    <LegalScreen
      title="POLÍTICA DE PRIVACIDADE"
      eyebrow={
        <View style={styles.hero}>
          <PremiumShieldIcon size={20} />
          <Text style={styles.heroTitle}>SEUS DADOS, SUA PRIVACIDADE.</Text>
        </View>
      }>
      <Text style={styles.meta}>
        Versão 1.0 · Descreve o tratamento efetivamente realizado pelo UTime hoje (autenticação e dados no Supabase). Identificação do controlador e bases legais finais dependem do responsável legal.
      </Text>

      <LegalSection title="CONTROLADOR">
        O controlador dos dados pessoais será identificado aqui com razão social, CNPJ e contato quando o responsável legal publicar esses dados. Até lá, use a seção Suporte para solicitações.
      </LegalSection>

      <LegalSection title="DADOS UTILIZADOS">
        Conforme os recursos que você usa, o UTime pode tratar: e-mail e identificadores de autenticação; nome e foto de perfil; hábitos, rotinas e registros diários; hidratação; check-ins de sono e humor; progresso e constância; participação no Círculo (handle, pontuação, amigos); Desafios; e status de plano (gratuito/Premium) mantido no servidor.
      </LegalSection>

      <LegalSection title="FINALIDADE">
        Prestação do serviço (conta, hábitos, progresso, Círculo, Desafios), personalização da jornada (ManTime/WomanTime), segurança da conta e cumprimento de solicitações do titular (acesso, correção, exclusão).
      </LegalSection>

      <LegalSection title="FORNECEDORES">
        Autenticação e banco de dados: Supabase. Hospedagem web: Cloudflare. Login social: Google (quando utilizado). No futuro, assinaturas poderão envolver Apple, Google Play e RevenueCat — sem checkout web Stripe/PIX nesta etapa.
      </LegalSection>

      <LegalSection title="CÍRCULO E RANKING">
        No Círculo, participantes podem ver informações de perfil e pontuação conforme as regras do recurso (incluindo foto pública de avatar quando configurada).
      </LegalSection>

      <LegalSection title="PAGAMENTOS">
        Compras futuras pelas lojas serão processadas pelas plataformas. O UTime poderá receber apenas o status necessário para liberar ou encerrar o Premium no servidor, sem armazenar dados completos de cartão.
      </LegalSection>

      <LegalSection title="ARMAZENAMENTO E RETENÇÃO">
        Dados da conta ficam no projeto Supabase do UTime enquanto a conta existir. Após exclusão bem-sucedida da conta, os dados associados são removidos conforme o fluxo do aplicativo; cópias de backup e logs de infraestrutura podem persistir pelo prazo técnico do fornecedor.
      </LegalSection>

      <LegalSection title="SEGURANÇA">
        O acesso aos dados pessoais exige autenticação. Políticas de acesso no banco restringem leitura anônima. Nenhuma plataforma garante segurança absoluta.
      </LegalSection>

      <LegalSection title="SEUS DIREITOS (LGPD)">
        Você pode solicitar acesso, correção, exclusão e demais direitos previstos na legislação aplicável. O fluxo de exclusão de conta está disponível no Perfil e em /excluir-conta.
      </LegalSection>

      <LegalSection title="EXCLUSÃO DE CONTA">
        A exclusão remove a conta e dados associados no UTime. Não cancela automaticamente assinatura ativa na loja de aplicativos, quando houver.
      </LegalSection>

      <LegalSection title="CONTATO">
        Para privacidade, use a seção Suporte. O e-mail oficial será o publicado pelo responsável do produto (não inventamos endereço nesta política).
      </LegalSection>
    </LegalScreen>
  );
}

const styles = StyleSheet.create({
  hero: {
    marginTop: 8,
    marginBottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  heroTitle: {
    flex: 1,
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 20,
    letterSpacing: 0.8,
  },
  meta: {
    marginTop: 10,
    color: ui.champagne,
    fontFamily: fonts.text,
    fontSize: 12,
    lineHeight: 18,
  },
});
