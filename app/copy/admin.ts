export const participantBadgesCopy = {
  veteran: "Veterane",
  rookie: "Novate",
} as const

export const approvalStatusCopy = {
  label: "Status de Aprovação",
  saving: "Salvando...",
  updated: "Status de aprovação atualizado",
  updateFailed: "Erro ao atualizar status",
} as const

export const demographicFilterCopy = {
  all: "Toda a comunidade",
  attended: "Quem já compareceu",
} as const

export const googleContactsCopy = {
  cta: "Adicionar ao Google Contacts",
  nameCopied: "Nome copiado! Cole no campo de nome do Google Contacts",
  copyFailed: "Erro ao copiar nome para a área de transferência",
} as const

export const adminLayoutCopy = {
  accessDenied: "Você precisa ser administradore para visitar essa página",
} as const

export const adminMenuCopy = {
  title: "Admin",
  logoAlt: "Logo Positiv, voltar ao site",
  menu: "Menu do admin",
  openMenu: "Abrir menu",
  breadcrumb: "Caminho",
  sections: {
    dashboard: "Painel",
    events: "Eventos",
    profiles: "Perfis",
    feedbacks: "Feedbacks",
    dataviz: "Números",
    settings: "Configurações",
  },
  external: {
    studio: "Abrir Studio",
    asaas: "Abrir Asaas",
    site: "Voltar ao site",
  },
  crumbs: {
    createEvent: "Criar evento",
    editEvent: "Editar",
    likert: "Escala de Likert",
    // Stand-ins for a page whose event or person has no name yet.
    unnamedEvent: "Evento",
    unnamedProfile: "Perfil",
  },
} as const

export const adminDashboardCopy = {
  title: "Visão geral",
  inProgress: {
    title: "Eventos em andamento",
    empty: "Nenhum evento com candidaturas abertas ou encerradas agora.",
    numbersLabel: "Números do evento",
    applications: "Candidaturas",
    accepted: "Aceites",
    paid: "Pagos",
  },
  recentFeedbacks: {
    title: "Feedbacks recentes",
    cta: "Ver todos os feedbacks",
    empty: "Nenhum feedback recente.",
  },
} as const

const count = (value: number) => value.toLocaleString("pt-BR")

export const likertProgressCopy = {
  title: "Escala de Likert",
  rule: "Conta quem tem perfil completo; respondeu = enviou a escala ao menos uma vez.",
  everyone: "Todas as pessoas",
  veterans: "Veteranes",
  answered: (answered: number) => count(answered),
  ofTotal: (total: number) => `de ${count(total)}`,
  missing: (missing: number, percent: string) =>
    `Faltam ${count(missing)} · ${percent} responderam`,
  barText: (answered: number, total: number) =>
    `${count(answered)} de ${count(total)} responderam`,
} as const

export const adminSettingsCopy = {
  title: "Configurações",
} as const

export const onlinePaymentsSettingCopy = {
  title: "Pagamentos",
  online: "Pagamentos online",
  onlineHelp: (provider: string) =>
    `Cobranças pelo ${provider}, pagas pelo link do email.`,
  card: "Cartão de crédito",
  cardHelp: "1x a 6x. Com cartão, o Pix tem 10% de desconto.",
  notConfigured: (provider: string) =>
    `O ${provider} não está configurado neste ambiente. Os pagamentos online ficam desligados até as chaves serem cadastradas.`,
  lastChange: (when: string, name: string) => `Alterado por ${name} em ${when}`,
  confirmOffTitle: "Desligar pagamentos online?",
  confirmOffDescription: (provider: string) =>
    `Nenhuma cobrança nova pode ser aberta, e os links de pagamento passam a pedir que a pessoa fale com a organização. Isso não cancela pagamentos em andamento ou já feitos: cobranças abertas no ${provider} continuam pagáveis.`,
  confirmOff: "Desligar",
} as const

export const registrationLimitSettingCopy = {
  title: "Limite de candidaturas",
  label: "Candidaturas que fecham as inscrições",
  help: "Quando um evento atinge esse número, as candidaturas fecham automaticamente. Mudar o limite não abre nem fecha nenhum evento na hora: vale a partir da próxima candidatura.",
  countsTitle: "Contam para o limite",
  counts: [
    "Candidaturas ativas de pessoas que não foram rejeitadas, inclusive quem cancelou e se candidatou de novo.",
  ],
  doesNotCountTitle: "Não contam para o limite",
  doesNotCount: [
    "Homens cis hétero: podem se candidatar, mas não ocupam vaga no limite.",
    "Vagas de staff.",
    "Pessoas rejeitadas.",
    "Candidaturas canceladas.",
  ],
  save: "Salvar",
  invalid: "O limite precisa ser um número inteiro entre 1 e 10.000.",
} as const

export const likertSettingCopy = {
  title: "Escala de Likert",
  accessLabel: "Acessível por link",
  accessHelp:
    "Ligada, quem tiver o link (/conta/escala) consegue responder a escala. Nenhum link aparece no site. Desligada, só a equipe admin vê a escala.",
  requiredLabel: "Obrigatória",
  requiredHelp:
    "Ligada, a escala aparece em Minha conta para todo mundo, mesmo com o acesso por link desligado, e quem nunca respondeu precisa responder antes de se inscrever em um evento.",
} as const

export const surveySettingCopy = {
  title: "Pesquisa pós-festa",
  enabledLabel: "Aberta para quem compareceu",
  enabledHelp:
    "Ligada, quem compareceu à festa responde a pesquisa pelo link da festa, até 5 dias depois do fim dela. Desligada, ninguém responde.",
} as const

export const adminFeedbacksCopy = {
  title: "Feedbacks",
  loadFailed: "Erro ao carregar feedbacks. Tente novamente.",
  notFound: "Feedback não encontrado",
  invalidStatus: "Status inválido",
  statusLabels: {
    new: "Novo",
    in_progress: "Em progresso",
    resolved: "Resolvido",
  },
  telegramAlert: {
    title: "Novo feedback recebido",
    author: (author: string, contact: string) =>
      `De: ${author}${contact ? ` (${contact})` : ""}`,
    contactSeparator: " · ",
    participation: {
      never: "Nunca participou",
      once: "Participou uma vez",
      more_than_once: "Participou mais de uma vez",
    },
  },
} as const

export const participantCancellationAlertCopy = {
  title: "🚪 Candidatura cancelada",
  event: (title: string) => `Evento: ${title}`,
  participant: (fullName: string, socialName: string | null) =>
    `Participante: ${fullName}${socialName ? ` (${socialName})` : ""}`,
  email: (email: string) => `E-mail: ${email}`,
  phone: (phone: string) => `WhatsApp: ${phone}`,
  notInformed: "não informado",
  status: (status: string) => `Status da candidatura: ${status}`,
  cancelledAt: (date: string, time: string) =>
    `Cancelada em: ${date} às ${time}`,
  reason: (reason: string) => `Motivo: ${reason}`,
} as const

export const listmonkDiagnosticCopy = {
  title: "Diagnóstico de Email",
  description:
    "Essa ferramenta testa a conexão com o serviço de newsletter (Listmonk) e envia uma campanha de teste para os desenvolvedores. Use quando quiser verificar se os emails de abertura de evento estão funcionando.",
  steps: {
    config: "Configuração do Listmonk",
    connection: "Conexão estabelecida",
    campaignCreated: "Campanha de teste criada",
    emailSent: "Email enviado para devs",
    campaignRemoved: "Campanha de teste removida",
  },
  stepOk: (label: string) => `✓ ${label}`,
  stepFailed: (label: string) => `✗ ${label}`,
  failedBeforeCampaign: "Diagnóstico falhou antes de criar a campanha",
  confirmTitle: "Testar conexão?",
  confirmDescription:
    "Será enviado um email de teste para todos os desenvolvedores cadastrados na lista de devs do Listmonk.",
  confirmLabel: "Testar",
  testing: "Testando...",
  test: "Testar conexão com Listmonk",
  cleaning: "Limpando...",
  clean: "Limpar campanha de teste",
} as const
