import { StyleSheet, Text } from 'react-native';

import { LegalScreen, LegalSection } from '@/components/legal-screen';
import { fonts, ui } from '@/constants/theme';

export default function TermosScreen() {
  return (
    <LegalScreen title="TERMOS DE USO">
      <Text style={styles.meta}>Versão 1.0 · Descreve o funcionamento atual do UTime (web). Vigência comercial de loja: Fase 2.</Text>

      <LegalSection title="SOBRE O UTIME">
        O UTime é um aplicativo de hábitos e disciplina nos três pilares Corpo, Mente e Espírito. Oferece acompanhamento diário, progresso, constância, Círculo e Desafios conforme o plano da conta.
      </LegalSection>

      <LegalSection title="SUA CONTA">
        Você pode criar conta com e-mail e senha ou com Google. Mantenha o acesso em segurança. A conta é pessoal; não compartilhe credenciais nem tente manipular rankings ou explorar falhas.
      </LegalSection>

      <LegalSection title="PLANO GRATUITO">
        No plano gratuito você usa os recursos essenciais de hábitos, hidratação, check-ins de sono e humor, e o Progresso no período diário. Recursos Premium aparecem bloqueados ou com tela de apresentação Premium.
      </LegalSection>

      <LegalSection title="PLANO PREMIUM">
        O Premium libera Progresso semanal, mensal e anual, Círculo (ranking geral e entre amigos, trajetória e conquistas) e Desafios pessoais. A compra nas lojas Apple/Google ainda não está ativa neste estágio; contas Premium existentes (incluindo autorizações vitalícias administrativas) são controladas no servidor e não podem ser concedidas pelo aplicativo.
      </LegalSection>

      <LegalSection title="ASSINATURAS E CANCELAMENTOS">
        Quando a cobrança for ativada, a assinatura será adquirida e gerenciada pela loja de aplicativos correspondente (App Store ou Google Play). Cancelamento de renovação e reembolso seguem as regras da loja e a legislação aplicável. A exclusão da conta UTime não cancela automaticamente uma assinatura ativa na loja.
      </LegalSection>

      <LegalSection title="USO RESPONSÁVEL">
        Utilize o UTime de forma respeitosa, sem fraude, manipulação de pontuação, abuso de Círculo/Desafios ou violação dos direitos de outros usuários.
      </LegalSection>

      <LegalSection title="SAÚDE E BEM-ESTAR">
        O UTime é ferramenta de organização de hábitos e desenvolvimento pessoal. Não substitui orientação médica, psicológica, nutricional ou de outros profissionais.
      </LegalSection>

      <LegalSection title="PROPRIEDADE INTELECTUAL">
        Marca, textos, elementos visuais e funcionalidades do UTime estão sujeitos aos direitos de propriedade intelectual aplicáveis.
      </LegalSection>

      <LegalSection title="SUPORTE">
        Solicitações devem usar a seção Suporte do aplicativo. O canal oficial de e-mail será publicado pelo responsável do produto quando estiver disponível.
      </LegalSection>

      <LegalSection title="IDENTIFICAÇÃO DO RESPONSÁVEL">
        Dados empresariais definitivos (razão social, CNPJ, endereço e contato jurídico) serão incluídos nesta seção quando fornecidos pelo responsável legal. Este documento não inventa CNPJ, endereço ou e-mail.
      </LegalSection>
    </LegalScreen>
  );
}

const styles = StyleSheet.create({
  meta: {
    marginTop: 4,
    color: ui.champagne,
    fontFamily: fonts.text,
    fontSize: 12,
    lineHeight: 18,
  },
});
