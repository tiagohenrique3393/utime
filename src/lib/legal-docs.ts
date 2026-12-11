/** Textos legais revisáveis — não inventam CPF/CNPJ/endereço. */

export const LEGAL_DOC_VERSION = '1.2-draft';
export const LEGAL_DOC_UPDATED_AT = '2026-12-09';

export const LEGAL_REVIEW_DISCLAIMER =
  'Documento em revisão jurídica (pendente aprovação). Identificação fiscal e endereço do responsável ainda aguardam confirmação (O1). Não constitui versão definitiva para publicação em lojas até esses dados e a revisão jurídica formal.';

export type LegalBlock = {
  title: string;
  body: string;
};

export const TERMS_BLOCKS: readonly LegalBlock[] = [
  {
    title: '1. Identificação',
    body: 'O UTime é um aplicativo de organização de hábitos e desenvolvimento pessoal, disponibilizado sob responsabilidade de Tiago Henrique de Souza, pessoa física, sujeito à confirmação dos dados legais do fornecedor. Canal oficial de contato: utimesuporte@gmail.com. Site: https://utime.app.br. Razão social, CPF/CNPJ e endereço físico serão publicados somente após confirmação do responsável — estes termos não inventam esses dados.',
  },
  {
    title: '2. Finalidade do serviço',
    body: 'O UTime oferece ferramentas de organização de rotina, acompanhamento de hábitos, indicadores pessoais, desafios e acompanhamento de desempenho. O serviço não oferece diagnóstico, tratamento médico, psicológico ou atendimento de emergência.',
  },
  {
    title: '3. Cadastro e conta',
    body: 'O usuário deverá fornecer informações válidas, manter seus dados atualizados e proteger suas credenciais de acesso. Novos cadastros usam e-mail e senha. Contas legadas podem ter identidade Google vinculada; o Google pode ainda ser usado em etapas de confirmação de segurança (ex.: exclusão de conta), enquanto o provedor permanecer habilitado. No cadastro, o usuário manifesta aceite dos Termos de uso e ciência da Política de privacidade (versões identificadas no momento do registro). O usuário deverá comunicar ao suporte caso identifique utilização indevida de sua conta. Contas criadas antes desta política de registro não recebem aceite retroativo fictício.',
  },
  {
    title: '4. Plano gratuito e Premium',
    body: 'O UTime oferece funcionalidades gratuitas (Free) e funcionalidades adicionais mediante assinatura Premium anual (ou autorização vitalícia administrativa, quando aplicável a contas específicas). O plano pretendido é anual; não há plano mensal nesta etapa. Os benefícios e condições de contratação serão apresentados antes da compra. Pagamentos e cobrança de assinatura NÃO estão ativos ainda: não há checkout real neste momento. Quando ativados, a compra ocorrerá pelas lojas móveis com gerenciamento via RevenueCat.',
  },
  {
    title: '5. Pagamento e renovação',
    body: 'Quando a cobrança estiver ativa, as assinaturas contratadas pelos aplicativos móveis serão processadas pelas respectivas lojas (App Store ou Google Play), com gerenciamento via RevenueCat. O preço, o período anual e as condições de renovação serão informados antes da confirmação da compra. Quando houver renovação automática, novas cobranças poderão ocorrer conforme as condições informadas, salvo cancelamento. Não há checkout web Stripe/PIX nesta etapa. Enquanto a cobrança não estiver ativa, nenhuma tarifa de assinatura é cobrada pelo UTime.',
  },
  {
    title: '6. Cancelamento, reembolso e restauração',
    body: 'O usuário poderá cancelar a renovação da assinatura pelos canais da loja (App Store ou Google Play). O cancelamento da renovação não implica automaticamente reembolso, sem prejuízo das hipóteses previstas em lei e do direito de arrependimento do Código de Defesa do Consumidor. O UTime prestará orientação pelo suporte (utimesuporte@gmail.com), sem inventar prazos além dos legais. A restauração de compras (“restore”), quando disponível, serve para recuperar o status de assinatura na mesma conta UTime e/ou no mesmo ambiente de loja; trocas de dispositivo ou de conta exigem o uso da conta correta. Enquanto a cobrança não estiver ativa, restore e gerenciamento comercial permanecem indisponíveis. Contas Premium vitalícias autorizadas não são afetadas por cancelamento ou expiração de assinatura comercial.',
  },
  {
    title: '7. Círculo, ranking e hábitos',
    body: 'O Círculo (UTime Circle) é funcionalidade Premium que permite participação em ranking de hábitos, com informações de perfil público (como handle/avatar configurados), pontuação e desempenho visíveis aos demais participantes conforme as regras do app. As pontuações e indicadores serão calculados conforme os registros realizados e as regras apresentadas. Não é permitida a manipulação fraudulenta de resultados, exploração indevida de falhas ou utilização de mecanismos destinados a obter vantagens ilegítimas.',
  },
  {
    title: '8. Desafios e contratos',
    body: 'Os contratos de desafios representam compromissos pessoais de disciplina e desenvolvimento. Não existe obrigação financeira nem multa por descumprimento do desafio. O não cumprimento pode resultar em rescisão automática do contrato conforme as regras do aplicativo, sem cobrança.',
  },
  {
    title: '9. Conduta e utilização',
    body: 'O usuário deverá utilizar o UTime de maneira lícita, respeitando os demais participantes e os direitos de terceiros. Medidas de restrição ou suspensão poderão ser adotadas diante de fraude, abuso ou violação comprovada das regras, observados os direitos do usuário e a possibilidade de contato com o suporte.',
  },
  {
    title: '10. Indicadores de bem-estar',
    body: 'As informações sobre sono, humor, hidratação, ritmo circadiano e hábitos possuem finalidade informativa de acompanhamento pessoal. Os indicadores não constituem diagnóstico médico, psicológico ou recomendação individual de tratamento. Bem-estar no UTime ≠ serviço médico. O UTime não garante resultados específicos de saúde ou desenvolvimento pessoal.',
  },
  {
    title: '11. Propriedade intelectual',
    body: 'Os elementos originais do aplicativo, incluindo identidade visual, textos, componentes, funcionalidades e materiais desenvolvidos para o UTime, são protegidos conforme a legislação aplicável. O usuário mantém os direitos sobre seus próprios conteúdos e informações pessoais.',
  },
  {
    title: '12. Disponibilidade',
    body: 'O serviço poderá receber atualizações, manutenções e melhorias. Eventuais indisponibilidades serão tratadas de acordo com as possibilidades técnicas e as obrigações legais aplicáveis. Nenhuma disposição destes termos exclui responsabilidades que não possam ser afastadas pela legislação.',
  },
  {
    title: '13. Exclusão da conta',
    body: 'O usuário poderá solicitar a exclusão de sua conta pelo aplicativo (/excluir-conta) ou pelos canais oficiais. A exclusão seguirá as regras descritas na política de privacidade e o fluxo técnico do app. Excluir a conta não cancela automaticamente assinatura na loja: o usuário deverá verificar e gerenciar a renovação na App Store ou no Google Play separadamente.',
  },
  {
    title: '14. Alterações dos termos',
    body: 'Os termos poderão ser atualizados para refletir alterações legais, técnicas ou funcionais. Cada versão será identificada por número e data. Alterações relevantes serão comunicadas de maneira adequada. Novo aceite poderá ser exigido quando a natureza da mudança o exigir; contas existentes não recebem aceites retroativos inventados.',
  },
  {
    title: '15. Legislação e contato',
    body: 'Aplicam-se as normas brasileiras pertinentes, incluindo o Código de Defesa do Consumidor e a Lei Geral de Proteção de Dados. Serão respeitadas as regras legais de competência territorial aplicáveis ao consumidor. Dúvidas, sugestões, solicitações e reclamações: utimesuporte@gmail.com · https://utime.app.br/suporte',
  },
];

export const PRIVACY_BLOCKS: readonly LegalBlock[] = [
  {
    title: '1. Responsável pelo tratamento',
    body: 'O tratamento de dados pessoais relacionado ao UTime é realizado sob responsabilidade de Tiago Henrique de Souza, pessoa física, após confirmação dos dados legais aplicáveis. Contato para privacidade: utimesuporte@gmail.com. CPF/CNPJ e endereço serão publicados somente após confirmação — esta política não inventa esses dados. Documento em revisão jurídica (pendente aprovação).',
  },
  {
    title: '2. Informações coletadas (inventário real do código/DB)',
    body: 'Conforme os recursos utilizados, o UTime pode tratar: (a) autenticação — e-mail, senha hash (Supabase Auth) e, quando usado, identidade Google; (b) perfil — nome, jornada (Man Time/Woman Time), metas, foto/avatar (Storage “avatars”, com leitura pública do objeto quando publicado); (c) hábitos — rotinas, conclusões, relevância, minutos e eventos de conclusão; (d) hidratação (ml/meta); (e) check-ins opcionais de sono e humor (e preferências de sono); (f) Círculo — handle público, membership, amigos/pedidos, eventos e resultados de ranking; (g) desafios — rascunhos, contratos, compromissos, check-ins e rescisões; (h) status de plano (free/premium) no servidor; (i) pesquisa de saída na exclusão (categoria/comentário sanitizado, sem e-mail/identificador no registro da pesquisa); (j) registros técnicos necessários à autenticação, segurança e funcionamento. Não coletamos CPF, endereço residencial nem dados completos de cartão no aplicativo.',
  },
  {
    title: '3. Finalidades',
    body: 'Criar e autenticar contas; disponibilizar funcionalidades; sincronizar registros; calcular indicadores e pontuações; operar o Círculo e desafios; gerenciar status de plano; prestar suporte; prevenir fraudes; proteger a segurança do serviço; cumprir obrigações legais.',
  },
  {
    title: '4. Bases legais',
    body: 'O tratamento será fundamentado nas bases legais da LGPD conforme a finalidade e a natureza de cada dado, por exemplo: execução de contrato/procedimento preliminar (conta e funcionalidades solicitadas); legítimo interesse (segurança, prevenção a abuso, melhoria operacional, quando cabível e com salvaguardas); cumprimento de obrigação legal; e consentimento quando aplicável a tratamentos opcionais ou a dados pessoais sensíveis. Consentimento genérico do cadastro (aceite dos Termos / ciência da Privacidade) não equivale automaticamente a consentimento específico para todo tratamento sensível.',
  },
  {
    title: '5. Dados de bem-estar e saúde',
    body: 'Registros de sono, humor e indicadores pessoais que possam revelar informações relacionadas à saúde podem ser tratados como dados pessoais sensíveis na medida aplicável. Esses registros são opcionais no produto atual. Quando o consentimento for a base legal aplicável, ele deverá ser específico, destacado, informado e revogável — separado do aceite geral dos Termos. Os indicadores não são diagnóstico médico.',
  },
  {
    title: '6. Ranking e informações públicas',
    body: 'A participação no ranking do Círculo poderá disponibilizar aos demais participantes informações de perfil (incluindo foto/avatar quando configurada), handle, pontuação e desempenho. Dados privados de sono, humor, e-mails e credenciais não são expostos no ranking.',
  },
  {
    title: '7. Serviços externos (ativos vs futuros)',
    body: 'Ativos no produto atual: Supabase (autenticação, banco Postgres, Storage); Cloudflare Pages (hospedagem do site/app web); Google (login social, quando o usuário escolhe essa opção); entrega de e-mails de autenticação via infraestrutura do Supabase Auth (o provedor SMTP concreto — p.ex. Resend — depende da configuração do projeto e não é um SDK embutido no aplicativo). Futuros / ainda não integrados no app: RevenueCat, App Store e Google Play para status e cobrança de assinatura. Sem checkout web Stripe/PIX nesta etapa. Não afirmamos uso de serviços que o código não emprega.',
  },
  {
    title: '8. Transferência internacional',
    body: 'Fornecedores de nuvem podem processar dados fora do Brasil. Quando houver transferência internacional, serão observados os mecanismos legais aplicáveis e as práticas dos fornecedores. A região exata do projeto Supabase será confirmada pelo responsável na documentação definitiva.',
  },
  {
    title: '9. Segurança',
    body: 'O UTime adota autenticação, políticas de acesso no banco (RLS) e outras medidas técnicas e administrativas. Nenhuma plataforma garante segurança absoluta. Esta política não afirma criptografia específica de campo ou eliminação técnica além do que o fluxo de exclusão e os provedores comprovadamente implementam.',
  },
  {
    title: '10. Retenção e exclusão',
    body: 'Os dados da conta são mantidos enquanto a conta existir e conforme obrigações legais. Após exclusão bem-sucedida pelo fluxo /excluir-conta, os dados pessoais associados ao usuário são removidos conforme a função server-side e a limpeza de avatars pelo app; falhas interrompem a exclusão (sem exclusão parcial silenciosa). Backups, logs de infraestrutura e caches de CDN dos fornecedores podem persistir pelo prazo técnico deles — esta política não garante eliminação criptográfica imediata em todas as camadas sem prova. A pesquisa de saída, quando enviada, não guarda identificador da conta; comentários são sanitizados e sujeitos a prazos de retenção do schema (redução/apagamento conforme regras do SQL de exclusão).',
  },
  {
    title: '11. Direitos do titular',
    body: 'Nos termos da LGPD, você poderá solicitar confirmação, acesso, correção, anonimização/bloqueio/eliminação, portabilidade, informações sobre compartilhamento, revogação de consentimento, oposição e demais direitos aplicáveis. Solicitações: utimesuporte@gmail.com ou fluxo de exclusão no app. Prazos de resposta seguirão a legislação; não inventamos SLAs comerciais além disso.',
  },
  {
    title: '12. Cookies e tecnologias semelhantes',
    body: 'O site/aplicativo utiliza tecnologias necessárias à autenticação, sessão e funcionamento (incluindo armazenamento local de sessão). Não afirmamos ausência absoluta de cookies sem inventário técnico definitivo do ambiente Cloudflare/Supabase.',
  },
  {
    title: '13. Crianças e adolescentes',
    body: 'O tratamento de dados de crianças e adolescentes deverá respeitar a legislação e o melhor interesse desse público. A faixa etária autorizada definitiva e os mecanismos de verificação serão confirmados antes da submissão às lojas. Até essa confirmação, o serviço não se destina a crianças sem o tratamento adequado exigido pela LGPD.',
  },
  {
    title: '14. Atualizações',
    body: 'Esta política poderá ser atualizada para refletir mudanças nas práticas ou na legislação. Cada versão terá identificação de versão e data. Alterações relevantes serão comunicadas de forma adequada. Usuários existentes não recebem ciência retroativa fictícia.',
  },
  {
    title: '15. Contato',
    body: 'Privacidade e LGPD: utimesuporte@gmail.com · https://utime.app.br/suporte · https://utime.app.br/privacidade',
  },
];
