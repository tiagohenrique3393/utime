/** Textos legais revisáveis — não inventam CPF/CNPJ/endereço. */

export const LEGAL_DOC_VERSION = '1.1-draft';
export const LEGAL_DOC_UPDATED_AT = '2026-12-09';

export const LEGAL_REVIEW_DISCLAIMER =
  'Documento em revisão jurídica. Identificação fiscal e endereço do responsável ainda aguardam confirmação. Não constitui versão definitiva para publicação em lojas até O1 (dados legais).';

export type LegalBlock = {
  title: string;
  body: string;
};

export const TERMS_BLOCKS: readonly LegalBlock[] = [
  {
    title: '1. Identificação',
    body: 'O UTime é um aplicativo de organização de hábitos e desenvolvimento pessoal, disponibilizado sob responsabilidade de Tiago Henrique de Souza, pessoa física, sujeito à confirmação dos dados legais do fornecedor. Canal oficial de contato: utimesuporte@gmail.com. Razão social, CPF/CNPJ e endereço físico serão publicados somente após confirmação do responsável — estes termos não inventam esses dados.',
  },
  {
    title: '2. Finalidade do serviço',
    body: 'O UTime oferece ferramentas de organização de rotina, acompanhamento de hábitos, indicadores pessoais, desafios e acompanhamento de desempenho. O serviço não oferece diagnóstico, tratamento médico, psicológico ou atendimento de emergência.',
  },
  {
    title: '3. Cadastro e conta',
    body: 'O usuário deverá fornecer informações válidas, manter seus dados atualizados e proteger suas credenciais de acesso. Contas podem ser criadas com e-mail e senha ou com Google. O usuário deverá comunicar ao suporte caso identifique utilização indevida de sua conta.',
  },
  {
    title: '4. Plano gratuito e Premium',
    body: 'O UTime oferece funcionalidades gratuitas e funcionalidades adicionais mediante assinatura Premium (ou autorização vitalícia administrativa, quando aplicável). Os benefícios e condições de contratação serão apresentados antes da compra. A compra nas lojas ainda não está ativa nesta etapa.',
  },
  {
    title: '5. Pagamento e renovação',
    body: 'As assinaturas contratadas pelos aplicativos móveis serão processadas pelas respectivas lojas (App Store ou Google Play), com gerenciamento via RevenueCat quando integrado. O preço, o período e as condições de renovação serão informados antes da confirmação da compra. Quando houver renovação automática, novas cobranças poderão ocorrer conforme as condições informadas, salvo cancelamento. Não há checkout web Stripe/PIX nesta etapa. Não há plano mensal pretendido.',
  },
  {
    title: '6. Cancelamento e reembolso',
    body: 'O usuário poderá cancelar a renovação da assinatura pelos canais da loja. O cancelamento da renovação não implica automaticamente reembolso, sem prejuízo das hipóteses previstas em lei. O UTime prestará orientação pelo suporte. O direito de arrependimento e demais direitos do Código de Defesa do Consumidor serão respeitados.',
  },
  {
    title: '7. Hábitos, ranking e desafios',
    body: 'As pontuações e indicadores serão calculados conforme os registros realizados e as regras apresentadas pelo aplicativo. Os contratos de desafios representam compromissos pessoais, sem obrigação financeira ou multa por descumprimento. Não é permitida a manipulação fraudulenta de resultados, exploração indevida de falhas ou utilização de mecanismos destinados a obter vantagens ilegítimas.',
  },
  {
    title: '8. Conduta e utilização',
    body: 'O usuário deverá utilizar o UTime de maneira lícita, respeitando os demais participantes e os direitos de terceiros. Medidas de restrição ou suspensão poderão ser adotadas diante de fraude, abuso ou violação comprovada das regras, observados os direitos do usuário e a possibilidade de contato com o suporte.',
  },
  {
    title: '9. Indicadores de bem-estar',
    body: 'As informações sobre sono, humor, hidratação, ritmo circadiano e hábitos possuem finalidade informativa. Os indicadores não constituem diagnóstico médico ou recomendação individual de tratamento. O UTime não garante resultados específicos de saúde ou desenvolvimento pessoal.',
  },
  {
    title: '10. Propriedade intelectual',
    body: 'Os elementos originais do aplicativo, incluindo identidade visual, textos, componentes, funcionalidades e materiais desenvolvidos para o UTime, são protegidos conforme a legislação aplicável. O usuário mantém os direitos sobre seus próprios conteúdos e informações pessoais.',
  },
  {
    title: '11. Disponibilidade',
    body: 'O serviço poderá receber atualizações, manutenções e melhorias. Eventuais indisponibilidades serão tratadas de acordo com as possibilidades técnicas e as obrigações legais aplicáveis. Nenhuma disposição destes termos exclui responsabilidades que não possam ser afastadas pela legislação.',
  },
  {
    title: '12. Exclusão da conta',
    body: 'O usuário poderá solicitar a exclusão de sua conta pelo aplicativo (/excluir-conta) ou pelos canais oficiais. A exclusão seguirá as regras descritas na política de privacidade. O usuário deverá verificar separadamente a situação de sua assinatura na loja.',
  },
  {
    title: '13. Alterações dos termos',
    body: 'Os termos poderão ser atualizados para refletir alterações legais, técnicas ou funcionais. Alterações relevantes serão comunicadas de maneira adequada, respeitando os direitos adquiridos e as exigências de consentimento aplicáveis.',
  },
  {
    title: '14. Legislação',
    body: 'Aplicam-se as normas brasileiras pertinentes, incluindo o Código de Defesa do Consumidor e a Lei Geral de Proteção de Dados. Serão respeitadas as regras legais de competência territorial aplicáveis ao consumidor.',
  },
  {
    title: '15. Contato',
    body: 'Dúvidas, sugestões, solicitações e reclamações: utimesuporte@gmail.com · https://utime.app.br/suporte',
  },
];

export const PRIVACY_BLOCKS: readonly LegalBlock[] = [
  {
    title: '1. Responsável pelo tratamento',
    body: 'O tratamento de dados pessoais relacionado ao UTime é realizado sob responsabilidade de Tiago Henrique de Souza, pessoa física, após confirmação dos dados legais aplicáveis. Contato para privacidade: utimesuporte@gmail.com. CPF/CNPJ e endereço serão publicados somente após confirmação — esta política não inventa esses dados.',
  },
  {
    title: '2. Informações coletadas (inventário real)',
    body: 'Conforme os recursos utilizados, o UTime pode tratar: e-mail e identificadores de autenticação (Supabase Auth, inclusive Google quando usado); nome, jornada (Man Time/Woman Time), metas e foto de perfil (avatar); hábitos, rotinas, conclusões e progresso; hidratação (ml/meta); check-ins de sono e humor (opcionais); participação no Círculo (handle público, pontuação, amigos, eventos de ranking); desafios e contratos; status de plano (free/premium) no servidor; e registros técnicos necessários à segurança e funcionamento. Não coletamos CPF, endereço residencial nem dados completos de cartão no aplicativo.',
  },
  {
    title: '3. Finalidades',
    body: 'Criar e autenticar contas; disponibilizar funcionalidades; sincronizar registros; calcular indicadores e pontuações; gerenciar desafios e assinaturas; prestar suporte; prevenir fraudes; proteger a segurança do serviço; cumprir obrigações legais.',
  },
  {
    title: '4. Bases legais',
    body: 'O tratamento será fundamentado nas bases legais da LGPD conforme a finalidade e a natureza de cada dado. O tratamento necessário à execução do serviço será diferenciado do tratamento opcional e daquele relacionado a dados pessoais sensíveis.',
  },
  {
    title: '5. Dados de bem-estar e saúde',
    body: 'Registros de sono, humor e indicadores pessoais que possam revelar informações relacionadas à saúde recebem proteção adequada à sua natureza. Esses registros são opcionais. Quando o consentimento for a base legal aplicável, ele deverá ser específico, destacado, informado e revogável. Os indicadores não são diagnóstico médico.',
  },
  {
    title: '6. Ranking e informações públicas',
    body: 'A participação no ranking poderá disponibilizar aos demais participantes informações de perfil (incluindo foto/avatar quando configurada), pontuação e desempenho. Dados privados de sono, humor, e-mails e credenciais não são expostos no ranking.',
  },
  {
    title: '7. Serviços externos',
    body: 'Supabase (autenticação e banco); Cloudflare Pages (hospedagem web); Google (login social, quando utilizado); Resend (e-mails transacionais, conforme implementação); e, quando integrado, RevenueCat + App Store / Google Play (status de assinatura). Sem checkout web Stripe/PIX nesta etapa.',
  },
  {
    title: '8. Transferência internacional',
    body: 'Fornecedores de nuvem podem processar dados fora do Brasil. Quando houver transferência internacional, serão observados os mecanismos legais aplicáveis e as práticas dos fornecedores. A região exata do projeto Supabase será confirmada pelo responsável na documentação definitiva.',
  },
  {
    title: '9. Segurança',
    body: 'O UTime adota autenticação, políticas de acesso no banco (RLS) e outras medidas técnicas e administrativas. Nenhuma plataforma garante segurança absoluta.',
  },
  {
    title: '10. Retenção e exclusão',
    body: 'Os dados são mantidos enquanto a conta existir e conforme obrigações legais. Após exclusão bem-sucedida da conta, os dados associados são removidos conforme o fluxo do aplicativo; backups e logs de infraestrutura podem persistir pelo prazo técnico do fornecedor.',
  },
  {
    title: '11. Direitos do titular',
    body: 'Nos termos da LGPD, você poderá solicitar confirmação, acesso, correção, anonimização/bloqueio/eliminação, portabilidade, informações sobre compartilhamento, revogação de consentimento, oposição e demais direitos aplicáveis. Solicitações: utimesuporte@gmail.com ou fluxo de exclusão no app.',
  },
  {
    title: '12. Cookies e tecnologias semelhantes',
    body: 'O site/aplicativo utiliza tecnologias necessárias à autenticação, sessão e funcionamento. Não afirmamos ausência absoluta de cookies sem inventário técnico definitivo do ambiente Cloudflare/Supabase.',
  },
  {
    title: '13. Crianças e adolescentes',
    body: 'O tratamento de dados de crianças e adolescentes deverá respeitar a legislação e o melhor interesse desse público. A faixa etária autorizada definitiva e os mecanismos de verificação serão confirmados antes da submissão às lojas.',
  },
  {
    title: '14. Atualizações',
    body: 'Esta política poderá ser atualizada para refletir mudanças nas práticas ou na legislação. Alterações relevantes serão comunicadas de forma adequada.',
  },
  {
    title: '15. Contato',
    body: 'Privacidade e LGPD: utimesuporte@gmail.com · https://utime.app.br/suporte · https://utime.app.br/privacidade',
  },
];
