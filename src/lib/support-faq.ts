import { matchesSearch } from '@/lib/support-search';

export type SupportFaqCategory =
  | 'Conhecendo o UTime'
  | 'Minha conta'
  | 'Hábitos e progresso'
  | 'Círculo e ranking'
  | 'Desafios e contratos'
  | 'Sono, humor e hidratação'
  | 'Premium e assinaturas'
  | 'Pagamentos e reembolsos'
  | 'Segurança, privacidade e suporte';

export type SupportFaqItem = {
  id: number;
  category: SupportFaqCategory;
  question: string;
  answer: string;
};

/**
 * FAQ oficiais (1–45), validadas contra o código/DB em 2026-12-09.
 * Ajustes vs minuta: ver docs/faq-auditoria.md (progresso sem peso de relevância;
 * ranking 100+10; saída zera ciclos; humor incompleto).
 */
export const SUPPORT_FAQ: readonly SupportFaqItem[] = [
  {
    id: 1,
    category: 'Conhecendo o UTime',
    question: 'O que é o UTime?',
    answer:
      'O UTime é um aplicativo de desenvolvimento pessoal que ajuda você a organizar sua rotina, construir hábitos e acompanhar sua evolução nos pilares Corpo, Mente e Espírito.',
  },
  {
    id: 2,
    category: 'Conhecendo o UTime',
    question: 'O UTime é gratuito?',
    answer:
      'Sim. Você pode utilizar as principais ferramentas de organização de hábitos e acompanhamento diário gratuitamente. O Premium oferece funcionalidades adicionais.',
  },
  {
    id: 3,
    category: 'Conhecendo o UTime',
    question: 'Qual é a diferença entre Man Time e Woman Time?',
    answer:
      'São experiências visuais personalizadas do UTime (Man Time e Woman Time). Ambas possuem acesso às funcionalidades correspondentes ao plano da conta.',
  },
  {
    id: 4,
    category: 'Minha conta',
    question: 'Como criar minha conta?',
    answer:
      'Crie a conta com e-mail e senha. Informe um e-mail válido (incluindo Gmail), defina sua senha, confirme a senha e aceite os Termos e a ciência da Política de privacidade. Após o cadastro você já pode acessar o UTime; o e-mail de boas-vindas é apenas informativo e não ativa a conta.',
  },
  {
    id: 5,
    category: 'Minha conta',
    question: 'Esqueci minha senha. O que fazer?',
    answer:
      'Utilize a opção de recuperação de senha na tela de login e siga as instruções enviadas ao seu e-mail.',
  },
  {
    id: 6,
    category: 'Minha conta',
    question: 'Posso acessar minha conta em outro dispositivo?',
    answer:
      'Sim. Utilize os mesmos dados de acesso para recuperar suas informações sincronizadas.',
  },
  {
    id: 7,
    category: 'Minha conta',
    question: 'Se eu desinstalar o aplicativo, perderei meu progresso?',
    answer:
      'Desinstalar o aplicativo não exclui sua conta. Os dados já sincronizados poderão ser recuperados quando você acessar novamente a mesma conta.',
  },
  {
    id: 8,
    category: 'Minha conta',
    question: 'Como excluir minha conta?',
    answer:
      'Acesse seu perfil e selecione a opção de exclusão de conta, ou use a página pública /excluir-conta. Leia as informações apresentadas antes de confirmar. Caso tenha uma assinatura ativa na loja, gerencie também o cancelamento da renovação na App Store ou no Google Play.',
  },
  {
    id: 9,
    category: 'Hábitos e progresso',
    question: 'Como adicionar um hábito?',
    answer:
      'Acesse a área de personalização de hábitos e escolha ou crie o hábito que deseja incluir em sua rotina.',
  },
  {
    id: 10,
    category: 'Hábitos e progresso',
    question: 'Posso editar ou excluir meus hábitos?',
    answer:
      'Sim. Utilize a área de personalização, respeitando eventuais regras específicas de participação no ranking e nos desafios.',
  },
  {
    id: 11,
    category: 'Hábitos e progresso',
    question: 'O que significam os pilares Corpo, Mente e Espírito?',
    answer:
      'São as três áreas de desenvolvimento pessoal utilizadas pelo UTime para ajudar você a construir uma rotina mais equilibrada.',
  },
  {
    id: 12,
    category: 'Hábitos e progresso',
    question: 'Como funciona a porcentagem de progresso?',
    answer:
      'A porcentagem diária de hábitos é (hábitos concluídos ÷ hábitos programados) × 100. Dias sem hábitos programados ficam neutros. Nos períodos maiores, o UTime usa o acumulado real: (soma dos concluídos ÷ soma dos previstos) × 100. A relevância (alta/média/baixa) não altera essa porcentagem de progresso pessoal — ela entra na pontuação do ranking do Círculo.',
  },
  {
    id: 13,
    category: 'Hábitos e progresso',
    question: 'O que significa a relevância de um hábito?',
    answer:
      'A relevância indica a importância atribuída ao hábito (alta, média ou baixa). Ela é usada principalmente no cálculo da pontuação do ranking do Círculo.',
  },
  {
    id: 14,
    category: 'Hábitos e progresso',
    question: 'Por que a meta diária é de 70%?',
    answer:
      'A meta incentiva a constância e o progresso diário, sem exigir perfeição todos os dias. A linha META 70% também aparece nos gráficos de Progresso.',
  },
  {
    id: 15,
    category: 'Hábitos e progresso',
    question: 'O que significam as cores do progresso?',
    answer:
      'Vermelho: abaixo de 70%. Verde: de 70% até menos de 100%. Dourado: 100% de conclusão (excelência).',
  },
  {
    id: 16,
    category: 'Hábitos e progresso',
    question: 'Como funcionam os gráficos de progresso?',
    answer:
      'Os gráficos apresentam seus resultados reais ao longo do período selecionado. O acompanhamento diário está disponível gratuitamente, enquanto as análises semanais, mensais e anuais fazem parte do Premium. Ausência de registro não vira 0% artificialmente.',
  },
  {
    id: 17,
    category: 'Círculo e ranking',
    question: 'O que é o Círculo?',
    answer:
      'É uma funcionalidade Premium que permite acompanhar sua posição, constância e evolução no ranking de hábitos.',
  },
  {
    id: 18,
    category: 'Círculo e ranking',
    question: 'Como participar do ranking?',
    answer:
      'É necessário possuir acesso Premium e configurar os hábitos conforme os requisitos de participação.',
  },
  {
    id: 19,
    category: 'Círculo e ranking',
    question: 'Quantos hábitos preciso ter para participar?',
    answer:
      'São necessários pelo menos 10 hábitos elegíveis: 2 de relevância alta, 4 de relevância média e 4 de relevância baixa.',
  },
  {
    id: 20,
    category: 'Círculo e ranking',
    question: 'Como funciona a pontuação do ranking?',
    answer:
      'Cada dia vale até 100 pontos essenciais e até 10 de bônus (teto 110). Essenciais: até 2 hábitos alta (20 pts cada), 4 média (10 pts) e 4 baixa (5 pts) = 100. Extras além dessas cotas geram bônus (alta +5, média +2,5, baixa +1), limitado a +10. Hábitos do catálogo pessoal sugerido e a hidratação oficial não pontuam no ranking. A relevância é registrada no momento da conclusão.',
  },
  {
    id: 21,
    category: 'Círculo e ranking',
    question: 'Quando os rankings são reiniciados?',
    answer:
      'O ranking semanal inicia um novo ciclo na segunda-feira. O mensal, no primeiro dia de cada mês. O anual, em 1º de janeiro. Os ciclos usam o fuso America/Sao_Paulo.',
  },
  {
    id: 22,
    category: 'Círculo e ranking',
    question: 'Como funcionam os troféus?',
    answer:
      'Os troféus representam as colocações conquistadas nos pódios do ranking, conforme os resultados registrados pelo UTime.',
  },
  {
    id: 23,
    category: 'Círculo e ranking',
    question: 'O que acontece se eu sair do ranking?',
    answer:
      'Ao sair do UTime Circle, sua pontuação nas competições em andamento é zerada. Se voltar a participar, começa novamente com zero pontos. Seu histórico elegível de pódios e evolução continua salvo.',
  },
  {
    id: 24,
    category: 'Desafios e contratos',
    question: 'Como funcionam os desafios?',
    answer:
      'Você estabelece compromissos pessoais relacionados aos pilares Corpo, Mente e Espírito e acompanha seu cumprimento durante o período escolhido.',
  },
  {
    id: 25,
    category: 'Desafios e contratos',
    question: 'Quanto tempo dura um desafio?',
    answer:
      'Novos contratos podem ter 7, 14, 21 ou 28 dias. Contratos históricos já assinados com 30 dias permanecem válidos.',
  },
  {
    id: 26,
    category: 'Desafios e contratos',
    question: 'Posso participar de vários desafios ao mesmo tempo?',
    answer: 'Não. O UTime permite manter um contrato ativo por vez.',
  },
  {
    id: 27,
    category: 'Desafios e contratos',
    question: 'O que acontece se eu não cumprir um compromisso?',
    answer:
      'Seu contrato poderá ser rescindido automaticamente quando uma obrigação não for cumprida dentro das condições e prazos estabelecidos.',
  },
  {
    id: 28,
    category: 'Desafios e contratos',
    question: 'O contrato possui validade financeira ou multa?',
    answer:
      'Não. O contrato representa um compromisso pessoal de desenvolvimento e disciplina. Não existe multa financeira por descumprimento do desafio.',
  },
  {
    id: 29,
    category: 'Sono, humor e hidratação',
    question: 'Como funciona o acompanhamento do sono?',
    answer:
      'Você pode registrar suas horas dormidas e sua percepção da qualidade do sono para acompanhar seus indicadores pessoais. O registro é opcional.',
  },
  {
    id: 30,
    category: 'Sono, humor e hidratação',
    question: 'Como funciona o acompanhamento do humor?',
    answer:
      'Você pode registrar seu humor pela manhã, tarde e noite. O indicador diário é a média apenas dos períodos registrados — períodos sem registro não entram como zero. Sem nenhum registro no dia, não há média inventada.',
  },
  {
    id: 31,
    category: 'Sono, humor e hidratação',
    question: 'Como acompanhar minha hidratação?',
    answer:
      'Registre seu consumo de água durante o dia e acompanhe seu progresso em relação à meta estabelecida. A hidratação oficial é um módulo próprio e não conta como hábito na pontuação diária de hábitos.',
  },
  {
    id: 32,
    category: 'Sono, humor e hidratação',
    question: 'O UTime realiza diagnósticos médicos?',
    answer:
      'Não. Os indicadores de sono, humor, hidratação e ritmo circadiano possuem finalidade informativa e de acompanhamento pessoal. Eles não substituem avaliação, diagnóstico ou tratamento realizado por profissionais de saúde.',
  },
  {
    id: 33,
    category: 'Premium e assinaturas',
    question: 'Quanto custa o UTime Premium?',
    answer:
      'O UTime Premium será uma assinatura anual (sem plano mensal). O preço pretendido no Brasil é R$ 139,90 por ano. Quando a cobrança estiver ativa nas lojas, o preço, a moeda e as condições definitivas serão os apresentados pela App Store ou Google Play antes da confirmação da compra. Neste momento as assinaturas ainda não estão ativas.',
  },
  {
    id: 34,
    category: 'Premium e assinaturas',
    question: 'Quais são os benefícios do Premium?',
    answer:
      'Acesso ao Círculo, aos desafios e às análises semanais, mensais e anuais dos indicadores contemplados pelo plano Premium. No plano gratuito, a evolução pessoal vai até o Bronze. No Premium, a evolução segue até o Zênite.',
  },
  {
    id: 35,
    category: 'Premium e assinaturas',
    question: 'Minha assinatura é renovada automaticamente?',
    answer:
      'Quando contratada como assinatura de renovação automática, ela será renovada conforme as condições apresentadas pela loja, salvo cancelamento. A cobrança comercial ainda não está ativa.',
  },
  {
    id: 36,
    category: 'Premium e assinaturas',
    question: 'Como cancelar minha assinatura?',
    answer:
      'Acesse o gerenciamento de assinaturas da App Store ou Google Play, conforme a plataforma utilizada na contratação. Enquanto não houver assinatura ativa, não há renovação para cancelar.',
  },
  {
    id: 37,
    category: 'Premium e assinaturas',
    question: 'O que acontece quando cancelo o Premium?',
    answer:
      'Normalmente, o acesso permanece disponível até o término do período contratado. Após a expiração, sua conta retorna ao plano gratuito, salvo reembolso, revogação ou outra condição aplicável. Contas Premium vitalícias autorizadas não são afetadas por cancelamento de assinatura comercial.',
  },
  {
    id: 38,
    category: 'Premium e assinaturas',
    question: 'Se eu trocar de celular, perderei minha assinatura?',
    answer:
      'Utilize a mesma conta UTime. Quando a restauração de compras estiver disponível nas lojas, use essa opção na área de Assinatura. A restauração comercial ainda não está ativa.',
  },
  {
    id: 39,
    category: 'Premium e assinaturas',
    question: 'Paguei, mas o Premium não foi liberado. O que fazer?',
    answer:
      'Verifique se está utilizando a conta correta. Quando a restauração estiver disponível, tente restaurar suas compras. Caso o problema continue, entre em contato com utimesuporte@gmail.com. Não envie senhas nem dados completos de pagamento.',
  },
  {
    id: 40,
    category: 'Pagamentos e reembolsos',
    question: 'Como solicitar um reembolso?',
    answer:
      'Caso tenha realizado a compra pela App Store, solicite o reembolso em https://reportaproblem.apple.com. Caso tenha realizado a compra pelo Google Play, utilize o canal oficial de reembolsos da plataforma. Você também pode entrar em contato com utimesuporte@gmail.com para orientação e exercer seus direitos legais.',
  },
  {
    id: 41,
    category: 'Pagamentos e reembolsos',
    question: 'Tenho direito de desistir da assinatura?',
    answer:
      'Nas situações previstas pela legislação brasileira, o consumidor poderá exercer o direito de arrependimento no prazo legal de sete dias. Entre em contato com nosso suporte ou utilize os canais disponibilizados pela loja. Seus direitos legais serão respeitados.',
  },
  {
    id: 42,
    category: 'Pagamentos e reembolsos',
    question: 'Excluir minha conta cancela minha assinatura?',
    answer:
      'Não necessariamente. O gerenciamento da assinatura é realizado pela loja responsável pela cobrança. Recomendamos verificar e cancelar a renovação antes de excluir sua conta.',
  },
  {
    id: 43,
    category: 'Segurança, privacidade e suporte',
    question: 'Como meus dados são protegidos?',
    answer:
      'O UTime utiliza autenticação e controle de acesso (incluindo políticas no banco de dados) para proteger suas informações. Consulte nossa Política de privacidade para conhecer as práticas de tratamento de dados.',
  },
  {
    id: 44,
    category: 'Segurança, privacidade e suporte',
    question: 'Como solicitar acesso, correção ou exclusão dos meus dados?',
    answer:
      'Utilize as opções disponíveis em sua conta (incluindo exclusão em /excluir-conta) ou entre em contato com utimesuporte@gmail.com.',
  },
  {
    id: 45,
    category: 'Segurança, privacidade e suporte',
    question: 'Como enviar sugestões, reclamações ou relatar problemas?',
    answer:
      'Envie um e-mail para utimesuporte@gmail.com informando o motivo do contato e, quando necessário, descrevendo o ocorrido. Nunca envie sua senha ou dados completos de pagamento.',
  },
] as const;

export const SUPPORT_FAQ_CATEGORIES: readonly SupportFaqCategory[] = [
  'Conhecendo o UTime',
  'Minha conta',
  'Hábitos e progresso',
  'Círculo e ranking',
  'Desafios e contratos',
  'Sono, humor e hidratação',
  'Premium e assinaturas',
  'Pagamentos e reembolsos',
  'Segurança, privacidade e suporte',
];

export function filterSupportFaq(items: readonly SupportFaqItem[], query: string, category: string | null) {
  return items.filter((item) => {
    if (category && item.category !== category) {
      return false;
    }
    return matchesSearch(`${item.question} ${item.answer} ${item.category}`, query);
  });
}
